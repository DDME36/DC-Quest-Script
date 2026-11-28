#!/usr/bin/env node
// Bundles src/ into the single zentyr.js file that the loader downloads from GitHub.
//   node scripts/build.js           -> writes ./zentyr.js (unsigned; run `npm run sign` next)
//   node scripts/build.js --check   -> fails if ./zentyr.js is not the build of the current src/
'use strict';
const fs = require('fs');
const path = require('path');
const { root, readVersion, bundleSync } = require('./bundle.js');
const { signableBody } = require('../loader/zentyr_loader.js');

const outFile = path.join(root, 'zentyr.js');

try {
  const code = bundleSync();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(outFile) ? signableBody(fs.readFileSync(outFile, 'utf8')) : '';
    if (current !== code) {
      console.error('zentyr.js is out of date. Run `npm run release` and commit the result.');
      process.exit(1);
    }
    console.log('zentyr.js matches src/.');
  } else {
    fs.writeFileSync(outFile, code);
    console.log(`Built zentyr.js v${readVersion()} (${(Buffer.byteLength(code) / 1024).toFixed(1)} KB, unsigned).`);
  }
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
}
