// Engine modes and runtime configuration.
// __ZENTYR_VERSION__ is injected by scripts/build.mjs from the VERSION file.

export const MODES = {
  SAFE: {
    key: "SAFE",
    label: "SAFE",
    nameTh: "Maximum account safety",
    badgeClass: "mode-safe",
    gameConcurrency: 1,
    videoConcurrency: 1,
    videoSpeed: 2.5,
    videoMaxFuture: 5,
    requestDelay: 3200,
    heartbeatStagger: 6500,
    desc: "Maximum account safety · 1 quest at a time · safe speed"
  },
  BALANCED: {
    key: "BALANCED",
    label: "BALANCED",
    nameTh: "Recommended",
    badgeClass: "mode-balanced",
    gameConcurrency: 2,
    videoConcurrency: 2,
    videoSpeed: 5.0,
    videoMaxFuture: 8,
    requestDelay: 2200,
    heartbeatStagger: 4500,
    desc: "Recommended · Optimal speed & concurrency"
  },
  TURBO: {
    key: "TURBO",
    label: "TURBO",
    nameTh: "Maximum speed",
    badgeClass: "mode-turbo",
    gameConcurrency: 99,
    videoConcurrency: 5,
    videoSpeed: 8.0,
    videoMaxFuture: 12,
    requestDelay: 1200,
    heartbeatStagger: 2000,
    desc: "Maximum speed · Uncapped concurrency · Fastest completion"
  }
};

export const CONFIG = {
  NAME: "ZENTYR",
  VERSION: `v${__ZENTYR_VERSION__}`,
  RUNNING: true,
  MAX_TASK_TIME: 25 * 60 * 1000,
  STALL_TIMEOUT: 5 * 60 * 1000,
  MAX_TASK_FAILURES: 5,
  BACKOFF_BASE: 30 * 1000,
  BACKOFF_MAX: 10 * 60 * 1000,
  MAX_RETRIES: 3,
  MAX_RATE_LIMIT_RETRIES: 8,
  GAME_CONCURRENCY: 2,
  VIDEO_CONCURRENCY: 2,
  REQUEST_DELAY: 2200,
  // Random spread added to REQUEST_DELAY so requests are not perfectly periodic.
  REQUEST_JITTER_MIN: -600,
  REQUEST_JITTER_MAX: 1000,
  // Transient (5xx / network) failures retry with exponential backoff from this base.
  RETRY_BASE_DELAY: 2200,
  RETRY_MAX_DELAY: 20000,
  REMOVE_DELAY: 3500,
  HEARTBEAT_STAGGER: 4500,
  VIDEO_SPEED: 5.0,
  VIDEO_MAX_FUTURE: 8,
  
  // UI Theme Palette
  THEMES: {
    dark: {
      bg: "rgba(10, 10, 16, 0.65)",
      cardBg: "rgba(22, 22, 37, 0.45)",
      cardBorder: "rgba(255, 255, 255, 0.05)",
      textPrimary: "#f8fafc",
      textSecondary: "#94a3b8",
      logBg: "rgba(8, 8, 12, 0.6)",
      logText: "#64748b",
      glow: "rgba(167, 139, 250, 0.15)"
    },
    light: {
      bg: "rgba(245, 245, 250, 0.75)",
      cardBg: "rgba(255, 255, 255, 0.65)",
      cardBorder: "rgba(0, 0, 0, 0.06)",
      textPrimary: "#0f172a",
      textSecondary: "#475569",
      logBg: "rgba(240, 240, 245, 0.8)",
      logText: "#475569",
      glow: "rgba(167, 139, 250, 0.08)"
    }
  }
};
