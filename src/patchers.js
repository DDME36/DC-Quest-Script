// Temporarily overrides Discord store getters, and restores the originals when the last task ends.
import { Mods, EVT } from "./discord.js";

export const Patcher = {
  games: [], origGet: null, origPID: null, on: false,
  init(store) {
    if (!store) return;
    this.origGet = store.getRunningGames;
    this.origPID = store.getGameForPID;
  },
  patch() {
    if (!Mods.RunStore || this.on) return;
    Mods.RunStore.getRunningGames = () => [...this.origGet.call(Mods.RunStore), ...this.games];
    Mods.RunStore.getGameForPID = (pid) => this.games.find(g => g.pid === pid) || this.origPID.call(Mods.RunStore, pid);
    this.on = true;
  },
  unpatch() {
    if (!this.on) return;
    Mods.RunStore.getRunningGames = this.origGet;
    Mods.RunStore.getGameForPID = this.origPID;
    this.on = false;
  },
  add(g) {
    this.games.push(g);
    this.patch();
    Mods.Dispatcher.dispatch({ type: EVT.GAME, added: [g], removed: [], games: Mods.RunStore.getRunningGames() });
  },
  remove(g) {
    this.games = this.games.filter(x => x.pid !== g.pid);
    Mods.Dispatcher.dispatch({ type: EVT.GAME, added: [], removed: [g], games: Mods.RunStore.getRunningGames() });
    if (!this.games.length) this.unpatch();
  },
  clean() { this.games = []; this.unpatch(); },
};

// Stream tasks share one patch of StreamStore; the original is saved once and restored when the last stream ends.
export const StreamPatcher = {
  store: null, streams: [], orig: null, on: false,
  add(meta) {
    this.streams.push(meta);
    if (this.on || !this.store) return;
    this.orig = this.store.getStreamerActiveStreamMetadata;
    this.store.getStreamerActiveStreamMetadata = () => this.streams[this.streams.length - 1];
    this.on = true;
  },
  remove(meta) {
    this.streams = this.streams.filter((s) => s.pid !== meta.pid);
    if (!this.streams.length) this.unpatch();
  },
  unpatch() {
    if (!this.on) return;
    this.store.getStreamerActiveStreamMetadata = this.orig;
    this.orig = null;
    this.on = false;
  },
  clean() { this.streams = []; this.unpatch(); },
};
