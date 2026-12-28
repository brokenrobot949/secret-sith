'use strict';
// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const bots = require('../js/bots.js');
const { playGame } = require('../tools/simulate.js');

const names = (n) => Array.from({ length: n }, (_, i) => 'P' + i);
// A five-player game where P0 is the Sith and P1 is the first Warden.
function game(config) {
  const s = engine.createGame({ names: names(5), seed: 1, sith: [0], config });
  s.warden = 1;
  return s;
}
const ALL_LIGHT = { omens: { light: 12, dark: 0 } };
const ALL_DARK = { omens: { light: 0, dark: 12 } };
const watch = (s, groups, cards) => {
  engine.assign(s, groups);
  engine.everyone(s).forEach((i) => engine.act(s, i, cards[i] || 'light'));
};

test('deals the right number of Sith at every table size', () => {
  [5, 6, 7, 8].forEach((n) => {
    const s = engine.createGame({ names: names(n), seed: n });
    assert.equal(s.players.filter((p) => p.isSith).length, engine.SETUPS[n].sith);
    assert.equal(engine.SETUPS[n].sizes.reduce((a, b) => a + b), n);
  });
  assert.throws(() => engine.createGame({ names: names(4) }));
  assert.throws(() => engine.createGame({ names: names(9) }));
});

test('one player can choose a side, and everybody else is still dealt at random', () => {
  [5, 6, 7, 8].forEach((n) => [0, n - 1].forEach((seat) => [true, false].forEach((sith) => {
    const partners = new Set();
    for (let seed = 0; seed < 200; seed++) {
      const s = engine.createGame({ names: names(n), seed, side: { seat, sith } });
      const dealt = s.players.flatMap((p, i) => (p.isSith ? [i] : []));
      assert.equal(dealt.length, engine.SETUPS[n].sith);
      assert.equal(s.players[seat].isSith, sith);
      assert.equal(s.players[seat].once.includes('veil'), sith);
      dealt.filter((i) => i !== seat).forEach((i) => partners.add(i));
    }
    assert.equal(partners.size, sith && engine.SETUPS[n].sith === 1 ? 0 : n - 1);
  })));
});

test('a chamber kindles when two people keep the Light and no Dark turns up', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 2: 'ward', 3: 'search' });
  engine.search(s, 3, 4);
  engine.report(s, 3, 'clean');
  assert.equal(s.phase, 'reveal');
  assert.deepEqual(s.history[0].chambers.map((c) => c.kindled), [true, false], 'one Light is not enough in the pair');
  assert.equal(s.light, 1);
  assert.equal(s.shadow, 0);
});

test('a Beacon kindles its chamber alone, and a second one adds nothing', () => {
  let s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'beacon', 1: 'beacon', 3: 'beacon', 4: 'ward' });
  assert.equal(s.light, 2);
  s = game(ALL_DARK);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'beacon', 3: 'beacon' });
  assert.deepEqual([s.light, s.shadow], [0, 2], 'any Dark puts it out');
});

test('every Dark card, played or dealt as an omen, moves the Shadow one step', () => {
  const s = game(ALL_DARK);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'dark' });
  assert.equal(s.shadow, 3);
  assert.equal(s.light, 0);
});

test('each Ward stops one step of Shadow, in its own chamber only', () => {
  let s = game(ALL_DARK);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'dark', 1: 'ward' });
  assert.deepEqual(s.history[0].chambers.map((c) => [c.stopped, c.shadowSteps]), [[1, 1], [0, 1]]);
  assert.equal(s.shadow, 2);
  s = game(ALL_DARK);
  watch(s, [[0, 1, 2], [3, 4]], { 3: 'ward', 4: 'ward' });
  assert.equal(s.shadow, 1);
  assert.equal(s.light, 0, 'a chamber saved by a Ward still does not kindle');
});

test('an Eclipse moves the Shadow two steps and shows itself', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'eclipse', 1: 'ward' });
  const [c] = s.history[0].chambers;
  assert.deepEqual([c.eclipse, c.dark, c.stopped, c.shadowSteps], [1, 0, 1, 1]);
});

test('a Veil fools a searcher but is a plain Dark card on the table', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'veil', 1: 'search' });
  assert.equal(engine.search(s, 1, 0), 'light');
  assert.equal(engine.viewFor(s, 1).chamber.dark, 1, 'the searcher still sees that something was wrong');
  assert.doesNotMatch(JSON.stringify(engine.viewFor(s, 1)), /veil/);
  engine.report(s, 1, 'clean');
  assert.deepEqual([s.history[0].chambers[0].dark, s.shadow], [1, 1]);
  assert.doesNotMatch(JSON.stringify(s.history), /veil/, 'the public record never names a Veil');
  assert.equal(s.secrets[0][0], 'veil');
});

