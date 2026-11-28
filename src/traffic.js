// Serialized request queue for Discord's REST API.
// Every request goes through one queue so the engine never bursts requests in parallel,
// and failures are retried according to their type:
//   4xx (except 429) -> rejected immediately, retrying would not help
//   429              -> wait for retry_after, up to MAX_RATE_LIMIT_RETRIES times
//   5xx / network    -> exponential backoff, up to MAX_RETRIES times
import { CONFIG } from "./config.js";
import { Mods } from "./discord.js";
import { UI } from "./ui/panel.js";
import { sleep, rnd, httpStatus, isRejectedStatus } from "./util.js";

/** Delay before the next attempt of a transient failure: base * 2^attempt, capped, with ±20% jitter. */
export function retryDelay(attempt) {
  const base = Math.min(CONFIG.RETRY_MAX_DELAY, CONFIG.RETRY_BASE_DELAY * 2 ** attempt);
  return Math.round(base * (0.8 + Math.random() * 0.4));
}

/** How long to wait after a 429, honouring Discord's retry_after (seconds) and clamping to 1s..60s. */
export function rateLimitDelay(error) {
  const retryAfter = Number(error?.body?.retry_after);
  return Math.min(60000, Math.max(1000, (Number.isFinite(retryAfter) ? retryAfter : 6) * 1000));
}

export const Traffic = {
  q: [],
  busy: false,
  stopped: false,

  send(url, body) {
    if (!CONFIG.RUNNING || this.stopped) return Promise.reject(new Error("Engine stopped"));
    return new Promise((ok, fail) => {
      this.q.push({ url, body, ok, fail, retries: 0, rateLimitRetries: 0 });
      this.run();
    });
  },

  stop(reason = new Error("Traffic queue stopped")) {
    this.stopped = true;
    const pending = this.q.splice(0);
    pending.forEach((request) => request.fail(reason));
  },

  async run() {
    if (this.busy || !this.q.length) return;
    this.busy = true;
    try {
      while (this.q.length) {
        if (!CONFIG.RUNNING || this.stopped) {
          this.stop(new Error("Engine stopped before queued request completed"));
          return;
        }
        const r = this.q.shift();
        try {
          r.ok(await Mods.API.post({ url: r.url, body: r.body }));
        } catch (e) {
          const status = httpStatus(e);
          if (isRejectedStatus(status)) {
            UI.log(`API rejected request (${status}) — not retrying`, "err");
            r.fail(e);
          } else if (status === 429 && r.rateLimitRetries < CONFIG.MAX_RATE_LIMIT_RETRIES) {
            r.rateLimitRetries++;
            const wait = rateLimitDelay(e);
            UI.log(`[RATE-LIMIT] Cooldown active — Waiting ${(wait / 1000).toFixed(1)}s`, "warn");
            this.q.unshift(r);
            await sleep(wait + 1000);
          } else if (status !== 429 && r.retries < CONFIG.MAX_RETRIES) {
            const wait = retryDelay(r.retries);
            r.retries++;
            UI.log(`[RETRY] API call failed (${status || e?.message || "network"}), retry ${r.retries}/${CONFIG.MAX_RETRIES} in ${(wait / 1000).toFixed(1)}s`, "dim");
            this.q.unshift(r);
            await sleep(wait);
          } else {
            r.fail(e);
          }
        }
        await sleep(Math.max(0, CONFIG.REQUEST_DELAY + rnd(CONFIG.REQUEST_JITTER_MIN, CONFIG.REQUEST_JITTER_MAX)));
      }
    } finally {
      this.busy = false;
    }
  },
};
