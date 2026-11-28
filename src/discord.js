// Locates Discord's internal stores through the webpack module cache.
// Discord minifies export names and renames them between builds, so every store is found
// by the methods it exposes, with several known export names tried in order.
import { UI } from "./ui/panel.js";
import { Patcher, StreamPatcher } from "./patchers.js";
import { debug } from "./util.js";

export const EVT = { HB: "QUESTS_SEND_HEARTBEAT_SUCCESS", GAME: "RUNNING_GAMES_CHANGE", RPC: "LOCAL_ACTIVITY_UPDATE" };
/** Discord internals found by loadModules(). Mutated in place so every importer sees the same object. */
export const Mods = {};

export function loadModules() {
  try {
    const wp = webpackChunkdiscord_app.push([[Symbol()], {}, (r) => r]);
    webpackChunkdiscord_app.pop();

    // Collect module exports once; every lookup below scans this array instead of wp.c.
    const allExports = Object.values(wp.c).map((m) => m?.exports).filter(Boolean);
    const find = (fn) => allExports.find((e) => { try { return fn(e); } catch { return false; } }); // getters on exotic exports may throw
    const pick = (fns) => { for (const f of fns) { try { const r = f(); if (r) return r; } catch (e) { debug("loadModules.pick", e); } } return null; };

    Object.assign(Mods, {
      StreamStore: pick([
        () => find(e => e?.A?.__proto__?.getStreamerActiveStreamMetadata)?.A,
        () => find(e => e?.Z?.__proto__?.getStreamerActiveStreamMetadata)?.Z,
        () => find(e => e?.default?.__proto__?.getStreamerActiveStreamMetadata)?.default,
      ]),
      RunStore: pick([
        () => find(e => e?.Ay?.getRunningGames)?.Ay,
        () => find(e => e?.ZP?.getRunningGames)?.ZP,
        () => find(e => e?.default?.getRunningGames)?.default,
      ]),
      QuestStore: pick([
        () => find(e => e?.A?.__proto__?.getQuest)?.A,
        () => find(e => e?.Z?.__proto__?.getQuest)?.Z,
        () => find(e => e?.default?.__proto__?.getQuest)?.default,
      ]),
      ChanStore: pick([
        () => find(e => e?.A?.__proto__?.getAllThreadsForParent)?.A,
        () => find(e => e?.Z?.__proto__?.getAllThreadsForParent)?.Z,
        () => find(e => e?.default?.__proto__?.getAllThreadsForParent)?.default,
      ]),
      GuildChanStore: pick([
        () => find(e => e?.Ay?.getSFWDefaultChannel)?.Ay,
        () => find(e => e?.ZP?.getSFWDefaultChannel)?.ZP,
        () => find(e => e?.default?.getSFWDefaultChannel)?.default,
      ]),
      VoiceStateStore: pick([
        () => find(e => e?.A?.getVoiceStateForUser || e?.A?.getVoiceStatesForUser)?.A,
        () => find(e => e?.Z?.getVoiceStateForUser || e?.Z?.getVoiceStatesForUser)?.Z,
        () => find(e => e?.default?.getVoiceStateForUser || e?.default?.getVoiceStatesForUser)?.default,
      ]),
      UserStore: pick([
        () => find(e => e?.A?.getCurrentUser)?.A,
        () => find(e => e?.Z?.getCurrentUser)?.Z,
        () => find(e => e?.default?.getCurrentUser)?.default,
        () => find(e => e?.A?.__proto__?.getCurrentUser)?.A,
        () => find(e => e?.Z?.__proto__?.getCurrentUser)?.Z,
        () => find(e => e?.default?.__proto__?.getCurrentUser)?.default,
      ]),
      Dispatcher: pick([
        () => find(e => e?.h?.__proto__?.flushWaitQueue)?.h,
        () => find(e => e?.Z?.__proto__?.flushWaitQueue)?.Z,
        () => find(e => e?.default?.__proto__?.flushWaitQueue)?.default,
      ]),
      API: pick([
        () => find(e => e?.Bo?.get)?.Bo,
        () => find(e => e?.tn?.get)?.tn,
        () => find(e => e?.default?.get && e?.default?.post)?.default,
        () => {
          const mod = find(e => Object.keys(e || {}).some(k => e[k]?.get && e[k]?.post && e[k]?.patch));
          if (mod) { const k = Object.keys(mod).find(k => mod[k]?.get && mod[k]?.post); return mod[k]; }
        },
      ]),
    });

    const status = Object.entries(Mods).map(([k, v]) => `${k}:${v ? "OK" : "NO"}`).join(" ");
    UI.log(`Modules ${status}`, Mods.QuestStore && Mods.API ? "ok" : "err");

    if (!Mods.QuestStore || !Mods.API || !Mods.Dispatcher) throw new Error("Core modules missing");
    Patcher.init(Mods.RunStore);
    StreamPatcher.store = Mods.StreamStore;
    return true;
  } catch (e) {
    UI.log(`Module load failed: ${e?.message || e}`, "err");
    return false;
  }
}