test('Jedi may not play Sith cards or misreport a search; the Sith may lie', () => {
  const s = game(ALL_LIGHT);
  engine.assign(s, [[0, 1, 2], [3, 4]]);
  ['dark', 'veil', 'eclipse'].forEach((card) => assert.throws(() => engine.act(s, 1, card), /Only a Sith/));
  assert.throws(() => engine.act(s, 1, 'omen'), /Unknown card/);
  [['light', 2], ['light', 3], ['light', 4], ['search', 0], ['search', 1]].forEach(([c, i]) => engine.act(s, i, c));
  assert.equal(engine.search(s, 1, 2), 'light');
  assert.throws(() => engine.report(s, 1, 'sabotage'), /truth/);
  engine.report(s, 1, 'clean');
  engine.search(s, 0, 2);
  engine.report(s, 0, 'sabotage');
  assert.equal(s.phase, 'reveal');
});

test('shared cards are spent, and come back when you are Warden', () => {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }));
  watch(s, [[0, 1, 2], [3, 4]], { 2: 'ward', 3: 'beacon' });
  engine.proceed(s);
  assert.equal(s.warden, 2);
  assert.deepEqual(engine.playable(s, 2), ['light', 'search', 'beacon']);
  engine.assign(s, [[2, 3, 4], [0, 1]]);
  assert.deepEqual(engine.playable(s, 2), ['light', 'search', 'ward', 'beacon']);
  assert.throws(() => engine.act(s, 3, 'beacon'), /spent/);
});

test('a Veil and an Eclipse are gone for good, even for the Warden', () => {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99, shadowGoal: 99 }));
  s.warden = 4;
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'eclipse' });
  engine.proceed(s);
  assert.equal(s.warden, 0);
  engine.assign(s, [[2, 3, 4], [0, 1]]);
  assert.deepEqual(engine.playable(s, 0), ['light', 'search', 'ward', 'beacon', 'dark', 'veil']);
  assert.throws(() => engine.act(s, 0, 'eclipse'), /spent/);
});

// ---------- the rooms ----------
const TRIO = [[0, 1, 2], [3, 4]];
const inRooms = (rooms, config) => game(Object.assign({ powers: true, rooms }, config));

test('each game draws the right number of different rooms, and every room turns up', () => {
  const seen = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const n = 5 + (seed % 4);
    const ids = engine.createGame({ names: names(n), seed }).rooms.map((r) => r.id);
    assert.equal(ids.length, engine.SETUPS[n].sizes.length);
    assert.equal(new Set(ids).size, ids.length, 'no room twice in one game');
    ids.forEach((id) => seen.add(id));
  }
  assert.equal(seen.size, engine.ROOMS.length);
});

test('rooms do nothing special unless powers are on', () => {
  engine.ROOMS.forEach(({ id }) => {
    const [r] = game({ rooms: [id, 'stair'] }).rooms;
    assert.deepEqual([r.rule, r.power], [null, engine.PLAIN]);
    assert.notDeepEqual(inRooms([id, 'stair']).rooms[0].power, engine.PLAIN);
  });
  assert.equal(game({ rooms: ['crypt', 'stair'] }).config.shadowGoal, engine.SETUPS[5].shadowGoal);
});

test('Lantern Stair: one Light is enough', () => {
  const s = inRooms(['echo', 'stair'], ALL_LIGHT);
  watch(s, TRIO, { 0: 'ward', 1: 'ward', 3: 'ward' });
  assert.deepEqual(s.history[0].chambers.map((c) => c.kindled), [false, true]);
  const t = inRooms(['echo', 'stair'], ALL_LIGHT);
  watch(t, TRIO, { 3: 'ward', 4: 'ward' });
  assert.equal(t.history[0].chambers[1].kindled, false, 'the omen alone does not kindle it');
});

test('Still Pool: the omen is set apart, there and nowhere else', () => {
  const s = inRooms(['pool', 'archive'], ALL_DARK);
  watch(s, TRIO, {});
  const [pool, archive] = s.history[0].chambers;
  assert.deepEqual([pool.omens, archive.omens], [['dark'], undefined]);
  assert.equal(s.chambers[0].cards.at(-1), 'dark');
  assert.equal(engine.isProof(pool), false);
  const t = inRooms(['pool', 'archive'], ALL_LIGHT);
  watch(t, TRIO, { 0: 'dark' });
  assert.equal(engine.isProof(t.history[0].chambers[0]), true, 'one Dark that was not the omen gives a Sith away');
});

