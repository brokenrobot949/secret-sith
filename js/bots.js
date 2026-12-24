/*
 * Secret Sith: computer players.
 * Every function here takes a view from engine.viewFor(), never the full game state,
 * so a bot can only use what a person in that seat would know.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else (root.SecretSith = root.SecretSith || {}).bots = factory(root.SecretSith.engine);
})(typeof self !== 'undefined' ? self : this, function (engine) {
  'use strict';

  // How a bot expects the table to behave. Used only to weigh evidence.
  const MODEL = { sabotage: 0.55, searchJedi: 0.35, searchSith: 0.25, frame: 0.5, cover: 0.9, blunder: 0.02, gut: 1.2 };

  // Certainty a Jedi bot wants with time in hand, with little time, and with none.
  const PATIENCE = { early: 0.88, late: 0.7, now: 0.36 };
  // How a Sith bot actually behaves.
  const HABITS = { watched: 0.35, unwatched: 0.8, frame: 0.5 };

  function combos(list, k) {
    if (k === 0) return [[]];
    return list.flatMap((x, i) => combos(list.slice(i + 1), k - 1).map((r) => [x, ...r]));
  }

  // Chance that a chamber's own omens include exactly `dark` Dark cards.
  function omenChance(dark, omens) {
    const p = omens.dark / (omens.light + omens.dark);
    if (dark < 0 || dark > omens.perChamber) return 0;
    if (omens.perChamber === 1) return dark ? p : 1 - p;
    return [(1 - p) ** 2, 2 * p * (1 - p), p * p][dark];
  }

  // How likely is one chamber's public result if exactly the players in `sith` are Sith?
  function chamberLikelihood(c, sith, omens) {
    const searchers = c.searches.map((q) => q.by);
    let base = 1;
    c.ready.forEach((m) => {
      const p = sith.has(m) ? MODEL.searchSith : MODEL.searchJedi;
      base *= searchers.includes(m) ? p : 1 - p;
    });
    const could = c.members.filter((m) => sith.has(m) && !searchers.includes(m));
    let total = 0;
    for (let mask = 0; mask < 1 << could.length; mask++) {
      const saboteurs = could.filter((_, i) => mask & (1 << i));
      let p = omenChance(c.dark - saboteurs.length, omens);
      if (!p) continue;
      could.forEach((m) => { p *= saboteurs.includes(m) ? MODEL.sabotage : 1 - MODEL.sabotage; });
      c.searches.forEach((q) => {
        if (q.target === null) return;
        const truth = saboteurs.includes(q.target) ? 'dark' : 'light';
        if (!sith.has(q.by)) p *= q.says === truth ? 1 : 0;
        else if (truth === 'dark') p *= q.says === 'light' ? MODEL.cover : 1 - MODEL.cover;
        else if (c.dark === 0) p *= q.says === 'light' ? 1 - MODEL.blunder : MODEL.blunder;
        else p *= q.says === 'dark' ? MODEL.frame : 1 - MODEL.frame;
      });
      total += p;
    }
    return base * total;
  }

  // The record never changes once written, so each vigil is only weighed once per theory.
  const weighed = new WeakMap();
  function vigilLikelihood(v, sith, key, omens) {
    let memo = weighed.get(v);
    if (!memo) weighed.set(v, (memo = {}));
    if (memo[key] === undefined) memo[key] = v.chambers.reduce((w, c) => w * chamberLikelihood(c, sith, omens), 1);
    return memo[key];
  }

  // A bot's temperament for one game: gut feelings about people, how far it trusts evidence, how readily it convicts.
  function createMind(n, rng) {
    const gut = () => Math.exp((rng() + rng() + rng() - 1.5) * MODEL.gut);
    return { hunch: Array.from({ length: n }, gut), trust: 0.55 + rng() * 0.35, nerve: rng() * 0.16 - 0.08 };
  }

  // How strongly this seat suspects each player, from 0 to 1. `asPublic` ignores what the seat privately knows.
  function suspicion(view, mind, asPublic) {
    const n = view.players.length;
    const pool = view.players.map((_, i) => i).filter((i) => asPublic || view.isSith || i !== view.me);
    const omens = view.config.omens;
    const out = Array(n).fill(0);
    let sum = 0;
    combos(pool, view.config.sith).forEach((theory) => {
      const sith = new Set(theory);
      const key = theory.join();
      let w = 1;
      view.history.forEach((v) => { w *= vigilLikelihood(v, sith, key, omens); });
      if (mind) {
        w **= mind.trust;
        theory.forEach((i) => { w *= mind.hunch[i]; });
      }
      // Spoken accusations nudge the table a little.
      Object.keys(view.accusations).forEach((a) => {
        if (Number(a) !== view.me && !sith.has(Number(a)) && sith.has(view.accusations[a])) w *= 1.35;
      });
      sum += w;
      sith.forEach((i) => { out[i] += w; });
    });
    return sum ? out.map((x) => x / sum) : out.map((_, i) => (pool.includes(i) ? 1 / pool.length : 0));
  }

  const others = (view) => view.players.map((_, i) => i).filter((i) => i !== view.me);
  const best = (list, score) => list.reduce((a, b) => (score(b) > score(a) ? b : a));

  function randomGroups(view, rng) {
    const seats = engine.shuffle(view.players.map((_, i) => i), rng);
    return view.config.sizes.map((size) => seats.splice(0, size));
  }

  function chooseGroups(view, mind, rng, legal) {
    const sus = suspicion(view, mind);
    let choice = null;
    let top = -Infinity;
    for (let tries = 0; tries < 60; tries++) {
      const groups = randomGroups(view, rng);
      if (!legal(groups)) continue;
      let score = rng() * 0.35;
      if (!view.isSith) {
        // Seat the likeliest traitor beside people the Warden trusts.
        const prime = best(others(view), (i) => sus[i]);
        const mates = groups.find((g) => g.includes(prime)).filter((m) => m !== prime);
        score -= mates.reduce((t, m) => t + sus[m], 0) / mates.length;
      }
      if (score > top) { top = score; choice = groups; }
    }
    return choice;
  }

  function chooseCard(view, mind, rng) {
    const { config, chamber, light, shadow } = view;
    const mates = chamber.members.filter((m) => m !== view.me);
    const holds = view.players[view.me].hasSearch;
    if (view.isSith) {
      const partners = mates.filter((m) => view.sith.includes(m));
      // Sabotage is safest beside people whose Search card is already spent.
      const watched = mates.some((m) => view.players[m].hasSearch && !view.sith.includes(m));
      let p = watched ? HABITS.watched : HABITS.unwatched;
      const heat = suspicion(view, null, true)[view.me];
      if (heat > 0.5) p *= 0.6;
      if (partners.length) p *= 0.6;
      if (light >= config.lightGoal - 2) p = Math.max(p, 0.85);
      if (shadow >= config.shadowGoal - 2) p = Math.max(p, 0.8);
      if (rng() < p) return 'dark';
      return holds && rng() < 0.4 ? 'search' : 'light';
    }
    if (!holds) return 'light';
    const sus = suspicion(view, mind);
    const worst = Math.max(...mates.map((m) => sus[m]));
    let p = 0.12 + 0.75 * worst;
    if (worst === 0) p = 0;
    if (light >= config.lightGoal - 1) p *= 0.6;
    return rng() < p ? 'search' : 'light';
  }

  function chooseTarget(view, mind, rng) {
    const targets = view.chamber.targets;
    if (view.isSith) return targets[Math.floor(rng() * targets.length)];
    const sus = suspicion(view, mind);
    return best(targets, (t) => sus[t]);
  }

  function chooseReport(view, mind, rng) {
    const { saw, target, dark } = view.chamber;
    if (!view.isSith) return saw;
    if (view.sith.includes(target)) return 'light';
    if (dark === 0) return 'light';
    return rng() < HABITS.frame ? 'dark' : 'light';
  }

  // How sure this seat wants to be before convicting. It drops as the Shadow closes in.
  function neededCertainty(view, mind) {
    const { omens, sizes, sith, shadowGoal } = view.config;
    const perVigil = sizes.length * omens.perChamber * (omens.dark / (omens.light + omens.dark)) + sith * MODEL.sabotage;
    const vigilsLeft = (shadowGoal - view.shadow) / perVigil;
    const bar = vigilsLeft > 2 ? PATIENCE.early : vigilsLeft > 1.2 ? PATIENCE.late : PATIENCE.now;
    return bar + mind.nerve;
  }

  function chooseVote(view, mind, rng) {
    if (view.isSith) {
      // One wrong conviction wins the game, so join any pile-on that lands on a Jedi.
      const heat = suspicion(view, null, true);
      const jedi = others(view).filter((i) => !view.sith.includes(i));
      const called = (i) => Object.values(view.accusations).filter((t) => t === i).length;
      const mark = best(jedi, (i) => heat[i] + called(i) * 0.2 + rng() * 0.02);
      return heat[mark] + called(mark) * 0.1 > 0.45 ? mark : null;
    }
    const sus = suspicion(view, mind);
    const mark = best(others(view), (i) => sus[i]);
    return sus[mark] >= neededCertainty(view, mind) ? mark : null;
  }

  // One line of table talk, and who (if anyone) it points at. `heard` is what others already said.
  function speak(view, mind, rng, heard) {
    const pick = (a) => {
      const fresh = a.filter((line) => !(heard || []).includes(line));
      const from = fresh.length ? fresh : a;
      return from[Math.floor(rng() * from.length)];
    };
    const sus = suspicion(view, mind, view.isSith);
    const targets = others(view).filter((i) => !(view.isSith && view.sith.includes(i)));
    const mark = best(targets, (i) => sus[i]);
    const name = view.players[mark].name;
    const now = view.history[view.history.length - 1];
    const mine = now.chambers.find((c) => c.members.includes(view.me));
    const search = mine.searches.find((q) => q.by === view.me && q.target !== null);
    const against = now.chambers.flatMap((c) => c.searches).find((q) => q.target === view.me && q.says === 'dark');

    if (against) return { text: `${view.players[against.by].name} is lying. I played Light, and only a Sith would say otherwise.`, target: against.by };
    if (search && search.says === 'dark') return { text: `I turned over ${view.players[search.target].name}'s card myself. It was Dark.`, target: search.target };
    const lie = view.history.flatMap((v) => v.chambers).find((c) => c.dark === 0 && c.searches.some((q) => q.by === mark && q.says === 'dark'));
    if (lie) return { text: pick([`${name} reported Dark from the ${lie.name}, and there was no Dark card in it. That is a lie.`, `Check the record. ${name} claims a Dark card that was never there.`, `${name} lied to this Council. I need nothing else.`]), target: mark };
    const stained = view.history.filter((v) => v.chambers.some((c) => c.dark && c.members.includes(mark))).length;
    const twice = view.history.some((v) => v.chambers.some((c) => c.dark > view.config.omens.perChamber && c.members.includes(mark)));
    const typical = view.config.sith / view.players.length;
    if (sus[mark] < typical * 1.25) {
      return { text: pick(['One bad omen proves nothing. Keep watching.', 'I have no name for you yet.', 'It could still be any of us.', 'Give it another vigil before we ruin someone.', 'If we guess wrong, we hand them the temple.', 'I would rather search again than vote tonight.', 'Nothing I saw tonight points to one person.']), target: null };
    }
    if (twice) return { text: pick([`Two Dark cards in one chamber. The temple only deals one. ${name} was standing in it.`, `One omen cannot explain two Dark cards. I think ${name} can.`, `Somebody in that chamber played Dark. My money is on ${name}.`]), target: mark };
    if (stained >= 2) return { text: pick([`${['Two', 'Three', 'Four', 'Five'][stained - 2] || 'All those'} stained vigils, and ${name} was there for each of them.`, `Look at the record. The Dark keeps finding ${name}.`, `Bad luck follows ${name} around. I have stopped believing in luck.`]), target: mark };
    return { text: pick([`I would like to see ${name} seated with someone I trust.`, `If you made me choose tonight, I would say ${name}.`, `Search ${name} next time. That is all I ask.`]), target: mark };
  }

  return { MODEL, HABITS, PATIENCE, createMind, suspicion, chooseGroups, chooseCard, chooseTarget, chooseReport, chooseVote, speak };
});
