// The floating ZENTYR widget: status header, mode switcher, quest cards and activity log.
import { CONFIG, MODES } from "../config.js";
import { Store, applyMode, currentModeKey } from "../modes.js";
import { Traffic } from "../traffic.js";
import { Patcher, StreamPatcher } from "../patchers.js";
import { _activeCleanups, isApp, escapeHtml, debug } from "../util.js";
import { deriveSummary, getPhaseView, getTaskView } from "./views.js";
import { buildStyles } from "./styles.js";
import { I } from "./icons.js";

// Injected at build time from assets/brand-logo.png (see scripts/build.mjs).
const BRAND_LOGO = __ZENTYR_BRAND_LOGO__;

const DEFAULT_POS = { top: "24px", right: "24px", left: "auto" };
const CSS_LENGTH = /^(auto|-?\d+(\.\d+)?px)$/;

/** Saved widget position, or the default when it is missing or not a plain px/auto value. */
export function loadPosition(saved) {
  if (!saved || typeof saved !== "object") return { ...DEFAULT_POS };
  const ok = ["top", "left", "right"].every((k) => CSS_LENGTH.test(String(saved[k] ?? "")));
  return ok ? { top: saved.top, left: saved.left, right: saved.right } : { ...DEFAULT_POS };
}

export const UI = {
  el: null,
  tasks: new Map(),
  collapsed: false,
  currentPhase: "connecting",
  unreadActivity: 0,
  confirmingStop: false,
  stopTimer: null,
  themeObserver: null,

  init() {
    document.getElementById("zentyr-root")?.remove();
    document.getElementById("zentyr-style")?.remove();
    const pos = loadPosition(Store.get("pos"));

    const css = document.createElement("style");
    css.id = "zentyr-style";
    css.textContent = buildStyles(pos);
    document.head.appendChild(css);

    this.el = document.createElement("section");
    this.el.id = "zentyr-root";
    this.el.setAttribute("data-phase", "connecting");
    const envTag = isApp ? "APP" : "WEB";

    this.el.innerHTML = `
      <header id="zentyr-head">
        <div class="zentyr-brand">
          <img class="zentyr-logo" src="${BRAND_LOGO}" alt="">
          <span><strong>ZENTYR</strong><small>${CONFIG.VERSION} · ${envTag}</small></span>
        </div>
        <div class="zentyr-controls">
          <button id="zentyr-activity-toggle" aria-expanded="false" aria-controls="zentyr-activity">Activity</button>
          <button id="zentyr-min" aria-label="Minimize ZENTYR">−</button>
          <button id="zentyr-stop" aria-label="Stop ZENTYR">Stop</button>
        </div>
      </header>
      <section id="zentyr-status" aria-live="polite">
        <span class="zentyr-state-orb"></span>
        <span>
          <strong id="zentyr-status-label">Connecting to Discord</strong>
          <small id="zentyr-status-message">Preparing the ZENTYR engine.</small>
        </span>
      </section>
      <nav id="zentyr-mode-bar" aria-label="Engine mode">
        <button data-mode="SAFE" class="zentyr-seg-btn ${currentModeKey === 'SAFE' ? 'active mode-safe' : ''}">
          <span>SAFE</span><small>Maximum account safety</small>
        </button>
        <button data-mode="BALANCED" class="zentyr-seg-btn ${currentModeKey === 'BALANCED' ? 'active mode-balanced' : ''}">
          <span>BALANCED</span><small>Recommended</small>
        </button>
        <button data-mode="TURBO" class="zentyr-seg-btn ${currentModeKey === 'TURBO' ? 'active mode-turbo' : ''}">
          <span>TURBO</span><small>Maximum speed</small>
        </button>
      </nav>
      <section id="zentyr-summary">
        <span><strong data-summary="active">0</strong>Active</span>
        <span><strong data-summary="queued">0</strong>Queued</span>
        <span><strong data-summary="completed">0</strong>Completed</span>
      </section>
      <main id="zentyr-body"><div class="zentyr-empty">Looking for available quests.</div></main>
      <section id="zentyr-activity" hidden>
        <header>Activity</header>
        <div id="zentyr-log"></div>
      </section>
      <button id="zentyr-compact" hidden aria-label="Restore ZENTYR">
        <img src="${BRAND_LOGO}" alt="">
        <span id="zentyr-compact-label">Connecting</span>
        <strong id="zentyr-compact-count">0</strong>
      </button>
    `;
    document.body.appendChild(this.el);
    this.keepOnScreen();

    // ── Drag & Drop with Viewport Clamping ──
    const head = document.getElementById("zentyr-head");
    const compactBtn = document.getElementById("zentyr-compact");
    let drag = false, sx, sy, ix, iy, dragMoved = false;

    const startHeadDrag = (e) => {
      if (e.target.closest("button, a, input, [role='button']")) return;
      drag = true;
      dragMoved = false;
      sx = e.clientX;
      sy = e.clientY;
      const r = this.el.getBoundingClientRect();
      ix = r.left;
      iy = r.top;
      this.el.style.right = "auto";
      e.preventDefault();
    };

    const startCompactDrag = (e) => {
      if (e.button !== 0) return;
      drag = true;
      dragMoved = false;
      sx = e.clientX;
      sy = e.clientY;
      const r = this.el.getBoundingClientRect();
      ix = r.left;
      iy = r.top;
      this.el.style.right = "auto";
    };

    if (head) head.addEventListener("mousedown", startHeadDrag);
    if (compactBtn) compactBtn.addEventListener("mousedown", startCompactDrag);

    const onMouseMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;
      const rect = this.el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(window.innerWidth - rect.width, ix + dx));
      const ny = Math.max(0, Math.min(window.innerHeight - rect.height, iy + dy));
      this.el.style.left = `${nx}px`;
      this.el.style.top = `${ny}px`;
    };

    const onMouseUp = () => {
      if (drag) {
        drag = false;
        const rect = this.el.getBoundingClientRect();
        const clampedX = Math.max(0, Math.min(window.innerWidth - rect.width, rect.left));
        const clampedY = Math.max(0, Math.min(window.innerHeight - rect.height, rect.top));
        this.el.style.left = `${clampedX}px`;
        this.el.style.top = `${clampedY}px`;
        this.el.style.right = "auto";
        Store.set("pos", { top: `${clampedY}px`, left: `${clampedX}px`, right: "auto" });
      }
    };

    document.getElementById("zentyr-min")?.addEventListener("click", () => this.toggleCollapse());
    document.getElementById("zentyr-compact")?.addEventListener("click", (e) => {
      if (dragMoved) {
        e.preventDefault();
        e.stopPropagation();
        dragMoved = false;
        return;
      }
      this.toggleCollapse(false);
    });
    document.getElementById("zentyr-stop")?.addEventListener("click", () => this.requestShutdown());
    document.getElementById("zentyr-activity-toggle")?.addEventListener("click", () => this.toggleActivity());

    const modeButtons = document.querySelectorAll(".zentyr-seg-btn");
    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetMode = btn.getAttribute("data-mode");
        if (!MODES[targetMode] || targetMode === currentModeKey) return;
        applyMode(targetMode);
        modeButtons.forEach((b) => {
          b.classList.remove("active", "mode-safe", "mode-balanced", "mode-turbo");
        });
        btn.classList.add("active", MODES[targetMode].badgeClass);
        UI.log(`[MODE] Switched to ${MODES[targetMode].label}: ${MODES[targetMode].desc}`, targetMode === "TURBO" ? "warn" : "ok");
        const view = getPhaseView(UI.currentPhase || "scanning", `Mode: ${MODES[targetMode].label} active.`, deriveSummary(UI.tasks));
        const msg = document.getElementById("zentyr-status-message");
        if (msg) msg.textContent = view.message;
      });
    });

    const onKeyDown = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;
      if (e.key === ">" || (e.shiftKey && e.key === ".")) {
        this.el.style.display = this.el.style.display === "none" ? "flex" : "none";
      }
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("keydown", onKeyDown);
    const onResize = () => this.keepOnScreen();
    window.addEventListener("resize", onResize);
    const removeDocumentHandlers = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      _activeCleanups.delete(removeDocumentHandlers);
    };
    _activeCleanups.add(removeDocumentHandlers);

    // ── Dynamic Theme Switching Observer ──
    this.themeObserver = new MutationObserver(() => this.syncTheme());
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    this.themeObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    this.syncTheme();

    // Restore the collapsed / activity-panel state from the previous session.
    if (Store.get("compact")) this.toggleCollapse(true);
    if (Store.get("activity_open")) this.toggleActivity(true);
  },

  syncTheme() {
    const isLight = document.body.classList.contains("theme-light") || document.documentElement.classList.contains("theme-light");
    const root = document.getElementById("zentyr-root");
    if (!root) return;

    const theme = isLight ? CONFIG.THEMES.light : CONFIG.THEMES.dark;
    root.style.setProperty("--zentyr-bg", theme.bg);
    root.style.setProperty("--zentyr-card-bg", theme.cardBg);
    root.style.setProperty("--zentyr-card-border", theme.cardBorder);
    root.style.setProperty("--zentyr-text-primary", theme.textPrimary);
    root.style.setProperty("--zentyr-text-secondary", theme.textSecondary);
    root.style.setProperty("--zentyr-log-bg", theme.logBg);
    root.style.setProperty("--zentyr-log-text", theme.logText);
    root.style.setProperty("--zentyr-glow", theme.glow);
  },

  setPhase(phase, detail = "") {
    this.currentPhase = phase;
    const summary = deriveSummary(this.tasks);
    const view = getPhaseView(phase, detail, summary);
    const root = document.getElementById("zentyr-root");
    if (root) root.setAttribute("data-phase", phase);
    const label = document.getElementById("zentyr-status-label");
    if (label) label.textContent = view.label;
    const msg = document.getElementById("zentyr-status-message");
    if (msg) msg.textContent = view.message;
    const compLabel = document.getElementById("zentyr-compact-label");
    if (compLabel) compLabel.textContent = view.label;
    window.__zentyrStatus = { state: phase, label: view.label, message: view.message, version: CONFIG.VERSION };
  },

  updateSummary() {
    const summary = deriveSummary(this.tasks);
    const elActive = document.querySelector('[data-summary="active"]');
    if (elActive) elActive.textContent = String(summary.active);
    const elQueued = document.querySelector('[data-summary="queued"]');
    if (elQueued) elQueued.textContent = String(summary.queued);
    const elCompleted = document.querySelector('[data-summary="completed"]');
    if (elCompleted) elCompleted.textContent = String(summary.completed);
    const elCompCount = document.getElementById("zentyr-compact-count");
    if (elCompCount) elCompCount.textContent = String(summary.active);
  },

  toggleActivity(force) {
    const act = document.getElementById("zentyr-activity");
    const btn = document.getElementById("zentyr-activity-toggle");
    if (!act || !btn) return;
    const open = typeof force === "boolean" ? force : act.hidden;
    act.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.classList.toggle("is-active", open);
    Store.set("activity_open", open);
    if (open) {
      this.unreadActivity = 0;
      this.updateActivityBadge();
      const log = document.getElementById("zentyr-log");
      if (log) log.scrollTop = log.scrollHeight;
    }
  },

  updateActivityBadge() {
    const btn = document.getElementById("zentyr-activity-toggle");
    if (!btn) return;
    const act = document.getElementById("zentyr-activity");
    if (act && !act.hidden) {
      btn.textContent = "Activity";
    } else if (this.unreadActivity > 0) {
      btn.textContent = `Activity (${this.unreadActivity})`;
    } else {
      btn.textContent = "Activity";
    }
  },

  toggleCollapse(force) {
    const root = document.getElementById("zentyr-root");
    const compactBtn = document.getElementById("zentyr-compact");
    if (!root || !compactBtn) return;
    this.collapsed = typeof force === "boolean" ? force : !this.collapsed;
    root.classList.toggle("is-compact", this.collapsed);
    compactBtn.hidden = !this.collapsed;
    Store.set("compact", this.collapsed);
  },

  requestShutdown() {
    const btn = document.getElementById("zentyr-stop");
    if (this.confirmingStop) {
      if (this.stopTimer) clearTimeout(this.stopTimer);
      this.confirmingStop = false;
      if (btn) {
        btn.textContent = "Stopping...";
        btn.disabled = true;
      }
      this.shutdown();
    } else {
      this.confirmingStop = true;
      if (btn) {
        btn.textContent = "Confirm stop";
        btn.classList.add("is-confirming");
      }
      this.stopTimer = setTimeout(() => {
        this.confirmingStop = false;
        const b = document.getElementById("zentyr-stop");
        if (b) {
          b.textContent = "Stop";
          b.classList.remove("is-confirming");
        }
      }, 3000);
    }
  },

  shutdown() {
    if (!CONFIG.RUNNING) return;
    CONFIG.RUNNING = false;
    window.__zentyrStatus = { state: "stopped", version: CONFIG.VERSION };
    this.log("Shutting down engine...", "warn");
    Traffic.stop(new Error("ZENTYR engine stopped by user"));
    _activeCleanups.forEach(fn => { try { fn(); } catch (e) { debug("shutdown.cleanup", e); } });
    _activeCleanups.clear();
    if (this.themeObserver) {
      try { this.themeObserver.disconnect(); } catch (e) { debug("shutdown.themeObserver", e); }
    }
    Patcher.clean();
    StreamPatcher.clean();
    setTimeout(() => {
      this.el?.remove(); 
      document.getElementById("zentyr-style")?.remove(); 
      window.__zentyrLock = false; 
    }, 800);
  },

  setTask(id, data) {
    this.tasks.set(id, data);
    this.updateSummary();
    this.scheduleRender();
  },

  removeTask(id) {
    const t = this.tasks.get(id);
    if (t) { 
      t._removing = true; 
      this.render(); 
      setTimeout(() => { 
        this.tasks.delete(id); 
        this.updateSummary();
        this.render(); 
      }, 400); 
    }
  },

  log(msg, type = "info") {
    const colors = { info: "#a78bfa", ok: "#34d399", warn: "#fbbf24", err: "#f87171", dim: "#475569" };
    console.log(`%c[ZENTYR] %c${msg}`, `color:#a78bfa;font-weight:bold`, `color:${colors[type] || colors.info}`);

    const act = document.getElementById("zentyr-activity");
    if (act && act.hidden && (type === "warn" || type === "err")) {
      this.unreadActivity = (this.unreadActivity || 0) + 1;
      this.updateActivityBadge();
    }

    const box = document.getElementById("zentyr-log");
    if (!box) return;
    const el = document.createElement("div");
    el.className = `p-log p-l-${type}`;
    const timestamp = document.createElement("span");
    timestamp.className = "p-ts";
    timestamp.textContent = new Date().toLocaleTimeString().split(" ")[0];
    const message = document.createElement("span");
    message.textContent = String(msg);
    el.append(timestamp, message);
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    while (box.children.length > 50) box.firstChild.remove();
  },

  // Heartbeats can update several cards per second; coalesce them into one render per frame.
  scheduleRender() {
    if (this._renderQueued) return;
    this._renderQueued = true;
    const run = () => { this._renderQueued = false; this.render(); };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 16);
  },

  // A position saved on a bigger monitor can leave the widget off-screen; snap it back if so.
  keepOnScreen() {
    if (!this.el?.getBoundingClientRect) return;
    const r = this.el.getBoundingClientRect();
    const offscreen = r.left < 0 || r.top < 0 || r.left > window.innerWidth - 40 || r.top > window.innerHeight - 40;
    if (!offscreen) return;
    this.el.style.top = DEFAULT_POS.top;
    this.el.style.left = DEFAULT_POS.left;
    this.el.style.right = DEFAULT_POS.right;
    Store.set("pos", DEFAULT_POS);
  },

  render() {
    const body = document.getElementById("zentyr-body");
    if (!body) return;
    if (!this.tasks.size) {
      body.innerHTML = '<div class="zentyr-empty">Looking for available quests.</div>';
      return;
    }

    let cardsHtml = "";
    const sorted = [...this.tasks.entries()].sort((a, b) => {
      const order = (t) => 
        ["claimed", "claimed_no_code"].includes(t.status) ? 4 
        : t.status === "done" ? 3 
        : t.status === "warn" || t.status === "claim_failed" ? 2 
        : t.status === "queue" ? 1 : 0;
      return order(a[1]) - order(b[1]);
    });

    for (const [id, t] of sorted) {
      const view = getTaskView(t);
      let icon = I.BOLT;

      if (view.statusClass === "is-completed") icon = I.CHECK;
      else if (view.statusClass === "is-action" || view.statusClass === "is-failed" || view.statusClass === "is-warning") icon = I.WARN;
      else if (t.status === "queue") icon = I.CLOCK;
      else {
        if (t.type === "VIDEO") icon = I.PLAY;
        else if (t.type === "GAME") icon = I.GAME;
        else if (t.type === "STREAM") icon = I.STREAM;
        else if (t.type === "ACTIVITY") icon = I.ACTIVITY;
      }

      const safeName = escapeHtml(t.name || id);
      const safeType = escapeHtml(t.type || "TASK");
      const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, "");

      let extraHtml = "";
      if (t.status === "claimed" && t.code) {
        const safeCode = escapeHtml(t.code);
        extraHtml = `
          <div class="zentyr-reward-row">
            <input type="text" readonly value="${safeCode}" class="zentyr-code-input" aria-label="Reward code">
            <button class="zentyr-copy-btn" data-zentyr-copy aria-live="polite">COPY</button>
          </div>`;
      } else if (t.status === "claimed_no_code") {
        extraHtml = '<div class="zentyr-claimed-note">Reward saved to Discord Gift Inventory.</div>';
      } else if (t.status === "captcha") {
        extraHtml = `
          <div class="zentyr-captcha-box">
            <span class="zentyr-captcha-label">Verification required. Please solve the CAPTCHA to continue:</span>
            <div id="zentyr-captcha-${safeId}" class="zentyr-captcha-slot"></div>
          </div>`;
      } else if (t.status === "claim_failed") {
        extraHtml = `
          <div class="zentyr-failed-box">
            <span class="zentyr-failed-text">Unable to claim reward: ${escapeHtml(t.errMsg || "Unknown error")}</span>
            <button class="zentyr-open-claim-btn" data-zentyr-open-claim>Open Quests</button>
          </div>`;
      }

      cardsHtml += `
        <div class="zentyr-card ${view.statusClass} ${t._removing ? 's-rm' : ''}">
          <div class="zentyr-card-head">
            <div class="zentyr-card-icon">${icon}</div>
            <div class="zentyr-card-info">
              <div class="zentyr-card-title-row">
                <div class="zentyr-card-name" title="${safeName}">${safeName}</div>
                <span class="zentyr-card-badge ${view.statusClass}">${view.statusLabel}</span>
              </div>
              <div class="zentyr-card-sub-row">
                <span class="zentyr-card-type">${safeType}</span>
                <span class="zentyr-card-pct">${view.percent}%${view.eta ? ` · ${view.eta}` : ''}</span>
              </div>
              <div class="zentyr-progress-track" role="progressbar" aria-valuenow="${view.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="${safeName} progress">
                <div class="zentyr-progress-fill" data-percent="${view.percent}"></div>
              </div>
            </div>
          </div>
          ${extraHtml}
        </div>`;
    }
    body.innerHTML = cardsHtml;

    body.querySelectorAll(".zentyr-progress-fill").forEach((el) => {
      const pct = el.getAttribute("data-percent") || "0";
      el.style.setProperty("width", `${pct}%`);
    });
    body.querySelectorAll(".zentyr-code-input").forEach((inp) => {
      inp.addEventListener("click", () => inp.select());
    });
    body.querySelectorAll("[data-zentyr-copy]").forEach((button) => {
      button.addEventListener("click", () => this.copyText(button));
    });
    body.querySelectorAll("[data-zentyr-open-claim]").forEach((button) => {
      button.addEventListener("click", () => {
        window.open("https://discord.com/blog/discord-quests-guide", "_blank", "noopener,noreferrer");
      });
    });
  },

  async copyText(button) {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "...";
    try {
      const input = button.parentElement?.querySelector("input");
      if (!input || !navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(input.value);
      button.textContent = "COPIED";
      button.title = "Copied to clipboard";
    } catch {
      button.textContent = "COPY";
      button.title = "Copy failed. Select the text and copy manually.";
      this.log("Unable to copy to clipboard. Please copy manually.", "warn");
    } finally {
      setTimeout(() => {
        button.textContent = "COPY";
        button.disabled = false;
      }, 1600);
    }
  }
};
