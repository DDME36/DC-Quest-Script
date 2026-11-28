// Small shared helpers. Nothing in here touches Discord internals.

/** Functions to run when the engine shuts down (event listeners, patched stores, timers). */
export const _activeCleanups = new Set();
/** True inside the Discord desktop client (DiscordNative is only exposed there). */
export const isApp = typeof DiscordNative !== "undefined";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
export const escapeHtml = (value) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");
export const fmt = (s) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
};

// Quest objects come straight from Discord's store; any field may be missing.
export const questName = (q) => q?.config?.messages?.questName || q?.id || "Unknown quest";
export const isQuestLive = (q, now = Date.now()) => new Date(q?.config?.expiresAt).getTime() > now;
export const httpStatus = (error) => Number(error?.status) || 0;
export const isRejectedStatus = (status) => status >= 400 && status < 500 && status !== 429;

/** Logs swallowed errors to the DevTools console so failures are never completely silent. */
export const debug = (where, error) => {
  try { console.debug(`[ZENTYR][debug] ${where}:`, error?.message ?? error); } catch { /* console unavailable */ }
};
