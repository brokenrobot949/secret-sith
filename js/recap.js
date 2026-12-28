/*
 * Secret Sith: looking back over a finished game.
 * Works out what really happened each vigil, and how guilty the public record made everybody look at the time.
 * No DOM. Runs as a plain <script> in the browser and through require() in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./bots.js'));
  else (root.SecretSith = root.SecretSith || {}).recap = factory(root.SecretSith.engine, root.SecretSith.bots);
})(typeof self !== 'undefined' ? self : this, function (engine, bots) {
  'use strict';

  const SABOTAGE = ['dark', ...engine.SITH_ONLY];

  // How likely the public record made each player to be a Sith once vigil k's cards were on the table, from 0 to 1.
  // It leaves out hunches, table talk and anything only one person knew. Null for somebody who had already been caught.
  function suspicion(s, k) {
    const before = s.history.slice(0, k);
    const caught = (r) => (r && r.wasSith ? [r.convicted === undefined ? r.loser : r.convicted] : []);
    const out = before.flatMap((v) => [...caught(v.vote), ...caught(v.duel)]);
    const unmasked = before.flatMap((v) => (v.duel && !v.duel.wasSith ? [v.duel.loser] : []));
    const view = { me: null, isSith: false, players: s.players, config: s.config, history: s.history.slice(0, k + 1), out, unmasked, accusations: {} };
    return bots.suspicion(view, null, true).map((x, i) => (out.includes(i) ? null : x));
  }

  // What went on in one vigil that the table could not see at the time.
  function truths(s, k) {
    const played = s.secrets[k];
    return s.history[k].chambers.flatMap((c) => {
      const acts = c.members.filter((m) => s.players[m].isSith)
        .map((by) => ({ kind: SABOTAGE.includes(played[by]) ? 'sabotage' : 'hid', by, card: played[by], room: c.name }));
      const searches = c.searches.filter((q) => q.target !== null).flatMap(({ by, target: on, says }) => {
        const card = played[on];
        const saw = engine.isSabotage(card) ? 'sabotage' : 'clean'; // a Veil looks clean
        if (says !== saw) return [{ kind: 'lied', by, on, says, card }];
        if (card === 'veil' && !s.players[by].isSith) return [{ kind: 'fooled', by, on, card }];
        return saw === 'sabotage' ? [{ kind: 'found', by, on, card }] : [];
      });
      return [...acts, ...searches];
    });
  }

  // Who the record pointed at by the end, how many of them were Sith, and since which vigil.
  // Two people can share the blame while there are two Sith to find. Null if it never settled on anybody.
  function pointed(s, nights) {
    const top = ({ suspicion: list }) => {
      const most = Math.max(...list);
      return list.flatMap((x, i) => (x !== null && most - x < 0.02 ? [i] : []));
    };
    const last = nights[nights.length - 1];
    const who = top(last);
    const there = last.suspicion.filter((x) => x !== null);
    const hidden = there.reduce((t, x) => t + x, 0); // Sith still to be found
    if (who.length > Math.round(hidden) || last.suspicion[who[0]] < (1.25 * hidden) / there.length) return null;
    let k = nights.length - 1;
    while (k > 0 && top(nights[k - 1]).join() === who.join()) k -= 1;
    return { who, right: who.filter((i) => s.players[i].isSith).length, since: nights[k].vigil };
  }

  function tell(s) {
    if (s.phase !== 'over') throw new Error('Only a finished game can be looked back on.');
    const nights = s.history.map((v, k) => ({
      vigil: v.vigil,
      light: v.chambers.filter((c) => c.kindled).length,
      shadow: v.chambers.reduce((t, c) => t + c.shadowSteps, 0),
      suspicion: suspicion(s, k),
      truths: truths(s, k),
      vote: v.vote,
      duel: v.duel || null,
    }));
    return { nights, pointed: pointed(s, nights) };
  }

  return { tell };
});
