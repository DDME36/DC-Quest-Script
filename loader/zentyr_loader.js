// ─── ZENTYR Auto-Loader ───────────────────────────────────────────────────────
// Runs in Discord's Electron main process (required from discord_desktop_core/index.js).
//
// Its one job is to load the engine *safely*:
//   1. Wait for the Discord web app to finish loading.
//   2. Download zentyr.js and verify its signature against the embedded public key.
//   3. Run it in the page only if the signature matches. Unsigned or tampered
//      scripts are never run — this is what stops a hijacked GitHub repo from
//      pushing malicious code to every user.
//
// File cleanup (restoring index.js, removing this loader) is handled by the
// injector that wrote this file; the loader itself does not touch the disk.
//
// The __ZENTYR_*__ placeholders are filled in by the injector. The pure helpers at
// the bottom are exported so the tests and scripts/sign.js share one implementation.
'use strict';

const SCRIPT_URL = '__ZENTYR_SCRIPT_URL__';
const PUBLIC_KEY = '__ZENTYR_PUBLIC_KEY__';
const LOADER_VERSION = '__ZENTYR_VERSION__';

const SIGNATURE_PREFIX = '//# zentyr-signature=';
const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15000;
const READY_TIMEOUT_MS = 120000;
const READY_POLL_MS = 2000;
const DISCORD_HOSTS = ['discord.com', 'ptb.discord.com', 'canary.discord.com'];
const DISCORD_PATHS = ['/app', '/channels', '/login'];

const log = (...args) => console.log('[ZENTYR]', ...args);
const logError = (...args) => console.error('[ZENTYR]', ...args);

// ─── Pure helpers (no Electron, no network) ─────────────────────────────────

/** Signatures cover the script with LF line endings, so a CRLF checkout cannot break verification. */
function normalizeNewlines(text) {
  return String(text).replace(/\r\n/g, '\n');
}

/**
 * Splits "<body>\n//# zentyr-signature=<base64>" into its parts.
 * Returns null when the last line is not a well-formed signature line.
 */
function splitSignedPayload(text) {
  const normalized = normalizeNewlines(text).replace(/\n+$/, '');
  const index = normalized.lastIndexOf('\n' + SIGNATURE_PREFIX);
  if (index < 0) return null;
  const signature = normalized.slice(index + 1 + SIGNATURE_PREFIX.length).trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(signature)) return null;
  return { body: normalized.slice(0, index + 1), signature };
}

/** The exact text that gets signed: script without its signature line, LF endings, one trailing newline. */
function signableBody(text) {
  const split = splitSignedPayload(text);
  const body = split ? split.body : normalizeNewlines(text);
  return body.replace(/\n*$/, '\n');
}

function loadPublicKey(crypto, publicKeyBase64) {
  return crypto.createPublicKey({ key: Buffer.from(publicKeyBase64, 'base64'), format: 'der', type: 'spki' });
}

/** Ed25519/Ed448 sign the raw message; RSA/ECDSA keys use SHA-256. */
function digestFor(key) {
  return ['ed25519', 'ed448'].includes(key.asymmetricKeyType) ? null : 'sha256';
}

/**
 * Verifies a downloaded script. Returns { ok: true, body } with the code to run,
 * or { ok: false, reason } explaining why it was rejected.
 */
function verifyPayload(text, publicKeyBase64, crypto = require('crypto')) {
  if (typeof text !== 'string' || !text.length) return { ok: false, reason: 'empty payload' };
  if (Buffer.byteLength(text, 'utf8') > MAX_PAYLOAD_BYTES) return { ok: false, reason: 'payload exceeds 2 MB' };
  if (!publicKeyBase64 || publicKeyBase64.startsWith('__ZENTYR_')) return { ok: false, reason: 'no public key embedded in loader' };

  const split = splitSignedPayload(text);
  if (!split) return { ok: false, reason: 'missing signature line' };

  let key;
  try {
    key = loadPublicKey(crypto, publicKeyBase64);
  } catch (error) {
    return { ok: false, reason: 'invalid public key: ' + error.message };
  }

  let valid = false;
  try {
    valid = crypto.verify(digestFor(key), Buffer.from(split.body, 'utf8'), key, Buffer.from(split.signature, 'base64'));
  } catch (error) {
    return { ok: false, reason: 'verification error: ' + error.message };
  }
  return valid ? { ok: true, body: split.body } : { ok: false, reason: 'signature does not match' };
}

