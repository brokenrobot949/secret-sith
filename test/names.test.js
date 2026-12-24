'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { FIRST, LAST, MAX_LENGTH, randomName } = require('../js/names.js');
const { makeRng } = require('../js/engine.js');

const longest = (list) => Math.max(...list.map((x) => x.length));

test('every possible name fits in the name field', () => {
  const most = longest(FIRST[0]) + longest(FIRST[1]) + 1 + longest(LAST[0]) + longest(LAST[1]);
  assert.ok(most <= MAX_LENGTH, `the longest possible name is ${most} letters`);
});

test('names look like names, and vary', () => {
  const rng = makeRng(7);
  const seen = new Set(Array.from({ length: 200 }, () => randomName(rng)));
  seen.forEach((n) => assert.match(n, /^[A-Z][a-z]+ [A-Z][a-z]+$/));
  assert.ok(seen.size > 190, `only ${seen.size} different names in 200`);
});

test('a name already at the table is never handed out again', () => {
  const first = randomName(makeRng(3));
  assert.notEqual(randomName(makeRng(3), [first]), first);
});
