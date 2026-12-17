import styles from './breakReminder.css?inline';

export function showBreakReminder(
  until: number,
  minutes: number,
  onResponse: (action: 'start' | 'skip') => Promise<void>,
) {
  const host = document.createElement('div');
  host.id = 'tabloom-reminder';
  host.dataset.until = String(until);
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  shadow.adoptedStyleSheets = [sheet];

  const card = document.createElement('section');
  card.setAttribute('aria-labelledby', 'title');
  for (const event of ['keydown', 'keyup', 'click']) {
    card.addEventListener(event, e => e.stopPropagation());
  }
  const brand = document.createElement('strong');
  brand.textContent = '✳  Tabloom';
  const title = document.createElement('h2');
  title.id = 'title';
  title.textContent = 'Time for a breather?';
  const hint = document.createElement('p');
  hint.textContent = 'Rest your eyes. Browsing resumes automatically when the timer ends.';
  const actions = document.createElement('div');
  const start = document.createElement('button');
  function setMinutes(value: number) {
    start.textContent = `Start ${value}-minute break`;
  }
  setMinutes(minutes);
  const skip = document.createElement('button');
  skip.textContent = 'Skip';
  const error = document.createElement('p');
  error.setAttribute('role', 'alert');

  async function respond(action: 'start' | 'skip') {
    start.disabled = skip.disabled = true;
    error.textContent = '';
    try {
      await onResponse(action);
      host.remove();
    } catch {
      error.textContent = 'Couldn’t save your choice. Please try again.';
      start.disabled = skip.disabled = false;
    }
  }

  start.addEventListener('click', () => void respond('start'));
  skip.addEventListener('click', () => void respond('skip'));
  actions.append(start, skip);
  card.append(brand, title, hint, actions, error);
  shadow.append(card);
  document.documentElement.append(host);
  return { dismiss: () => host.remove(), setMinutes };
}
