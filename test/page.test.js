const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const { renderPage } = require('../lib/page');

const html = renderPage([]);

// Runs the page's own inline scripts against a stub browser, then optionally clicks the switch.
function runPage({ saved, systemDark, click } = {}) {
  const store = new Map(saved ? [['theme', saved]] : []);
  const listeners = {};
  const root = { dataset: {} };
  const button = {
    textContent: '',
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, handler) { listeners[type] = handler; },
  };
  const context = {
    document: {
      documentElement: root,
      getElementById: (id) => (id === 'theme-toggle' ? button : null),
    },
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    },
    window: { matchMedia: () => ({ matches: Boolean(systemDark) }) },
  };
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  scripts.forEach((code) => vm.runInNewContext(code, context));
  if (click) listeners.click();
  return { theme: root.dataset.theme, label: button.textContent, saved: store.get('theme') };
}

test('the page has a dark mode switch', () => {
  assert.match(html, /id="theme-toggle"/);
  assert.match(html, />Dark mode</);
});

test('a saved dark choice is applied when the page loads', () => {
  const page = runPage({ saved: 'dark' });
  assert.strictEqual(page.theme, 'dark');
  assert.strictEqual(page.label, 'Light mode');
});

test('clicking the switch turns the page dark and remembers it', () => {
  const page = runPage({ saved: 'light', click: true });
  assert.strictEqual(page.theme, 'dark');
  assert.strictEqual(page.saved, 'dark');
  assert.strictEqual(page.label, 'Light mode');
});

test('without a saved choice the system preference decides', () => {
  assert.strictEqual(runPage({ systemDark: true }).theme, 'dark');
  assert.strictEqual(runPage({ systemDark: false }).theme, 'light');
});
