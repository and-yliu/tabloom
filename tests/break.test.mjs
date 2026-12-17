import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

globalThis.chrome = {};
const {
  formatBreakTime, loadActiveBreakMinutes, loadBreakEnd, loadBreakMinutes, loadBreakSchedule,
  remainingSeconds, setBreakMinutes, setBreakSchedule, skipReminder, startBreak,
  subscribeToBreakMinutes, syncBreak, syncBreakSchedule,
} = await import('../services/break.ts');

let queue = Promise.resolve();
navigator.locks ??= { request: (_, fn) => queue = queue.then(fn) };
const scheduleAlarm = 'tabloom-break-schedule';
const minute = 60_000;
const hour = 3_600_000;
let now, stored, registered, injected, alarms, listeners;
beforeEach(t => {
  now = 1_000_000;
  t.mock.method(Date, 'now', () => now);
  stored = { 'blocked-sites.v1': [{ hostname: 'example.com' }] };
  registered = [];
  injected = [];
  alarms = new Map();
  listeners = new Set();
  chrome.storage = { local: {
    get: async key => ({ [key]: stored[key] }),
    set: async values => { Object.assign(stored, values); },
    remove: async keys => { for (const key of [keys].flat()) delete stored[key]; },
  } };
  chrome.alarms = {
    create: async (name, { when }) => alarms.set(name, { name, scheduledTime: when }),
    get: async name => alarms.get(name),
    clear: async name => alarms.delete(name),
  };
  chrome.tabs = {
    onUpdated: {
      addListener: fn => listeners.add(fn),
      removeListener: fn => listeners.delete(fn),
      hasListener: fn => listeners.has(fn),
    },
    query: async options => {
      assert.deepEqual(options, { url: ['http://*/*', 'https://*/*'], discarded: false });
      return [{ id: 1 }, { id: 2 }, {}];
    },
  };
  chrome.scripting = {
    getRegisteredContentScripts: async ({ ids }) => registered.filter(script => ids.includes(script.id)),
    registerContentScripts: async scripts => { registered.push(...scripts); },
    unregisterContentScripts: async ({ ids }) => { registered = registered.filter(script => !ids.includes(script.id)); },
    executeScript: async ({ target, files }) => {
      injected.push({ tab: target.tabId, files });
      if (target.tabId === 1) throw new Error('Tab closed');
    },
  };
});

test('the last partial second stays locked and a late tick ends the countdown', () => {
  const end = now + 60_000;
  assert.equal(formatBreakTime(remainingSeconds(end, now)), '1:00');
  assert.equal(formatBreakTime(remainingSeconds(end, now + 1000)), '0:59');
  assert.equal(formatBreakTime(remainingSeconds(end, end - 1)), '0:01');
  assert.equal(remainingSeconds(end, end), 0);
  assert.equal(remainingSeconds(end, end + 5000), 0);
});

test('break length is a local whole-minute preference even with the schedule off', async () => {
  assert.equal(await loadBreakMinutes(), 1);
  await setBreakMinutes(30);
  assert.equal(stored['break-minutes.v1'], 30);
  assert.equal(await loadBreakMinutes(), 30);
  for (const value of [0, -1, 1.5, 31, NaN, Infinity, '2', null]) {
    await assert.rejects(setBreakMinutes(value), /1 to 30/);
  }
  assert.equal(await loadBreakMinutes(), 30);
  stored['break-minutes.v1'] = '15';
  assert.equal(await loadBreakMinutes(), 1);
  await setBreakMinutes(1);
  assert.equal(stored['break-minutes.v1'], 1);
  assert.equal(await loadBreakSchedule(), null);
  assert.equal(await loadBreakEnd(), 0);
});

test('break length subscribers follow local changes and resets only', () => {
  const listeners = new Set();
  chrome.storage.onChanged = {
    addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn),
  };
  const changes = [];
  const unsubscribe = subscribeToBreakMinutes(value => changes.push(value));
  for (const listener of listeners) {
    listener({ 'break-minutes.v1': { newValue: 7 } }, 'sync');
    listener({ 'break-until.v1': { newValue: 5 } }, 'local');
    listener({ 'break-minutes.v1': { newValue: 12 } }, 'local');
    listener({ 'break-minutes.v1': {} }, 'local');
  }
  assert.deepEqual(changes, [12, 1]);
  unsubscribe();
  assert.equal(listeners.size, 0);
});

