'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');
const art = require('../js/art.js');
const profile = require('../js/profile.js');
const { playGame } = require('../tools/simulate.js');

const { MEDALS, TITLES, CARDS, XP, MEDAL_XP } = profile;
const cards = (o) => Object.assign(Object.fromEntries(CARDS.map((k) => [k, 0])), o);
// A plain Jedi loss that earns nothing special. Tests change only what they are about.
const game = (o) => Object.assign({
  at: 1, players: 6, side: 'jedi', won: false, reason: 'shadow', vigils: 3, shadowLeft: 0, cards: cards({ light: 3 }), last: 'light',
  votes: 0, hits: 0, against: 1, clinched: false, wards: 0, beacons: 0, finds: 0, fooled: 0, xp: XP.finish,
}, o);
const win = (o) => game(Object.assign({ won: true, reason: 'light', shadowLeft: 3 }, o));
const memory = (start) => { const data = { ...start }; return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } }; };

test('levels start at 1 and every threshold is exact', () => {
  assert.equal(profile.rankAt(0).level, 1);
  for (let level = 2; level < 40; level++) {
    assert.equal(profile.rankAt(profile.xpFor(level) - 1).level, level - 1);
    assert.equal(profile.rankAt(profile.xpFor(level)).level, level);
    assert.equal(profile.rankAt(profile.xpFor(level)).into, 0);
  }
});

test('each title begins at its level, and the last one has nothing after it', () => {
  TITLES.forEach(([level, title], k) => {
    assert.equal(profile.rankAt(profile.xpFor(level)).title, title);
    if (k) assert.equal(profile.rankAt(profile.xpFor(level) - 1).title, TITLES[k - 1][1]);
  });
  assert.equal(profile.rankAt(profile.xpFor(TITLES.at(-1)[0] + 5)).next, null);
});

test('a scripted game is summed up correctly from every seat', () => {
  const s = engine.createGame({ names: ['A', 'B', 'C', 'D', 'E'], humans: [true, true, true, true, true], rng: engine.makeRng(3), sith: [4], config: { omens: { light: 12, dark: 0 } } });
  // Vigil 1: a Ward stops a Dark, and a searcher in the other chamber finds nothing.
  s.warden = 0;
  engine.assign(s, [[0, 1, 4], [2, 3]]);
  [['ward'], ['light'], ['search'], ['light'], ['dark']].forEach(([c], i) => engine.act(s, i, c));
  engine.search(s, 2, 3);
  engine.report(s, 2, 'clean');
  engine.proceed(s);
  // Vigil 2: a Beacon kindles a chamber alone, and a Veil fools the searcher in the other.
  engine.assign(s, [[1, 2, 3], [0, 4]].map((g) => g));
  ['search', 'beacon', 'light', 'light', 'veil'].forEach((c, i) => { engine.act(s, i, s.players[i] && engine.playable(s, i).includes(c) ? c : 'light'); });
  engine.pendingSearchers(s).forEach((i) => { engine.search(s, i, 4); engine.report(s, i, 'clean'); });
  engine.proceed(s);
  engine.vote(s, { 0: 4, 1: 4, 2: 4, 3: null, 4: 0 });
  assert.equal(s.phase, 'over');

  const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((i) => profile.summarise(s, i, 9));
  assert.deepEqual([a.side, a.won, a.reason, a.vigils, a.players, a.at], ['jedi', true, 'convicted', 2, 5, 9]);
  assert.equal(a.wards, 1);
  assert.equal(a.cards.ward, 1);
  assert.deepEqual([a.votes, a.hits, a.against, a.clinched], [1, 1, 1, true]);
  assert.equal(b.beacons, 1);
  assert.deepEqual([c.finds, c.cards.search], [0, 1]);
  assert.deepEqual([d.votes, d.hits, d.clinched], [0, 0, false]);
  assert.deepEqual([e.side, e.won, e.votes, e.hits, e.against], ['sith', false, 1, 0, 3]);
  assert.deepEqual([e.cards.dark, e.cards.veil, e.last], [1, 1, 'veil']);
  assert.equal(a.xp, XP.finish + XP.jediWin + XP.vote + XP.ward);
  assert.equal(e.fooled, 1);
  assert.equal(e.xp, XP.finish + XP.fool);
});

