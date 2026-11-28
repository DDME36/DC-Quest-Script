// Widget stylesheet. Everything is scoped to #zentyr-root so Discord's own UI is never affected.
import { CONFIG } from "../config.js";

export function buildStyles(pos) {
  const dark = CONFIG.THEMES.dark;
  return `
  @media (prefers-reduced-motion: reduce) {
    #zentyr-root, #zentyr-root *, #zentyr-root *::before, #zentyr-root *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }

  :root {
    --zentyr-bg: ${dark.bg};
    --zentyr-card-bg: ${dark.cardBg};
    --zentyr-card-border: ${dark.cardBorder};
    --zentyr-text-primary: ${dark.textPrimary};
    --zentyr-text-secondary: ${dark.textSecondary};
    --zentyr-log-bg: ${dark.logBg};
    --zentyr-log-text: ${dark.logText};
    --zentyr-glow: ${dark.glow};
    --zentyr-brand: #5865F2;
    --zentyr-lavender: #A78BFA;
    --zentyr-ok: #34D399;
    --zentyr-warn: #FBBF24;
    --zentyr-err: #F87171;
  }

  @keyframes zentyrPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
  @keyframes zentyrFadeIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }

  #zentyr-root {
    position: fixed;
    top: ${pos.top};
    left: ${pos.left};
    right: ${pos.right};
    width: 375px;
    max-width: calc(100vw - 24px);
    background: var(--zentyr-bg);
    color: var(--zentyr-text-primary);
    border-radius: 18px;
    font-family: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;
    font-size: 12px;
    line-height: 1.4;
    z-index: 99999;
    border: 1px solid var(--zentyr-card-border);
    box-shadow: 0 24px 48px rgba(0,0,0,0.45), 0 8px 16px rgba(0,0,0,0.25);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    backdrop-filter: blur(20px) saturate(160%);
    transition: background 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
    user-select: none;
  }

  #zentyr-root.is-compact {
    width: auto;
    max-width: 320px;
    background: transparent;
    border: none;
    box-shadow: none;
    backdrop-filter: none;
    overflow: visible;
  }
  #zentyr-root.is-compact > :not(#zentyr-compact) {
    display: none !important;
  }

  #zentyr-compact {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 9999px;
    background: var(--zentyr-bg);
    border: 1px solid var(--zentyr-card-border);
    color: var(--zentyr-text-primary);
    box-shadow: 0 8px 24px rgba(0,0,0,0.35);
    cursor: grab;
    user-select: none;
    font-family: inherit;
    transition: border-color 0.2s ease, background 0.2s ease;
  }
  #zentyr-compact:hover {
    border-color: rgba(167,139,250,0.4);
  }
  #zentyr-compact:active {
    cursor: grabbing;
  }
  #zentyr-compact[hidden] {
    display: none !important;
  }
  #zentyr-compact img {
    width: 20px;
    height: 20px;
    border-radius: 5px;
    object-fit: contain;
  }
  #zentyr-compact-label {
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
  }
  #zentyr-compact-count {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 7px;
    border-radius: 9999px;
    background: #5865F2;
    color: #ffffff;
  }

  #zentyr-head {
    padding: 12px 16px;
    background: rgba(0,0,0,0.18);
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--zentyr-card-border);
    cursor: grab;
  }
  #zentyr-head:active { cursor: grabbing; }

  .zentyr-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .zentyr-logo {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    object-fit: contain;
  }
  .zentyr-brand span {
    display: flex;
    flex-direction: column;
  }
  .zentyr-brand strong {
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 1px;
    color: var(--zentyr-text-primary);
  }
  .zentyr-brand small {
    font-size: 9.5px;
    font-weight: 600;
    color: var(--zentyr-text-secondary);
    letter-spacing: 0.5px;
  }

  .zentyr-controls {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .zentyr-controls button {
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    background: rgba(255,255,255,0.05);
    border: 1px solid rgba(255,255,255,0.08);
    color: var(--zentyr-text-secondary);
    padding: 4px 10px;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .zentyr-controls button:hover {
    background: rgba(255,255,255,0.1);
    color: var(--zentyr-text-primary);
  }
  .zentyr-controls button:focus-visible {
    outline: 2px solid #5865F2;
    outline-offset: 1px;
  }
  #zentyr-activity-toggle.is-active {
    background: rgba(88,101,242,0.18);
    border-color: rgba(88,101,242,0.35);
    color: #A78BFA;
  }
  #zentyr-stop {
    color: var(--zentyr-err);
    background: rgba(248,113,113,0.08);
    border-color: rgba(248,113,113,0.18);
  }
  #zentyr-stop:hover {
    background: rgba(248,113,113,0.18);
    border-color: rgba(248,113,113,0.35);
  }
  #zentyr-stop.is-confirming {
    background: rgba(248,113,113,0.3);
    border-color: rgba(248,113,113,0.6);
    color: #ffffff;
    animation: zentyrPulse 1s infinite;
  }

  #zentyr-status {
    padding: 10px 16px;
    background: rgba(0,0,0,0.14);
    border-bottom: 1px solid var(--zentyr-card-border);
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .zentyr-state-orb {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
    background: #5865F2;
    box-shadow: 0 0 8px rgba(88,101,242,0.6);
    transition: background 0.3s ease, box-shadow 0.3s ease;
  }
  [data-phase="connecting"] .zentyr-state-orb { background: #5865F2; box-shadow: 0 0 8px rgba(88,101,242,0.6); }
  [data-phase="loading"] .zentyr-state-orb { background: #A78BFA; box-shadow: 0 0 8px rgba(167,139,250,0.6); }
  [data-phase="scanning"] .zentyr-state-orb { background: #38BDF8; box-shadow: 0 0 8px rgba(56,189,248,0.6); }
  [data-phase="running"] .zentyr-state-orb { background: #34D399; box-shadow: 0 0 8px rgba(52,211,153,0.6); animation: zentyrPulse 1.8s infinite; }
  [data-phase="standby"] .zentyr-state-orb { background: #94A3B8; box-shadow: none; }
  [data-phase="action"] .zentyr-state-orb { background: #FBBF24; box-shadow: 0 0 8px rgba(251,191,36,0.6); animation: zentyrPulse 1.2s infinite; }
  [data-phase="error"] .zentyr-state-orb { background: #F87171; box-shadow: 0 0 8px rgba(248,113,113,0.6); }

  #zentyr-status span {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  #zentyr-status-label {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--zentyr-text-primary);
  }
  #zentyr-status-message {
    font-size: 11px;
    color: var(--zentyr-text-secondary);
    margin-top: 1px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  #zentyr-mode-bar {
    padding: 8px 14px;
    background: rgba(0,0,0,0.18);
    border-bottom: 1px solid var(--zentyr-card-border);
    display: flex;
    gap: 6px;
  }
  .zentyr-seg-btn {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 6px 4px;
    border-radius: 10px;
    font-family: inherit;
    color: var(--zentyr-text-secondary);
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(255,255,255,0.06);
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    outline: none;
  }
  .zentyr-seg-btn span {
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
  }
  .zentyr-seg-btn small {
    font-size: 8px;
    font-weight: 500;
    opacity: 0.7;
    margin-top: 2px;
    white-space: nowrap;
  }
  .zentyr-seg-btn:hover {
    background: rgba(255,255,255,0.08);
    color: var(--zentyr-text-primary);
  }
  .zentyr-seg-btn:focus-visible {
    outline: 2px solid #5865F2;
    outline-offset: 1px;
  }
  .zentyr-seg-btn.active.mode-safe {
    color: #34D399;
    background: rgba(52,211,153,0.12);
    border-color: rgba(52,211,153,0.35);
  }
  .zentyr-seg-btn.active.mode-balanced {
    color: #A78BFA;
    background: rgba(167,139,250,0.14);
    border-color: rgba(167,139,250,0.38);
  }
  .zentyr-seg-btn.active.mode-turbo {
    color: #F472B6;
    background: rgba(244,114,182,0.12);
    border-color: rgba(244,114,182,0.35);
  }

  #zentyr-summary {
    padding: 8px 16px;
    background: rgba(0,0,0,0.08);
    border-bottom: 1px solid var(--zentyr-card-border);
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    text-align: center;
  }
  #zentyr-summary span {
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 9.5px;
    font-weight: 600;
    color: var(--zentyr-text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  #zentyr-summary strong {
    font-size: 14px;
    font-weight: 800;
    color: var(--zentyr-text-primary);
    font-family: "JetBrains Mono", Consolas, monospace;
  }

  #zentyr-body {
    padding: 12px 14px;
    max-height: 250px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
    user-select: text;
  }
  #zentyr-body::-webkit-scrollbar { width: 5px; }
  #zentyr-body::-webkit-scrollbar-thumb { background: var(--zentyr-card-border); border-radius: 4px; }

  .zentyr-empty {
    text-align: center;
    padding: 36px 16px;
    color: var(--zentyr-text-secondary);
    font-size: 12.5px;
    font-weight: 500;
  }

  .zentyr-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    background: var(--zentyr-card-bg);
    border-radius: 14px;
    border: 1px solid var(--zentyr-card-border);
    position: relative;
    overflow: hidden;
    transition: all 0.2s ease;
    flex-shrink: 0;
  }
  .zentyr-card:hover {
    border-color: rgba(167,139,250,0.3);
    transform: translateY(-1px);
  }
  .zentyr-card.is-completed {
    border-color: rgba(52,211,153,0.25);
  }
  .zentyr-card.is-action, .zentyr-card.is-failed, .zentyr-card.is-warning {
    border-color: rgba(251,191,36,0.25);
  }
  .zentyr-card.s-rm {
    opacity: 0;
    transform: scale(0.95);
    transition: all 0.3s ease;
  }

  .zentyr-card-head {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .zentyr-card-icon {
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: rgba(0,0,0,0.25);
    border: 1px solid var(--zentyr-card-border);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #A78BFA;
    flex-shrink: 0;
  }
  .zentyr-card.is-completed .zentyr-card-icon {
    color: #34D399;
    background: rgba(52,211,153,0.08);
    border-color: rgba(52,211,153,0.25);
  }
  .zentyr-card.is-action .zentyr-card-icon,
  .zentyr-card.is-failed .zentyr-card-icon,
  .zentyr-card.is-warning .zentyr-card-icon {
    color: #FBBF24;
    background: rgba(251,191,36,0.08);
    border-color: rgba(251,191,36,0.25);
  }
  .zentyr-card.is-queued .zentyr-card-icon {
    color: #64748B;
  }

  .zentyr-card-info {
    flex: 1;
    min-width: 0;
  }
  .zentyr-card-title-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .zentyr-card-name {
    font-size: 13px;
    font-weight: 700;
    color: var(--zentyr-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    flex: 1;
  }
  .zentyr-card-badge {
    font-size: 8.5px;
    font-weight: 800;
    padding: 2px 7px;
    border-radius: 5px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    flex-shrink: 0;
  }
  .zentyr-card-badge.is-running { background: rgba(167,139,250,0.15); color: #C084FC; }
  .zentyr-card-badge.is-completed { background: rgba(52,211,153,0.15); color: #34D399; }
  .zentyr-card-badge.is-queued { background: rgba(100,116,139,0.15); color: #94A3B8; }
  .zentyr-card-badge.is-action { background: rgba(251,191,36,0.15); color: #FBBF24; }
  .zentyr-card-badge.is-failed { background: rgba(248,113,113,0.15); color: #F87171; }
  .zentyr-card-badge.is-warning { background: rgba(251,191,36,0.15); color: #FBBF24; }

  .zentyr-card-sub-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 10.5px;
    color: var(--zentyr-text-secondary);
    margin-top: 2px;
    font-weight: 500;
  }
  .zentyr-card-pct {
    font-family: "JetBrains Mono", Consolas, monospace;
    font-size: 10px;
    font-weight: 600;
  }
  .zentyr-card.is-completed .zentyr-card-pct { color: #34D399; }
  .zentyr-card.is-running .zentyr-card-pct { color: #A78BFA; }

  .zentyr-progress-track {
    height: 4px;
    background: rgba(255,255,255,0.08);
    border-radius: 4px;
    overflow: hidden;
    margin-top: 6px;
  }
  .zentyr-progress-fill {
    height: 100%;
    border-radius: 4px;
    background: linear-gradient(90deg, #5865F2, #A78BFA);
    transition: width 0.3s ease;
    width: 0%;
  }
  .zentyr-card.is-completed .zentyr-progress-fill {
    background: #34D399;
  }

  .zentyr-reward-row {
    display: flex;
    gap: 8px;
    margin-top: 4px;
  }
  .zentyr-code-input {
    flex: 1;
    background: rgba(0,0,0,0.3);
    border: 1px solid var(--zentyr-card-border);
    color: #34D399;
    font-family: "JetBrains Mono", Consolas, monospace;
    font-size: 11px;
    padding: 5px 8px;
    border-radius: 7px;
    outline: none;
  }
  .zentyr-code-input:focus {
    border-color: #34D399;
  }
  .zentyr-copy-btn {
    background: linear-gradient(135deg, #34D399, #059669);
    color: #ffffff;
    border: none;
    padding: 5px 12px;
    border-radius: 7px;
    font-size: 9.5px;
    font-weight: 800;
    cursor: pointer;
    font-family: inherit;
    transition: opacity 0.2s ease;
  }
  .zentyr-copy-btn:hover { opacity: 0.9; }

  .zentyr-claimed-note {
    font-size: 11px;
    color: #34D399;
    font-weight: 500;
    margin-top: 4px;
  }
  .zentyr-captcha-box, .zentyr-failed-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 4px;
  }
  .zentyr-captcha-label {
    font-size: 11px;
    color: #FBBF24;
    font-weight: 600;
  }
  .zentyr-captcha-slot {
    min-height: 80px;
    background: rgba(0,0,0,0.2);
    border-radius: 8px;
    padding: 8px;
    border: 1px dashed var(--zentyr-card-border);
    display: flex;
    justify-content: center;
  }
  .zentyr-failed-text {
    font-size: 10.5px;
    color: #F87171;
  }
  .zentyr-open-claim-btn {
    align-self: flex-start;
    background: rgba(248,113,113,0.12);
    color: #F87171;
    border: 1px solid rgba(248,113,113,0.25);
    padding: 4px 10px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 9.5px;
    font-weight: 700;
    font-family: inherit;
  }

  #zentyr-activity {
    border-top: 1px solid var(--zentyr-card-border);
    background: var(--zentyr-log-bg);
  }
  #zentyr-activity[hidden] { display: none !important; }
  #zentyr-activity header {
    padding: 6px 14px;
    font-size: 9.5px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: var(--zentyr-text-secondary);
  }
  #zentyr-log {
    padding: 0 14px 10px 14px;
    max-height: 120px;
    overflow-y: auto;
    font-family: "JetBrains Mono", Consolas, monospace;
    font-size: 10px;
    color: var(--zentyr-log-text);
    user-select: text;
  }
  #zentyr-log::-webkit-scrollbar { width: 4px; }
  #zentyr-log::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 3px; }

  .p-log {
    margin-bottom: 2px;
    display: flex;
    gap: 8px;
    line-height: 1.5;
  }
  .p-ts { opacity: 0.45; min-width: 48px; font-size: 9px; }
  .p-l-info { color: #A78BFA; }
  .p-l-ok { color: var(--zentyr-ok); }
  .p-l-warn { color: var(--zentyr-warn); }
  .p-l-err { color: var(--zentyr-err); }
  .p-l-dim { color: #64748B; }
`;
}
