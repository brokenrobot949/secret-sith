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
    5: { sith: 1, lightGoal: 6, shadowGoal: 5, sizes: [3, 2] },
    6: { sith: 1, lightGoal: 7, shadowGoal: 6, sizes: [2, 2, 2] },
    7: { sith: 2, lightGoal: 5, shadowGoal: 6, sizes: [4, 3] },
    8: { sith: 2, lightGoal: 5, shadowGoal: 6, sizes: [4, 4] },
  };
  // The omen deck, reshuffled every vigil. Each chamber is dealt one card from it.
  const OMENS = { light: 8, dark: 4 };
  // Everyone always holds a Light, and every Sith a Dark. The other cards are used once.
  const SHARED = ['search', 'ward', 'beacon']; // anyone may play these; they come back when you are Warden
  const SITH_ONLY = ['veil', 'eclipse']; // these never come back
  const KEEPERS = 2; // how many people must keep the Light for a chamber to kindle without a Beacon
  const FIRST_TRIBUNAL = 2; // nobody knows anything on the first night
  // An optional longer hunt for tables with two Sith: the Council has to convict them both.
  // The first one caught leaves the table. That takes longer, so the Shadow track grows by `shadowGoal`,
  // and catching the first one pushes the Shadow back by `relief`. `sizes` seats whoever is left.
  const BOTH = { shadowGoal: 1, relief: 3, sizes: { 7: [4, 3], 6: [3, 3] } };
  // An optional duel before each vote. Both people pick `throws` moves in secret, and whoever wins more of them wins.
  // The loser has to show their role. A Sith is as good as convicted. A Jedi stays on watch without a vote,
  // and the Shadow moves `challenger` steps if they asked for the duel, or `challenged` if they did not.
  const DUEL = { throws: 3, challenger: 2, challenged: 1 };
  const BEATS = { strike: 'push', push: 'guard', guard: 'strike' };
  const MOVES = Object.keys(BEATS);
  const clash = (a, b) => Number(BEATS[a] === b) - Number(BEATS[b] === a); // 1 when a wins, -1 when b does
  // The temple's rooms. Each game draws as many as it needs and keeps them to the end.
  // `power` is how a room bends the rules when room powers are on, and `rule` says it in words.
  const PLAIN = { omens: 1, shown: false, darkSteps: 1, wardKeeps: false, beaconHolds: false, keeps: [], refills: [], honest: false, shadowGoal: 0 };
  const ROOMS = [
    { id: 'stair', name: 'Lantern Stair', rule: 'One Light is enough to kindle this room.', power: { keepers: 1 } },
    { id: 'pool', name: 'Still Pool', rule: 'The omen is set apart, so everyone can tell it from the cards people played.', power: { shown: true } },
    { id: 'archive', name: 'Long Archive', rule: 'A Search played here is not spent.', power: { keeps: ['search'] } },
    { id: 'crypt', name: 'Sunken Crypt', rule: 'Every Dark card here moves the Shadow two steps. The Shadow track is one step longer.', power: { darkSteps: 2, shadowGoal: 1 } },
    { id: 'hall', name: 'Shield Hall', rule: 'A Ward here also counts as a Light.', power: { wardKeeps: true } },
    { id: 'tower', name: 'Signal Tower', rule: 'A Beacon kindles this room even if a Dark turns up.', power: { beaconHolds: true } },
    { id: 'forge', name: 'Moon Forge', rule: 'Everyone sent here takes back a spent Ward and Beacon.', power: { refills: ['ward', 'beacon'] } },
    { id: 'gallery', name: 'Wind Gallery', rule: 'The temple deals two omens here.', power: { omens: 2 } },
    { id: 'echo', name: 'Echo Chamber', rule: 'Nobody can lie about a Search here, not even a Sith.', power: { honest: true } },
  ];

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
    const config = Object.assign({ omens: OMENS, firstTribunal: FIRST_TRIBUNAL, keepers: KEEPERS, powers: false, both: false, duels: false }, SETUPS[n], opts.config || {});
    config.both = config.both && config.sith > 1;
    if (config.both) config.shadowGoal += BOTH.shadowGoal;
    // config.rooms can name the rooms to use. Otherwise the temple picks.
    const drawn = config.rooms ? config.rooms.map((id) => ROOMS.find((r) => r.id === id)) : shuffle(ROOMS, rng).slice(0, config.sizes.length);
    // A room that makes the Shadow move faster can also ask for more of it.
    if (config.powers) config.shadowGoal += drawn.reduce((t, r) => t + (r.power.shadowGoal || 0), 0);
    const order = shuffle(opts.names.map((_, i) => i), rng);
    // opts.side = { seat, sith } lets one player choose their side. The first names in the order are the Sith.
    if (opts.side) {
      order.splice(order.indexOf(opts.side.seat), 1);
      if (opts.side.sith) order.unshift(opts.side.seat);
      else order.push(opts.side.seat);
    }
    const sith = opts.sith || order.slice(0, config.sith);
    const state = {
      config, rng,
      rooms: drawn.map(({ id, name, rule, power }) => ({ id, name, rule: config.powers ? rule : null, power: Object.assign({}, PLAIN, config.powers ? power : {}) })),
      players: opts.names.map((name, i) => ({
        name, human: !!(opts.humans && opts.humans[i]), isSith: sith.includes(i),
        once: sith.includes(i) ? [...SHARED, ...SITH_ONLY] : SHARED.slice(),
      })),
      out: [], // Sith who were caught while there was still another to find
      unmasked: [], // Jedi who lost a duel: still on watch, but with no vote and no more duels
      duel: null, // the duel being fought, until somebody wins it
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

  // Everyone still at the table.
  const everyone = (s) => s.players.map((_, i) => i).filter((i) => !s.out.includes(i));
  // Everyone who still has a vote. Nobody can doubt the others, so these are also the only people left to suspect.
  const jury = (s) => everyone(s).filter((i) => !s.unmasked.includes(i));
  const latest = (s) => s.history[s.history.length - 1];
  const chamberOf = (s, i) => s.chambers.find((c) => c.members.includes(i));
  const hasSearch = (s, i) => s.players[i].once.includes('search');
  // Every card player i could legally play right now.
  function playable(s, i) {
    const p = s.players[i];
    return ['light', ...SHARED.filter((k) => p.once.includes(k)), ...(p.isSith ? ['dark', ...SITH_ONLY.filter((k) => p.once.includes(k))] : [])];
  }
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
    const last = latest(s);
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
    const takeBack = (i, cards) => { const p = s.players[i]; p.once = [...SHARED, ...SITH_ONLY].filter((k) => p.once.includes(k) || cards.includes(k)); };
    takeBack(s.warden, SHARED);
    groups.forEach((g, i) => g.forEach((m) => takeBack(m, s.rooms[i].power.refills)));
    s.chambers = groups.map((g, i) => ({
      room: s.rooms[i].id, name: s.rooms[i].name, power: s.rooms[i].power, members: g.slice(), ready: g.filter((m) => hasSearch(s, m)), plays: {}, searches: [], cards: null, result: null,
    }));
    s.phase = 'act';
  }

  function act(s, i, card) {
    expect(s, 'act');
    const c = chamberOf(s, i);
    if (!c) throw new Error('That player is not on watch.');
    if (!['light', 'dark', ...SHARED, ...SITH_ONLY].includes(card)) throw new Error('Unknown card.');
    if (!s.players[i].isSith && (card === 'dark' || SITH_ONLY.includes(card))) throw new Error('Only a Sith may play that card.');
    if (!playable(s, i).includes(card)) throw new Error('That card is already spent.');
    c.plays[i] = card;
    if (everyone(s).every((p) => chamberOf(s, p).plays[p])) drawOmens(s);
  }

  // What a set of face-up cards does to the two tracks. The temple's omens are always among them.
  function tally(cards, config, power) {
    const count = (k) => cards.filter((x) => x === k).length;
    const out = { light: count('light'), ward: count('ward'), beacon: count('beacon'), dark: count('dark'), eclipse: count('eclipse') };
    const steps = power.darkSteps * out.dark + 2 * out.eclipse;
    out.stopped = Math.min(steps, out.ward);
    out.shadowSteps = steps - out.stopped;
    // A Beacon needs no help. Otherwise count the Lights, less the omens, which are all Light on a calm night.
    out.kept = out.light - power.omens + (power.wardKeeps ? out.ward : 0);
    out.kindled = steps ? power.beaconHolds && out.beacon > 0 : out.beacon > 0 || out.kept >= (power.keepers || config.keepers);
    return out;
  }

  function drawOmens(s) {
    const deck = shuffle([...Array(s.config.omens.light).fill('light'), ...Array(s.config.omens.dark).fill('dark')], s.rng);
    s.chambers.forEach((c) => {
      c.members.forEach((m) => { s.players[m].once = s.players[m].once.filter((k) => k !== c.plays[m] || c.power.keeps.includes(k)); });
      const hidden = c.members.map((m) => c.plays[m]).filter((k) => k !== 'search');
      // A Veil is an ordinary Dark card by the time anyone turns it over. It only fools a searcher.
      const played = hidden.map((k) => (k === 'veil' ? 'dark' : k));
      const omens = deck.splice(-c.power.omens);
      if (c.power.shown) c.omens = omens; // public here, and a secret everywhere else
      c.cards = c.power.shown ? [...shuffle(played, s.rng), ...omens] : shuffle([...played, ...omens], s.rng);
      c.result = tally(c.cards, s.config, c.power);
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
    const card = chamberOf(s, i).plays[target];
    q.saw = card === 'veil' ? 'light' : card;
    return q.saw;
  }

  const isSabotage = (card) => card === 'dark' || card === 'eclipse';
  const mustBeTrue = (s, i) => !s.players[i].isSith || chamberOf(s, i).power.honest;
  // Do the cards on the table prove that somebody in this chamber is a Sith?
  const isProof = (c) => c.eclipse > 0 || c.dark > (c.power.shown ? c.omens.filter((k) => k === 'dark').length : c.power.omens);

  function report(s, i, says) {
    expect(s, 'search');
    const q = searchOf(s, i);
    if (!q || q.target === null || q.done) throw new Error('Search first, then report.');
    if (!['clean', 'sabotage'].includes(says)) throw new Error('Report clean or sabotage.');
    if (mustBeTrue(s, i) && says !== (isSabotage(q.saw) ? 'sabotage' : 'clean')) throw new Error(s.players[i].isSith ? 'Nobody can lie in this room.' : 'A Jedi must report the truth.');
    q.says = says;
    q.done = true;
    if (!pendingSearchers(s).length) resolve(s);
  }

  function resolve(s) {
    s.chambers.forEach((c) => {
      s.shadow += c.result.shadowSteps;
      if (c.result.kindled) s.light += 1;
    });
    s.history.push({
      vigil: s.vigil,
      warden: s.warden,
      chambers: s.chambers.map((c) => Object.assign({
        room: c.room, name: c.name, power: c.power, omens: c.omens, members: c.members.slice(), ready: c.ready.slice(),
        searches: c.searches.map((q) => ({ by: q.by, target: q.target, says: q.says })),
      }, c.result)),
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

  // One duel a night, before the vote.
  const canDuel = (s) => s.config.duels && s.phase === 'tribunal' && !latest(s).duel && jury(s).length > 1;
  // Who may ask for a duel, in the order they get to: the Warden first, then around the table.
  const challengers = (s) => jury(s).sort((a, b) => Number(a < s.warden) - Number(b < s.warden) || a - b);

  function challenge(s, by, on) {
    expect(s, 'tribunal');
    if (!canDuel(s)) throw new Error('There is no duel to be had tonight.');
    if (by === on || !jury(s).includes(by) || !jury(s).includes(on)) throw new Error('A duel needs two people who have not lost one.');
    s.duel = { by, on, picks: {}, sets: [] };
    s.phase = 'duel';
  }

  // Player i locks in their moves. Once both have, the moves meet one pair at a time.
  function stance(s, i, moves) {
    expect(s, 'duel');
    const d = s.duel;
    if (i !== d.by && i !== d.on) throw new Error('That player is not in this duel.');
    if (d.picks[i]) throw new Error('Those moves are already chosen.');
    if (moves.length !== DUEL.throws || !moves.every((m) => MOVES.includes(m))) throw new Error(`Choose ${DUEL.throws} moves.`);
    d.picks[i] = moves.slice();
    if (!d.picks[d.by] || !d.picks[d.on]) return;
    const set = d.picks[d.by].map((m, k) => [m, d.picks[d.on][k]]);
    d.sets.push(set);
    d.picks = {};
    const lead = set.reduce((t, [a, b]) => t + clash(a, b), 0);
    if (lead) settle(s, lead > 0 ? d.on : d.by); // when it is level, both of them choose again
  }

  function settle(s, loser) {
    const { by, on, sets } = s.duel;
    const wasSith = s.players[loser].isSith;
    const result = { by, on, sets, loser, wasSith };
    latest(s).duel = result;
    s.duel = null;
    s.phase = 'tribunal';
    if (wasSith) {
      if (!huntOn(s, loser, result)) finish(s, 'jedi', 'duel');
      return;
    }
    s.unmasked.push(loser);
    result.steps = loser === by ? DUEL.challenger : DUEL.challenged;
    s.shadow += result.steps;
    if (s.shadow >= s.config.shadowGoal) finish(s, 'sith', 'shadow');
  }

  // A Sith has been found. If there is another one to hunt, this one leaves and the game goes on.
  function huntOn(s, caught, result) {
    if (!s.config.both || s.out.length + 1 === s.config.sith) return false;
    s.out.push(caught);
    result.eased = Math.min(s.shadow, BOTH.relief);
    s.shadow -= result.eased;
    s.config.sizes = BOTH.sizes[everyone(s).length];
    nextVigil(s);
    return true;
  }

  // votes: { voterIndex: suspectIndex | null }. More than half of the people with a vote must agree to convict.
  // A conviction ends the game, right or wrong, unless it was right and there is another Sith to find.
  function vote(s, votes) {
    expect(s, 'tribunal');
    const tally = {};
    const voters = jury(s);
    voters.forEach((v) => {
      const t = votes[v];
      if (t === null || t === undefined) return;
      if (!everyone(s).includes(t) || t === v) throw new Error('Vote for somebody else at the table, or for nobody.');
      if (!voters.includes(t)) throw new Error('Everyone knows that player is a Jedi.');
      tally[t] = (tally[t] || 0) + 1;
    });
    const found = Object.keys(tally).find((t) => tally[t] > voters.length / 2);
    const convicted = found === undefined ? null : Number(found);
    const wasSith = convicted === null ? null : s.players[convicted].isSith;
    const result = { voters, votes: Object.assign({}, votes), tally, convicted, wasSith };
    latest(s).vote = result;
    if (convicted === null) nextVigil(s);
    else if (!wasSith) finish(s, 'sith', 'wrongConviction');
    else if (!huntOn(s, convicted, result)) finish(s, 'jedi', 'convicted');
    return result;
  }

  function nextVigil(s) {
    s.vigil += 1;
    do s.warden = (s.warden + 1) % s.players.length; while (s.out.includes(s.warden));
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
      hand: playable(s, i),
      players: s.players.map((p, k) => ({ name: p.name, hasSearch: hasSearch(s, k) })), // Search is played in public
      vigil: s.vigil, warden: s.warden, light: s.light, shadow: s.shadow, phase: s.phase,
      rooms: s.rooms,
      out: s.out.slice(),
      unmasked: s.unmasked.slice(),
      accusations: Object.assign({}, s.accusations),
      history: s.history,
      chamber: c && {
        name: c.name, power: c.power, members: c.members.slice(),
        // Search cards are turned face up before anyone looks, so they are public by then.
        targets: s.phase === 'search' ? searchTargets(s, i) : null,
        saw: mine ? mine.saw : null,
        target: mine ? mine.target : null,
        dark: mine && mine.target !== null ? c.result.dark + c.result.eclipse : null,
      },
    };
  }

  return {
    SETUPS, ROOMS, PLAIN, OMENS, SHARED, SITH_ONLY, KEEPERS, FIRST_TRIBUNAL, BOTH, DUEL, BEATS, MOVES,
    makeRng, shuffle, createGame, everyone, jury, clash, chamberOf, assignmentProblem, assign, hasSearch, playable, tally, isSabotage, mustBeTrue, isProof, act,
    pendingSearchers, searchOf, searchTargets, search, report, proceed, accuse, canDuel, challengers, challenge, stance, vote, viewFor,
  };
});
