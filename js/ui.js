/*
 * Secret Sith: the browser table.
 * Draws the game, takes clicks, and lets the bots move. All rules live in engine.js.
 */
(function () {
  'use strict';
  const { engine, bots, names: namer } = window.SecretSith;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const app = $('#app');
  const bar = $('#bar');
  const rules = $('#rules');

  const CAST = ['Ilen Dray', 'Tamsin Orr', 'Bodrick Hale', 'Vesh Tarnow', 'Ophira Lune', 'Jorun Pell', 'Nim Castellane', 'Sabeth Quill'];
  const COLOURS = ['#1f6f6b', '#a34a24', '#3f6390', '#9c3659', '#55702a', '#6650a0', '#7a5c1e', '#48565f'];
  // Eight plain geometric marks, one per seat, so nobody is identified by colour alone.
  const SIGILS = [
    '<path d="M10 28 20 10l10 18z"/>',
    '<path d="M20 9v22M9 20h22"/>',
    '<circle cx="20" cy="20" r="9"/><circle cx="20" cy="20" r="2.5" fill="#fff"/>',
    '<path d="M10 14h20M10 20h20M10 26h20"/>',
    '<path d="M20 9 31 20 20 31 9 20z"/>',
    '<path d="M11 28a9 9 0 0 1 18 0M20 19V10"/>',
    '<path d="M11 11 29 29M29 11 11 29"/>',
    '<path d="M12 12h16v16H12z"/>',
  ];
  const FLOORS = [
    'M14 0H86L100 14V86L86 100H14L0 86V14Z',
    'M50 0C88 0 100 12 100 50S88 100 50 100 0 88 0 50 12 0 50 0Z',
    'M0 8H6V0H94V8H100V92H94V100H6V92H0Z',
  ];
  const ICON = {
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#16262b"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.2 4.2 7 7M17 17l2.8 2.8M19.8 4.2 17 7M7 17l-2.8 2.8" stroke="#16262b" stroke-width="2"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z" fill="none" stroke="#e9c9e0" stroke-width="2"/><path d="M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" fill="#e9c9e0"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#16262b" stroke-width="2.6"/><path d="m15 15 7 7" stroke="#16262b" stroke-width="3"/></svg>',
  };
  const DICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="8" cy="8" r="1.8"/><circle cx="16" cy="8" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="8" cy="16" r="1.8"/><circle cx="16" cy="16" r="1.8"/></g></svg>';
  const CARD_NAME = { light: 'Light', dark: 'Dark', search: 'Search' };
  const MARKS = ['Unsure', 'Trust', 'Suspect'];

  const setup = { mode: 'solo', count: 6, you: '', seats: CAST.map((_, i) => ({ name: '', human: i < 3 })) };
  let game = null;
  let ui = null;

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const name = (i) => esc(game.players[i].name);
  const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const humans = () => engine.everyone(game).filter((i) => game.players[i].human);
  const robots = () => engine.everyone(game).filter((i) => !game.players[i].human);
  const solo = () => humans().length === 1;
  const isYou = (i) => solo() && game.players[i].human;
  const view = (i) => engine.viewFor(game, i);

  // ---------- small pieces ----------
  function sigil(i, opts) {
    const o = opts || {};
    return `<span class="sigil${o.small ? ' small' : ''}"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${COLOURS[i]}"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round">${SIGILS[i]}</g></svg>${o.badge ? `<span class="badge" title="Still holds a Search card">${ICON.search}</span>` : ''}</span>`;
  }
  function person(i, attrs) {
    const tag = attrs ? 'button' : 'span';
    const p = game.players[i];
    return `<${tag} class="who" ${attrs ? `type="button" ${attrs}` : ''}>${sigil(i, { badge: p.hasSearch })}<span class="${isYou(i) ? 'you' : ''}">${name(i)}${isYou(i) ? ' (you)' : ''}</span></${tag}>`;
  }
  const card = (kind, big, delay) => `<span class="card ${kind}${big ? ' big' : ''}" role="img" aria-label="${CARD_NAME[kind]} card"${delay ? ` style="animation-delay:${delay}ms"` : ''}>${ICON[kind]}</span>`;
  const floor = (k) => `<svg class="floor" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${FLOORS[k]}"/></svg>`;

  function rooms(showCards) {
    return `<div class="rooms">${game.chambers.map((c, k) => {
      const cls = !showCards ? '' : c.dark ? ' stained' : c.kindled ? ' kindled' : '';
      const seen = [...c.cards || [], ...c.searches.map(() => 'search')];
      const verdict = c.dark ? `Shadow +${c.dark}` : c.kindled ? 'Kindled: Light +1' : 'Quiet: somebody searched';
      return `<section class="room${cls}">${floor(k)}<h3>${c.name}</h3><div class="seats">${c.members.map((m) => person(m)).join('')}</div>${
        showCards ? `<div class="cards flip">${seen.map((x, n) => card(x, false, 120 * n)).join('')}</div><p class="verdict">${verdict}</p>` : ''}</section>`;
    }).join('')}</div>`;
  }

  // ---------- top bar ----------
  function drawBar() {
    if (!game) {
      bar.innerHTML = '<div class="bar-in"><h1>Secret Sith</h1><span class="spacer"></span><button type="button" data-do="rules">How to play</button></div>';
      document.documentElement.style.setProperty('--shade', 0);
      return;
    }
    const { lightGoal, shadowGoal } = game.config;
    if (!$('.dial', bar)) {
      const gap = 10;
      const step = 360 / lightGoal;
      const at = (deg) => { const r = ((deg - 90) * Math.PI) / 180; return `${(60 + 52 * Math.cos(r)).toFixed(2)} ${(60 + 52 * Math.sin(r)).toFixed(2)}`; };
      const lamps = Array.from({ length: lightGoal }, (_, i) => `<path class="lamp" d="M${at(i * step + gap / 2)}A52 52 0 0 1 ${at((i + 1) * step - gap / 2)}" fill="none" stroke-width="8"/>`).join('');
      bar.innerHTML = `<div class="bar-in"><svg class="dial" viewBox="0 0 120 120" aria-hidden="true"><defs><clipPath id="sun"><circle cx="60" cy="60" r="38"/></clipPath></defs><circle cx="60" cy="60" r="38" fill="#f0b429"/><g clip-path="url(#sun)"><circle class="moon" cx="60" cy="60" r="39" fill="#0b1417"/></g><circle cx="60" cy="60" r="38" fill="none" stroke="#6d8288"/>${lamps}</svg>
        <div class="tracks"><span class="l"><b>Light</b> <span id="t-light"></span></span><span class="s"><b>Shadow</b> <span id="t-shadow"></span></span></div>
        <div class="tracks"><b id="t-vigil"></b><span id="t-warden"></span></div><span class="spacer"></span>
        <button type="button" data-do="rules">How to play</button><button type="button" data-do="quit">New game</button></div>`;
    }
    const covered = Math.min(1, game.shadow / shadowGoal);
    $('.moon', bar).style.transform = `translateX(${(-78 * (1 - covered)).toFixed(1)}px)`;
    bar.querySelectorAll('.lamp').forEach((l, i) => l.classList.toggle('lit', i < game.light));
    $('#t-light').textContent = `${Math.min(game.light, lightGoal)} of ${lightGoal}`;
    $('#t-shadow').textContent = `${Math.min(game.shadow, shadowGoal)} of ${shadowGoal}`;
    $('#t-vigil').textContent = `Vigil ${game.vigil}`;
    $('#t-warden').textContent = `Warden: ${game.players[game.warden].name}`;
    document.documentElement.style.setProperty('--shade', covered);
  }

  // ---------- the record ----------
  function record() {
    const over = game.phase === 'over';
    const players = engine.everyone(game);
    const cell = (v, k, i) => {
      const c = v.chambers.find((x) => x.members.includes(i));
      const searched = c.searches.some((q) => q.by === i);
      const guilty = over && game.secrets[k][i] === 'dark';
      const pips = c.dark ? '<i class="pip"></i>'.repeat(c.dark) : `<i class="pip ${c.kindled ? 'lit' : 'none'}"></i>`;
      const label = `${c.name}: ${c.dark ? `${c.dark} Dark` : c.kindled ? 'kindled' : 'quiet'}${searched ? ', searched' : ''}${guilty ? ', played Dark' : ''}`;
      return `<td class="${guilty ? 'guilty' : ''}" title="${label}"><span class="pips" role="img" aria-label="${label}">${pips}${searched ? ICON.search.replace('<svg', '<svg class="glass"') : ''}</span></td>`;
    };
    const reports = game.history.flatMap((v) => v.chambers.flatMap((c) => c.searches.filter((q) => q.target !== null)
      .map((q) => `<li>Vigil ${v.vigil}: ${name(q.by)} searched ${name(q.target)} and reported <b>${CARD_NAME[q.says]}</b>.</li>`)));
    const marks = solo() && !over;
    return `<aside class="panel stack" aria-labelledby="rec"><h2 id="rec">The record</h2>
      <p class="soft">Read across a row to see what turned up in that person's chamber each vigil.</p>
      <div class="scroll"><table class="record"><thead><tr><th scope="col" style="text-align:left">Player</th>${marks ? '<th scope="col">Your note</th>' : ''}${game.history.map((v) => `<th scope="col" title="Vigil ${v.vigil}">${v.vigil}</th>`).join('')}</tr></thead>
      <tbody>${players.map((i) => `<tr><th scope="row"><span class="name">${sigil(i, { small: true })}<span>${name(i)}${isYou(i) ? ' (you)' : ''}${over ? `<br><b>${game.players[i].isSith ? 'Sith' : 'Jedi'}</b>` : ''}</span></span></th>${
        marks ? `<td>${isYou(i) ? '' : `<button type="button" class="mark" data-do="mark" data-i="${i}" data-v="${ui.marks[i]}" aria-label="Note on ${name(i)}: ${MARKS[ui.marks[i]]}. Click to change.">${MARKS[ui.marks[i]]}</button>`}</td>` : ''}${game.history.map((v, k) => cell(v, k, i)).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="key"><span><i class="pip"></i> Dark card</span><span><i class="pip lit"></i> kindled</span><span><i class="pip none"></i> quiet</span><span>${ICON.search.replace('<svg', '<svg class="glass"')} searched</span>${over ? '<span><i class="pip guilty" style="width:16px;height:16px"></i> really played Dark</span>' : ''}</div>
      ${reports.length ? `<h3>Search reports</h3><ul class="reports">${reports.join('')}</ul>` : ''}</aside>`;
  }

  // ---------- screens ----------
  const SCREENS = {
    roles() {
      const i = ui.queue[0];
      const me = game.players[i];
      const partners = engine.everyone(game).filter((p) => p !== i && game.players[p].isSith);
      const text = me.isSith
        ? `<p class="lede">Play Dark cards, let the temple's own bad omens take the blame, and get the Council to convict one of its own.</p>${partners.length ? `<p class="lede">Your fellow Sith is <b>${list(partners.map(name))}</b>.</p>` : '<p class="lede">You are alone in this.</p>'}`
        : `<p class="lede">${game.config.sith === 1 ? 'One person at this table is' : 'Two people at this table are'} secretly Sith. Work out who, and convince the others before the Shadow covers the sun.</p>`;
      return `<div class="curtain"><div class="role">${roleArt(me.isSith)}<div class="stack"><h2>${solo() ? 'You are' : `${name(i)}, you are`} ${me.isSith ? 'a Sith' : 'a loyal Jedi'}</h2>${text}
        <button class="go" type="button" data-do="role-ok">${ui.queue.length > 1 ? 'Hide this and pass on' : solo() ? 'Begin the first vigil' : 'Hide this and begin'}</button></div></div></div>`;
    },
    assign() {
      const seated = ui.draft.flat();
      const bench = engine.everyone(game).filter((i) => !seated.includes(i));
      const problem = engine.assignmentProblem(game, ui.draft);
      return wrap(`<div class="panel stack"><h2>${isYou(game.warden) ? 'You are' : `${name(game.warden)} is`} Warden. Set the watch.</h2>
        <p class="lede soft">Choose a name to seat them in the outlined chamber. Choose a seated person to take them out again. The Warden takes back a spent Search card.</p></div>
        <div class="rooms">${ui.draft.map((g, k) => {
          const size = game.config.sizes[k];
          return `<section class="room${k === ui.room ? ' target' : ''}">${floor(k)}<h3>${engine.CHAMBER_NAMES[k]}</h3><div class="seats">${g.map((m) => person(m, `data-do="unseat" data-i="${m}"`)).join('')}${
            '<span class="who empty"><span class="sigil"></span><span class="soft">Empty</span></span>'.repeat(size - g.length)}</div>${
            k !== ui.room && g.length < size ? `<button class="plain" type="button" data-do="room" data-i="${k}">Fill this chamber</button>` : ''}</section>`;
        }).join('')}</div>
        <div class="panel stack"><h3>Waiting for a seat</h3><div class="row">${bench.length ? bench.map((i) => person(i, `data-do="seat" data-i="${i}"`)).join('') : '<p class="soft">Everyone is seated.</p>'}</div>
        <div class="row"><button class="go" type="button" data-do="assign-ok"${problem ? ' disabled' : ''}>Send them to their chambers</button><button class="plain" type="button" data-do="random">Seat at random</button>${problem && !bench.length ? `<p role="status">${problem}</p>` : ''}</div></div>`);
    },
    watch() {
      return wrap(`${wardenLine()}${rooms()}<div class="panel"><button class="go" type="button" data-do="watch-ok">Choose cards in secret</button></div>`);
    },
    act() {
      const i = ui.queue[0];
      const me = game.players[i];
      const c = engine.chamberOf(game, i);
      const mates = c.members.filter((m) => m !== i);
      const holders = mates.filter((m) => game.players[m].hasSearch);
      const play = (kind, text, off) => `<button class="play" type="button" data-do="play" data-card="${kind}"${off ? ' disabled' : ''}>${card(kind)}<b>${CARD_NAME[kind]}</b><small>${text}</small></button>`;
      return wrap(`${solo() ? wardenLine() + rooms() : ''}<div class="panel stack"><h2>${solo() ? '' : `${name(i)}: `}You are in the ${c.name} with ${list(mates.map(name))}</h2>
        <p class="soft">${holders.length ? `${list(holders.map(name))} still ${holders.length === 1 ? 'holds' : 'hold'} a Search card.` : 'Nobody else in this chamber has a Search card left.'}</p>
        <div class="hand">${play('light', 'Keep watch. If every card here is Light, the chamber kindles.')}${
          play('search', me.hasSearch ? "Look at one chambermate's card. This chamber cannot kindle." : 'Spent. It comes back when you are Warden.', !me.hasSearch)}${
          me.isSith ? play('dark', 'Sabotage. The Shadow moves one step.') : ''}</div></div>`);
    },
    search() {
      const i = ui.queue[0];
      const q = engine.searchOf(game, i);
      const c = engine.chamberOf(game, i);
      const who = solo() ? 'You search' : `${name(i)}, you search`;
      if (q.target === null) {
        return wrap(`<div class="panel stack"><h2>${who} the ${c.name}</h2><p>Whose card do you turn over?</p><div class="row">${engine.searchTargets(game, i).map((t) => person(t, `data-do="look" data-i="${t}"`)).join('')}</div></div>`);
      }
      const me = game.players[i];
      return wrap(`<div class="panel stack"><h2>${name(q.target)} played ${CARD_NAME[q.saw]}</h2><div>${card(q.saw, true)}</div>
        <p class="lede">When this chamber is revealed the Council will see ${plural(c.dark, 'Dark card')}, counting the temple's omen. ${!me.isSith ? 'Jedi report the truth.' : c.dark ? 'What will you tell them you saw?' : 'Reporting Dark now would give you away.'}</p>
        <div class="row">${me.isSith ? `<button class="go" type="button" data-do="report" data-card="light">Report Light</button><button class="go" type="button" data-do="report" data-card="dark">Report Dark</button>` : `<button class="go" type="button" data-do="report" data-card="${q.saw}">Report ${CARD_NAME[q.saw]}</button>`}</div></div>`);
    },
    reveal() {
      const c = game.config;
      const h = game.history[game.history.length - 1];
      const dark = h.chambers.reduce((t, x) => t + x.dark, 0);
      const lit = h.chambers.filter((x) => x.kindled).length;
      const next = game.shadow >= c.shadowGoal || game.light >= c.lightGoal ? 'See how it ends' : game.vigil < c.firstTribunal ? 'Start vigil 2' : 'Call the tribunal';
      const says = h.chambers.flatMap((x) => x.searches.map((q) => `<li>${sigil(q.by, { small: true })}<span>${q.target === null
        ? `${name(q.by)} searched, but everyone else in the ${x.name} was searching too, so there was no card to look at.`
        : `${name(q.by)} searched ${name(q.target)} and reports: <b>${CARD_NAME[q.says]}</b>.`}</span></li>`));
      return wrap(`<div class="panel stack"><h2>${dark ? `${plural(dark, 'Dark card')} in the temple tonight` : 'A clean night'}</h2>
        <p class="lede soft">Each chamber shows its watchers' cards shuffled with one omen dealt by the temple. ${lit ? `${plural(lit, 'chamber')} kindled.` : 'No chamber kindled.'}</p></div>${rooms(true)}
        <div class="panel stack">${says.length ? `<ul class="talk">${says.join('')}</ul>` : ''}${game.vigil < c.firstTribunal ? '<p class="soft">There is no tribunal on the first vigil.</p>' : ''}<div><button class="go" type="button" data-do="proceed">${next}</button></div></div>`);
    },
    tribunal() {
      const need = Math.floor(game.players.length / 2) + 1;
      const options = (field, me, none) => `<div class="chips">${engine.everyone(game).filter((p) => p !== me).map((p) => `<label><input type="radio" name="${field}" value="${p}"${String(ui.form[field]) === String(p) ? ' checked' : ''}>${sigil(p, { small: true })}${name(p)}</label>`).join('')}<label class="word"><input type="radio" name="${field}" value=""${ui.form[field] === undefined || ui.form[field] === '' ? ' checked' : ''}>${none}</label></div>`;
      const me = humans()[0];
      return wrap(`<div class="panel stack"><h2>The tribunal</h2><p class="lede">${need} votes convict. A conviction ends the game: name a Sith and the Jedi win, name a Jedi and the Sith win.</p>
        ${ui.talk.length ? `<ul class="talk">${ui.talk.map((t) => `<li>${sigil(t.by, { small: true })}<span><b>${name(t.by)}</b><br>${esc(t.text)}</span></li>`).join('')}</ul>` : ''}</div>
        <form class="panel stack" data-form="vote">${solo()
          ? `<fieldset class="choice"><legend>Who do you accuse out loud?</legend>${options('accuse', me, 'Nobody')}</fieldset><fieldset class="choice"><legend>Who do you vote to convict?</legend>${options(`v${me}`, me, 'Nobody')}</fieldset><p class="soft">The others hear your accusation before they vote.</p>`
          : `<p class="lede">Talk it over. Then, on three, everyone points at a suspect or keeps their hands down. Enter the votes.${robots().length ? ' Bots see who you point at before they vote.' : ''}</p>${humans().map((h) => `<fieldset class="choice"><legend>${name(h)} votes for</legend>${options(`v${h}`, h, 'Nobody')}</fieldset>`).join('')}`}
        <div><button class="go" type="submit">Count the votes</button></div></form>`);
    },
    counted() {
      return wrap(`<div class="panel stack"><h2>No majority</h2><p class="lede">The Council could not agree, so the watch goes on.</p>${votes()}<div><button class="go" type="button" data-do="next">Start vigil ${game.vigil}</button></div></div>`);
    },
    over() {
      const sith = engine.everyone(game).filter((i) => game.players[i].isSith);
      const last = game.history[game.history.length - 1];
      const won = game.winner === 'jedi';
      const them = list(sith.map(name));
      const why = {
        convicted: () => `The Council convicted ${name(last.vote.convicted)}, and was right.`,
        wrongConviction: () => `The Council convicted ${name(last.vote.convicted)}, a loyal Jedi.`,
        light: () => 'Every lantern is lit, and there is nowhere left in the temple to hide.',
        shadow: () => 'The Shadow covered the sun before the Council could agree on a name.',
      }[game.reason]();
      const mine = solo() ? (game.players[humans()[0]].isSith === !won ? 'You win. ' : 'You lose. ') : '';
      return wrap(`<div class="curtain"><div class="role">${roleArt(!won)}<div class="stack"><h2>${mine}The ${won ? 'Jedi hold the temple' : 'Sith take the temple'}</h2><p class="lede">${why} ${sith.length === 1 ? `The Sith was <b>${them}</b>.` : `The Sith were <b>${them}</b>.`}</p>
        <div class="row"><button class="go" type="button" data-do="again">Play again with this table</button></div></div></div></div>
        ${last.vote ? `<div class="panel stack"><h3>The final vote</h3>${votes()}</div>` : ''}<div class="panel"><p>The record now shows who really played Dark, and when.</p></div>`);
    },
  };

  const wrap = (main) => `<div class="table"><div class="stack">${main}</div>${record()}</div>`;
  const wardenLine = () => `<div class="panel"><p>${isYou(game.warden) ? 'You have set the watch as Warden.' : `<b>${name(game.warden)}</b> is Warden and has set the watch.`}</p></div>`;
  function votes() {
    const v = game.history[game.history.length - 1].vote || game.history[game.history.length - 2].vote;
    return `<ul class="talk">${engine.everyone(game).map((i) => `<li>${sigil(i, { small: true })}<span>${name(i)} voted for ${v.votes[i] === null || v.votes[i] === undefined ? 'nobody' : `<b>${name(v.votes[i])}</b>`}</span></li>`).join('')}</ul>`;
  }
  // Loyal: a clear sun in a ring of lanterns. Traitor: the same sun, eclipsed.
  function roleArt(sith) {
    const rays = Array.from({ length: 12 }, (_, i) => `<path d="M80 12v14" transform="rotate(${i * 30} 80 80)" stroke="${sith ? '#7d4a70' : '#f0b429'}" stroke-width="6" stroke-linecap="round"/>`).join('');
    return `<svg viewBox="0 0 160 160" aria-hidden="true">${rays}<circle cx="80" cy="80" r="42" fill="#f0b429"/>${sith ? '<circle cx="76" cy="80" r="41" fill="#2c0f26"/>' : ''}</svg>`;
  }

  function home() {
    const seat = (i) => `<div><input type="text" name="n${i}" maxlength="18" aria-label="Name for seat ${i + 1}" placeholder="${CAST[i]}" value="${esc(setup.seats[i].name)}"><button class="plain dice" type="button" data-do="name" data-field="n${i}" aria-label="Random name for seat ${i + 1}" title="Random name">${DICE}</button><select name="h${i}" aria-label="Seat ${i + 1} is played by"><option value="1"${setup.seats[i].human ? ' selected' : ''}>Person</option><option value=""${setup.seats[i].human ? '' : ' selected'}>Bot</option></select></div>`;
    const radio = (field, value, label) => `<label class="word"><input type="radio" name="${field}" value="${value}"${String(setup[field]) === String(value) ? ' checked' : ''}>${label}</label>`;
    return `<div class="home"><div class="stack"><svg class="sky" viewBox="0 0 320 190" aria-hidden="true"><path d="M0 190V130h34V98h20v32h40V84l26-30 26 30v46h30V70h18V40l22-26 22 26v30h18v60h30v-22h20v22h14v60Z" fill="#16262b"/><circle cx="66" cy="44" r="30" fill="#f0b429"/><circle cx="48" cy="40" r="29" fill="#4a1d3f"/><g fill="#f0b429"><path d="M112 96h16v20h-16zM208 52h16v22h-16zM208 92h16v22h-16zM40 108h8v12h-8zM292 116h8v12h-8z"/></g></svg>
      <h2>One of the Jedi on watch tonight is a Sith.</h2><p class="lede">Send people to guard the temple in small groups. When a chamber goes Dark, was it a bad omen or a traitor? The Council gets one conviction, so be sure.</p></div>
      <form class="panel stack" data-form="start"><fieldset class="choice"><legend>How are you playing?</legend><div class="chips">${radio('mode', 'solo', 'Alone, with bots')}${radio('mode', 'pass', 'Together, passing one device')}</div></fieldset>
      <fieldset class="choice"><legend>Seats at the table</legend><div class="chips">${[5, 6, 7, 8].map((n) => radio('count', n, n)).join('')}</div></fieldset>
      <p class="soft">${engine.SETUPS[setup.count].sith === 1 ? 'One Sith hides at this table.' : 'Two Sith hide at this table, and they know each other.'}</p>
      ${setup.mode === 'solo' ? `<div class="field"><label for="you">Your name</label><div class="with-dice"><input type="text" id="you" name="you" maxlength="18" value="${esc(setup.you)}" placeholder="${CAST[0]}"><button class="plain dice" type="button" data-do="name" data-field="you">${DICE} Random name</button></div></div>` : `<div class="seatlist">${Array.from({ length: setup.count }, (_, i) => seat(i)).join('')}</div>`}
      <div class="row"><button class="go" type="submit">Take your seats</button><button class="plain" type="button" data-do="rules">How to play</button></div></form></div>`;
  }

  function drawRules() {
    rules.innerHTML = `<div class="row"><h2 id="rules-title" style="flex:1">How to play</h2><button type="button" class="plain" data-do="close">Close</button></div>
      <h3>The goal</h3><ul><li><b>Jedi</b> win by convicting a Sith, or by filling the Light track.</li><li><b>Sith</b> win if the Shadow track fills, or if the Council convicts a loyal Jedi.</li></ul>
      <p>With 5 or 6 players there is one Sith. With 7 or 8 there are two, and convicting either one wins.</p>
      <h3>Each vigil</h3><ol><li><b>Set the watch.</b> The Warden sends everyone to a chamber. No group may be exactly the same as last vigil. The job moves one seat each time.</li>
      <li><b>Play a card in secret.</b> Light keeps watch. Search lets you look at one chambermate's card. Dark is sabotage, and only a Sith can play it.</li>
      <li><b>Reveal.</b> The temple deals one omen into each chamber, and 4 of its 12 omens are Dark. Cards and omen are shuffled together and shown. Each Dark card moves the Shadow one step. A chamber where every card is Light kindles and adds one Light.</li>
      <li><b>Report.</b> Searchers say what they saw. Jedi tell the truth. Sith may lie.</li>
      <li><b>Tribunal.</b> From the second vigil on, argue and then vote. If more than half the table names one person, they are convicted and the game ends.</li></ol>
      <h3>Search cards</h3><p>You have one. Once played it is spent until you are Warden. Everyone can see who still holds theirs, including the Sith.</p>
      <h3>Reading the signs</h3><ul><li>One Dark card proves nothing. The omen alone does that a third of the time.</li><li>Two Dark cards in one chamber mean somebody there is a Sith.</li><li>If a searcher reports Dark and the other person denies it, one of them is a Sith. Which one?</li></ul>`;
    rules.showModal();
  }

  // ---------- drawing ----------
  function draw() {
    if (game) {
      const secret = ['roles', 'act', 'search'].includes(ui.step);
      if (secret && !solo() && !ui.open) {
        const i = ui.queue[0];
        app.innerHTML = `<div class="curtain"><h2>Pass the device to ${name(i)}</h2><p class="lede">Everyone else, look away.</p><button class="go" type="button" data-do="open">I am ${name(i)}</button></div>`;
      } else app.innerHTML = SCREENS[ui.step]();
    } else app.innerHTML = home();
    drawBar();
  }
  // Redraw for a new step: start at the top and move keyboard focus with it.
  function turnTo(step) {
    if (step) ui.step = step;
    ui.open = false;
    draw();
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  // ---------- running the game ----------
  function begin(names, isHuman) {
    const rng = engine.makeRng((Math.random() * 2 ** 32) >>> 0);
    game = engine.createGame({ names, humans: isHuman, rng });
    ui = { step: 'roles', queue: [], open: false, draft: [], room: 0, talk: [], form: {}, marks: names.map(() => 0), minds: names.map(() => bots.createMind(names.length, rng)), rng };
    ui.queue = humans();
    bar.innerHTML = '';
    turnTo();
  }
  function toAssign() {
    if (game.players[game.warden].human) {
      ui.draft = game.config.sizes.map(() => []);
      ui.room = 0;
      turnTo('assign');
      return;
    }
    const w = game.warden;
    engine.assign(game, bots.chooseGroups(view(w), ui.minds[w], ui.rng, (g) => !engine.assignmentProblem(game, g)));
    if (solo()) toAct();
    else turnTo('watch');
  }
  function toAct() {
    robots().forEach((i) => engine.act(game, i, bots.chooseCard(view(i), ui.minds[i], ui.rng)));
    ui.queue = humans();
    turnTo('act');
  }
  function afterCards() {
    if (game.phase === 'search') {
      engine.pendingSearchers(game).filter((i) => !game.players[i].human).forEach((i) => {
        engine.search(game, i, bots.chooseTarget(view(i), ui.minds[i], ui.rng));
        engine.report(game, i, bots.chooseReport(view(i), ui.minds[i], ui.rng));
      });
    }
    if (game.phase === 'search') {
      ui.queue = engine.pendingSearchers(game);
      turnTo('search');
    } else turnTo('reveal');
  }
  function toTribunal() {
    ui.form = {};
    ui.talk = [];
    engine.shuffle(robots(), ui.rng).forEach((by) => {
      const said = bots.speak(view(by), ui.minds[by], ui.rng, ui.talk.map((t) => t.text));
      if (said.target !== null) engine.accuse(game, by, said.target);
      ui.talk.push({ by, text: said.text });
    });
    turnTo('tribunal');
  }
  function countVotes() {
    const pick = (field) => (ui.form[field] === undefined || ui.form[field] === '' ? null : Number(ui.form[field]));
    const cast = {};
    humans().forEach((h) => {
      cast[h] = pick(`v${h}`);
      engine.accuse(game, h, solo() ? pick('accuse') : cast[h]);
    });
    robots().forEach((i) => { cast[i] = bots.chooseVote(view(i), ui.minds[i], ui.rng); });
    engine.vote(game, cast);
    turnTo(game.phase === 'over' ? 'over' : 'counted');
  }

  const DO = {
    rules: drawRules,
    close: () => rules.close(),
    quit: () => {
      if (game.phase !== 'over' && !window.confirm('Leave this game? It will not be saved.')) return;
      game = null; ui = null; bar.innerHTML = ''; draw();
    },
    again: () => begin(game.players.map((p) => p.name), game.players.map((p) => p.human)),
    open: () => { ui.open = true; draw(); app.focus({ preventScroll: true }); },
    'role-ok': () => { ui.queue.shift(); if (ui.queue.length) turnTo(); else toAssign(); },
    seat: (d) => {
      const has = (k) => ui.draft[k].length < game.config.sizes[k];
      if (!has(ui.room)) ui.room = ui.draft.findIndex((_, k) => has(k));
      ui.draft[ui.room].push(Number(d.i));
      if (!has(ui.room)) { const k = ui.draft.findIndex((_, x) => has(x)); if (k >= 0) ui.room = k; }
      draw();
    },
    unseat: (d) => { const k = ui.draft.findIndex((g) => g.includes(Number(d.i))); ui.draft[k] = ui.draft[k].filter((m) => m !== Number(d.i)); ui.room = k; draw(); },
    room: (d) => { ui.room = Number(d.i); draw(); },
    random: () => {
      do {
        const all = engine.shuffle(engine.everyone(game), ui.rng);
        ui.draft = game.config.sizes.map((n) => all.splice(0, n));
      } while (engine.assignmentProblem(game, ui.draft));
      draw();
    },
    'assign-ok': () => { engine.assign(game, ui.draft); if (solo()) toAct(); else turnTo('watch'); },
    'watch-ok': toAct,
    play: (d) => {
      const i = ui.queue.shift();
      engine.act(game, i, d.card);
      if (ui.queue.length) turnTo(); else afterCards();
    },
    look: (d) => { engine.search(game, ui.queue[0], Number(d.i)); draw(); app.focus({ preventScroll: true }); },
    report: (d) => {
      engine.report(game, ui.queue.shift(), d.card);
      if (ui.queue.length) turnTo(); else turnTo('reveal');
    },
    proceed: () => {
      engine.proceed(game);
      if (game.phase === 'over') turnTo('over');
      else if (game.phase === 'assign') toAssign();
      else toTribunal();
    },
    next: toAssign,
    name: (d) => {
      const form = $('[data-form=start]');
      const taken = [...form.querySelectorAll('input[type=text]')].map((x) => x.value);
      form.elements[d.field].value = namer.randomName(Math.random, [...taken, ...CAST]);
      keepNames(form);
    },
    mark: (d) => {
      ui.marks[d.i] = (ui.marks[d.i] + 1) % MARKS.length;
      draw();
      $(`.mark[data-i="${d.i}"]`).focus();
    },
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b && !b.disabled) DO[b.dataset.do](b.dataset);
  });
  rules.addEventListener('click', (e) => { if (e.target === rules) rules.close(); });
  document.addEventListener('change', (e) => {
    const f = e.target.closest('form');
    if (!f) return;
    const { name: field, value } = e.target;
    if (f.dataset.form === 'vote') ui.form[field] = value;
    else if (field === 'mode' || field === 'count') {
      keepNames(f);
      setup[field] = field === 'count' ? Number(value) : value;
      draw();
      $(`[name="${field}"]:checked`).focus();
    } else keepNames(f);
  });
  function keepNames(f) {
    const data = new FormData(f);
    if (data.has('you')) setup.you = data.get('you');
    setup.seats.forEach((s, i) => { if (data.has(`n${i}`)) { s.name = data.get(`n${i}`); s.human = !!data.get(`h${i}`); } });
  }
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.dataset.form === 'vote') { countVotes(); return; }
    keepNames(e.target);
    const seats = setup.seats.slice(0, setup.count);
    if (setup.mode === 'solo') begin(seats.map((_, i) => (i === 0 && setup.you.trim()) || CAST[i]), seats.map((_, i) => i === 0));
    else {
      if (!seats.some((s) => s.human)) seats[0].human = true;
      begin(seats.map((s, i) => s.name.trim() || CAST[i]), seats.map((s) => s.human));
    }
  });

  draw();
})();
