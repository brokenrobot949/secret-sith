/*
 * Secret Sith: the player behind the Jedi.
 * Turns finished games into records, experience, titles and achievements, and keeps them in the browser.
 * No DOM. Runs as a plain <script> in the browser and through require() in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else (root.SecretSith = root.SecretSith || {}).profile = factory(root.SecretSith.engine);
})(typeof self !== 'undefined' ? self : this, function (engine) {
  'use strict';

  const KEY = 'secret-sith.player';
  const NAME_LENGTH = 18;
  const CARDS = ['light', ...engine.SHARED, 'dark', ...engine.SITH_ONLY];
  const SABOTAGE = ['dark', ...engine.SITH_ONLY];

  // ---------- experience ----------
  // Each title starts at this level. Levels carry on after the last one.
  const TITLES = [[1, 'Initiate'], [2, 'Padawan'], [5, 'Knight'], [10, 'Master'], [15, 'Council Master'], [20, 'Grand Master']];
  const XP = { finish: 20, jediWin: 40, sithWin: 60, vote: 5, ward: 5, beacon: 5, find: 10, fool: 10 };
  const MEDAL_XP = { bronze: 25, silver: 50, gold: 100 };

  // Total experience needed to reach a level. The first step costs 100, and each one after costs 30 more.
  const xpFor = (level) => 100 * (level - 1) + 15 * (level - 1) * (level - 2);
  function rankAt(xp) {
    let level = 1;
    while (xp >= xpFor(level + 1)) level += 1;
    const k = TITLES.filter(([from]) => level >= from).length - 1;
    const base = xpFor(level);
    return { xp, level, title: TITLES[k][1], rank: k, next: TITLES[k + 1] || null, into: xp - base, span: xpFor(level + 1) - base };
  }

  // What one game was worth, line by line.
  function earnings(r) {
    const jedi = r.side === 'jedi';
    return [
      ['Finished the game', 1, XP.finish],
      [jedi ? 'Won as a Jedi' : 'Won as a Sith', Number(r.won), jedi ? XP.jediWin : XP.sithWin],
      ['Voted for a Sith', r.hits, XP.vote],
      ['Ward held', r.wards, XP.ward],
      ['Beacon lit a chamber', r.beacons, XP.beacon],
      ['Search found sabotage', r.finds, XP.find],
      ['Veil fooled a searcher', r.fooled, XP.fool],
    ].filter(([, times]) => times).map(([label, times, each]) => ({ label, times, xp: times * each }));
  }

  // ---------- one finished game, from one seat ----------
  function summarise(s, i, at) {
    if (s.phase !== 'over') throw new Error('Only a finished game can be recorded.');
    const jedi = !s.players[i].isSith;
    const isSith = (p) => s.players[p].isSith;
    const last = s.history.length - 1;
    const sealed = s.reason === 'shadow' && !!s.history[last].duel; // a lost duel filled the Shadow, not a card
    const r = {
      at, players: s.players.length, side: jedi ? 'jedi' : 'sith', won: (s.winner === 'jedi') === jedi, reason: s.reason, vigils: s.history.length,
      shadowLeft: s.config.shadowGoal - s.shadow,
      cards: Object.fromEntries(CARDS.map((k) => [k, 0])),
      last: (!sealed && s.secrets[last][i]) || null, // the card played on the final vigil, if this seat was still at the table and the cards decided it
      votes: 0, hits: 0, against: 0, clinched: false, swift: false,
      wards: 0, beacons: 0, finds: 0, fooled: 0, duels: 0, bested: 0,
    };
    s.history.forEach((v, k) => {
      const card = s.secrets[k][i];
      const c = v.chambers.find((x) => x.members.includes(i));
      if (!c) return; // a Sith who had already been caught
      r.cards[card] += 1;
      // Playing a Sith's part badly is not worth rewarding, so these only count for a Jedi.
      if (jedi && card === 'ward' && c.stopped) r.wards += 1;
      if (jedi && card === 'beacon' && c.kindled) r.beacons += 1;
      if (jedi && c.searches.some((q) => q.by === i && q.says === 'sabotage')) r.finds += 1;
      if (card === 'veil' && c.searches.some((q) => q.target === i && !isSith(q.by))) r.fooled += 1;
      if (v.duel && [v.duel.by, v.duel.on].includes(i)) { r.duels += 1; r.bested += Number(v.duel.loser !== i); }
      if (!v.vote) return;
      const mine = v.vote.votes[i];
      if (mine !== null && mine !== undefined) {
        r.votes += 1;
        if (jedi && isSith(mine)) r.hits += 1;
        if (jedi && v.vote.wasSith && mine === v.vote.convicted) { r.clinched = true; if (v.vigil === engine.FIRST_TRIBUNAL) r.swift = true; }
      }
      r.against += v.vote.tally[i] || 0;
    });
    r.xp = earnings(r).reduce((t, e) => t + e.xp, 0);
    return r;
  }

  // ---------- totals ----------
  const count = (list, test) => list.filter(test).length;
  const sum = (list, value) => list.reduce((t, x) => t + value(x), 0);
  const score = (games) => ({ played: games.length, won: count(games, (g) => g.won) });
  function streaks(games) {
    let now = 0;
    let best = 0;
    games.forEach((g) => { now = g.won ? now + 1 : 0; best = Math.max(best, now); });
    return { now, best };
  }
  function stats(games) {
    const side = (k) => games.filter((g) => g.side === k);
    const quickest = games.filter((g) => g.won).map((g) => g.vigils);
    return {
      all: score(games), jedi: score(side('jedi')), sith: score(side('sith')),
      sizes: Object.keys(engine.SETUPS).map(Number).map((n) => Object.assign({ players: n }, score(games.filter((g) => g.players === n)))),
      reasons: Object.fromEntries(['convicted', 'duel', 'light', 'wrongConviction', 'shadow'].map((k) => [k, count(games, (g) => g.reason === k)])),
      cards: Object.fromEntries(CARDS.map((k) => [k, sum(games, (g) => g.cards[k])])),
      streak: streaks(games),
      vigils: sum(games, (g) => g.vigils),
      quickest: quickest.length ? Math.min(...quickest) : null,
      longest: games.length ? Math.max(...games.map((g) => g.vigils)) : null,
      jediVotes: sum(side('jedi'), (g) => g.votes), hits: sum(games, (g) => g.hits),
      wards: sum(games, (g) => g.wards), beacons: sum(games, (g) => g.beacons), finds: sum(games, (g) => g.finds), fooled: sum(games, (g) => g.fooled),
      duels: sum(games, (g) => g.duels || 0), bested: sum(games, (g) => g.bested || 0), // games saved before there were duels have neither
    };
  }

  // ---------- achievements ----------
  // `value` counts towards `goal`, from every game played so far. A new entry here can unlock from old games.
  const jediWin = (g) => g.won && g.side === 'jedi';
  const sithWin = (g) => g.won && g.side === 'sith';
  const MEDALS = [
    { id: 'first-watch', name: 'First Watch', text: 'Finish a game.', metal: 'bronze', icon: 'lantern', goal: 1, value: (g) => g.length },
    { id: 'night-shift', name: 'Night Shift', text: 'Finish 10 games.', metal: 'silver', icon: 'moon', goal: 10, value: (g) => g.length },
    { id: 'keeper', name: 'Keeper of the Temple', text: 'Finish 50 games.', metal: 'gold', icon: 'tower', goal: 50, value: (g) => g.length },
    { id: 'defender', name: 'Defender', text: 'Win a game as a Jedi.', metal: 'bronze', icon: 'sun', goal: 1, value: (g) => count(g, jediWin) },
    { id: 'pillar', name: 'Pillar of the Council', text: 'Win 10 games as a Jedi.', metal: 'silver', icon: 'sun', goal: 10, value: (g) => count(g, jediWin) },
    { id: 'first-shadow', name: 'First Shadow', text: 'Win a game as a Sith.', metal: 'bronze', icon: 'mask', goal: 1, value: (g) => count(g, sithWin) },
    { id: 'long-shadow', name: 'Long Shadow', text: 'Win 5 games as a Sith.', metal: 'gold', icon: 'mask', goal: 5, value: (g) => count(g, sithWin) },
    { id: 'case-closed', name: 'Case Closed', text: 'As a Jedi, cast one of the votes that convicts a Sith.', metal: 'bronze', icon: 'vote', goal: 1, value: (g) => count(g, (x) => x.clinched) },
    { id: 'never-in-doubt', name: 'Never in Doubt', text: 'Win as a Jedi with at least two votes cast, all of them for a Sith.', metal: 'silver', icon: 'star', goal: 1, value: (g) => count(g, (x) => jediWin(x) && x.votes >= 2 && x.hits === x.votes) },
    { id: 'swift-justice', name: 'Swift Justice', text: 'As a Jedi, help convict a Sith at the very first tribunal.', metal: 'silver', icon: 'bolt', goal: 1, value: (g) => count(g, (x) => x.swift || (x.clinched && x.vigils === engine.FIRST_TRIBUNAL)) }, // older games have no `swift`
    { id: 'lantern-light', name: 'By Lantern Light', text: 'Win as a Jedi by filling the Light track.', metal: 'bronze', icon: 'lantern', goal: 1, value: (g) => count(g, (x) => jediWin(x) && x.reason === 'light') },
    { id: 'brink', name: 'Brink of Night', text: 'Win as a Jedi with the Shadow one step from full.', metal: 'silver', icon: 'crescent', goal: 1, value: (g) => count(g, (x) => jediWin(x) && x.shadowLeft === 1) },
    { id: 'sharp-eyes', name: 'Sharp Eyes', text: 'As a Jedi, find sabotage with 5 Searches.', metal: 'gold', icon: 'eye', goal: 5, value: (g) => sum(g, (x) => x.finds) },
    { id: 'hold-the-line', name: 'Hold the Line', text: 'As a Jedi, stop the Shadow with 10 Wards.', metal: 'silver', icon: 'shield', goal: 10, value: (g) => sum(g, (x) => x.wards) },
    { id: 'lighthouse', name: 'Lighthouse', text: 'As a Jedi, light 10 chambers with a Beacon.', metal: 'silver', icon: 'torch', goal: 10, value: (g) => sum(g, (x) => x.beacons) },
    { id: 'nothing-to-see', name: 'Nothing to See Here', text: 'Fool a searching Jedi with a Veil.', metal: 'silver', icon: 'veil', goal: 1, value: (g) => sum(g, (x) => x.fooled) },
    { id: 'total-eclipse', name: 'Total Eclipse', text: 'Win as a Sith by filling the Shadow with an Eclipse.', metal: 'gold', icon: 'eclipse', goal: 1, value: (g) => count(g, (x) => sithWin(x) && x.reason === 'shadow' && x.last === 'eclipse') },
    { id: 'wrong-suspect', name: 'Wrong Suspect', text: 'Win as a Sith when the Council convicts a loyal Jedi.', metal: 'silver', icon: 'vote', goal: 1, value: (g) => count(g, (x) => sithWin(x) && x.reason === 'wrongConviction') },
    { id: 'above-suspicion', name: 'Above Suspicion', text: 'Win as a Sith without a single vote against you.', metal: 'silver', icon: 'star', goal: 1, value: (g) => count(g, (x) => sithWin(x) && !x.against) },
    { id: 'clean-hands', name: 'Clean Hands', text: 'Win as a Sith without playing Dark, Veil or Eclipse.', metal: 'gold', icon: 'hand', goal: 1, value: (g) => count(g, (x) => sithWin(x) && !SABOTAGE.some((k) => x.cards[k])) },
    { id: 'on-a-roll', name: 'On a Roll', text: 'Win 3 games in a row.', metal: 'silver', icon: 'flame', goal: 3, value: (g) => streaks(g).best },
    { id: 'unstoppable', name: 'Unstoppable', text: 'Win 6 games in a row.', metal: 'gold', icon: 'flame', goal: 6, value: (g) => streaks(g).best },
    { id: 'every-table', name: 'Every Table', text: 'Win with 5, 6, 7 and 8 players.', metal: 'silver', icon: 'seats', goal: 4, value: (g) => new Set(g.filter((x) => x.won).map((x) => x.players)).size },
    { id: 'full-deck', name: 'Full Deck', text: 'Play all seven cards at least once.', metal: 'silver', icon: 'cards', goal: CARDS.length, value: (g) => count(CARDS, (k) => g.some((x) => x.cards[k])) },
    { id: 'long-night', name: 'Long Night', text: 'Finish a game that lasts 7 vigils.', metal: 'bronze', icon: 'hourglass', goal: 7, value: (g) => Math.max(0, ...g.map((x) => x.vigils)) },
  ];

  // ---------- the player ----------
  const blank = () => ({ v: 1, name: '', games: [], medals: {} });
  const totalXp = (p) => sum(p.games, (g) => g.xp) + sum(MEDALS.filter((m) => p.medals[m.id]), (m) => MEDAL_XP[m.metal]);
  const standing = (p) => rankAt(totalXp(p));

  // Gives every achievement the player has earned but not yet been given. Returns the new ones.
  function award(p, at) {
    const fresh = MEDALS.filter((m) => !p.medals[m.id] && m.value(p.games) >= m.goal);
    fresh.forEach((m) => { p.medals[m.id] = at; });
    return fresh;
  }
  // Adds a finished game to the player, and reports what changed for the end screen.
  function addGame(p, r) {
    const before = standing(p);
    p.games.push(r);
    const medals = award(p, r.at);
    return { before, after: standing(p), lines: earnings(r), medals };
  }

  // Saved text can be missing, damaged or edited by hand, so anything that does not look like a game is dropped.
  const isGame = (g) => !!g && g.xp >= 0 && g.xp < 1000 && Number.isFinite(g.at) && ['jedi', 'sith'].includes(g.side) && !!engine.SETUPS[g.players]
    && ['vigils', 'votes', 'hits', 'against', 'wards', 'beacons', 'finds', 'fooled'].every((k) => Number.isFinite(g[k])) && !!g.cards && CARDS.every((k) => Number.isFinite(g.cards[k]));
  function load(storage) {
    const p = blank();
    let saved = null;
    try { saved = JSON.parse(storage.getItem(KEY)); } catch (e) { /* blocked or damaged: start again */ }
    if (!saved || typeof saved !== 'object') return p;
    p.name = String(saved.name || '').slice(0, NAME_LENGTH);
    if (Array.isArray(saved.games)) p.games = saved.games.filter(isGame);
    MEDALS.forEach((m) => { if (saved.medals && Number.isFinite(saved.medals[m.id])) p.medals[m.id] = saved.medals[m.id]; });
    if (p.games.length) award(p, p.games[p.games.length - 1].at);
    return p;
  }
  // Returns false when the browser will not keep anything, so the page can say so.
  function save(storage, p) {
    try { storage.setItem(KEY, JSON.stringify(p)); return true; } catch (e) { return false; }
  }

  return { KEY, NAME_LENGTH, CARDS, TITLES, XP, MEDAL_XP, MEDALS, xpFor, rankAt, earnings, summarise, stats, blank, standing, addGame, load, save };
});