/** True for the main Discord web app pages (not popouts, overlays or external sites). */
function isDiscordAppUrl(pageUrl) {
  try {
    const url = new URL(pageUrl);
    return url.protocol === 'https:' &&
      DISCORD_HOSTS.includes(url.hostname) &&
      DISCORD_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(path + '/'));
  } catch (_) {
    return false;
  }
}

// ─── Electron runtime ───────────────────────────────────────────────────────

const READY_CHECK = `(function () {
  var mount = document.getElementById('app-mount');
  return typeof webpackChunkdiscord_app !== 'undefined' &&
    Array.isArray(webpackChunkdiscord_app) && webpackChunkdiscord_app.length > 0 &&
    !!mount && mount.querySelectorAll('div').length > 30;
})()`;

function download(https, url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: { 'User-Agent': 'ZentyrLoader/' + LOADER_VERSION, 'Cache-Control': 'no-cache' } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('GitHub returned HTTP ' + res.statusCode));
        return;
      }
      const chunks = [];
      let size = 0;
      res.on('data', (part) => {
        size += part.length;
        if (size > MAX_PAYLOAD_BYTES) {
          res.destroy(new Error('Remote script exceeded the 2 MB limit'));
          return;
        }
        chunks.push(part);
      });
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      res.on('error', reject);
    });
    request.setTimeout(FETCH_TIMEOUT_MS, () => request.destroy(new Error('GitHub request timed out')));
    request.on('error', reject);
  });
}

function boot() {
  const electron = require('electron');
  const https = require('https');
  const crypto = require('crypto');

  // Last script that passed verification; reused if GitHub is unreachable on a later reload.
  let verifiedScript = null;

  async function fetchVerifiedScript() {
    try {
      const text = await download(https, SCRIPT_URL);
      const result = verifyPayload(text, PUBLIC_KEY, crypto);
      if (!result.ok) throw new Error('Script rejected (' + result.reason + ')');
      verifiedScript = result.body;
      return verifiedScript;
    } catch (error) {
      if (verifiedScript) {
        logError(error.message, '— using the previously verified script.');
        return verifiedScript;
      }
      throw error;
    }
  }

  async function waitUntilReady(wc) {
    const started = Date.now();
    while (Date.now() - started < READY_TIMEOUT_MS) {
      if (wc.isDestroyed()) return false;
      try {
        if (await wc.executeJavaScript(READY_CHECK)) return true;
      } catch (_) {
        // The page may be mid-navigation; try again on the next poll.
      }
      await new Promise((resolve) => setTimeout(resolve, READY_POLL_MS));
    }
    return !wc.isDestroyed(); // Inject anyway; the engine reports missing modules itself.
  }

  function attach(win) {
    if (!win || !win.webContents) return;
    const wc = win.webContents;
    let busy = false;

    // did-finish-load fires again on Ctrl+R, so the engine comes back after a reload.
    wc.on('did-finish-load', async () => {
      if (busy || !isDiscordAppUrl(wc.getURL())) return;
      busy = true;
      try {
        if (!(await waitUntilReady(wc))) return;
        const script = await fetchVerifiedScript();
        if (wc.isDestroyed()) return;
        await wc.executeJavaScript(script + '\n;true;');
        log('Verified script initialized.');
      } catch (error) {
        logError('Injection skipped:', error.message);
      } finally {
        busy = false;
      }
    });
  }

  electron.app.on('browser-window-created', (_, win) => attach(win));
}

if (process.versions && process.versions.electron && require.main !== module) {
  boot();
}

module.exports = {
  SIGNATURE_PREFIX,
  normalizeNewlines,
  splitSignedPayload,
  signableBody,
  verifyPayload,
  digestFor,
  isDiscordAppUrl,
};
