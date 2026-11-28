// Loads the bundled engine (built fresh from src/) into an isolated VM with minimal DOM stubs.
'use strict';
const vm = require('node:vm');
const { bundleSync } = require('../../scripts/bundle.js');

let cachedBundle = null;
const bundle = () => (cachedBundle ??= bundleSync());

function createZentyrContext({ storage = new Map() } = {}) {
  const localStorageStub = {
    getItem(k) { return storage.has(k) ? storage.get(k) : null; },
    setItem(k, v) { storage.set(k, String(v)); },
    removeItem(k) { storage.delete(k); },
    clear() { storage.clear(); },
  };
  const element = () => ({
    style: { setProperty() {} },
    appendChild() {},
    setAttribute() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  });

  const sandbox = {
    window: { __ZENTYR_TEST__: true, localStorage: localStorageStub, addEventListener() {}, removeEventListener() {} },
    localStorage: localStorageStub,
    document: {
      head: { appendChild() {} },
      body: { appendChild() {}, classList: { contains() { return false; } } },
      documentElement: { classList: { contains() { return false; } } },
      getElementById() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      createElement: element,
      addEventListener() {},
      removeEventListener() {},
    },
    navigator: { clipboard: { writeText: async () => {} } },
    console: { log() {}, warn() {}, error() {}, debug() {} },
    setTimeout, clearTimeout, setInterval, clearInterval,
    // Share host built-ins so `instanceof Map` etc. work for values created by the tests.
    Date, Math, String, Number, Array, Object, Promise, Buffer, Set, Map, Error, JSON,
    MutationObserver: class { observe() {} disconnect() {} },
  };

  vm.createContext(sandbox);
  vm.runInContext(bundle(), sandbox);
  return sandbox.window.__zentyrTest;
}

/** JSON round-trip so objects created inside the VM compare equal with deepEqual. */
const toPlain = (value) => JSON.parse(JSON.stringify(value));

module.exports = { createZentyrContext, toPlain, bundle };
