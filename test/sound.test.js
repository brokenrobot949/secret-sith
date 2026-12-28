'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CUES, isOn, turn, wake, play } = require('../js/sound.js');
const { SHARED, SITH_ONLY } = require('../js/engine.js');

const ui = fs.readFileSync(path.join(__dirname, '../js/ui.js'), 'utf8');
const press = Object.fromEntries([.../const PRESS = \{(.*?)\};/s.exec(ui)[1].matchAll(/'?([\w-]+)'?: '(\w+)'/g)].map((m) => [m[1], m[2]]));

test('every part of every sound is something the browser can play', () => {
  Object.entries(CUES).forEach(([name, parts]) => {
    assert.ok(parts.length, `${name} is empty`);
    parts.forEach((p) => {
      assert.ok(!p.wave !== !p.pass, `${name} has a part that is not exactly one of a tone or a noise`);
      // A slide or fade that starts or ends at zero is an error in the Web Audio API.
      [p.hz, p.vol, p.len, p.to === undefined ? 1 : p.to].forEach((x) => assert.ok(x > 0, `${name} has a part with a missing number`));
      assert.ok(p.at >= 0 && p.vol <= 1 && (p.rise || 0.004) < p.len, `${name} has a part that is out of range`);
      assert.ok(p.at + p.len < 4, `${name} goes on too long`);
    });
  });
});

test('there is a sound for every card that can turn up, and for every sound the table asks for', () => {
  // A Light and a Search make no noise of their own, and a Veil is a Dark by the time it is turned over.
  [...SHARED, ...SITH_ONLY, 'dark'].filter((k) => !['search', 'veil'].includes(k)).forEach((k) => assert.ok(CUES[k], `no sound for ${k}`));
  const asked = [...ui.matchAll(/sound\.play\(([^;]*)\);/g)].flatMap((m) => [...m[1].matchAll(/[?:(]\s*'(\w+)'|^'(\w+)'/g)].map((x) => x[1] || x[2]));
  assert.ok(asked.length > 8);
  [...asked, ...Object.values(press)].forEach((k) => assert.ok(CUES[k], `no sound called ${k}`));
});

test('the sounds for secret choices are the same whatever the secret is', () => {
  assert.equal(press.turn, 'flip');
  assert.equal(press.look, 'flip');
  assert.equal(press.play, 'card');
  assert.equal(press['play-picked'], 'card'); // the same card, played from the tray on a phone
  assert.equal(press.move, 'tap'); // one entry for all three moves in a duel
  assert.equal(press.report, undefined); // only a Sith has two reports to choose from
});

test('it stays quiet, without an error, where there is no sound to be had', () => {
  assert.equal(isOn(), true);
  wake();
  play('dark');
  turn(false);
  assert.equal(isOn(), false);
  play('dark');
  turn(true);
});
