import { browser } from 'wxt/browser';

const key = 'break-until.v1';
const minutesKey = 'break-minutes.v1';
const activeMinutesKey = 'active-break-minutes.v1';
const scheduleKey = 'break-schedule.v1';
const scheduleAlarm = 'tabloom-break-schedule';
const minute = 60_000;
const scriptId = 'tabloom-break';
const matches = ['http://*/*', 'https://*/*'];
const scriptPath = '/breakOverlay.js';

export type BreakSchedule = {
  minutes: 60 | 120;
  automatic: boolean;
  nextAt: number;
  reminderUntil?: number;
};

export function remainingSeconds(until: number, now = Date.now()) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function formatBreakTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function readEnd(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export async function loadBreakEnd() {
  return readEnd((await browser.storage.local.get(key))[key]);
}

function validMinutes(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 30;
}

function readMinutes(value: unknown) {
  return validMinutes(value) ? value : 1;
}

export async function loadBreakMinutes() {
  return readMinutes((await browser.storage.local.get(minutesKey))[minutesKey]);
}

export async function setBreakMinutes(minutes: number) {
  if (!validMinutes(minutes)) throw new Error('Choose a whole number of minutes from 1 to 30.');
  return navigator.locks.request(scriptId, () => browser.storage.local.set({ [minutesKey]: minutes }));
}

// Older breaks have only a deadline and always lasted one minute.
export async function loadActiveBreakMinutes() {
  return readMinutes((await browser.storage.local.get(activeMinutesKey))[activeMinutesKey]);
}

async function breakSnapshot(now: number) {
  const minutes = await loadBreakMinutes();
  return { [key]: now + minutes * minute, [activeMinutesKey]: minutes };
}

function readSchedule(value: unknown): BreakSchedule | null {
  const schedule = value as Partial<BreakSchedule> | null;
  if (!schedule || (schedule.minutes !== 60 && schedule.minutes !== 120) || !readEnd(schedule.nextAt)) return null;
  return {
    minutes: schedule.minutes, automatic: schedule.automatic === true, nextAt: readEnd(schedule.nextAt),
    reminderUntil: readEnd(schedule.reminderUntil) || undefined,
  };
}

export async function loadBreakSchedule() {
  return readSchedule((await browser.storage.local.get(scheduleKey))[scheduleKey]);
}

function subscribe<T>(storageKey: string, read: (value: unknown) => T, onChange: (value: T) => void) {
  const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === 'local' && changes[storageKey]) onChange(read(changes[storageKey].newValue));
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

export const subscribeToBreak = (onChange: (until: number) => void) => subscribe(key, readEnd, onChange);
export const subscribeToBreakMinutes = (onChange: (minutes: number) => void) =>
  subscribe(minutesKey, readMinutes, onChange);
export const subscribeToBreakSchedule = (onChange: (schedule: BreakSchedule | null) => void) =>
  subscribe(scheduleKey, readSchedule, onChange);

function nextSchedule(minutes: BreakSchedule['minutes'], automatic: boolean, now: number): BreakSchedule {
  return { minutes, automatic, nextAt: now + minutes * minute };
}

export async function setBreakSchedule(minutes: 0 | 60 | 120, automatic: boolean) {
  if (minutes && !browser.scripting) throw new Error('Reload Tabloom in chrome://extensions to enable breaks.');
  return navigator.locks.request(scriptId, async () => {
    if (!minutes) return browser.storage.local.remove(scheduleKey);
    const previous = await loadBreakSchedule();
    const schedule = nextSchedule(minutes, automatic, Date.now());
    if (previous?.minutes === minutes && previous.nextAt > Date.now()) schedule.nextAt = previous.nextAt;
    await browser.storage.local.set({ [scheduleKey]: schedule });
  });
}

export async function startBreak(expectedReminder?: number) {
  if (!browser.scripting) throw new Error('Reload Tabloom in chrome://extensions to enable breaks.');
  return navigator.locks.request(scriptId, async () => {
    const until = await loadBreakEnd();
    const schedule = await loadBreakSchedule();
    const now = Date.now();
    if (until > now) return until;
    if (expectedReminder !== undefined &&
        (schedule?.reminderUntil !== expectedReminder || expectedReminder <= now)) return 0;
    const snapshot = await breakSnapshot(now);
    // A manual break counts toward the schedule, even just before the next reminder.
    await browser.storage.local.set({
      ...snapshot,
      ...(schedule && { [scheduleKey]: nextSchedule(schedule.minutes, schedule.automatic, now) }),
    });
    return snapshot[key];
  });
}

export async function skipReminder(until: number) {
  return navigator.locks.request(scriptId, async () => {
    const schedule = await loadBreakSchedule();
    if (schedule?.reminderUntil !== until) return;
    delete schedule.reminderUntil;
    await browser.storage.local.set({ [scheduleKey]: schedule });
  });
}

export async function syncBreakSchedule() {
  return navigator.locks.request(scriptId, async () => {
    const schedule = await loadBreakSchedule();
    if (!schedule) {
      await browser.alarms.clear(scheduleAlarm);
      return;
    }
    const now = Date.now();
    let next = schedule;
    if (now >= schedule.nextAt) {
      next = nextSchedule(schedule.minutes, schedule.automatic, now);
      // Skip missed intervals after sleep or restart instead of interrupting on return.
      const due = now - schedule.nextAt < minute && await loadBreakEnd() <= now;
      if (due && !schedule.automatic) next.reminderUntil = now + minute;
      await browser.storage.local.set({
        [scheduleKey]: next,
        ...(due && schedule.automatic && await breakSnapshot(now)),
      });
    }
    const current = await browser.alarms.get(scheduleAlarm);
    if (current?.scheduledTime !== next.nextAt) {
      await browser.alarms.create(scheduleAlarm, { when: next.nextAt });
    }
  });
}

async function coverTab(tabId: number) {
  try {
    await browser.scripting.executeScript({
      target: { tabId }, files: [scriptPath], injectImmediately: true,
    });
  } catch {
    // Chrome can restrict a page or close a tab before injection.
  }
}

// Back/forward cache restores can skip document_start entirely.
const onPageReady: Parameters<typeof browser.tabs.onUpdated.addListener>[0] = (id, change, tab) => {
  if (change.status === 'complete' && tab.url && /^https?:\/\//i.test(tab.url)) void coverTab(id);
};

// Register only during a reminder or break. A delayed cleanup alarm never extends the deadline.
export async function syncBreak() {
  const active = await navigator.locks.request(scriptId, async () => {
    const until = await loadBreakEnd();
    const schedule = await loadBreakSchedule();
    const reminderUntil = schedule?.reminderUntil ?? 0;
    const overlayUntil = Math.max(until, reminderUntil);
    const filter = { ids: [scriptId] };
    const registered = await browser.scripting.getRegisteredContentScripts(filter);
    if (overlayUntil <= Date.now()) {
      browser.tabs.onUpdated.removeListener(onPageReady);
      if (registered.length) {
        await browser.scripting.unregisterContentScripts(filter);
        await browser.alarms.clear(scriptId);
      }
      if (until) await browser.storage.local.remove([key, activeMinutesKey]);
      if (schedule?.reminderUntil) {
        delete schedule.reminderUntil;
        await browser.storage.local.set({ [scheduleKey]: schedule });
      }
      return false;
    }
    await browser.alarms.create(scriptId, { when: overlayUntil });
    if (!browser.tabs.onUpdated.hasListener(onPageReady)) browser.tabs.onUpdated.addListener(onPageReady);
    if (!registered.length) {
      await browser.scripting.registerContentScripts([{
        id: scriptId, matches, js: [scriptPath], runAt: 'document_start', persistAcrossSessions: false,
      }]).catch(console.error); // Existing tabs and the page-ready fallback still work.
    }
    return true;
  });
  if (!active) return;

  // Registration covers future navigations. Cover loaded pages in place, without waking discarded tabs.
  const tabs = await browser.tabs.query({ url: matches, discarded: false });
  await Promise.all(tabs.map(({ id }) => id !== undefined && coverTab(id)));
}

export async function respondToReminder(until: number, action: 'start' | 'skip') {
  const success = await browser.runtime.sendMessage({ type: 'tabloom-reminder', until, action });
  if (!success) throw new Error('Could not update the reminder.');
}

export function watchBreaks() {
  const refresh = () => { void syncBreak().catch(console.error); };
  const schedule = () => {
    // Only the regular worker advances the shared schedule. Both contexts display it.
    if (!browser.extension.inIncognitoContext) void syncBreakSchedule().catch(console.error);
  };
  browser.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== browser.runtime.id || message?.type !== 'tabloom-reminder' ||
        typeof message.until !== 'number' || !['start', 'skip'].includes(message.action)) return;
    const request = message.action === 'start' ? startBreak(message.until) : skipReminder(message.until);
    void request.then(() => reply(true), () => reply(false));
    return true;
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[scheduleKey]) schedule();
    if (changes[key] || changes[scheduleKey]) refresh();
  });
  browser.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === scriptId) refresh();
    if (alarm.name === scheduleAlarm) schedule();
  });
  schedule();
  refresh();
}
