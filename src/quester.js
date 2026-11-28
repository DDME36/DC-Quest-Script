// Runs one quest task of each type (video, desktop game/stream, voice activity).
import { CONFIG } from "./config.js";
import { Mods, EVT } from "./discord.js";
import { Traffic } from "./traffic.js";
import { Patcher, StreamPatcher } from "./patchers.js";
import { UI } from "./ui/panel.js";
import { _activeCleanups, isApp, sleep, rnd, fmt, httpStatus, isRejectedStatus, debug } from "./util.js";

export const Quester = {
  clean(n) { return String(n || "DiscordQuest").replace(/[^a-zA-Z0-9 ]/g, "").trim().replace(/\s+/g, " "); },

  async getAppInfo(id, name) {
    try {
      const r = await Mods.API.get({ url: `/applications/public?application_ids=${id}` });
      const a = r.body[0];
      const exe = a?.executables?.find(x => x.os === "win32")?.name?.replace(">", "") || `${this.clean(name).replace(/\s+/g, "")}.exe`;
      const cn = this.clean(a?.name || name);
      return { name: a?.name || name, icon: a?.icon, exe, cmd: `C:\\Program Files\\${cn}\\${exe}`, path: `c:/program files/${cn.toLowerCase()}/${exe}`, id };
    } catch (e) {
      debug("getAppInfo", e);
      const cn = this.clean(name);
      const exe = `${cn.replace(/\s+/g, "")}.exe`;
      return { name, exe, cmd: `C:\\Program Files\\${cn}\\${exe}`, path: `c:/program files/${cn.toLowerCase()}/${exe}`, id };
    }
  },

  // ── VIDEO SPOOFING ──
  async doVideo(quest, task, userStatus) {
    let cur = userStatus.progress?.[task.taskKey]?.value ?? 0;
    const t0 = new Date(userStatus.enrolledAt).getTime();
    UI.setTask(quest.id, { name: task.name, type: "VIDEO", cur, max: task.target, status: "run" });

    const started = Date.now();
    let done = false;
    let failures = 0;

    while (cur < task.target && CONFIG.RUNNING) {
      const maxOk = Math.floor((Date.now() - t0) / 1000) + CONFIG.VIDEO_MAX_FUTURE;
      const speed = CONFIG.VIDEO_SPEED + rnd(-1, 2);
      const next = cur + speed;

      if (maxOk - cur >= speed) {
        try {
          const r = await Traffic.send(`/quests/${quest.id}/video-progress`, {
            timestamp: Math.min(task.target, next + (Math.random() * 3 - 1.5)),
          });
          done = r?.body?.completed_at != null;
          cur = Math.min(task.target, next);
          failures = 0;
          if (done) break;
        } catch (error) {
          if (!CONFIG.RUNNING) return;
          const status = httpStatus(error);
          // Traffic already retried transient errors; a 4xx or repeated failures mean this quest cannot progress.
          if (isRejectedStatus(status) || ++failures >= CONFIG.MAX_TASK_FAILURES) {
            UI.setTask(quest.id, { name: task.name, type: "VIDEO", cur, max: task.target, status: "warn" });
            UI.log(`Video progress rejected (${status || error?.message || "error"}): ${task.name}`, "err");
            return;
          }
        }
      }

      if (next >= task.target) break;
      UI.setTask(quest.id, { name: task.name, type: "VIDEO", cur, max: task.target, status: "run" });
      if (Date.now() - started > CONFIG.MAX_TASK_TIME) { UI.log(`[TIMEOUT] Video limit exceeded: ${task.name}`, "err"); break; }
      await sleep(1000 + rnd(200, 800));
    }

    if (!done && CONFIG.RUNNING) {
      try {
        const result = await Traffic.send(`/quests/${quest.id}/video-progress`, { timestamp: task.target });
        done = result?.body?.completed_at != null || result?.body?.completedAt != null;
      } catch (error) {
        UI.log(`Video completion could not be confirmed: ${error?.message || error}`, "warn");
      }
    }
    if (CONFIG.RUNNING && done) {
      this.complete(quest, task);
    } else if (CONFIG.RUNNING) {
      UI.setTask(quest.id, { name: task.name, type: "VIDEO", cur, max: task.target, status: "warn" });
      UI.log(`Video progress was sent but completion was not confirmed: ${task.name}`, "warn");
    }
  },

  // ── GAME SPOOFING ──
  async doGame(quest, task, userStatus) {
    if (!isApp) {
      UI.log(`[DESKTOP-ONLY] Task requires desktop client: ${task.name}`, "warn");
      UI.setTask(quest.id, { name: task.name, type: "GAME", cur: 0, max: task.target, status: "warn" });
      return;
    }
    return this.doDesktop(quest, task, "GAME", task.taskKey, userStatus);
  },

  // ── STREAM SPOOFING ──
  async doStream(quest, task, userStatus) {
    if (!isApp) {
      UI.log(`[DESKTOP-ONLY] Task requires desktop client: ${task.name}`, "warn");
      UI.setTask(quest.id, { name: task.name, type: "STREAM", cur: 0, max: task.target, status: "warn" });
      return;
    }
    return this.doDesktop(quest, task, "STREAM", task.taskKey, userStatus);
  },

  // ── DESKTOP SPOOF MANAGER ──
  async doDesktop(quest, task, type, key, userStatus) {
    if (!CONFIG.RUNNING) return;
    const streamReady = typeof Mods.StreamStore?.getStreamerActiveStreamMetadata === "function";
    const gameReady = typeof Mods.RunStore?.getRunningGames === "function" && typeof Mods.RunStore?.getGameForPID === "function";
    if ((type === "STREAM" && !streamReady) || (type !== "STREAM" && !gameReady)) {
      UI.log(`${type} modules are unavailable in this Discord build: ${task.name}`, "warn");
      UI.setTask(quest.id, { name: task.name, type, cur: 0, max: task.target, status: "warn" });
      return;
    }
    const app = await this.getAppInfo(task.appId, task.name);
    const pid = rnd(12000, 52000);

    const game = {
      id: app.id, name: app.name, icon: app.icon,
      pid, pidPath: [pid], processName: app.name,
      start: Date.now(), exeName: app.exe, exePath: app.path, cmdLine: app.cmd,
      executables: [{ os: "win32", name: app.exe, is_launcher: false }],
      windowHandle: 0, fullscreenType: 0, overlay: true, sandboxed: false,
      hidden: false, isLauncher: false,
    };

    let cleanup;
    if (type === "STREAM") {
      const meta = { id: app.id, pid, sourceName: app.name };
      StreamPatcher.add(meta);
      cleanup = () => StreamPatcher.remove(meta);
    } else {
      Patcher.add(game);
      cleanup = () => Patcher.remove(game);
    }

    const startProg = quest.config?.configVersion === 1
      ? (userStatus?.streamProgressSeconds ?? 0)
      : (userStatus?.progress?.[key]?.value ?? 0);
    UI.setTask(quest.id, { name: task.name, type, cur: startProg, max: task.target, status: "run" });
    UI.log(`[VIRTUAL-PID] Process mapped: ${app.name} [PID:${pid}]`, "dim");

    return new Promise((resolve) => {
      let lastProg = startProg;
      let lastChange = Date.now();
      let finished = false;

      const finish = (outcome, message) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        clearInterval(watchdog);
        cleanup();
        Mods.Dispatcher.unsubscribe(EVT.HB, onHB);
        _activeCleanups.delete(stop);
        if (outcome === "done") {
          this.complete(quest, task);
        } else if (outcome === "warn" && CONFIG.RUNNING) {
          UI.setTask(quest.id, { name: task.name, type, cur: lastProg, max: task.target, status: "warn" });
          UI.log(message, "err");
        }
        resolve();
      };
      const stop = () => finish("stopped");

      const timer = setTimeout(() => finish("warn", `[TIMEOUT] Process spoof timeout: ${task.name}`), CONFIG.MAX_TASK_TIME);

      // Heartbeats that stop arriving (or stop advancing) would otherwise hold a pool slot until MAX_TASK_TIME.
      const watchdog = setInterval(() => {
        if (!CONFIG.RUNNING) return finish("stopped");
        if (Date.now() - lastChange > CONFIG.STALL_TIMEOUT) {
          finish("warn", `[STALLED] No progress for ${fmt(Math.round(CONFIG.STALL_TIMEOUT / 1000))}: ${task.name}`);
        }
      }, 15000);

      const onHB = (d) => {
        if (!CONFIG.RUNNING) return finish("stopped");
        if (d?.questId !== quest.id) return;

        const prog = quest.config?.configVersion === 1
          ? (d.userStatus?.streamProgressSeconds ?? 0)
          : (d.userStatus?.progress?.[key]?.value ?? 0);

        if (prog !== lastProg) {
          lastProg = prog;
          lastChange = Date.now();
        }

        UI.setTask(quest.id, { name: task.name, type, cur: prog, max: task.target, status: "run" });
        if (prog >= task.target) finish("done");
      };

      _activeCleanups.add(stop);
      Mods.Dispatcher.subscribe(EVT.HB, onHB);
    });
  },

  // ── DISCORD ACTIVITY SPOOFING ──
  async doActivity(quest, task) {
    const currentUserId = Mods.UserStore?.getCurrentUser?.()?.id;
    const directVoiceState = currentUserId ? Mods.VoiceStateStore?.getVoiceStateForUser?.(currentUserId) : null;
    const voiceStates = currentUserId ? Mods.VoiceStateStore?.getVoiceStatesForUser?.(currentUserId) : null;
    const voiceState = directVoiceState ?? Object.values(voiceStates || {})[0];
    const chan = voiceState?.channelId ?? voiceState?.channel_id;
    
    if (!chan) {
      UI.setPhase('action', 'Join a voice channel to continue.');
      UI.setTask(quest.id, { name: task.name, type: "ACTIVITY", cur: 0, max: task.target, status: "warn" });
      return UI.log(`[VOICE-REQUIRED] Join an active voice channel to proceed: ${task.name}`, "err");
    }

    const sKey = `call:${chan}:${rnd(1000, 9999)}`;
    let cur = 0;
    UI.setTask(quest.id, { name: task.name, type: "ACTIVITY", cur, max: task.target, status: "run" });

    const t0 = Date.now();
    while (cur < task.target && CONFIG.RUNNING) {
      try {
        const r = await Traffic.send(`/quests/${quest.id}/heartbeat`, { stream_key: sKey, terminal: false });
        cur = r?.body?.progress?.[task.taskKey]?.value ?? cur + 20;
        UI.setTask(quest.id, { name: task.name, type: "ACTIVITY", cur, max: task.target, status: "run" });
        if (cur >= task.target) {
          await Traffic.send(`/quests/${quest.id}/heartbeat`, { stream_key: sKey, terminal: true });
          break;
        }
      } catch (error) {
        const status = Number(error?.status) || "unknown";
        const hint = status === 403 ? "Join a voice channel and confirm this quest is eligible for your account." : "Check the Discord quest status and try again.";
        UI.setTask(quest.id, { name: task.name, type: "ACTIVITY", cur, max: task.target, status: "warn" });
        UI.log(`Activity heartbeat rejected (${status}): ${hint}`, "err");
        return;
      }
      if (Date.now() - t0 > CONFIG.MAX_TASK_TIME) {
        UI.setTask(quest.id, { name: task.name, type: "ACTIVITY", cur, max: task.target, status: "warn" });
        UI.log(`[TIMEOUT] Activity limit exceeded: ${task.name}`, "err");
        return;
      }
      await sleep(20000 + rnd(-2000, 4000));
    }
    if (CONFIG.RUNNING && cur >= task.target) this.complete(quest, task);
  },

  complete(quest, task) {
    UI.setTask(quest.id, { name: task.name, type: task.type, cur: task.target, max: task.target, status: "done" });
    UI.log(`[COMPLETE] Quest completed: ${task.name} (Claim reward in Gift Inventory)`, "ok");
    try { if (Notification.permission === "granted") new Notification(`ZENTYR: Quest Finished!`, { body: task.name }); } catch (e) { debug("notification", e); }
  },

  // ── REWARD CLAIM PIPELINE (DISABLED) ──
  // Auto-claiming has been disabled. Quests can be claimed manually in Discord Settings -> Gift Inventory.
};
