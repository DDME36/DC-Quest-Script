// Interprets quest configs: which task a quest needs and which application it belongs to.
// Field names drift between Discord releases, so lookups try every known spelling.

export const TASK_KEYS = ["WATCH_VIDEO", "WATCH_VIDEO_ON_MOBILE", "PLAY_ON_DESKTOP", "STREAM_ON_DESKTOP", "PLAY_ACTIVITY"];

export function selectTaskKey(keys) {
  const exact = TASK_KEYS.find((key) => keys.includes(key));
  if (exact) return exact;
  const patterns = [/VIDEO/i, /STREAM/i, /ACTIVITY/i, /PLAY|GAME|DESKTOP/i];
  for (const pattern of patterns) {
    const match = keys.find((key) => pattern.test(key));
    if (match) return match;
  }
  return null;
}

export function getTaskType(taskKey) {
  if (/VIDEO/i.test(taskKey || "")) return "VIDEO";
  if (/STREAM/i.test(taskKey || "")) return "STREAM";
  if (/ACTIVITY/i.test(taskKey || "")) return "ACTIVITY";
  return "GAME";
}

export function extractApplicationId(candidate) {
  if (["string", "number"].includes(typeof candidate) && String(candidate).trim()) return String(candidate);
  if (Array.isArray(candidate)) {
    for (const item of candidate) {
      const found = extractApplicationId(item);
      if (found) return found;
    }
    return null;
  }
  if (!candidate || typeof candidate !== "object") return null;
  const direct = candidate.id ?? candidate.applicationId ?? candidate.application_id ?? candidate.appId ?? candidate.app_id;
  return ["string", "number"].includes(typeof direct) && String(direct).trim() ? String(direct) : null;
}

export function scanApplicationId(value, depth = 0, seen = new Set(), path = "") {
  if (!value || typeof value !== "object" || depth > 6 || seen.has(value)) return null;
  seen.add(value);
  for (const [key, candidate] of Object.entries(value)) {
    const normalized = key.replace(/_/g, "").toLowerCase();
    const nextPath = path ? `${path}.${normalized}` : normalized;
    if (normalized.includes("application") || normalized === "appid" || normalized === "appids") {
      const found = extractApplicationId(candidate);
      if (found) return found;
    }
    if (normalized === "id" && /(application|applications|gameapp)/i.test(path)) {
      const found = extractApplicationId(candidate);
      if (found) return found;
    }
    const nested = scanApplicationId(candidate, depth + 1, seen, nextPath);
    if (nested) return nested;
  }
  return null;
}

export function resolveApplicationId(quest, cfg, taskKey) {
  const task = cfg?.tasks?.[taskKey];
  const directCandidates = [
    task?.application, task?.applications, task?.applicationId, task?.application_id, task?.applicationIds, task?.application_ids,
    cfg?.application, cfg?.applications, cfg?.applicationId, cfg?.application_id, cfg?.applicationIds, cfg?.application_ids,
    quest?.config?.application, quest?.config?.applications,
    quest?.config?.applicationId, quest?.config?.application_id, quest?.config?.applicationIds, quest?.config?.application_ids,
    quest?.application, quest?.applications, quest?.applicationId, quest?.application_id,
  ];
  for (const candidate of directCandidates) {
    const found = extractApplicationId(candidate);
    if (found) return found;
  }
  return scanApplicationId(task) || scanApplicationId(cfg) || scanApplicationId(quest?.config);
}
