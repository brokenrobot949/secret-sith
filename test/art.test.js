'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const art = require('../js/art.js');
const { SETUPS, CHAMBER_NAMES, SHARED, SITH_ONLY } = require('../js/engine.js');

const pictures = () => [
  art.wordmark(), art.role(true), art.role(false),
  ...Object.values(SETUPS).map((s) => art.scene(s.lightGoal)),
  ...CHAMBER_NAMES.map((_, k) => art.room(k)),
  ...art.PEOPLE.map((_, i) => art.portrait(i)),
  ...Object.keys(art.CARDS).map((k) => art.card(k)),
  ...art.RANKS.map((_, k) => art.rank(k)),
  ...Object.keys(art.ICONS).flatMap((k) => ['iron', 'bronze', 'silver', 'gold'].map((m) => art.medal(k, m))),
];

test('there is a face for every seat and a picture for every chamber', () => {
  assert.equal(art.PEOPLE.length, Math.max(...Object.keys(SETUPS).map(Number)));
  assert.equal(art.ROOMS.length, CHAMBER_NAMES.length);
});

test('there is a picture for every card', () => {
  assert.deepEqual(Object.keys(art.CARDS).sort(), ['back', 'light', 'dark', ...SHARED, ...SITH_ONLY].sort());
});

test('the bridge has one lantern for each step of the Light track', () => {
  Object.values(SETUPS).forEach((s) => assert.equal(art.scene(s.lightGoal).split('class="lamp"').length - 1, s.lightGoal));
});

test('no picture has a broken number, a missing gradient or an outside link', () => {
  const defs = art.defs();
  pictures().forEach((svg) => {
    assert.doesNotMatch(svg, /NaN|undefined|https?:/);
    [...svg.matchAll(/fill="url\(#([\w-]+)\)"/g)].forEach(([, id]) => assert.ok(defs.includes(`id="${id}"`), `no gradient called ${id}`));
  });
});
