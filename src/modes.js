import { MODES, CONFIG } from "./config.js";

// Persists small UI preferences (position, mode, collapsed state) in localStorage.
export const Store = {
  set(k, v) { try { localStorage.setItem(`zentyr_${k}`, JSON.stringify(v)); } catch {} },
  get(k) { try { const v = localStorage.getItem(`zentyr_${k}`); return v ? JSON.parse(v) : null; } catch { return null; } },
};

// The active engine mode. Read it through this live binding; change it only via applyMode().
export let currentModeKey = "BALANCED";

export function applyMode(modeKey) {
  if (!MODES[modeKey]) modeKey = "BALANCED";
  currentModeKey = modeKey;
  Store.set("mode", modeKey);
  const m = MODES[modeKey];
  CONFIG.GAME_CONCURRENCY = m.gameConcurrency;
  CONFIG.VIDEO_CONCURRENCY = m.videoConcurrency;
  CONFIG.VIDEO_SPEED = m.videoSpeed;
  CONFIG.VIDEO_MAX_FUTURE = m.videoMaxFuture;
  CONFIG.REQUEST_DELAY = m.requestDelay;
  CONFIG.HEARTBEAT_STAGGER = m.heartbeatStagger;
  ModeEvents.notify();
}

// Wakes running pools so a mode switch changes concurrency immediately, not at the next cycle.
export const ModeEvents = {
  waiters: new Set(),
  wait() { return new Promise((resolve) => this.waiters.add(resolve)); },
  notify() { this.waiters.forEach((resolve) => resolve()); this.waiters.clear(); },
};

export function poolLimit(kind, taskCount) {
  if (currentModeKey === "TURBO") return Math.max(taskCount, 1);
  return (kind === "VIDEO" ? CONFIG.VIDEO_CONCURRENCY : CONFIG.GAME_CONCURRENCY) || 1;
}

/** Restores the last mode the user picked (falls back to BALANCED). */
export function initModes() {
  applyMode(Store.get("mode"));
}