test('Long Archive: a Search played there is kept, and one played elsewhere is spent', () => {
  const s = inRooms(['archive', 'pool'], ALL_LIGHT);
  watch(s, TRIO, { 1: 'search', 3: 'search' });
  assert.deepEqual([1, 3].map((i) => engine.hasSearch(s, i)), [true, false]);
});

test('Sunken Crypt: Dark counts double, an Eclipse does not, and the Shadow needs one more step', () => {
  const s = inRooms(['crypt', 'pool'], ALL_DARK);
  assert.equal(s.config.shadowGoal, engine.SETUPS[5].shadowGoal + 1);
  watch(s, TRIO, { 0: 'dark', 1: 'ward' });
  assert.deepEqual(s.history[0].chambers.map((c) => c.shadowSteps), [3, 1]);
  const t = inRooms(['crypt', 'pool'], ALL_LIGHT);
  watch(t, TRIO, { 0: 'eclipse' });
  assert.equal(t.shadow, 2);
});

test('Shield Hall: a Ward counts as a Light too', () => {
  const s = inRooms(['pool', 'hall'], ALL_LIGHT);
  watch(s, TRIO, { 3: 'ward' });
  assert.equal(s.history[0].chambers[1].kindled, true);
});

test('Signal Tower: a Beacon kindles it through a Dark, and the Shadow still moves', () => {
  const s = inRooms(['tower', 'pool'], ALL_DARK);
  watch(s, TRIO, { 1: 'beacon', 3: 'beacon' });
  assert.deepEqual(s.history[0].chambers.map((c) => [c.kindled, c.shadowSteps]), [[true, 1], [false, 1]]);
});

test('Moon Forge: gives back a spent Ward and Beacon, but not a Search or a Sith card', () => {
  const s = inRooms(['pool', 'forge'], Object.assign({ lightGoal: 99, shadowGoal: 99 }, ALL_LIGHT));
  s.warden = 1;
  watch(s, TRIO, { 0: 'eclipse', 3: 'ward', 4: 'search' });
  engine.search(s, 4, 3);
  engine.report(s, 4, 'clean');
  engine.proceed(s);
  engine.assign(s, [[1, 2, 4], [0, 3]]);
  assert.deepEqual(engine.playable(s, 3), ['light', 'search', 'ward', 'beacon']);
  assert.equal(engine.hasSearch(s, 4), false);
  assert.equal(engine.playable(s, 0).includes('eclipse'), false);
});

test('Wind Gallery: two omens, and neither counts as a person', () => {
  const s = inRooms(['gallery', 'pool'], ALL_LIGHT);
  watch(s, TRIO, { 0: 'ward', 1: 'ward' });
  assert.equal(s.chambers[0].cards.length, 5);
  assert.equal(s.history[0].chambers[0].kindled, false);
  const t = inRooms(['gallery', 'pool'], ALL_DARK);
  watch(t, TRIO, {});
  assert.equal(t.history[0].chambers[0].shadowSteps, 2);
  assert.equal(engine.isProof(t.history[0].chambers[0]), false, 'two Dark cards could both be omens');
});

test('Echo Chamber: a Sith has to tell the truth about a Search', () => {
  const s = inRooms(['echo', 'pool'], ALL_LIGHT);
  watch(s, TRIO, { 0: 'search' });
  engine.search(s, 0, 1);
  assert.throws(() => engine.report(s, 0, 'sabotage'), /Nobody can lie/);
  engine.report(s, 0, 'clean');
  assert.equal(s.phase, 'reveal');
});

test('bots read a Dark in the light of the room it turned up in', () => {
  const read = (rooms, config, cards) => {
    const s = inRooms(rooms, Object.assign({ lightGoal: 99, shadowGoal: 99 }, config));
    watch(s, TRIO, cards);
    return bots.suspicion(engine.viewFor(s, 4), null, true);
  };
  const upstairs = (sus) => sus[0] + sus[1] + sus[2];
  assert.ok(upstairs(read(['pool', 'stair'], ALL_LIGHT, { 0: 'dark' })) > 0.999, 'not the omen, so a person');
  assert.ok(Math.abs(upstairs(read(['pool', 'stair'], ALL_DARK, {})) - 0.6) < 1e-9, 'the omen, so all five are as likely as before');
  assert.ok(upstairs(read(['gallery', 'stair'], ALL_DARK, {})) < 0.9, 'two omens can explain two Dark cards');
});

