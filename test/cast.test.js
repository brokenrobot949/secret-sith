'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');
const { PEOPLE, byId, draw, say } = require('../js/cast.js');
const { MAX_LENGTH } = require('../js/names.js');

const TOPICS = { wait: [], lean: ['name'], stained: ['name', 'count'], proof: ['name', 'room'], eclipse: ['name', 'room'], lie: ['name', 'room'], found: ['name'], denied: ['name'] };

test('there are more characters than seats, each with a name of their own that fits', () => {
  assert.ok(PEOPLE.length >= 2 * Math.max(...Object.keys(engine.SETUPS)));
  ['id', 'name', 'about'].forEach((k) => assert.equal(new Set(PEOPLE.map((p) => p[k])).size, PEOPLE.length));
  PEOPLE.forEach((p) => {
    assert.ok(p.name.length <= MAX_LENGTH, p.name);
    assert.equal(byId(p.id), p);
  });
});

test('everybody has something to say about everything, in words nobody else uses', () => {
  const heard = new Set();
  PEOPLE.forEach((p) => {
    assert.deepEqual(Object.keys(p.voice), Object.keys(TOPICS), p.name);
    Object.entries(p.voice).forEach(([topic, lines]) => lines.forEach((line) => {
      assert.ok(!heard.has(line), `said twice: ${line}`);
      heard.add(line);
      const uses = [...line.matchAll(/\{(\w+)\}/g)].map((m) => (m[1] === 'first' ? 'name' : m[1]));
      uses.forEach((k) => assert.ok(TOPICS[topic].includes(k), `${p.name} cannot know {${k}} for ${topic}`));
      // An accusation has to say who it means, or call them by name to their face.
      if (topic !== 'wait') assert.ok(uses.includes('name'), `accuses nobody: ${line}`);
      assert.doesNotMatch(say(line, { name: 'Ada Bell', room: 'Still Pool', count: 2 }), /[{}]|undefined/);
      assert.match(say(line, { name: 'Ada Bell', room: 'Still Pool', count: 2 }), /^[A-Z].*[.?!]$/);
    }));
  });
});

test('a random table is an ordinary table', () => {
  const mean = (f) => PEOPLE.reduce((t, p) => t + f(p), 0) / PEOPLE.length;
  const near = (value, want, by, what) => assert.ok(Math.abs(value - want) <= by, `${what} averages ${value}`);
  near(mean((p) => p.trust), 0.725, 0.04, 'trust');
  near(mean((p) => p.nerve), 0, 0.015, 'nerve');
  ['gut', 'sway', 'bold'].forEach((k) => near(mean((p) => p[k]), 1, 0.12, k));
  near(mean((p) => p.dare), 0, 0.015, 'dare');
  ['light', ...engine.SHARED].forEach((k) => near(mean((p) => p.likes[k] || 0), 0, 0.01, `a taste for ${k}`));
  // A card only a Sith can play would give the player away.
  PEOPLE.forEach((p) => Object.keys(p.likes).forEach((k) => assert.ok(['light', ...engine.SHARED].includes(k))));
});

test('a table is drawn at random, with nobody at it twice', () => {
  const rng = engine.makeRng(4);
  const seen = new Set();
  for (let g = 0; g < 200; g++) {
    const table = draw(8, rng);
    assert.equal(new Set(table).size, 8);
    table.forEach((p) => seen.add(p));
  }
  assert.equal(seen.size, PEOPLE.length);
});

test('asking for a character by name gets them, in that seat and no other', () => {
  const rng = engine.makeRng(5);
  for (let g = 0; g < 200; g++) {
    const table = draw(6, rng, ['', 'Sorrel Vane', 'Somebody Else', '', 'Sorrel Vane', '']);
    assert.equal(table[1].id, 'sorrel');
    assert.equal(new Set(table).size, 6);
  }
  // However it was typed.
  ['sorrel vane', 'SORREL VANE', ' Sorrel  Vane '].forEach((typed) => assert.equal(draw(5, rng, ['', '', typed])[2].id, 'sorrel', typed));
});

test('a number at the start of a sentence gets a capital', () => {
  assert.equal(say('{count} times, {first}! {count} times!', { name: 'Ada Bell', count: 3 }), 'Three times, Ada! Three times!');
  assert.equal(say('That is {count} times.', { count: 2 }), 'That is two times.');
});

test('nobody repeats a line until they have used up the others', () => {
  const s = engine.createGame({ names: ['A', 'B', 'C', 'D', 'E'], seed: 1, sith: [4], config: { firstTribunal: 1 } });
  s.warden = 0;
  engine.assign(s, [[0, 1, 2], [3, 4]]);
  [0, 1, 2, 3, 4].forEach((i) => engine.act(s, i, 'light'));
  engine.proceed(s);
  PEOPLE.forEach((p) => {
    const rng = engine.makeRng(9);
    const mind = bots.createMind(5, rng, p);
    Object.assign(mind, { hunch: [1, 1, 1, 1, 1], nerve: 0.05 }); // nothing to go on, so nobody to name
    const lines = p.voice.wait.map(() => bots.speak(engine.viewFor(s, 0), mind, rng));
    lines.forEach((x) => assert.equal(x.target, null));
    assert.deepEqual(lines.map((x) => x.text).sort(), p.voice.wait.slice().sort());
    assert.ok(p.voice.wait.includes(bots.speak(engine.viewFor(s, 0), mind, rng).text)); // and then they start again
  });
});
