const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'retire');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const mainManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));

function load({ openViews = 0, now = 1e6 } = {}) {
  const listeners = {};
  const store = {};
  const calls = { tabs: [], uninstall: 0, views: openViews };
  const on = name => ({ addListener: fn => { listeners[name] = fn; } });
  const browser = {
    runtime: { onInstalled: on('installed'), onStartup: on('startup'), getURL: p => `moz-extension://id/${p}` },
    tabs: { onRemoved: on('removed'), create: async o => { calls.tabs.push(o.url); calls.views++; } },
    storage: { local: { get: async k => ({ [k]: store[k] }), set: async o => Object.assign(store, o) } },
    extension: { getViews: () => Array(calls.views).fill({}) },
    management: { uninstallSelf: async () => { calls.uninstall++; } },
  };
  const clock = { now };
  vm.runInNewContext(fs.readFileSync(path.join(dir, 'background.js'), 'utf8'),
    { browser, Date: { now: () => clock.now } });
  return { listeners, store, calls, clock };
}

test('final Firefox version is 1.0.6 with the same add-on ID and no content scripts', () => {
  assert.equal(manifest.version, '1.0.6');
  assert.equal(manifest.browser_specific_settings.gecko.id, mainManifest.browser_specific_settings.gecko.id);
  assert.equal(manifest.content_scripts, undefined);
  assert.deepEqual(manifest.background, { scripts: ['background.js'] });
  assert.equal(require('../package.json').version, '1.0.6');
});

test('update opens the bundled notice and does not uninstall yet', async () => {
  const { listeners, calls } = load();
  await listeners.installed({ reason: 'update' });
  assert.deepEqual(calls.tabs, ['moz-extension://id/retired.html']);
  await listeners.removed(5);
  assert.equal(calls.uninstall, 0, 'another tab closing keeps the notice up');
});

test('closing the notice tab uninstalls the extension', async () => {
  const { listeners, calls } = load();
  await listeners.installed({ reason: 'update' });
  calls.views = 0;
  await listeners.removed(7);
  assert.equal(calls.uninstall, 1);
});

test('browser updates and unrelated tab closes before the notice do nothing', async () => {
  const { listeners, calls } = load();
  await listeners.installed({ reason: 'browser_update' });
  await listeners.removed(1);
  assert.deepEqual(calls.tabs, []);
  assert.equal(calls.uninstall, 0);
});

test('next browser start uninstalls, but not right after a startup update', async () => {
  const { listeners, calls, clock } = load();
  await listeners.installed({ reason: 'update' });
  await listeners.startup();
  assert.equal(calls.uninstall, 0);
  clock.now += 2 * 60 * 1000;
  await listeners.startup();
  assert.equal(calls.uninstall, 1);
});

test('notice page recommends Adblock Plus on addons.mozilla.org and offers removal', () => {
  const html = fs.readFileSync(path.join(dir, 'retired.html'), 'utf8');
  assert.match(html, /being retired/);
  assert.match(html, /href="https:\/\/addons\.mozilla\.org\/en-US\/firefox\/addon\/adblock-plus\/"/);
  assert.match(html, /id="remove"/);
  assert.match(fs.readFileSync(path.join(dir, 'retired.js'), 'utf8'), /management\.uninstallSelf\(\)/);
});
