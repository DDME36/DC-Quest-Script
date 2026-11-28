const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const loader = require('../loader/zentyr_loader.js');

const SCRIPT = '/* ZENTYR Quest Engine */\n(() => { window.__zentyrLock = true; })();\n';

function keyPair(type = 'rsa') {
  const { publicKey, privateKey } = crypto.generateKeyPairSync(type, type === 'rsa' ? { modulusLength: 2048 } : {});
  return { privateKey, publicB64: publicKey.export({ type: 'spki', format: 'der' }).toString('base64') };
}

function sign(text, privateKey) {
  const body = loader.signableBody(text);
  const signature = crypto.sign(loader.digestFor(privateKey), Buffer.from(body), privateKey).toString('base64');
  return `${body}${loader.SIGNATURE_PREFIX}${signature}\n`;
}

for (const type of ['rsa', 'ed25519']) {
  test(`${type}: a correctly signed script is accepted and returned without the signature`, () => {
    const { privateKey, publicB64 } = keyPair(type);
    const result = loader.verifyPayload(sign(SCRIPT, privateKey), publicB64);
    assert.equal(result.ok, true, result.reason);
    assert.equal(result.body, SCRIPT);
  });
}

test('a modified script is rejected', () => {
  const { privateKey, publicB64 } = keyPair();
  const tampered = sign(SCRIPT, privateKey).replace('__zentyrLock = true', 'fetch("https://evil.example")');
  const result = loader.verifyPayload(tampered, publicB64);
  assert.equal(result.ok, false);
  assert.match(result.reason, /does not match/);
});

test('a script signed with another key is rejected', () => {
  const attacker = keyPair();
  const owner = keyPair();
  assert.equal(loader.verifyPayload(sign(SCRIPT, attacker.privateKey), owner.publicB64).ok, false);
});

test('marker strings alone are no longer enough (unsigned script rejected)', () => {
  const { publicB64 } = keyPair();
  const result = loader.verifyPayload(SCRIPT + '// ZENTYR Quest Engine window.__zentyrLock\n', publicB64);
  assert.deepEqual(result, { ok: false, reason: 'missing signature line' });
});

test('a loader built without a public key refuses to run anything', () => {
  const { privateKey } = keyPair();
  const result = loader.verifyPayload(sign(SCRIPT, privateKey), '__ZENTYR_PUBLIC_KEY__');
  assert.equal(result.ok, false);
  assert.match(result.reason, /no public key/);
});

test('CRLF line endings (Windows checkout) do not break the signature', () => {
  const { privateKey, publicB64 } = keyPair();
  const crlf = sign(SCRIPT, privateKey).replace(/\n/g, '\r\n');
  assert.equal(loader.verifyPayload(crlf, publicB64).ok, true);
});

test('re-signing replaces the old signature instead of stacking lines', () => {
  const { privateKey } = keyPair();
  const twice = sign(sign(SCRIPT, privateKey), privateKey);
  assert.equal(twice.split(loader.SIGNATURE_PREFIX).length, 2);
});

test('oversized payloads are rejected before verification', () => {
  const { publicB64 } = keyPair();
  const result = loader.verifyPayload('x'.repeat(2 * 1024 * 1024 + 1), publicB64);
  assert.match(result.reason, /2 MB/);
});

test('only the main Discord web app pages are injected', () => {
  assert.equal(loader.isDiscordAppUrl('https://discord.com/channels/@me'), true);
  assert.equal(loader.isDiscordAppUrl('https://canary.discord.com/app'), true);
  assert.equal(loader.isDiscordAppUrl('https://discord.com/login'), true);
  assert.equal(loader.isDiscordAppUrl('https://discord.com/popout'), false);
  assert.equal(loader.isDiscordAppUrl('https://evil.example/discord.com/app'), false);
  assert.equal(loader.isDiscordAppUrl('http://discord.com/app'), false);
  assert.equal(loader.isDiscordAppUrl('not a url'), false);
});

