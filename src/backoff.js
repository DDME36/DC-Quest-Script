import { CONFIG } from "./config.js";

// Quests that end up "warn" are retried with exponential backoff instead of every cycle.
export const Backoff = {
  entries: new Map(),
  fail(id, now = Date.now()) {
    const attempts = (this.entries.get(id)?.attempts || 0) + 1;
    const delay = Math.min(CONFIG.BACKOFF_MAX, CONFIG.BACKOFF_BASE * 2 ** (attempts - 1));
    this.entries.set(id, { attempts, until: now + delay });
    return delay;
  },
  blocked(id, now = Date.now()) { return (this.entries.get(id)?.until || 0) > now; },
  clear(id) { this.entries.delete(id); },
  nextRetryIn(now = Date.now()) {
    let next = Infinity;
    for (const { until } of this.entries.values()) if (until > now) next = Math.min(next, until - now);
    return next;
  },
};