test('older active breaks keep their original one-minute duration and schedule', async () => {
  const end = now + 15_000;
  const nextAt = now + hour;
  stored['break-until.v1'] = end;
  stored['break-schedule.v1'] = { minutes: 60, automatic: true, nextAt };
  await setBreakMinutes(7);
  await syncBreakSchedule();
  await syncBreak();
  assert.equal(await startBreak(), end);
  assert.equal(await loadActiveBreakMinutes(), 1);
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, nextAt);
  assert.deepEqual(stored['break-schedule.v1'], { minutes: 60, automatic: true, nextAt });
});

test('manual breaks keep their own length across reopens and clear only the snapshot at expiry', async () => {
  await setBreakMinutes(30);
  const end = await startBreak();
  assert.equal(end, now + 30 * minute);
  assert.equal(stored['break-until.v1'], end);
  now += 2 * minute;
  await setBreakMinutes(3);
  await syncBreak();
  assert.equal(await loadActiveBreakMinutes(), 30);
  assert.equal(await startBreak(), end);
  assert.equal(alarms.get('tabloom-break').scheduledTime, end);
  now = end;
  await syncBreak();
  assert.equal(stored['active-break-minutes.v1'], undefined);
  assert.equal(await loadBreakEnd(), 0);
  assert.equal(await loadBreakMinutes(), 3);
  assert.equal(await startBreak(), now + 3 * minute);
  assert.equal(await loadActiveBreakMinutes(), 3);
});

test('concurrent starts and reopening a panel share one local deadline', async () => {
  const end = now + 60_000;
  assert.deepEqual(await Promise.all([startBreak(), startBreak()]), [end, end]);
  now += 35_000;
  assert.equal(await loadBreakEnd(), end);
  assert.equal(await startBreak(), end);
  now = end;
  assert.equal(await startBreak(), end + 60_000);
});

test('a worker restart covers existing and new tabs until the original deadline', async () => {
  const end = await startBreak();
  now += 20_000;
  await syncBreak();
  assert.equal(registered.length, 1);
  assert.equal(registered[0].runAt, 'document_start');
  assert.deepEqual(registered[0].matches, ['http://*/*', 'https://*/*']);
  assert.equal(alarms.get(registered[0].id).scheduledTime, end);
  assert.deepEqual(injected, [{ tab: 1, files: registered[0].js }, { tab: 2, files: registered[0].js }]);
  await syncBreak();
  assert.equal(registered.length, 1);
  assert.equal(alarms.get(registered[0].id).scheduledTime, end);

  now = end + 1000;
  injected = [];
  await syncBreak();
  assert.deepEqual(injected, []);
  assert.deepEqual(registered, []);
  assert.equal(listeners.size, 0);
  assert.deepEqual(stored, { 'blocked-sites.v1': [{ hostname: 'example.com' }] });
});

test('restoring a cached page triggers a second check, skipping browser pages', async () => {
  await startBreak();
  await syncBreak();
  injected = [];
  for (const update of listeners) {
    update(3, { status: 'complete' }, { url: 'https://example.org' });
    update(4, { status: 'complete' }, { url: 'chrome://settings' });
    update(5, { title: 'New title' }, { url: 'https://example.org' });
  }
  assert.deepEqual(injected, [{ tab: 3, files: registered[0].js }]);
});

test('a stale extension without scripting permission does not start a timer', async () => {
  chrome.scripting = undefined;
  await assert.rejects(startBreak(), /Reload Tabloom/);
  await assert.rejects(setBreakSchedule(60, false), /Reload Tabloom/);
  assert.equal(await loadBreakEnd(), 0);
});

test('schedule is opt-in, restores the same deadline, and changes or cancels without touching unrelated alarms', async () => {
  alarms.set('other', {});
  await syncBreakSchedule();
  assert.equal(await loadBreakSchedule(), null);
  assert.equal(alarms.size, 1);
  await setBreakSchedule(60, false);
  await syncBreakSchedule();
  const first = now + hour;
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, first);
  alarms.delete(scheduleAlarm);
  now += 45_000;
  await syncBreakSchedule();
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, first);
  await setBreakSchedule(60, true);
  assert.equal((await loadBreakSchedule()).nextAt, first);
  await setBreakSchedule(120, false);
  await syncBreakSchedule();
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, now + 2 * hour);
  await setBreakSchedule(0, false);
  now += 2 * hour;
  await syncBreakSchedule();
  assert.equal(await loadBreakSchedule(), null);
  assert.deepEqual([...alarms.keys()], ['other']);
});

