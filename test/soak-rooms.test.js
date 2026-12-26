'use strict';
// The same 2,000 games as soak.test.js with room powers on. In its own file so the two run side by side.
const test = require('node:test');
const assert = require('node:assert/strict');
const { playGame } = require('../tools/simulate.js');

[5, 6, 7, 8].forEach((n) => test(`500 bot games with room powers and ${n} players all reach a legal ending`, () => {
  for (let g = 0; g < 500; g++) {
    const s = playGame(n, g, { powers: true });
    assert.ok(['light', 'convicted', 'shadow', 'wrongConviction'].includes(s.reason));
    assert.ok(s.vigil <= 25, `game ${g} ran ${s.vigil} vigils`);
  }
}));
