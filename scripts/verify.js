#!/usr/bin/env node
// Verifies zentyr.js exactly the way the loader inside Discord will.
//   node scripts/verify.js [file]
'use strict';
const fs = require('fs');
const { verifyPayload } = require('../loader/zentyr_loader.js');
const { PUBLIC_KEY_FILE, SCRIPT_FILE } = require('./keys.js');

if (!fs.existsSync(PUBLIC_KEY_FILE)) {
  console.error(`No public key at ${PUBLIC_KEY_FILE}. Run \`npm run keygen\` and commit the public key.`);
  process.exit(1);
}
const file = process.argv[2] || SCRIPT_FILE;
const result = verifyPayload(fs.readFileSync(file, 'utf8'), fs.readFileSync(PUBLIC_KEY_FILE, 'utf8').trim());
if (!result.ok) {
  console.error(`${file}: REJECTED — ${result.reason}`);
  process.exit(1);
}
console.log(`${file}: signature OK`);
