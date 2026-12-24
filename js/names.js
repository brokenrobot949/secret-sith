/*
 * Secret Sith: random names for people at the table.
 * Built from invented syllables. Keep it that way: no names from the films, shows, books or games.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SecretSith = root.SecretSith || {}).names = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FIRST = [
    ['Al', 'Bri', 'Cav', 'Dae', 'Eb', 'Fen', 'Hal', 'Is', 'Jor', 'Lav', 'Mer', 'Nev', 'Or', 'Per', 'Ras', 'Sev', 'Tav', 'Ul', 'Wen', 'Yar'],
    ['eth', 'ia', 'in', 'o', 'ora', 'ric', 'une', 'wyn', 'ella'],
  ];
  const LAST = [
    ['Ar', 'Bel', 'Cald', 'Dor', 'Est', 'Far', 'Gal', 'Hest', 'Ir', 'Lan', 'Mor', 'Nar', 'Ost', 'Quor', 'Sar', 'Tol', 'Und', 'Wex'],
    ['ane', 'ell', 'ix', 'more', 'os', 'ry', 'ven', 'wick', 'ast', 'une'],
  ];
  const MAX_LENGTH = 18; // the name fields stop here

  // `taken` lists names already at the table, so no two people get the same one.
  function randomName(rng, taken) {
    const pick = (list) => list[Math.floor(rng() * list.length)];
    const join = ([start, end]) => pick(start) + pick(end);
    let name;
    do name = `${join(FIRST)} ${join(LAST)}`; while ((taken || []).includes(name));
    return name;
  }

  return { FIRST, LAST, MAX_LENGTH, randomName };
});
