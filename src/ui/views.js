// Pure view-model helpers: map engine state to the labels the widget shows.

export function deriveSummary(tasks) {
  let active = 0, queued = 0, completed = 0;
  if (tasks instanceof Map || Array.isArray(tasks)) {
    const items = tasks instanceof Map ? tasks.values() : tasks;
    for (const t of items) {
      if (!t || typeof t !== 'object') continue;
      if (['done', 'claimed', 'claimed_no_code'].includes(t.status)) {
        completed++;
      } else if (['run', 'captcha', 'claim_failed'].includes(t.status)) {
        active++;
      } else if (t.status === 'queue') {
        queued++;
      }
    }
  }
  return { active, queued, completed };
}

export function getPhaseView(phase, detail = '', summary = { active: 0, queued: 0, completed: 0 }) {
  switch (phase) {
    case 'connecting':
      return {
        label: 'Connecting to Discord',
        message: detail || 'Preparing the ZENTYR engine.',
        tone: 'connecting',
        busy: true,
      };
    case 'loading':
      return {
        label: 'Loading engine modules',
        message: detail || 'Accessing Discord client internals.',
        tone: 'loading',
        busy: true,
      };
    case 'scanning':
      return {
        label: 'Scanning for quests',
        message: detail || 'Looking for available quests.',
        tone: 'scanning',
        busy: true,
      };
    case 'running':
      return {
        label: 'Running quests',
        message: detail || (summary?.active ? `${summary.active} quest${summary.active === 1 ? ' is' : 's are'} in progress.` : 'Quest execution in progress.'),
        tone: 'active',
        busy: true,
      };
    case 'standby':
      return {
        label: 'All caught up',
        message: detail || 'Checking again in 30 seconds.',
        tone: 'idle',
        busy: false,
      };
    case 'action':
      return {
        label: 'Action required',
        message: detail || 'Action required to proceed.',
        tone: 'action',
        busy: false,
      };
    case 'error':
      return {
        label: 'Engine error',
        message: detail || 'Discord modules are unavailable.',
        tone: 'error',
        busy: false,
      };
    default:
      return {
        label: 'Ready',
        message: detail || 'Engine ready.',
        tone: 'idle',
        busy: false,
      };
  }
}

export function getTaskView(task) {
  if (!task) return { statusLabel: 'Pending', statusClass: 'is-queued', percent: 0, eta: '' };

  const target = Number(task.max) || 0;
  const cur = Number(task.cur) || 0;
  let percent = 0;
  if (target > 0) {
    percent = Math.min(100, Math.max(0, Math.round((cur / target) * 100)));
  } else if (['done', 'claimed', 'claimed_no_code'].includes(task.status)) {
    percent = 100;
  }

  let statusLabel = 'Pending';
  let statusClass = 'is-queued';
  let eta = '';

  switch (task.status) {
    case 'run':
      statusLabel = 'Running';
      statusClass = 'is-running';
      if (target > cur && cur > 0) {
        const rem = Math.ceil(target - cur);
        const m = Math.floor(rem / 60);
        const s = rem % 60;
        eta = m > 0 ? (s > 0 ? `About ${m}m ${s}s left` : `About ${m}m left`) : `About ${rem}s left`;
      } else if (cur > 0) {
        eta = `${Math.floor(cur)}/${target}s`;
      } else {
        eta = 'Starting...';
      }
      break;
    case 'queue':
      statusLabel = 'Queued';
      statusClass = 'is-queued';
      eta = 'In queue';
      break;
    case 'done':
    case 'claimed':
    case 'claimed_no_code':
      statusLabel = task.status === 'done' ? 'Completed' : 'Claimed';
      statusClass = 'is-completed';
      percent = 100;
      eta = 'Finished';
      break;
    case 'captcha':
      statusLabel = 'Action required';
      statusClass = 'is-action';
      eta = 'Solve CAPTCHA';
      break;
    case 'claim_failed':
      statusLabel = 'Claim failed';
      statusClass = 'is-failed';
      eta = 'Manual claim';
      break;
    case 'warn':
      statusLabel = 'Skipped';
      statusClass = 'is-warning';
      eta = 'Skipped';
      break;
    default:
      statusLabel = 'Pending';
      statusClass = 'is-queued';
      eta = '';
  }

  return { statusLabel, statusClass, percent, eta };
}
