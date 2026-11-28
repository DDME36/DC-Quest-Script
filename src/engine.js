// Main engine loop: enroll, pick the quests that still need progress, and run them in pools.
import { CONFIG, MODES } from "./config.js";
import { currentModeKey, poolLimit } from "./modes.js";
import { Backoff } from "./backoff.js";
import { Mods, loadModules } from "./discord.js";
import { Traffic } from "./traffic.js";
import { Quester } from "./quester.js";
import { runPool } from "./pool.js";
import { selectTaskKey, getTaskType, resolveApplicationId } from "./quest-schema.js";
import { UI } from "./ui/panel.js";
import { isApp, sleep, fmt, questName, isQuestLive, httpStatus } from "./util.js";

export async function main() {
  UI.init();
  UI.setPhase('connecting', 'Preparing the ZENTYR engine.');
  window.__zentyrStatus = { state: "loading", version: CONFIG.VERSION };
  UI.log(`${isApp ? "[CLIENT] Discord Desktop App" : "[CLIENT] Discord Web"} Hooked Successfully`, isApp ? "ok" : "warn");
  UI.log(`[PROFILE] Engine Mode: ${MODES[currentModeKey].label} — ${MODES[currentModeKey].desc}`, "ok");
  if (!isApp) UI.log("[NOTE] Browser client detected — maintain tab focus to prevent throttling.", "warn");

  UI.setPhase('loading', 'Loading Discord modules.');
  if (!loadModules()) {
    UI.setPhase('error', 'Discord modules are unavailable. Reload Discord and try again.');
    window.__zentyrStatus = { state: "error", version: CONFIG.VERSION, message: "Core modules missing" };
    return UI.log("Hooking rejected — Please relaunch or reload Discord", "err");
  }
  UI.setPhase('scanning', 'Looking for available quests.');
  window.__zentyrStatus = { state: "ready", version: CONFIG.VERSION };

  let cycle = 1;
  const getQ = () => {
    const quests = Mods.QuestStore.quests;
    if (!quests) return [];
    return (quests instanceof Map ? [...quests.values()] : Object.values(quests)).filter(Boolean);
  };

  while (CONFIG.RUNNING) {
    UI.log(`-- Processing Cycle ${cycle} --`, "info");

    let quests = getQ();

    // ── Auto Enroll Active Quests ──
    const toEnroll = quests.filter(q =>
      !q.userStatus?.completedAt &&
      !q.userStatus?.enrolledAt &&
      isQuestLive(q) &&
      !Backoff.blocked(`enroll:${q.id}`)
    );
    if (toEnroll.length) {
      UI.log(`[ENROLL] Registering ${toEnroll.length} eligible quests...`, "warn");
      for (const q of toEnroll) {
        if (!CONFIG.RUNNING) break;
        try {
          await Traffic.send(`/quests/${q.id}/enroll`, { location: 1 });
          Backoff.clear(`enroll:${q.id}`);
          UI.log(`  [ENROLLED] ${questName(q)}`, "ok");
        } catch (error) {
          if (!CONFIG.RUNNING) break;
          const delay = Backoff.fail(`enroll:${q.id}`);
          UI.log(`  [ENROLL-FAILED] ${questName(q)} (${httpStatus(error) || error?.message || "error"}) — retry in ${fmt(Math.round(delay / 1000))}`, "dim");
        }
      }
      await sleep(2000);
      quests = getQ();
    }

    const now = Date.now();

    // ── Show Completed but Unclaimed Quests in UI ──
    const completedUnclaimed = quests.filter(q =>
      q.userStatus?.completedAt &&
      !q.userStatus?.claimedAt &&
      isQuestLive(q, now)
    );

    for (const q of completedUnclaimed) {
      if (UI.tasks.has(q.id)) continue;
      const cfg = q.config?.taskConfig ?? q.config?.taskConfigV2;
      const keys = cfg?.tasks ? Object.keys(cfg.tasks) : [];
      const taskKey = selectTaskKey(keys) || keys[0];
      const target = cfg?.tasks?.[taskKey]?.target ?? 1;
      UI.setTask(q.id, { name: questName(q), type: getTaskType(taskKey), cur: target, max: target, status: "done" });
    }

    // ── Filter remaining active quests ──
    const active = quests.filter(q =>
      !q.userStatus?.completedAt &&
      q.userStatus?.enrolledAt &&
      isQuestLive(q, now)
    );

    if (!active.length) {
      if (completedUnclaimed.length > 0) {
        await sleep(5000);
      } else {
        UI.setPhase('standby', 'Checking again in 30 seconds.');
        UI.log("[STANDBY] All quests processed. Monitoring for updates in 30s...", "dim");
        await sleep(30000);
      }
      cycle++;
      continue;
    }

    const videos = [], games = [];

    for (const q of active) {
      if (Backoff.blocked(q.id, now)) continue;
      const existing = UI.tasks.get(q.id);
      if (existing && ["run", "done"].includes(existing.status)) continue;

      const name = questName(q);
      const cfg = q.config?.taskConfig ?? q.config?.taskConfigV2;
      if (!cfg?.tasks) {
        UI.log(`Quest configuration is unavailable: ${name}`, "warn");
        Backoff.fail(q.id);
        continue;
      }
      const keys = Object.keys(cfg.tasks);
      let taskKey = selectTaskKey(keys);
      if (!taskKey) {
        const fallbackKey = keys[0];
        if (fallbackKey && resolveApplicationId(q, cfg, fallbackKey)) {
          taskKey = fallbackKey;
          UI.log(`Inferred GAME task key ${fallbackKey}: ${name}`, "warn");
        }
      }
      if (!taskKey) {
        UI.log(`Unknown quest blueprint: ${name} [${keys.join(", ")}]`, "warn");
        Backoff.fail(q.id);
        continue;
      }

      const target = cfg.tasks[taskKey]?.target;
      if (!Number.isFinite(target) || target <= 0) {
        UI.log(`Invalid quest target: ${name} [${taskKey}]`, "warn");
        Backoff.fail(q.id);
        continue;
      }
      const prog = q.userStatus?.progress?.[taskKey]?.value ?? q.userStatus?.streamProgressSeconds ?? 0;
      if (prog >= target) continue;

      const type = getTaskType(taskKey);
      const appId = resolveApplicationId(q, cfg, taskKey);
      if (["GAME", "STREAM"].includes(type) && !appId) {
        console.warn("[ZENTYR][QUEST_SCHEMA] Missing application metadata", {
          questId: q.id,
          name,
          taskKey,
          task: cfg.tasks?.[taskKey],
          config: q.config,
        });
        UI.log(`Missing applicationId: ${name} [${taskKey}] ? expand [ZENTYR][QUEST_SCHEMA]`, "err");
        UI.setTask(q.id, { name, type, cur: prog, max: target, status: "warn" });
        Backoff.fail(q.id);
        continue;
      }

      const t = { id: q.id, appId, name, target, type, taskKey };
      UI.setTask(q.id, { name, type, cur: prog, max: target, status: "queue" });

      const run = () => {
        switch (type) {
          case "VIDEO": return Quester.doVideo(q, t, q.userStatus);
          case "GAME": return Quester.doGame(q, t, q.userStatus);
          case "STREAM": return Quester.doStream(q, t, q.userStatus);
          case "ACTIVITY": return Quester.doActivity(q, t);
        }
      };

      // Every task ends as done or warn; warn tasks wait for a backoff window before the next attempt.
      const runner = async () => {
        try {
          await run();
        } catch (error) {
          UI.log(`Task failed: ${name}: ${error?.message || error}`, "err");
          UI.setTask(q.id, { name, type, cur: UI.tasks.get(q.id)?.cur ?? prog, max: target, status: "warn" });
        }
        if (!CONFIG.RUNNING) return;
        const status = UI.tasks.get(q.id)?.status;
        if (status === "warn" || status === "run" || status === "queue") {
          if (status !== "warn") UI.setTask(q.id, { ...UI.tasks.get(q.id), status: "warn" });
          const delay = Backoff.fail(q.id);
          UI.log(`[RETRY] ${name} will be retried in ${fmt(Math.round(delay / 1000))}`, "dim");
        } else {
          Backoff.clear(q.id);
        }
      };

      (type === "VIDEO" ? videos : games).push(runner);
    }

    if (videos.length + games.length > 0) {
      const activeCount = videos.length + games.length;
      UI.setPhase('running', `${activeCount} quest${activeCount === 1 ? ' is' : 's are'} in progress.`);
      UI.log(`[QUEUE] Mode: ${MODES[currentModeKey].label} · Dispatching ${videos.length} videos + ${games.length} games (Concurrency: G=${poolLimit("GAME", games.length)}, V=${poolLimit("VIDEO", videos.length)})`, "info");
      await Promise.all([
        runPool(games, () => poolLimit("GAME", games.length)),
        runPool(videos, () => poolLimit("VIDEO", videos.length)),
      ]);
      if (!CONFIG.RUNNING) break;
      UI.log(`Cycle ${cycle} complete - refreshing state...`, "ok");
      await sleep(3500);
    } else {
      // Everything left is waiting on a backoff window (or already running) — idle until the next retry.
      const wait = Math.max(5000, Math.min(30000, Backoff.nextRetryIn()));
      UI.setPhase('action', `Waiting on skipped quests · next retry in ${fmt(Math.round(wait / 1000))}.`);
      await sleep(wait);
    }
    cycle++;
  }

  UI.shutdown();
}

