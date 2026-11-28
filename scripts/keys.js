// Shared paths for the signing key pair.
'use strict';
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');

module.exports = {
  // Public half: committed to the repo and compiled into the EXE.
  PUBLIC_KEY_FILE: path.join(root, 'keys', 'zentyr-public.key'),
  // Private half: NEVER commit it. Kept in your user profile by default.
  PRIVATE_KEY_FILE: process.env.ZENTYR_SIGNING_KEY || path.join(os.homedir(), '.zentyr', 'zentyr-signing-key.pem'),
  SCRIPT_FILE: path.join(root, 'zentyr.js'),
};