test('two people who search each other learn nothing and the vigil carries on', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], { 3: 'search', 4: 'search' });
  assert.equal(s.phase, 'reveal');
});

test('no group may keep watch together two vigils running', () => {
  const s = game(ALL_LIGHT);
  watch(s, [[0, 1, 2], [3, 4]], {});
  engine.proceed(s);
  assert.match(engine.assignmentProblem(s, [[2, 1, 0], [4, 3]]), /two vigils running/);
  assert.equal(engine.assignmentProblem(s, [[0, 1, 3], [2, 4]]), null);
  assert.match(engine.assignmentProblem(s, [[0, 1], [2, 3]]), /Fill every seat/);
});

// Plays to the first tribunal, which is held on vigil 2.
function toTribunal(config) {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }, config));
  watch(s, [[0, 1, 2], [3, 4]], {});
  engine.proceed(s);
  assert.equal(s.phase, 'assign', 'the first vigil has no tribunal');
  watch(s, [[0, 1, 3], [2, 4]], {});
  engine.proceed(s);
  assert.equal(s.phase, 'tribunal');
  return s;
}

test('a conviction needs more than half the table and ends the game', () => {
  let s = toTribunal();
  engine.vote(s, { 1: 0, 2: 0 });
  assert.equal(s.phase, 'assign');
  assert.equal(s.vigil, 3);
  s = toTribunal();
  engine.vote(s, { 1: 0, 2: 0, 3: 0 });
  assert.deepEqual([s.winner, s.reason], ['jedi', 'convicted']);
  s = toTribunal();
  engine.vote(s, { 0: 1, 2: 1, 3: 1 });
  assert.deepEqual([s.winner, s.reason], ['sith', 'wrongConviction']);
  assert.throws(() => engine.vote(toTribunal(), { 1: 1 }), /somebody else/);
});

test('a full Shadow beats a full Light on the same vigil', () => {
  const s = game({ lightGoal: 0, shadowGoal: 2, omens: ALL_DARK.omens });
  watch(s, [[0, 1, 2], [3, 4]], {});
  engine.proceed(s);
  assert.equal(s.winner, 'sith');
});

test('a view never gives away hidden roles or cards', () => {
  const s = engine.createGame({ names: names(6), seed: 3, sith: [0] });
  engine.assign(s, [[0, 1], [2, 3], [4, 5]]);
  engine.act(s, 0, 'dark');
  const view = engine.viewFor(s, 1);
  assert.equal(view.sith, null);
  assert.equal(view.isSith, false);
  assert.doesNotMatch(JSON.stringify(view), /"isSith":true|"plays"|"cards"|"once"/);
});

test('nobody can tell from a view that a face-down card has been spent', () => {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }));
  watch(s, [[0, 1, 2], [3, 4]], { 3: 'ward', 4: 'beacon' });
  assert.deepEqual(engine.viewFor(s, 1).players[3], { name: 'P3', hasSearch: true });
});

test('bots know that only a person could have played an Eclipse', () => {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }));
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'eclipse' });
  const read = bots.suspicion(engine.viewFor(s, 1), null);
  assert.ok(read[3] + read[4] < 1e-9, 'the other chamber is in the clear');
  assert.ok(Math.abs(read[0] + read[2] - 1) < 1e-9);
});

test('a public record is weighed the same whoever is secretly the Sith', () => {
  const s = playGame(6, 42);
  const read = () => bots.suspicion(engine.viewFor(s, 0), null, true);
  const before = read();
  s.players.forEach((p) => { p.isSith = !p.isSith; });
  assert.deepEqual(read(), before);
  assert.ok(Math.abs(before.reduce((a, b) => a + b) - 1) < 1e-9);
});

test('bots catch a report that the cards on the table disprove', () => {
  const s = game(Object.assign({}, ALL_LIGHT, { lightGoal: 99 }));
  watch(s, [[0, 1, 2], [3, 4]], { 0: 'search' });
  engine.search(s, 0, 1);
  engine.report(s, 0, 'sabotage'); // there was none in that chamber
  const read = bots.suspicion(engine.viewFor(s, 3), null);
  assert.ok(read[0] > 0.99, `suspicion of the liar was ${read[0]}`);
});