test('summaries of real games add up, whoever is asking', () => {
  for (let k = 0; k < 120; k++) {
    const s = playGame(5 + (k % 4), k + 1);
    engine.everyone(s).forEach((i) => {
      const r = profile.summarise(s, i, k);
      assert.equal(r.won, r.side === s.winner);
      assert.equal(CARDS.reduce((t, c) => t + r.cards[c], 0), s.history.length);
      assert.equal(r.xp, profile.earnings(r).reduce((t, e) => t + e.xp, 0));
      assert.ok(r.wards <= r.cards.ward && r.beacons <= r.cards.beacon && r.finds <= r.cards.search && r.fooled <= r.cards.veil * 8);
      assert.ok(r.hits <= r.votes);
      if (r.clinched) assert.ok(r.won && r.reason === 'convicted');
      if (r.side === 'sith') assert.equal(r.wards + r.beacons + r.finds + r.hits, 0);
      else assert.equal(r.cards.dark + r.cards.veil + r.cards.eclipse, 0);
    });
  }
});

test('an unfinished game cannot be recorded', () => {
  const s = engine.createGame({ names: ['A', 'B', 'C', 'D', 'E'], humans: [true, false, false, false, false], rng: engine.makeRng(1) });
  assert.throws(() => profile.summarise(s, 0, 1));
});

test('totals split by side, table and ending', () => {
  const s = profile.stats([win({ vigils: 4 }), game({ side: 'sith', players: 5, vigils: 6 }), win({ side: 'sith', reason: 'shadow', players: 5, vigils: 2 }), win({ reason: 'convicted' })]);
  assert.deepEqual([s.all, s.jedi, s.sith], [{ played: 4, won: 3 }, { played: 2, won: 2 }, { played: 2, won: 1 }]);
  assert.deepEqual(s.sizes, [{ players: 5, played: 2, won: 1 }, { players: 6, played: 2, won: 2 }, { players: 7, played: 0, won: 0 }, { players: 8, played: 0, won: 0 }]);
  assert.deepEqual(s.reasons, { convicted: 1, duel: 0, light: 1, wrongConviction: 0, shadow: 2 });
  assert.deepEqual([s.duels, s.bested], [0, 0], 'games saved before there were duels still add up');
  assert.deepEqual(s.streak, { now: 2, best: 2 });
  assert.deepEqual([s.quickest, s.longest, s.vigils, s.cards.light], [2, 6, 15, 12]);
  const none = profile.stats([]);
  assert.deepEqual([none.all.played, none.quickest, none.longest, none.streak.best], [0, null, null, 0]);
});

// The shortest history that earns each achievement. One game fewer must not be enough.
const times = (n, o) => Array.from({ length: n }, () => o);
const EARNED_BY = {
  'first-watch': [game()], 'night-shift': times(10, game()), keeper: times(50, game()),
  defender: [win()], pillar: times(10, win()),
  'first-shadow': [win({ side: 'sith' })], 'long-shadow': times(5, win({ side: 'sith' })),
  'case-closed': [win({ clinched: true })],
  'never-in-doubt': [win({ votes: 2, hits: 2 })],
  'swift-justice': [win({ clinched: true, vigils: 2 })],
  'lantern-light': [win()],
  brink: [win({ shadowLeft: 1 })],
  'sharp-eyes': times(5, game({ finds: 1 })), 'hold-the-line': times(10, game({ wards: 1 })), lighthouse: times(10, game({ beacons: 1 })),
  'nothing-to-see': [game({ side: 'sith', fooled: 1 })],
  'total-eclipse': [win({ side: 'sith', reason: 'shadow', last: 'eclipse' })],
  'wrong-suspect': [win({ side: 'sith', reason: 'wrongConviction' })],
  'above-suspicion': [win({ side: 'sith', against: 0 })],
  'clean-hands': [win({ side: 'sith' })],
  'on-a-roll': times(3, win()), unstoppable: times(6, win()),
  'every-table': [5, 6, 7, 8].map((players) => win({ players })),
  'full-deck': [game({ cards: cards({ light: 1, search: 1, ward: 1, beacon: 1 }) }), game({ side: 'sith', cards: cards({ dark: 1, veil: 1, eclipse: 1 }) })],
  'long-night': [game({ vigils: 7 })],
};
test('every achievement can be earned, and not a game too early', () => {
  assert.deepEqual(Object.keys(EARNED_BY).sort(), MEDALS.map((m) => m.id).sort());
  MEDALS.forEach((m) => {
    const p = profile.blank();
    const games = EARNED_BY[m.id];
    games.forEach((g, k) => {
      const { medals } = profile.addGame(p, g);
      assert.equal(medals.includes(m), k === games.length - 1, `${m.name}, game ${k + 1} of ${games.length}`);
    });
  });
});

