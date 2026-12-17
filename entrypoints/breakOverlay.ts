import { countDown } from '../components/countdown';
import { showBreakReminder } from '../components/breakReminder';
import {
  formatBreakTime, loadActiveBreakMinutes, loadBreakEnd, loadBreakMinutes, loadBreakSchedule,
  respondToReminder, subscribeToBreakMinutes, subscribeToBreakSchedule,
} from '../services/break';
import styles from '../components/break.css?inline';

async function showPendingReminder() {
  const [schedule, minutes] = await Promise.all([loadBreakSchedule(), loadBreakMinutes()]);
  const until = schedule?.reminderUntil;
  if (!until || until <= Date.now() || document.getElementById('tabloom-reminder')?.dataset.until === String(until)) return;
  const { dismiss, setMinutes } = showBreakReminder(until, minutes, action => respondToReminder(until, action));
  const stopMinutes = subscribeToBreakMinutes(setMinutes);
  const unsubscribe = subscribeToBreakSchedule(schedule => {
    if (schedule?.reminderUntil !== until) close();
  });
  const timer = window.setTimeout(close, until - Date.now());
  function close() {
    window.clearTimeout(timer);
    stopMinutes();
    unsubscribe();
    dismiss();
  }
}

export default defineUnlistedScript(async () => {
  const [until, minutes] = await Promise.all([loadBreakEnd(), loadActiveBreakMinutes()]);
  if (until <= Date.now()) return showPendingReminder();
  const previous = document.getElementById('tabloom-break');
  if (previous?.dataset.until === String(until)) return;
  // A frozen tab may still have a previous break's overlay.
  if (previous?.dataset.until) previous.remove();

  // Keep page styles out and let the browser make the rest of the document inert.
  const host = document.createElement('div');
  host.id = 'tabloom-break';
  host.dataset.until = String(until);
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  shadow.adoptedStyleSheets = [sheet];
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'title');
  dialog.setAttribute('closedby', 'none');
  dialog.addEventListener('cancel', event => event.preventDefault());
  for (const event of ['keydown', 'keyup', 'click']) {
    dialog.addEventListener(event, e => e.stopPropagation());
  }
  const brand = document.createElement('strong');
  brand.textContent = '✳  Tabloom';
  const timer = document.createElement('span');
  timer.setAttribute('role', 'timer');
  const title = document.createElement('h1');
  title.id = 'title';
  title.textContent = 'Take a breather';
  const hint = document.createElement('p');
  hint.textContent = 'Browsing resumes automatically when the timer ends.';
  dialog.append(brand, timer, title, hint);
  shadow.append(dialog);
  document.documentElement.append(host);
  dialog.showModal();

  countDown(until, seconds => {
    if (!seconds) {
      dialog.close();
      host.remove();
      return;
    }
    timer.textContent = formatBreakTime(seconds);
    timer.style.setProperty('--left', `${seconds / (minutes * 60)}turn`);
  });
});
