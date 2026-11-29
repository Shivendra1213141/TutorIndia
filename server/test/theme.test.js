import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

const html = fs.readFileSync(new URL('../../client/index.html', import.meta.url), 'utf8');
const bootstrap = html.match(/<script id="theme-init">([\s\S]*?)<\/script>/)[1];
function browser({ stored = null, dark = false, storageBlocked = false, noMedia = false } = {}) {
  const values = new Map(stored === null ? [] : [['ts_theme', stored]]);
  const root = { dataset: {}, style: {} };
  const meta = { content: '', setAttribute(_name, value) { this.content = value; } };
  const window = new EventTarget();
  const media = new EventTarget();
  media.matches = dark;
  window.localStorage = {
    getItem(key) { if (storageBlocked) throw new Error('Storage unavailable'); return values.get(key) ?? null; },
    setItem(key, value) { if (storageBlocked) throw new Error('Storage unavailable'); values.set(key, value); },
  };
  if (!noMedia) window.matchMedia = () => media;
  vm.runInNewContext(bootstrap, { window, document: { documentElement: root, querySelector: () => meta }, Event });
  const system = (isDark) => { media.matches = isDark; media.dispatchEvent(new Event('change')); };
  const storage = (value, key = 'ts_theme') => {
    value === null ? values.delete('ts_theme') : values.set('ts_theme', value);
    const event = new Event('storage');
    Object.defineProperty(event, 'key', { value: key });
    window.dispatchEvent(event);
  };
  return { window, root, meta, values, system, storage, theme: window.__TUTORSETU_THEME__ };
}

test('theme is applied before styles load and follows the system on the first visit', () => {
  assert.ok(html.indexOf('id="theme-init"') < html.indexOf('rel="stylesheet"'));
  const dark = browser({ dark: true });
  assert.equal(dark.root.dataset.theme, 'dark');
  assert.equal(dark.root.style.colorScheme, 'dark');
  assert.equal(dark.meta.content, '#0c1120');
  assert.equal(dark.theme.getPreference(), 'system');
  assert.equal(browser().root.dataset.theme, 'light');
});

test('saved light/dark preferences override the system immediately and survive reload', () => {
  assert.equal(browser({ stored: 'light', dark: true }).root.dataset.theme, 'light');
  const view = browser({ stored: 'dark' });
  assert.equal(view.root.dataset.theme, 'dark');
  view.system(false);
  assert.equal(view.root.dataset.theme, 'dark');
  view.theme.setPreference('light');
  assert.equal(view.values.get('ts_theme'), 'light');
  assert.equal(view.meta.content, '#ffffff');
  assert.equal(browser({ stored: view.values.get('ts_theme'), dark: true }).root.dataset.theme, 'light');
});

test('system changes update the page only while the system preference is selected', () => {
  const view = browser();
  view.system(true);
  assert.equal(view.root.dataset.theme, 'dark');
  view.theme.setPreference('light');
  view.system(true);
  assert.equal(view.root.dataset.theme, 'light');
  view.theme.setPreference('system');
  assert.equal(view.root.dataset.theme, 'dark');
  view.system(false);
  assert.equal(view.root.dataset.theme, 'light');
});

test('theme preferences synchronize across tabs and notify the React control', () => {
  const view = browser();
  let changes = 0;
  view.window.addEventListener('tutorsetu:theme-change', () => changes++);
  view.storage('dark');
  assert.equal(view.root.dataset.theme, 'dark');
  assert.equal(view.theme.getPreference(), 'dark');
  assert.equal(changes, 1);
  view.storage(null, null);
  assert.equal(view.theme.getPreference(), 'system');
  assert.equal(view.root.dataset.theme, 'light');
});

test('blocked storage and unavailable system APIs do not prevent theme switching', () => {
  const blocked = browser({ storageBlocked: true, dark: true });
  assert.equal(blocked.root.dataset.theme, 'dark');
  blocked.theme.setPreference('light');
  assert.equal(blocked.root.dataset.theme, 'light');
  assert.equal(blocked.theme.getPreference(), 'light');
  const noMedia = browser({ noMedia: true });
  assert.equal(noMedia.root.dataset.theme, 'light');
  noMedia.theme.setPreference('dark');
  assert.equal(noMedia.root.dataset.theme, 'dark');
});

test('invalid stored values and invalid theme changes are ignored safely', () => {
  const view = browser({ stored: 'invalid', dark: true });
  assert.equal(view.theme.getPreference(), 'system');
  view.theme.setPreference('invalid');
  assert.equal(view.root.dataset.theme, 'dark');
  assert.equal(view.theme.getPreference(), 'system');
});

const css = fs.readFileSync(new URL('../../client/src/styles.css', import.meta.url), 'utf8');
const colors = (block) => Object.fromEntries([...block.matchAll(/--([a-z-]+):\s*(#[a-f\d]{6})\b/gi)].map((m) => [m[1], m[2]]));
const light = colors(css.match(/:root \{([\s\S]*?)\n\}/)[1]);
const dark = { ...light, ...colors(css.match(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/)[1]) };
function luminance(hex) {
  const values = hex.slice(1).match(/../g).map((v) => parseInt(v, 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
test('both palettes maintain readable contrast for text, links, controls and status messages', () => {
  for (const [name, palette] of [['light', light], ['dark', dark]]) {
    for (const [text, background] of [
      ['ink', 'paper'], ['ink', 'card'], ['muted', 'paper'], ['muted', 'card'], ['muted', 'input-bg'],
      ['pen', 'card'], ['pen', 'paper'], ['on-accent', 'pen'], ['sun-ink', 'sun'],
      ['ok', 'ok-soft'], ['margin', 'margin-soft'], ['warn', 'warn-soft'], ['on-ok', 'ok'],
    ]) {
      const a = luminance(palette[text]);
      const b = luminance(palette[background]);
      const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(contrast >= 4.5, `${name}: ${text} on ${background}: ${contrast.toFixed(2)}:1`);
    }
  }
});