test('near misses do not earn achievements', () => {
  const missed = (id, ...games) => { const m = MEDALS.find((x) => x.id === id); assert.ok(m.value(games) < m.goal, m.name); };
  missed('never-in-doubt', win({ votes: 3, hits: 2 }), win({ votes: 1, hits: 1 }), game({ votes: 2, hits: 2 }));
  missed('brink', win({ side: 'sith', shadowLeft: 1 }), game({ shadowLeft: 1 }));
  missed('swift-justice', win({ clinched: true, vigils: 3 }));
  missed('clean-hands', win({ side: 'sith', cards: cards({ light: 2, veil: 1 }) }), win());
  missed('total-eclipse', win({ side: 'sith', reason: 'wrongConviction', last: 'eclipse' }));
  missed('on-a-roll', win(), win(), game(), win());
});

test('a game pays once, an achievement pays once, and the levels follow', () => {
  const p = profile.blank();
  const first = profile.addGame(p, win({ xp: 60 }));
  const bronze = first.medals.length; // First Watch, Defender, By Lantern Light
  assert.equal(first.before.xp, 0);
  assert.equal(first.after.xp, 60 + bronze * MEDAL_XP.bronze);
  assert.equal(first.after.level, 2);
  const second = profile.addGame(p, win({ xp: 60 }));
  assert.deepEqual(second.medals, []);
  assert.equal(second.after.xp - second.before.xp, 60);
  assert.equal(p.games.length, 2);
});

test('a player survives being saved and loaded', () => {
  const store = memory();
  const p = profile.blank();
  p.name = 'Someone';
  for (let k = 0; k < 12; k++) profile.addGame(p, profile.summarise(playGame(5 + (k % 4), k + 50), 0, 1000 + k));
  assert.equal(profile.save(store, p), true);
  assert.deepEqual(profile.load(store), p);
});

test('missing, damaged or blocked storage gives a new player instead of an error', () => {
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  [null, blocked, memory(), ...['', '{', 'null', '7', '[]', '{"games":{}}', '{"games":[null,7,{}],"medals":4}'].map((t) => memory({ [profile.KEY]: t }))]
    .forEach((s) => assert.deepEqual(profile.load(s), profile.blank()));
  assert.equal(profile.save(blocked, profile.blank()), false);
  assert.equal(profile.save(null, profile.blank()), false);
});

test('damaged games are dropped, good ones are kept, and long names are cut', () => {
  const good = game();
  const bad = [game({ xp: 1e300 }), game({ side: 'x' }), game({ players: 4 }), game({ cards: {} }), game({ vigils: null })];
  const p = profile.load(memory({ [profile.KEY]: JSON.stringify({ v: 1, name: 'x'.repeat(90), games: [good, ...bad], medals: { nonsense: 5 } }) }));
  assert.deepEqual(p.games, [good]);
  assert.equal(p.name.length, profile.NAME_LENGTH);
  assert.deepEqual(Object.keys(p.medals), ['first-watch']);
});

test('an achievement added in a later version is given for games already played', () => {
  const p = profile.load(memory({ [profile.KEY]: JSON.stringify({ v: 1, name: '', games: times(3, win({ at: 77 })), medals: {} }) }));
  assert.equal(p.medals['on-a-roll'], 77);
});

test('every achievement has a picture and its own name, and every title has a badge', () => {
  assert.equal(art.RANKS.length, TITLES.length);
  assert.equal(new Set(MEDALS.map((m) => m.name)).size, MEDALS.length);
  MEDALS.forEach((m) => { assert.ok(art.ICONS[m.icon], m.icon); assert.ok(MEDAL_XP[m.metal], m.metal); });
});