test('a reminder is optional and skipping it preserves the next interval', async () => {
  await setBreakSchedule(60, false);
  now += hour;
  await syncBreakSchedule();
  await syncBreak();
  const { reminderUntil, nextAt } = await loadBreakSchedule();
  assert.equal(reminderUntil, now + 60_000);
  assert.equal(nextAt, now + hour);
  assert.equal(registered.length, 1);
  assert.equal(await loadBreakEnd(), 0);
  now += 10_000;
  await skipReminder(reminderUntil);
  await syncBreak();
  assert.equal((await loadBreakSchedule()).reminderUntil, undefined);
  assert.equal(registered.length, 0);
  assert.equal(await startBreak(reminderUntil), 0, 'a stale prompt cannot start a break');
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, nextAt);
});

test('accepting a reminder or taking a manual break resets the interval', async () => {
  await setBreakSchedule(120, false);
  now += 2 * hour;
  await syncBreakSchedule();
  const { reminderUntil } = await loadBreakSchedule();
  now += 12_000;
  assert.equal(await startBreak(reminderUntil), now + 60_000);
  assert.equal((await loadBreakSchedule()).reminderUntil, undefined);
  assert.equal((await loadBreakSchedule()).nextAt, now + 2 * hour);
  now += 2 * hour - 1000;
  await startBreak();
  await syncBreakSchedule();
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, now + 2 * hour);
});

test('a reminder lasts one minute and uses the latest length without rescheduling on preference changes', async () => {
  await setBreakMinutes(10);
  await setBreakSchedule(60, false);
  now += hour;
  await syncBreakSchedule();
  const schedule = await loadBreakSchedule();
  assert.equal(schedule.reminderUntil, now + minute);
  now += 15_000;
  await setBreakMinutes(4);
  assert.deepEqual(await loadBreakSchedule(), schedule);
  assert.equal(await startBreak(schedule.reminderUntil), now + 4 * minute);
  assert.equal(await loadActiveBreakMinutes(), 4);
  assert.equal((await loadBreakSchedule()).nextAt, now + hour);
});

test('automatic breaks use the chosen duration but still skip a one-minute-late alarm', async () => {
  await setBreakSchedule(120, true);
  const first = now + 2 * hour;
  now += minute;
  await setBreakMinutes(20);
  assert.equal((await loadBreakSchedule()).nextAt, first);
  now = first + minute;
  await syncBreakSchedule();
  assert.equal(await loadBreakEnd(), 0);
  now += 2 * hour;
  await syncBreakSchedule();
  const end = now + 20 * minute;
  assert.equal(await loadBreakEnd(), end);
  await setBreakSchedule(0, false);
  await setBreakMinutes(8);
  assert.equal(await loadBreakEnd(), end);
  assert.equal(await loadActiveBreakMinutes(), 20);
});

test('an ignored reminder expires without starting a break', async () => {
  await setBreakSchedule(60, false);
  now += hour;
  await syncBreakSchedule();
  await syncBreak();
  now += 60_000;
  await syncBreak();
  assert.equal(registered.length, 0);
  assert.equal((await loadBreakSchedule()).reminderUntil, undefined);
  assert.equal(await loadBreakEnd(), 0);
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, now + hour - 60_000);
});

test('automatic mode starts just once, and turning off the schedule cannot shorten the current break', async () => {
  await setBreakSchedule(60, true);
  now += hour;
  await Promise.all([syncBreakSchedule(), syncBreakSchedule()]);
  const end = await loadBreakEnd();
  assert.equal(end, now + 60_000);
  assert.equal((await loadBreakSchedule()).reminderUntil, undefined);
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, now + hour);
  now += 5000;
  await setBreakSchedule(0, false);
  await syncBreakSchedule();
  assert.equal(alarms.has(scheduleAlarm), false);
  assert.equal(await loadBreakEnd(), end);
});

test('sleeping through one or more intervals skips catch-up breaks', async () => {
  await setBreakSchedule(120, true);
  now += 9 * hour;
  await syncBreakSchedule();
  assert.equal(await loadBreakEnd(), 0);
  assert.equal(alarms.get(scheduleAlarm).scheduledTime, now + 2 * hour);
});
