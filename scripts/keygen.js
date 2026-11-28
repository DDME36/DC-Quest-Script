#!/usr/bin/env node
// Creates the signing key pair (one-time setup).
//   node scripts/keygen.js [--type rsa|ed25519] [--force]
// Private key -> ~/.zentyr/zentyr-signing-key.pem (or $ZENTYR_SIGNING_KEY)
// Public key  -> keys/zentyr-public.key (commit this file)
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PUBLIC_KEY_FILE, PRIVATE_KEY_FILE } = require('./keys.js');

const typeArg = process.argv.indexOf('--type');
const type = typeArg > 0 ? process.argv[typeArg + 1] : 'rsa';
const force = process.argv.includes('--force');

if (fs.existsSync(PRIVATE_KEY_FILE) && !force) {
  console.error(`A private key already exists at ${PRIVATE_KEY_FILE}.`);
  console.error('Re-run with --force only if you really want to replace it (old EXEs will stop trusting new scripts).');
  process.exit(1);
}

const options = type === 'ed25519' ? {} : { modulusLength: 3072 };
if (!['rsa', 'ed25519'].includes(type)) {
  console.error('--type must be rsa or ed25519');
  process.exit(1);
}
const { publicKey, privateKey } = crypto.generateKeyPairSync(type, options);

fs.mkdirSync(path.dirname(PRIVATE_KEY_FILE), { recursive: true });
fs.writeFileSync(PRIVATE_KEY_FILE, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
fs.mkdirSync(path.dirname(PUBLIC_KEY_FILE), { recursive: true });
fs.writeFileSync(PUBLIC_KEY_FILE, publicKey.export({ type: 'spki', format: 'der' }).toString('base64') + '\n');

console.log(`Private key: ${PRIVATE_KEY_FILE}  (keep it secret, back it up, never commit it)`);
console.log(`Public key:  ${PUBLIC_KEY_FILE}  (commit this, then rebuild the EXE)`);
