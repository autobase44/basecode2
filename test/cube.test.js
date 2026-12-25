const test = require('node:test');
const assert = require('node:assert');
const { renderCubePage, cubeScript } = require('../lib/cube');
const { renderPage } = require('../lib/page');

test('the cube page has a canvas and a hidden fallback message', () => {
  const html = renderCubePage();
  assert.match(html, /<canvas id="cube"/);
  assert.match(html, /<p id="fallback" hidden>3D is not available<\/p>/);
});

test('without WebGL the cube page shows "3D is not available"', () => {
  const canvas = { hidden: false, getContext: () => null };
  const fallback = { hidden: true };
  const document = { getElementById: (id) => (id === 'cube' ? canvas : fallback) };
  cubeScript(document, () => assert.fail('should not animate'));
  assert.strictEqual(fallback.hidden, false);
  assert.strictEqual(canvas.hidden, true);
});

test('the task list links to the cube page', () => {
  assert.match(renderPage([]), /<a href="\/cube">/);
});
