// esbuild configuration shared by the build script and the test suite.
'use strict';
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { signableBody } = require('../loader/zentyr_loader.js');

const root = path.join(__dirname, '..');

function readVersion() {
  return fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
}

function buildOptions() {
  const version = readVersion();
  const logo = fs.readFileSync(path.join(root, 'assets', 'brand-logo.png')).toString('base64');
  return {
    entryPoints: [path.join(root, 'src', 'index.js')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['chrome110'],
    charset: 'utf8',
    legalComments: 'none',
    banner: {
      js: `/**\n *  ZENTYR Quest Engine v${version}\n *  GENERATED FILE — edit src/ and run \`npm run release\`.\n */`,
    },
    define: {
      __ZENTYR_VERSION__: JSON.stringify(version),
      __ZENTYR_BRAND_LOGO__: JSON.stringify(`data:image/png;base64,${logo}`),
    },
    logLevel: 'warning',
  };
}

/** Returns the unsigned bundle text, normalized exactly as it will be signed. */
function bundleSync() {
  const result = esbuild.buildSync(buildOptions());
  return signableBody(result.outputFiles[0].text);
}

module.exports = { root, readVersion, bundleSync };
