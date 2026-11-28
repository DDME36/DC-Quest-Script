const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createZentyrContext, toPlain } = require('./helpers/context.js');

// Source-contract tests read the hand-written sources, not the generated bundle.
const srcFile = (...parts) => fs.readFileSync(path.join(__dirname, '..', 'src', ...parts), 'utf-8');
const allSources = () => ['index.js', 'engine.js', 'quester.js', 'config.js', 'ui/panel.js', 'ui/styles.js']
  .map((file) => srcFile(...file.split('/'))).join('\n');

test('summary separates active, queued, and completed tasks', () => {
  const { deriveSummary } = createZentyrContext();
  const tasks = new Map([
    ['a', { status: 'run' }],
    ['b', { status: 'queue' }],
    ['c', { status: 'done' }],
    ['d', { status: 'claimed' }],
  ]);
  assert.deepEqual(toPlain(deriveSummary(tasks)), { active: 1, queued: 1, completed: 2 });
});

test('standby phase gives understandable copy', () => {
  const { getPhaseView } = createZentyrContext();
  assert.deepEqual(toPlain(getPhaseView('standby', 'Checking again in 30 seconds.', { active: 0, queued: 0, completed: 2 })), {
    label: 'All caught up',
    message: 'Checking again in 30 seconds.',
    tone: 'idle',
    busy: false,
  });
});

test('running task presentation reports bounded progress and ETA', () => {
  const { getTaskView } = createZentyrContext();
  assert.deepEqual(toPlain(getTaskView({ status: 'run', cur: 30, max: 120 })), {
    statusLabel: 'Running',
    statusClass: 'is-running',
    percent: 25,
    eta: 'About 1m 30s left',
  });
});

test('mode performance values remain unchanged', () => {
  const { MODES } = createZentyrContext();
  assert.equal(MODES.SAFE.requestDelay, 3200);
  assert.equal(MODES.BALANCED.requestDelay, 2200);
  assert.equal(MODES.TURBO.requestDelay, 1200);
  assert.equal(MODES.SAFE.videoSpeed, 2.5);
  assert.equal(MODES.BALANCED.videoSpeed, 5.0);
  assert.equal(MODES.TURBO.videoSpeed, 8.0);
});

test('source contracts enforce brand, accessibility, and mode copy', () => {
  const source = allSources();
  assert.doesNotMatch(source, /fonts\.googleapis\.com/);
  assert.match(source, /const BRAND_LOGO = __ZENTYR_BRAND_LOGO__;/);
  assert.match(source, /prefers-reduced-motion/);
  assert.match(source, /aria-label="Stop ZENTYR"/);
  assert.match(source, /aria-expanded=/);
  assert.match(source, /Maximum account safety/);
  assert.match(source, /Recommended/);
  assert.match(source, /Maximum speed/);
});

test('task presentation handles all states, clamping, and zero targets', () => {
  const { getTaskView } = createZentyrContext();
  
  // States
  assert.equal(getTaskView({ status: 'queue' }).statusLabel, 'Queued');
  assert.equal(getTaskView({ status: 'run', cur: 10, max: 100 }).statusLabel, 'Running');
  assert.equal(getTaskView({ status: 'done' }).statusLabel, 'Completed');
  assert.equal(getTaskView({ status: 'claimed' }).statusLabel, 'Claimed');
  assert.equal(getTaskView({ status: 'captcha' }).statusLabel, 'Action required');
  assert.equal(getTaskView({ status: 'claim_failed' }).statusLabel, 'Claim failed');
  assert.equal(getTaskView({ status: 'warn' }).statusLabel, 'Skipped');

  // Clamping 0..100
  assert.equal(getTaskView({ status: 'run', cur: -5, max: 100 }).percent, 0);
  assert.equal(getTaskView({ status: 'run', cur: 150, max: 100 }).percent, 100);

  // Zero target does not produce NaN
  const zeroTarget = getTaskView({ status: 'queue', cur: 0, max: 0 });
  assert.equal(Number.isNaN(zeroTarget.percent), false);
  assert.equal(zeroTarget.percent, 0);
});

test('card templates avoid inline onclick and inline style attributes', () => {
  const source = srcFile('ui', 'panel.js');
  // Check the render method slice
  const renderMatch = source.match(/render\(\)\s*\{([\s\S]*?)\n\s*\},?\s*(?:async\s+)?copyText/);
  assert.ok(renderMatch, 'render() method should be present');
  const renderBody = renderMatch[1];
  assert.doesNotMatch(renderBody, /onclick\s*=/i, 'No inline onclick handlers allowed in render templates');
  assert.doesNotMatch(renderBody, /style\s*=/i, 'No inline style attributes allowed in render templates');
});

test('phase wiring contracts exist in engine lifecycle', () => {
  const source = allSources();
  assert.match(source, /UI\.setPhase\(\s*['"]connecting['"]\s*,\s*['"]Preparing the ZENTYR engine\.['"]\s*\)/);
  assert.match(source, /UI\.setPhase\(\s*['"]loading['"]\s*,\s*['"]Loading Discord modules\.['"]\s*\)/);
  assert.match(source, /UI\.setPhase\(\s*['"]scanning['"]\s*,\s*['"]Looking for available quests\.['"]\s*\)/);
  assert.match(source, /UI\.setPhase\(\s*['"]running['"]\s*,\s*`\$\{activeCount\} quest\$\{\s*activeCount\s*===\s*1\s*\?\s*['"] is['"]\s*:\s*['"]s are['"]\}\s*in progress\.`\s*\)/);
  assert.match(source, /UI\.setPhase\(\s*['"]standby['"]\s*,\s*['"]Checking again in 30 seconds\.['"]\s*\)/);
  assert.match(source, /UI\.setPhase\(\s*['"]action['"]\s*,\s*['"]Join a voice channel to continue\.['"]\s*\)/);
  assert.match(source, /UI\.setPhase\(\s*['"]error['"]\s*,\s*['"]Discord modules are unavailable\. Reload Discord and try again\.['"]\s*\)/);
});

test('failed auto-enroll backs off per quest instead of retrying every cycle', () => {
  const source = srcFile('engine.js');
  assert.match(source, /Backoff\.blocked\(`enroll:\$\{q\.id\}`\)/);
  assert.match(source, /Backoff\.fail\(`enroll:\$\{q\.id\}`\)/);
});

test('reduced-motion rule is scoped to the widget and never touches Discord UI', () => {
  const css = srcFile('ui', 'styles.js');
  const block = css.match(/prefers-reduced-motion: reduce\)\s*\{\s*([^{]+)\{/);
  assert.ok(block, 'reduced-motion block should exist');
  for (const selector of block[1].split(',')) {
    assert.match(selector.trim(), /^#zentyr-root/, `selector "${selector.trim()}" must be scoped to #zentyr-root`);
  }
  assert.doesNotMatch(css, /@keyframes p[A-Z]/, 'keyframe names must be prefixed to avoid clashing with Discord');
});

test('bundle reports the version from the VERSION file', () => {
  const version = fs.readFileSync(path.join(__dirname, '..', 'VERSION'), 'utf-8').trim();
  const { CONFIG } = createZentyrContext();
  assert.equal(CONFIG.VERSION, `v${version}`);
});
