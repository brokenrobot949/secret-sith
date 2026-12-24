'use strict';
// Plays 2,000 whole games. In its own file so node --test runs it beside the rule tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const { playGame } = require('../tools/simulate.js');

[5, 6, 7, 8].forEach((n) => test(`500 bot games with ${n} players all reach a legal ending`, () => {
  for (let g = 0; g < 500; g++) {
    const s = playGame(n, g);
    assert.ok(['light', 'convicted', 'shadow', 'wrongConviction'].includes(s.reason));
    assert.ok(s.vigil <= 25, `game ${g} ran ${s.vigil} vigils`);
  }
}));
