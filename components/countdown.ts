import { remainingSeconds } from '../services/break';

// Background tabs can miss timer ticks. Always render from the shared deadline.
export function countDown(until: number, render: (seconds: number) => void) {
  let timer: number;
  function stop() {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('pageshow', tick);
  }
  function tick() {
    window.clearTimeout(timer);
    const now = Date.now();
    const seconds = remainingSeconds(until, now);
    render(seconds);
    if (!seconds) return stop();
    const nextTick = document.hidden ? until : until - (seconds - 1) * 1000;
    timer = window.setTimeout(tick, nextTick - now);
  }
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pageshow', tick);
  tick();
  return stop;
}
