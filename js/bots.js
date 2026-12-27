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
  // `search`: chance of searching while holding the card. `plays`: what goes face down otherwise.
  const MODEL = {
    search: { jedi: 0.34, sith: 0.2 },
    plays: {
      jedi: { light: 0.36, ward: 0.31, beacon: 0.33 },
      sith: { light: 0.19, ward: 0.2, beacon: 0.19, dark: 0.22, veil: 0.12, eclipse: 0.08 },
    },
    frame: 0.5, cover: 0.9, blunder: 0.02, gut: 1.2,
  };
  // Certainty a Jedi bot wants with time in hand, with little time, and with none.
  const PATIENCE = { early: 0.88, late: 0.7, now: 0.36 };
  // How a Sith bot actually behaves. The last three scale how often it sabotages in a room where the omen
  // is set apart, where Dark counts double, and where a second omen gives cover.
  const HABITS = { watched: 0.15, unwatched: 0.5, frame: 0.5, gamble: 0.12, shown: 0.35, double: 1.5, cover: 1.4 };
  // What a loyal bot thinks a card is worth. `mate`: chance that a chambermate keeps the Light.
  // `scout`: the value of searching a certain traitor. `hold`: the price of using up a card.
  // `crowd`: how much each chambermate who might also search takes off that. `whim`: how much bots vary.
  const WORTH = { mate: 0.5, scout: 0.45, crowd: 0.4, hold: 0.02, whim: 0.12 };
  // When a loyal bot asks for a duel: at least this sure of somebody, but not sure enough to vote,
  // and with at most `late` steps of Shadow to go. A Sith asks when winning would fill the track.
  const DARE = { sure: 0.35, late: 3 };
  // How much a loyal Warden likes the top suspect in each kind of room.
  const SEATING = { shown: 0.3, honest: 0.1, double: -0.3, cover: -0.2 };

  function combos(list, k) {
    if (k === 0) return [[]];
    return list.flatMap((x, i) => combos(list.slice(i + 1), k - 1).map((r) => [x, ...r]));
  }

  function choose(n, k) {
    let ways = 1;
    for (let i = 0; i < k; i++) ways = (ways * (n - i)) / (i + 1);
    return ways;
  }

  const darkOmen = (omens) => omens.dark / (omens.light + omens.dark);

  // How likely are the cards in `left` to be a chamber's omens? Where the omen is set apart, we know what it was.
  function omenChance(c, left, omens) {
    if (left.ward || left.beacon || left.eclipse) return 0;
    if (c.power.shown) return left.dark === c.omens.filter((k) => k === 'dark').length ? 1 : 0;
    const d = darkOmen(omens);
    return choose(c.power.omens, left.dark) * d ** left.dark * (1 - d) ** left.light;
  }

  // How likely is one chamber's public result if exactly the players in `sith` are Sith?
  // Tries every way the hidden cards could have been played, and adds up the ones that fit what was turned over.
  function chamberLikelihood(c, sith, omens) {
    const searchers = c.searches.map((q) => q.by);
    const side = (m) => (sith.has(m) ? 'sith' : 'jedi');
    let base = 1;
    c.ready.forEach((m) => { base *= searchers.includes(m) ? MODEL.search[side(m)] : 1 - MODEL.search[side(m)]; });
    const hidden = c.members.filter((m) => !searchers.includes(m));
    const left = { light: c.light, ward: c.ward, beacon: c.beacon, dark: c.dark, eclipse: c.eclipse };
    const played = {};
    const weigh = (k) => {
      if (k === hidden.length) {
        // Whatever is still unaccounted for came from the temple.
        let p = omenChance(c, left, omens);
        c.searches.forEach((q) => {
          if (q.target === null || !p) return;
          const truth = engine.isSabotage(played[q.target]) ? 'sabotage' : 'clean';
          if (!sith.has(q.by) || c.power.honest) p *= q.says === truth ? 1 : 0;
          else if (truth === 'sabotage') p *= q.says === 'clean' ? MODEL.cover : 1 - MODEL.cover;
          else if (c.dark + c.eclipse === 0) p *= q.says === 'clean' ? 1 - MODEL.blunder : MODEL.blunder;
          else p *= q.says === 'sabotage' ? MODEL.frame : 1 - MODEL.frame;
        });
        return p;
      }
      const plays = MODEL.plays[side(hidden[k])];
      let total = 0;
      Object.keys(plays).forEach((card) => {
        const looks = card === 'veil' ? 'dark' : card;
        if (!left[looks]) return;
        left[looks] -= 1;
        played[hidden[k]] = card;
        total += plays[card] * weigh(k + 1);
        left[looks] += 1;
      });
      return total;
    };
    return base * weigh(0);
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
    // Whoever has been caught is part of every theory, and nobody who lost a duel is part of any.
    combos(pool, view.config.sith).filter((t) => view.out.every((i) => t.includes(i)) && !t.some((i) => view.unmasked.includes(i))).forEach((theory) => {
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

  const seated = (view) => view.players.map((_, i) => i).filter((i) => !view.out.includes(i));
  const others = (view) => seated(view).filter((i) => i !== view.me);
  const suspects = (view) => others(view).filter((i) => !view.unmasked.includes(i));
  const best = (list, score) => list.reduce((a, b) => (score(b) > score(a) ? b : a));

  function randomGroups(view, rng) {
    const seats = engine.shuffle(seated(view), rng);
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
        // Seat the likeliest traitor beside people the Warden trusts, in a room where sabotage shows or does little.
        const prime = best(others(view), (i) => sus[i]);
        const k = groups.findIndex((g) => g.includes(prime));
        const mates = groups[k].filter((m) => m !== prime);
        const { shown, honest, darkSteps, omens } = view.rooms[k].power;
        score -= mates.reduce((t, m) => t + sus[m], 0) / mates.length;
        score += (shown ? SEATING.shown : 0) + (honest ? SEATING.honest : 0) + (darkSteps - 1) * SEATING.double + (omens - 1) * SEATING.cover;
      }
      if (score > top) { top = score; choice = groups; }
    }
    return choice;
  }

  function chooseSithCard(view, mind, rng) {
    const { config, chamber, light, shadow, hand } = view;
    const { power } = chamber;
    const mates = chamber.members.filter((m) => m !== view.me);
    const jedi = mates.filter((m) => !view.sith.includes(m));
    const left = config.shadowGoal - shadow;
    // Sabotage is safest beside people whose Search card is already spent.
    const watched = jedi.some((m) => view.players[m].hasSearch);
    let p = watched ? HABITS.watched : HABITS.unwatched;
    if (suspicion(view, null, true)[view.me] > 0.5) p *= 0.6;
    if (jedi.length < mates.length) p *= 0.6;
    if (power.shown) p *= HABITS.shown;
    if (power.darkSteps > 1) p *= HABITS.double;
    if (power.omens > 1) p *= HABITS.cover;
    if (light >= config.lightGoal - 2) p = Math.max(p, 0.85);
    if (left <= 2) p = Math.max(p, 0.8);
    if (rng() < p) {
      // An Eclipse gives away that a Sith was here, so save it to finish, or to hide in a crowd.
      // Where any Dark would show just as plainly, use it at once. Where Dark counts double, it adds nothing.
      if (hand.includes('eclipse') && power.shown) return 'eclipse';
      if (hand.includes('eclipse') && power.darkSteps < 2 && rng() < (left <= 2 ? 0.85 : HABITS.gamble * (jedi.length - 1))) return 'eclipse';
      return hand.includes('veil') && watched && rng() < 0.6 ? 'veil' : 'dark';
    }
    // Otherwise play what a loyal member of the watch would, so that hiding never stands out.
    const cover = hand.filter((k) => ['light', 'search', 'ward'].includes(k) || (k === 'beacon' && light < config.lightGoal - 2));
    return loyalCard(view, cover, suspicion(view, mind, true), rng);
  }

  function loyalCard(view, hand, sus, rng) {
    const { config, chamber } = view;
    const { power } = chamber;
    const mates = chamber.members.filter((m) => m !== view.me);
    const { light: idle, ward, beacon } = MODEL.plays.sith;
    const calm = mates.reduce((p, m) => p * (1 - sus[m] * (1 - idle - ward - beacon)), 1) * (1 - darkOmen(config.omens)) ** power.omens;
    // A step matters more the closer its track is to full.
    const light = 1 / Math.max(1, config.lightGoal - view.light);
    const shadow = 1 / Math.max(1, config.shadowGoal - view.shadow);
    // Chance that at least k of the others keep the Light.
    const atLeast = (k) => {
      let p = 0;
      for (let j = k; j <= mates.length; j++) p += choose(mates.length, j) * WORTH.mate ** j * (1 - WORTH.mate) ** (mates.length - j);
      return p;
    };
    const need = power.keepers || config.keepers;
    const mine = calm * atLeast(need - 1) * light;
    const theirs = calm * atLeast(need) * light;
    // Everyone hears a search report, so a second searcher in the same chamber adds little.
    const rivals = mates.filter((m) => view.players[m].hasSearch).length;
    const worth = {
      light: mine,
      beacon: (power.beaconHolds ? 1 : calm) * light - WORTH.hold,
      ward: (power.wardKeeps ? mine : theirs) + (1 - calm) * shadow - WORTH.hold,
      search: theirs + (WORTH.scout * Math.max(...mates.map((m) => sus[m]))) / (1 + WORTH.crowd * rivals) - (power.keeps.includes('search') ? 0 : WORTH.hold),
    };
    const score = {};
    hand.forEach((k) => { score[k] = worth[k] + rng() * WORTH.whim; });
    return best(hand, (k) => score[k]);
  }

  const chooseCard = (view, mind, rng) => (view.isSith ? chooseSithCard(view, mind, rng) : loyalCard(view, view.hand, suspicion(view, mind), rng));

  function chooseTarget(view, mind, rng) {
    const targets = view.chamber.targets;
    if (view.isSith) return targets[Math.floor(rng() * targets.length)];
    const sus = suspicion(view, mind);
    return best(targets, (t) => sus[t]);
  }

  function chooseReport(view, mind, rng) {
    const { saw, target, dark } = view.chamber;
    if (!view.isSith || view.chamber.power.honest) return engine.isSabotage(saw) ? 'sabotage' : 'clean';
    if (view.sith.includes(target) || view.unmasked.includes(target)) return 'clean'; // nobody would believe it of a proven Jedi
    if (dark === 0) return 'clean'; // anything else would be a provable lie
    return rng() < HABITS.frame ? 'sabotage' : 'clean';
  }

  // How sure this seat wants to be before convicting. It drops as the Shadow closes in.
  function neededCertainty(view, mind) {
    const { omens, sith, shadowGoal } = view.config;
    const { dark, veil, eclipse } = MODEL.plays.sith;
    const perVigil = view.rooms.reduce((t, r) => t + r.power.omens * r.power.darkSteps, 0) * darkOmen(omens) + (sith - view.out.length) * (dark + veil + 2 * eclipse);
    const vigilsLeft = (shadowGoal - view.shadow) / perVigil;
    const bar = vigilsLeft > 2 ? PATIENCE.early : vigilsLeft > 1.2 ? PATIENCE.late : PATIENCE.now;
    return bar + mind.nerve;
  }

  function chooseVote(view, mind, rng) {
    if (view.isSith) {
      // One wrong conviction wins the game, so join any pile-on that lands on a Jedi.
      const heat = suspicion(view, null, true);
      const jedi = suspects(view).filter((i) => !view.sith.includes(i));
      if (!jedi.length) return null;
      const called = (i) => Object.values(view.accusations).filter((t) => t === i).length;
      const mark = best(jedi, (i) => heat[i] + called(i) * 0.2 + rng() * 0.02);
      return heat[mark] + called(mark) * 0.1 > 0.45 ? mark : null;
    }
    const sus = suspicion(view, mind);
    const mark = best(suspects(view), (i) => sus[i]);
    return sus[mark] >= neededCertainty(view, mind) ? mark : null;
  }

  // Who this seat wants to duel tonight, or null.
  function chooseChallenge(view, mind, rng) {
    const left = view.config.shadowGoal - view.shadow;
    if (view.isSith) {
      const jedi = suspects(view).filter((i) => !view.sith.includes(i));
      return left <= engine.DUEL.challenged && jedi.length ? jedi[Math.floor(rng() * jedi.length)] : null;
    }
    const sus = suspicion(view, mind);
    const mark = best(suspects(view), (i) => sus[i]);
    return left <= DARE.late && sus[mark] >= DARE.sure && sus[mark] < neededCertainty(view, mind) ? mark : null;
  }
  const chooseMoves = (rng) => Array.from({ length: engine.DUEL.throws }, () => engine.MOVES[Math.floor(rng() * engine.MOVES.length)]);

  // One line of table talk, and who (if anyone) it points at. `heard` is what others already said.
  function speak(view, mind, rng, heard) {
    const pick = (a) => {
      const fresh = a.filter((line) => !(heard || []).includes(line));
      const from = fresh.length ? fresh : a;
      return from[Math.floor(rng() * from.length)];
    };
    const sus = suspicion(view, mind, view.isSith);
    const targets = suspects(view).filter((i) => !(view.isSith && view.sith.includes(i)));
    if (!targets.length) return { text: pick(['You have all shown what you are. That leaves me.', 'There is nobody left to hide behind.']), target: null };
    const mark = best(targets, (i) => sus[i]);
    const name = view.players[mark].name;
    const now = view.history[view.history.length - 1];
    const mine = now.chambers.find((c) => c.members.includes(view.me));
    const search = mine.searches.find((q) => q.by === view.me && q.target !== null);
    const against = now.chambers.flatMap((c) => c.searches).find((q) => q.target === view.me && q.says === 'sabotage');

    if (against && !mine.power.honest && targets.includes(against.by)) return { text: `${view.players[against.by].name} is lying. My card was clean, and only a Sith would say otherwise.`, target: against.by };
    if (search && search.says === 'sabotage') return { text: `I turned over ${view.players[search.target].name}'s card myself. It was sabotage.`, target: search.target };
    const lie = view.history.flatMap((v) => v.chambers).find((c) => c.dark + c.eclipse === 0 && c.searches.some((q) => q.by === mark && q.says === 'sabotage'));
    if (lie) return { text: pick([`${name} reported sabotage in the ${lie.name}, and there was none. That is a lie.`, `Check the record. ${name} claims sabotage that never happened.`, `${name} lied to this Council. I need nothing else.`]), target: mark };
    const stained = view.history.filter((v) => v.chambers.some((c) => c.dark + c.eclipse && c.members.includes(mark))).length;
    const proof = view.history.flatMap((v) => v.chambers).filter((c) => !c.eclipse && engine.isProof(c) && c.members.includes(mark));
    const twice = proof.some((c) => !c.power.shown && c.power.omens === 1);
    const seen = proof.find((c) => c.power.shown || c.power.omens > 1);
    const eclipsed = view.history.some((v) => v.chambers.some((c) => c.eclipse && c.members.includes(mark) && !c.searches.some((q) => q.by === mark)));
    const typical = (view.config.sith - view.out.length) / (seated(view).length - view.unmasked.length);
    if (sus[mark] < typical * 1.25) {
      return { text: pick(['One bad omen proves nothing. Keep watching.', 'I have no name for you yet.', 'It could still be any of us.', 'Give it another vigil before we ruin someone.', 'If we guess wrong, we hand them the temple.', 'I would rather search again than vote tonight.', 'Nothing I saw tonight points to one person.']), target: null };
    }
    if (eclipsed) return { text: pick([`The temple never deals an Eclipse. A person played that, and ${name} was in the room.`, `Somebody chose that Eclipse. I think it was ${name}.`, `${name} was in that chamber when the sun went out. That is enough for me.`]), target: mark };
    if (twice) return { text: pick([`Two Dark cards in one chamber. The temple only deals one. ${name} was standing in it.`, `One omen cannot explain two Dark cards. I think ${name} can.`, `Somebody in that chamber played Dark. My money is on ${name}.`]), target: mark };
    if (seen) return { text: pick([`The omens cannot explain what happened in the ${seen.name}. I think ${name} can.`, `Somebody played Dark in the ${seen.name}, and ${name} was there.`]), target: mark };
    if (stained >= 2) return { text: pick([`${['Two', 'Three', 'Four', 'Five'][stained - 2] || 'All those'} stained vigils, and ${name} was there for each of them.`, `Look at the record. The Dark keeps finding ${name}.`, `Bad luck follows ${name} around. I have stopped believing in luck.`]), target: mark };
    return { text: pick([`I would like to see ${name} seated with someone I trust.`, `If you made me choose tonight, I would say ${name}.`, `Search ${name} next time. That is all I ask.`]), target: mark };
  }

  return { MODEL, HABITS, PATIENCE, WORTH, DARE, SEATING, createMind, suspicion, chooseGroups, chooseCard, chooseTarget, chooseReport, chooseChallenge, chooseMoves, chooseVote, speak };
});
