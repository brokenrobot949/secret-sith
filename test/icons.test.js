'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const linked = (rel) => new RegExp(`<link rel="${rel}" href="([^"]+)"`).exec(page)[1];

// Reads the size and colour type from the start of a PNG file.
function png(file) {
  const b = fs.readFileSync(path.join(root, file));
  assert.equal(b.toString('latin1', 1, 4), 'PNG', `${file} is not a PNG`);
  return { size: `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, seeThrough: [4, 6].includes(b[25]) };
}

test('the iPhone icon is the right size and has no see-through parts', () => {
  assert.deepEqual(png(linked('apple-touch-icon')), { size: '180x180', seeThrough: false });
});

test('every icon in the manifest exists at the size it claims', () => {
  const { icons } = JSON.parse(fs.readFileSync(path.join(root, linked('manifest')), 'utf8'));
  icons.forEach((i) => assert.deepEqual(png(i.src), { size: i.sizes, seeThrough: false }));
  ['any', 'maskable'].forEach((p) => assert.ok(icons.some((i) => i.purpose === p && i.sizes === '512x512'), `no large ${p} icon`));
});
