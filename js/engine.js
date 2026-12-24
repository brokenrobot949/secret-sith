/*
 * Secret Sith: rules engine.
 * No DOM, no bots: just the state of one game and the legal moves on it.
 * Runs as a plain <script> in the browser and through require() in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SecretSith = root.SecretSith || {}).engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Balance numbers, by player count. Tuned with tools/simulate.js.
  const SETUPS = {
    5: { sith: 1, lightGoal: 4, shadowGoal: 5, sizes: [3, 2] },
    6: { sith: 1, lightGoal: 5, shadowGoal: 6, sizes: [2, 2, 2] },
    7: { sith: 2, lightGoal: 4, shadowGoal: 7, sizes: [4, 3] },
    8: { sith: 2, lightGoal: 4, shadowGoal: 7, sizes: [4, 4] },
  };
  // The omen deck, reshuffled every vigil, and how many omens each chamber is dealt.
  const OMENS = { light: 8, dark: 4, perChamber: 1 };
  const FIRST_TRIBUNAL = 2; // nobody knows anything on the first night
  const CHAMBER_NAMES = ['Lantern Stair', 'Still Pool', 'Long Archive'];

  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createGame(opts) {
    const n = opts.names.length;
    if (!SETUPS[n]) throw new Error('Secret Sith needs 5 to 8 players.');
    const rng = opts.rng || makeRng(opts.seed === undefined ? Date.now() : opts.seed);
    const config = Object.assign({ omens: OMENS, firstTribunal: FIRST_TRIBUNAL }, SETUPS[n], opts.config || {});
    const order = shuffle(opts.names.map((_, i) => i), rng);
    const sith = opts.sith || order.slice(0, config.sith);
    const state = {
      config, rng,
      players: opts.names.map((name, i) => ({
        name, human: !!(opts.humans && opts.humans[i]), isSith: sith.includes(i), hasSearch: true,
      })),
      vigil: 1,
      warden: Math.floor(rng() * n),
      light: 0,
      shadow: 0,
      phase: 'assign',
      chambers: [],
      accusations: {},
      history: [],
      secrets: [], // what everyone really played, for the reveal at the end
      winner: null,
      reason: null,
    };
    return state;
  }

  const everyone = (s) => s.players.map((_, i) => i);
  const chamberOf = (s, i) => s.chambers.find((c) => c.members.includes(i));
  const groupKey = (g) => g.slice().sort((a, b) => a - b).join(',');

  function expect(s, phase) {
    if (s.phase !== phase) throw new Error(`Expected phase "${phase}" but the game is in "${s.phase}".`);
  }

  // Returns a sentence describing what is wrong, or null when the groups are legal.
  function assignmentProblem(s, groups) {
    const want = s.config.sizes.slice().sort().join();
    if (groups.map((g) => g.length).sort().join() !== want) return 'Fill every seat first.';
    const all = groups.flat();
    if (new Set(all).size !== all.length || groupKey(all) !== groupKey(everyone(s))) return 'Every player needs exactly one seat.';
    const last = s.history[s.history.length - 1];
    if (last) {
      const before = new Set(last.chambers.map((c) => groupKey(c.members)));
      if (groups.some((g) => before.has(groupKey(g)))) return 'No group may keep watch together two vigils running.';
    }
    return null;
  }

  function assign(s, groups) {
    expect(s, 'assign');
    const problem = assignmentProblem(s, groups);
    if (problem) throw new Error(problem);
    s.players[s.warden].hasSearch = true; // the Warden takes a spent Search card back
    s.chambers = groups.map((g, i) => ({
      name: CHAMBER_NAMES[i], members: g.slice(), ready: g.filter((m) => s.players[m].hasSearch), plays: {}, searches: [], omens: [], cards: null, light: 0, dark: 0, kindled: false,
    }));
    s.phase = 'act';
  }

  // card: 'light' | 'search' | 'dark'
  function act(s, i, card) {
    expect(s, 'act');
    const c = chamberOf(s, i);
    if (!c) throw new Error('That player is not on watch.');
    if (!['light', 'search', 'dark'].includes(card)) throw new Error('Unknown card.');
    if (card === 'dark' && !s.players[i].isSith) throw new Error('A Jedi may not play Dark.');
    if (card === 'search' && !s.players[i].hasSearch) throw new Error('That Search card is already spent.');
    c.plays[i] = card;
    if (everyone(s).every((p) => chamberOf(s, p).plays[p])) drawOmens(s);
  }

  function drawOmens(s) {
    const deck = shuffle([...Array(s.config.omens.light).fill('light'), ...Array(s.config.omens.dark).fill('dark')], s.rng);
    s.chambers.forEach((c) => {
      c.members.forEach((m) => { if (c.plays[m] === 'search') s.players[m].hasSearch = false; });
      c.omens = deck.splice(0, s.config.omens.perChamber);
      const hidden = c.members.filter((m) => c.plays[m] !== 'search').map((m) => c.plays[m]);
      c.cards = shuffle([...hidden, ...c.omens], s.rng);
      c.dark = c.cards.filter((k) => k === 'dark').length;
      c.light = c.cards.length - c.dark;
      c.kindled = c.light === c.members.length + s.config.omens.perChamber; // all Light, nobody searching
      c.searches = c.members.filter((m) => c.plays[m] === 'search').map((by) => ({ by, target: null, saw: null, says: null, done: false }));
    });
    // A searcher whose chambermates all searched as well has nobody to look at.
    s.chambers.forEach((c) => c.searches.forEach((q) => { if (!searchTargets(s, q.by).length) q.done = true; }));
    s.phase = 'search';
    if (!pendingSearchers(s).length) resolve(s);
  }

  const pendingSearchers = (s) => s.chambers.flatMap((c) => c.searches.filter((q) => !q.done).map((q) => q.by));
  const searchOf = (s, i) => chamberOf(s, i).searches.find((q) => q.by === i);
  function searchTargets(s, i) {
    const c = chamberOf(s, i);
    return c.members.filter((m) => m !== i && c.plays[m] !== 'search');
  }

  function search(s, i, target) {
    expect(s, 'search');
    const q = searchOf(s, i);
    if (!q || q.done) throw new Error('That player has no search to make.');
    if (q.target !== null) throw new Error('That search has already been made.');
    if (!searchTargets(s, i).includes(target)) throw new Error('You can only search a face-down card in your own chamber.');
    q.target = target;
    q.saw = chamberOf(s, i).plays[target];
    return q.saw;
  }

  function report(s, i, says) {
    expect(s, 'search');
    const q = searchOf(s, i);
    if (!q || q.target === null || q.done) throw new Error('Search first, then report.');
    if (!['light', 'dark'].includes(says)) throw new Error('Report Light or Dark.');
    if (!s.players[i].isSith && says !== q.saw) throw new Error('A Jedi must report the truth.');
    q.says = says;
    q.done = true;
    if (!pendingSearchers(s).length) resolve(s);
  }

  function resolve(s) {
    s.chambers.forEach((c) => {
      s.shadow += c.dark;
      if (c.kindled) s.light += 1;
    });
    s.history.push({
      vigil: s.vigil,
      warden: s.warden,
      chambers: s.chambers.map((c) => ({
        name: c.name, members: c.members.slice(), ready: c.ready.slice(), light: c.light, dark: c.dark, kindled: c.kindled,
        searches: c.searches.map((q) => ({ by: q.by, target: q.target, says: q.says })),
      })),
      vote: null,
    });
    s.secrets.push(Object.assign({}, ...s.chambers.map((c) => c.plays)));
    s.accusations = {};
    s.phase = 'reveal';
  }

  // After everyone has seen the chambers: on to the tribunal, or the end.
  function proceed(s) {
    expect(s, 'reveal');
    if (s.shadow >= s.config.shadowGoal) finish(s, 'sith', 'shadow');
    else if (s.light >= s.config.lightGoal) finish(s, 'jedi', 'light');
    else if (s.vigil < s.config.firstTribunal) nextVigil(s);
    else s.phase = 'tribunal';
  }

  function accuse(s, i, target) {
    expect(s, 'tribunal');
    if (target === null) delete s.accusations[i];
    else s.accusations[i] = target;
  }

  // votes: { voterIndex: suspectIndex | null }. More than half the table must agree to convict.
  // A conviction ends the game, right or wrong.
  function vote(s, votes) {
    expect(s, 'tribunal');
    const tally = {};
    everyone(s).forEach((v) => {
      const t = votes[v];
      if (t === null || t === undefined) return;
      if (!s.players[t] || t === v) throw new Error('Vote for somebody else at the table, or for nobody.');
      tally[t] = (tally[t] || 0) + 1;
    });
    const found = Object.keys(tally).find((t) => tally[t] > s.players.length / 2);
    const convicted = found === undefined ? null : Number(found);
    const wasSith = convicted === null ? null : s.players[convicted].isSith;
    const result = { votes: Object.assign({}, votes), tally, convicted, wasSith };
    s.history[s.history.length - 1].vote = result;
    if (convicted !== null) finish(s, wasSith ? 'jedi' : 'sith', wasSith ? 'convicted' : 'wrongConviction');
    else nextVigil(s);
    return result;
  }

  function nextVigil(s) {
    s.vigil += 1;
    s.warden = (s.warden + 1) % s.players.length;
    s.chambers = [];
    s.phase = 'assign';
  }

  function finish(s, winner, reason) {
    s.phase = 'over';
    s.winner = winner;
    s.reason = reason;
  }

  // Everything player i is entitled to know, and nothing else. Bots only ever see this.
  function viewFor(s, i) {
    const me = s.players[i];
    const c = s.chambers.length ? chamberOf(s, i) : null;
    const mine = c && c.searches.find((q) => q.by === i);
    return {
      me: i,
      isSith: me.isSith,
      sith: me.isSith ? s.players.map((_, p) => p).filter((p) => s.players[p].isSith) : null,
      config: s.config,
      players: s.players.map((p) => ({ name: p.name, hasSearch: p.hasSearch })),
      vigil: s.vigil, warden: s.warden, light: s.light, shadow: s.shadow, phase: s.phase,
      accusations: Object.assign({}, s.accusations),
      history: s.history,
      chamber: c && {
        name: c.name, members: c.members.slice(),
        // Search cards are turned face up before anyone looks, so they are public by then.
        targets: s.phase === 'search' ? searchTargets(s, i) : null,
        saw: mine ? mine.saw : null,
        target: mine ? mine.target : null,
        dark: mine && mine.target !== null ? c.dark : null,
      },
    };
  }

  return {
    SETUPS, CHAMBER_NAMES, OMENS, FIRST_TRIBUNAL,
    makeRng, shuffle, createGame, everyone, chamberOf, assignmentProblem, assign, act,
    pendingSearchers, searchOf, searchTargets, search, report, proceed, accuse, vote, viewFor,
  };
});
