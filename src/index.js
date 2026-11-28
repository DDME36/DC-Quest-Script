/**
 *  ZENTYR Quest Engine — entry point.
 *
 *  This is the source; the file Discord loads is the bundled /zentyr.js
 *  produced by `npm run build` (and signed with `npm run sign`).
 */
import { CONFIG, MODES } from "./config.js";
import { initModes, applyMode, poolLimit, Store } from "./modes.js";
import { Backoff } from "./backoff.js";
import { Mods } from "./discord.js";
import { Traffic, retryDelay, rateLimitDelay } from "./traffic.js";
import { StreamPatcher, Patcher } from "./patchers.js";
import { runPool } from "./pool.js";
import { selectTaskKey, getTaskType, resolveApplicationId } from "./quest-schema.js";
import { UI, loadPosition } from "./ui/panel.js";
import { deriveSummary, getPhaseView, getTaskView } from "./ui/views.js";
import { isQuestLive, questName, isRejectedStatus, escapeHtml } from "./util.js";
import { main } from "./engine.js";

function start() {
  // A second injection (e.g. pasting the script twice) just brings the existing widget back.
  if (window.__zentyrLock) {
    const ui = document.getElementById("zentyr-root");
    if (ui) {
      ui.style.display = "flex";
      ui.style.animation = "zentyrFadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)";
    }
    console.warn(`[${CONFIG.NAME}] Quest Engine is already active.`);
    return;
  }
  window.__zentyrLock = true;
  initModes();

  if (window.__ZENTYR_TEST__) {
    window.__zentyrTest = {
      MODES, CONFIG, UI, Mods, Traffic, Patcher, StreamPatcher, Store,
      deriveSummary, getPhaseView, getTaskView, loadPosition, escapeHtml,
      Backoff, selectTaskKey, getTaskType, resolveApplicationId,
      isQuestLive, questName, isRejectedStatus, retryDelay, rateLimitDelay,
      runPool, applyMode, poolLimit,
    };
    return;
  }

  main().catch((e) => {
    console.error(e);
    UI.log(e?.message || "Fatal Engine Exception", "err");
    UI.shutdown();
  });
}

start();
