#!/usr/bin/env node
// Signs zentyr.js with the private key, replacing any previous signature line.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const { SIGNATURE_PREFIX, signableBody, digestFor, verifyPayload } = require('../loader/zentyr_loader.js');
const { PUBLIC_KEY_FILE, PRIVATE_KEY_FILE, SCRIPT_FILE } = require('./keys.js');

if (!fs.existsSync(PRIVATE_KEY_FILE)) {
  console.error(`No private key at ${PRIVATE_KEY_FILE}. Run \`npm run keygen\` first (or set ZENTYR_SIGNING_KEY).`);
  process.exit(1);
}

const privateKey = crypto.createPrivateKey(fs.readFileSync(PRIVATE_KEY_FILE));
const body = signableBody(fs.readFileSync(SCRIPT_FILE, 'utf8'));
const signature = crypto.sign(digestFor(privateKey), Buffer.from(body, 'utf8'), privateKey).toString('base64');
const signed = `${body}${SIGNATURE_PREFIX}${signature}\n`;

// Refuse to write a signature the committed public key would reject.
if (fs.existsSync(PUBLIC_KEY_FILE)) {
  const result = verifyPayload(signed, fs.readFileSync(PUBLIC_KEY_FILE, 'utf8').trim(), crypto);
  if (!result.ok) {
    console.error(`Signature check against ${PUBLIC_KEY_FILE} failed: ${result.reason}.`);
    console.error('The private key does not match the committed public key.');
    process.exit(1);
  }
}

fs.writeFileSync(SCRIPT_FILE, signed);
console.log('zentyr.js signed.');
