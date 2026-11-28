const test = require('node:test');
const assert = require('node:assert/strict');
const { createZentyrContext, toPlain } = require('./helpers/context.js');

// Traffic tests run with zero delays so they finish instantly.
function fastTraffic(responses) {
  const ctx = createZentyrContext();
  Object.assign(ctx.CONFIG, {
    REQUEST_DELAY: 0, REQUEST_JITTER_MIN: 0, REQUEST_JITTER_MAX: 0,
    RETRY_BASE_DELAY: 0, RETRY_MAX_DELAY: 0, RUNNING: true,
  });
  const calls = [];
  ctx.Mods.API = {
    async post(request) {
      calls.push(request.url);
      const next = responses.shift();
      if (next instanceof Error) throw next;
      return next;
    },
  };
  return { ...ctx, calls };
}
const httpError = (status, body) => Object.assign(new Error(`HTTP ${status}`), { status, body });

test('traffic returns the API response', async () => {
  const { Traffic, calls } = fastTraffic([{ body: { ok: true } }]);
  const response = await Traffic.send('/quests/1/enroll', {});
  assert.deepEqual(toPlain(response), { body: { ok: true } });
  assert.deepEqual(calls, ['/quests/1/enroll']);
});

test('traffic does not retry 4xx rejections', async () => {
  const { Traffic, calls } = fastTraffic([httpError(403)]);
  await assert.rejects(Traffic.send('/x', {}), /HTTP 403/);
  assert.equal(calls.length, 1);
});

test('traffic retries transient failures up to MAX_RETRIES', async () => {
  const { Traffic, CONFIG, calls } = fastTraffic([httpError(502), httpError(503), httpError(500), httpError(500)]);
  await assert.rejects(Traffic.send('/x', {}), /HTTP 500/);
  assert.equal(calls.length, CONFIG.MAX_RETRIES + 1);
});

test('traffic recovers after a transient failure', async () => {
  const { Traffic, calls } = fastTraffic([httpError(502), { body: 'ok' }]);
  const response = await Traffic.send('/x', {});
  assert.equal(response.body, 'ok');
  assert.equal(calls.length, 2);
});

test('stopping traffic rejects queued requests', async () => {
  const { Traffic } = fastTraffic([]);
  Traffic.stop(new Error('stopped by test'));
  await assert.rejects(Traffic.send('/x', {}), /Engine stopped/);
});

test('retry delay grows exponentially and respects the cap', () => {
  const { CONFIG, retryDelay } = createZentyrContext();
  CONFIG.RETRY_BASE_DELAY = 1000;
  CONFIG.RETRY_MAX_DELAY = 5000;
  const within = (value, expected) => value >= expected * 0.8 && value <= expected * 1.2;
  assert.ok(within(retryDelay(0), 1000));
  assert.ok(within(retryDelay(1), 2000));
  assert.ok(within(retryDelay(2), 4000));
  assert.ok(within(retryDelay(5), 5000));
});

test('rate-limit delay honours retry_after and clamps it', () => {
  const { rateLimitDelay } = createZentyrContext();
  assert.equal(rateLimitDelay({ body: { retry_after: 2.5 } }), 2500);
  assert.equal(rateLimitDelay({ body: { retry_after: 0 } }), 1000);
  assert.equal(rateLimitDelay({ body: { retry_after: 999 } }), 60000);
  assert.equal(rateLimitDelay({}), 6000);
});

test('backoff doubles per failure, caps, and clears', () => {
  const { Backoff, CONFIG } = createZentyrContext();
  const now = 1_000_000;
  assert.equal(Backoff.fail('q', now), CONFIG.BACKOFF_BASE);
  assert.equal(Backoff.fail('q', now), CONFIG.BACKOFF_BASE * 2);
  assert.ok(Backoff.blocked('q', now + 1));
  for (let i = 0; i < 20; i++) Backoff.fail('q', now);
  assert.equal(Backoff.fail('q', now), CONFIG.BACKOFF_MAX);
  Backoff.clear('q');
  assert.equal(Backoff.blocked('q', now), false);
  assert.equal(Backoff.nextRetryIn(now), Infinity);
});

test('task keys map to the right task type', () => {
  const { selectTaskKey, getTaskType } = createZentyrContext();
  assert.equal(selectTaskKey(['PLAY_ON_DESKTOP', 'WATCH_VIDEO']), 'WATCH_VIDEO');
  assert.equal(selectTaskKey(['SOMETHING_STREAM_NEW']), 'SOMETHING_STREAM_NEW');
  assert.equal(selectTaskKey(['UNKNOWN']), null);
  assert.equal(getTaskType('WATCH_VIDEO_ON_MOBILE'), 'VIDEO');
  assert.equal(getTaskType('STREAM_ON_DESKTOP'), 'STREAM');
  assert.equal(getTaskType('PLAY_ACTIVITY'), 'ACTIVITY');
  assert.equal(getTaskType('PLAY_ON_DESKTOP'), 'GAME');
});

test('application id is found across schema variants', () => {
  const { resolveApplicationId } = createZentyrContext();
  const task = 'PLAY_ON_DESKTOP';
  assert.equal(resolveApplicationId({}, { tasks: { [task]: { applications: [{ id: '111' }] } } }, task), '111');
  assert.equal(resolveApplicationId({ config: { application: { id: 222 } } }, { tasks: { [task]: {} } }, task), '222');
  assert.equal(resolveApplicationId({}, { tasks: { [task]: { meta: { gameApp: { id: '333' } } } } }, task), '333');
  assert.equal(resolveApplicationId({}, { tasks: { [task]: { target: 900 } } }, task), null);
});

test('quest helpers tolerate missing fields', () => {
  const { questName, isQuestLive, isRejectedStatus } = createZentyrContext();
  assert.equal(questName({}), 'Unknown quest');
  assert.equal(questName({ id: '9' }), '9');
  assert.equal(isQuestLive({}), false);
  assert.equal(isQuestLive({ config: { expiresAt: '2999-01-01' } }), true);
  assert.equal(isRejectedStatus(404), true);
  assert.equal(isRejectedStatus(429), false);
  assert.equal(isRejectedStatus(500), false);
});

test('saved widget position is validated before it reaches CSS', () => {
  const { loadPosition } = createZentyrContext();
  assert.deepEqual(toPlain(loadPosition({ top: '10px', left: '20.5px', right: 'auto' })), { top: '10px', left: '20.5px', right: 'auto' });
  assert.deepEqual(toPlain(loadPosition({ top: '1px; background:red', left: '0px', right: 'auto' })), { top: '24px', right: '24px', left: 'auto' });
  assert.deepEqual(toPlain(loadPosition(null)), { top: '24px', right: '24px', left: 'auto' });
});

test('saved mode is restored, unknown modes fall back to BALANCED', () => {
  const remembered = createZentyrContext({ storage: new Map([['zentyr_mode', '"SAFE"']]) });
  assert.equal(remembered.CONFIG.REQUEST_DELAY, remembered.MODES.SAFE.requestDelay);
  const bogus = createZentyrContext({ storage: new Map([['zentyr_mode', '"HYPER"']]) });
  assert.equal(bogus.CONFIG.REQUEST_DELAY, bogus.MODES.BALANCED.requestDelay);
});

test('escapeHtml neutralises markup in quest names', () => {
  const { escapeHtml } = createZentyrContext();
  assert.equal(escapeHtml('<img src=x onerror="a">'), '&lt;img src=x onerror=&quot;a&quot;&gt;');
});
