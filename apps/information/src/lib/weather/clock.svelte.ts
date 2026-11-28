import { CLOCK_TICK_MS } from '../constants';

export class Clock {
  now = $state(Date.now());

  start(everyMs = CLOCK_TICK_MS): () => void {
    const timer = setInterval(() => (this.now = Date.now()), everyMs);
    return () => clearInterval(timer);
  }
}
