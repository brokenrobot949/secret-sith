/*
 * Secret Sith: the browser table.
 * Draws the game, takes clicks, runs the animations and lets the bots move.
 * All rules live in engine.js, and all pictures in art.js.
 */
(function () {
  'use strict';
  const { engine, bots, cast, names: namer, profile, recap, art, fx, sound } = window.SecretSith;
  const $ = (sel, el) => (el || document).querySelector(sel);
  const app = $('#app');
  const bar = $('#bar');
  const hud = $('#hud');
  const rules = $('#rules');
  const records = $('#records');
  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone = window.matchMedia('(max-width: 34rem)'); // where the hand is a tray, and a tap picks a card before it is played

  const SEATS = Math.max(...Object.keys(engine.SETUPS).map(Number));
  const GLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#16262b" stroke-width="2.6"/><path d="m15 15 7 7" stroke="#16262b" stroke-width="3"/></svg>';
  const SMALL_GLASS = GLASS.replace('<svg', '<svg class="glass"');
  const SHIELD = '<svg class="shield" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c3 2.500 6 3.200 9 3.200 0 9-2.500 14-9 17-6.500-3-9-8-9-17 3 0 6-.700 9-3.200Z" fill="#8cc4f7"/></svg>';
  const NOBODY = '<span class="nobody"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23" fill="none" stroke="#7fa3aa" stroke-width="3" stroke-dasharray="6 5"/><path d="M17 26h18" stroke="#b4c9c8" stroke-width="4" stroke-linecap="round"/></svg></span>';
  const DICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="8" cy="8" r="1.8"/><circle cx="16" cy="8" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="8" cy="16" r="1.8"/><circle cx="16" cy="16" r="1.8"/></g></svg>';
  const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4.500v15L7 15H3Z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="waves" d="M15.500 9a4.500 4.500 0 0 1 0 6M18.300 6.200a8.500 8.500 0 0 1 0 11.600"/><path class="cross" d="m16 9.500 5 5m0-5-5 5"/></g></svg>';
  const CARD_NAME = { light: 'Light', search: 'Search', ward: 'Ward', beacon: 'Beacon', dark: 'Dark', veil: 'Veil', eclipse: 'Eclipse' };
  const CARD_TEXT = {
    light: 'Keep watch. If no Dark turns up and two people here keep the Light, the chamber kindles.',
    search: "Look at one chambermate's card. Everyone sees you do it.",
    ward: 'Stop one step of Shadow in this chamber. Wasted if no Dark turns up.',
    beacon: 'The chamber kindles even if nobody else keeps the Light. Wasted if any Dark turns up.',
    dark: 'Sabotage. The Shadow moves one step, and the omen might take the blame.',
    veil: 'Sabotage that looks like a Light to anyone who searches you.',
    eclipse: 'The Shadow moves two steps, but everyone will know a Sith was here.',
  };
  // What a card says instead, in a room whose power changes it.
  const ROOM_TEXT = {
    stair: { light: 'Keep watch. If no Dark turns up, one Light is enough to kindle this chamber.' },
    pool: {
      dark: 'Sabotage. The Shadow moves one step, and everyone will see that it was not the omen.',
      veil: 'Looks like a Light to a searcher, but everyone will see that the Dark was not the omen.',
    },
    archive: { search: "Look at one chambermate's card. Here, you keep the Search and can play it again." },
    crypt: { dark: 'Sabotage. The Shadow moves two steps here, and the omen might take the blame.', veil: 'Moves the Shadow two steps here, and looks like a Light to anyone who searches you.' },
    hall: { ward: 'Stop one step of Shadow in this chamber. Here, it counts as a Light too.' },
    tower: { beacon: 'This chamber kindles, even if a Dark turns up.' },
  };
  const MOVE_NAME = { strike: 'Strike', guard: 'Guard', push: 'Push' };
  const MOVE_LINE = { strike: 'A Strike cuts through a Push.', push: 'A Push breaks a Guard.', guard: 'A Guard turns a Strike.' };
  const MARKS = ['Unsure', 'Trust', 'Suspect'];

  // `me` is the seat whose games go into the records when several people share the device. `more` is whether the game options are open.
  const setup = { mode: 'solo', count: 6, powers: 'on', hunt: 'one', duels: 'off', side: 'any', more: false, met: cast.PEOPLE[Math.floor(Math.random() * cast.PEOPLE.length)].id, you: '', me: 0, seats: Array.from({ length: SEATS }, (_, i) => ({ name: '', human: i < 3 })) };
  let game = null;
  let ui = null;

  // ---------- the player's records ----------
  // The player is the person at the keyboard. Their Jedi's name can be different in every game.
  const storage = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  let player = profile.load(storage);
  let kept = !!storage; // false once the browser has refused to save
  function change(edit) {
    if (kept) player = profile.load(storage); // another tab may have finished a game since
    const result = edit(player);
    kept = profile.save(storage, player);
    return result;
  }
  function recordGame() {
    if (ui.recorded || ui.me === null) return;
    ui.recorded = true;
    ui.gain = change((p) => profile.addGame(p, profile.summarise(game, ui.me, Date.now())));
  }

  // ---------- sound ----------
  const SOUND_KEY = 'secret-sith.sound';
  try { sound.turn(storage.getItem(SOUND_KEY) !== 'off'); } catch (e) { /* blocked: leave the sound on */ }
  // Buttons that make a noise of their own. The whole room can hear these, so none of them may
  // depend on a secret: every role, every card played and every search has to sound the same.
  const PRESS = { seat: 'tap', unseat: 'tap', random: 'tap', name: 'tap', mark: 'tap', turn: 'flip', look: 'flip', play: 'card', 'play-picked': 'card', move: 'tap', unmove: 'tap', 'moves-ok': 'card' };
  // One sound for a whole vigil, when the chambers are not turned over card by card.
  function soundVigil() {
    const all = game.chambers.map((c) => c.result);
    sound.play(all.some((r) => r.eclipse) ? 'eclipse' : all.some((r) => r.dark) ? 'dark' : all.some((r) => r.kindled) ? 'kindle' : 'flip');
  }

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const name = (i) => esc(game.players[i].name);
  const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // Everyone who was dealt in, everyone still at the table, and the people and bots among those.
  const dealt = () => game.players.map((_, i) => i);
  const humans = () => engine.everyone(game).filter((i) => game.players[i].human);
  const robots = () => engine.everyone(game).filter((i) => !game.players[i].human);
  const solo = () => dealt().filter((i) => game.players[i].human).length === 1;
  const latest = () => game.history[game.history.length - 1];
  // Who voted last, or who is about to. While the votes are counted, the engine may already have sent one of them away.
  const voters = () => (latest().vote ? latest().vote.voters : engine.jury(game));
  const judges = () => engine.jury(game).filter((i) => game.players[i].human);
  // Tonight's duel, whether or not it is settled.
  const bout = () => game.duel || latest().duel;
  const isYou = (i) => solo() && game.players[i].human;
  const view = (i) => engine.viewFor(game, i);
  const majority = () => Math.floor(voters().length / 2) + 1;

  // ---------- small pieces ----------
  const portrait = (id, size, extra, mood) => `<span class="face ${[size, mood].filter(Boolean).join(' ')}">${art.portrait(id)}${extra || ''}</span>`;
  const face = (i, size, extra, mood) => portrait(ui.people[i].id, size, extra, mood);
  // Two people naming somebody tonight is enough to make them sweat. Moods only ever show what the whole table knows.
  const mood = (i) => (ui.talk.filter((t) => t.target === i).length > 1 ? 'worried' : '');
  function person(i, attrs) {
    const tag = attrs ? 'button' : 'span';
    const badge = engine.hasSearch(game, i) ? `<span class="badge" title="Still holds a Search card">${GLASS}</span>` : '';
    const you = isYou(i) ? '<span class="you-tag">You</span>' : '';
    return `<${tag} class="who" ${attrs ? `type="button" ${attrs}` : ''}>${face(i, '', badge + you)}<span class="name${you ? ' you' : ''}">${name(i)}</span></${tag}>`;
  }
  // A card that can turn over. `front` is the picture on its face.
  const flip = (front, label, up, large, n, omen) => `<span class="flip${up ? ' up' : ''}${large ? ' large' : ''}${omen ? ' omen' : ''}" style="--n:${n || 0}"><span class="turn"><span class="back">${art.card('back')}</span><span class="front">${front}</span></span><span class="sr">${up ? `${label} ${omen ? 'omen' : 'card'}` : omen ? 'Face-down omen' : 'Face-down card'}</span></span>`;
  // A row of people to choose from.
  const ballots = (field, people, nobody) => {
    const chosen = ui.form[field];
    const option = (value, picture, label) => `<label><input type="radio" name="${field}" value="${value}"${String(chosen === undefined ? nobody ? '' : null : chosen) === String(value) ? ' checked' : ''}>${picture}<span>${label}</span></label>`;
    return `<div class="ballots">${people.map((p) => option(p, face(p, 'mid', '', mood(p)), name(p))).join('')}${nobody ? option('', NOBODY, 'Nobody') : ''}</div>`;
  };
  // Two duelists and their latest moves, hidden until `up`.
  function ring({ by, on, sets }, up) {
    const set = sets[sets.length - 1];
    const wins = (side) => set.filter(([a, b]) => engine.clash(a, b) === side).length;
    const duelist = (i, side) => `<div class="duelist">${face(i, up ? 'mid' : 'big', '', up ? '' : 'stern')}<b>${name(i)}</b><span class="points" aria-hidden="true">${up ? wins(side) : 0}</span></div>`;
    return `<div class="ring${up ? '' : ' live'}">${duelist(by, 1)}<ol class="bout">${set.map(([a, b]) => `<li class="${up ? `up ${CLASH[engine.clash(a, b)]}` : ''}"><span class="move-back">${art.move(a)}</span><span class="move-back">${art.move(b)}</span>${up ? `<span class="sr">${name(by)}: ${MOVE_NAME[a]}. ${name(on)}: ${MOVE_NAME[b]}.</span>` : ''}</li>`).join('')}</ol>${duelist(on, -1)}</div>`;
  }
  const CLASH = { 1: 'left', '-1': 'right', 0: 'level' };
  const STAKES = `The loser shows their role. A Sith is as good as convicted. A Jedi stays on watch without a vote, and the Shadow moves ${engine.DUEL.challenger} steps if they made the challenge, or ${engine.DUEL.challenged} if they did not.`;
  const roomHead = (r) => `${art.room(r.id)}<h3>${r.name}</h3>${r.rule ? `<p class="power">${r.rule}</p>` : ''}`;

  // cards: nothing yet (undefined), dealt face down ('closed') or all shown ('open').
  // `seat` is the player who is choosing a card. On a phone their own chamber comes first, and the others shrink to a line each.
  function rooms(cards, seat) {
    return `<div class="rooms">${game.chambers.map((c, k) => {
      const open = cards === 'open';
      const table = cards ? `<div class="cards">${[...c.cards, ...c.searches.map(() => 'search')].map((x, n) => flip(art.card(x), CARD_NAME[x], open || x === 'search', false, n, c.power.shown && n === c.cards.length - 1)).join('')}</div><p class="verdict${open ? '' : ' waiting'}"${open ? '' : ' aria-hidden="true"'}>${verdictText(c)}</p>` : '';
      const near = seat === undefined ? '' : c.members.includes(seat) ? 'mine' : 'far';
      return `<section class="room ${open ? roomState(c) : near}">${roomHead(game.rooms[k])}<div class="seats">${c.members.map((m) => person(m)).join('')}</div>${table}</section>`;
    }).join('')}</div>`;
  }
  function roomState({ result: r }) {
    if (r.shadowSteps) return 'stained';
    return r.stopped ? 'warded' : r.kindled ? 'kindled' : 'quiet';
  }
  function verdictText({ result: r }) {
    const lit = r.kindled ? 'Kindled: Light +1' : '';
    // A Beacon in the Signal Tower can kindle a chamber that also went Dark.
    if (r.shadowSteps) return [`Shadow +${r.shadowSteps}${r.stopped ? `, Ward stopped ${r.stopped}` : ''}`, lit].filter(Boolean).join('. ');
    if (r.stopped) return ['The Ward held', lit].filter(Boolean).join('. ');
    return lit || `Quiet: ${r.kept ? 'only one person' : 'nobody'} kept the Light`;
  }

  // ---------- the sky, and the two tracks ----------
  function drawSky() {
    const lanterns = game ? game.config.lightGoal : 5;
    const key = game ? `game${lanterns}` : 'home';
    if (bar.dataset.key !== key) {
      bar.dataset.key = key;
      bar.className = game ? 'sky' : 'sky home';
      bar.innerHTML = `<div class="panorama">${art.scene(lanterns)}</div><div class="bar-in">${game ? `<h1>${art.wordmark()}</h1>` : ''}<span class="spacer"></span>${game ? '<button type="button" data-do="rules"><span class="long">How to play</span><span class="short">Rules</span></button><button type="button" data-do="records">Holocron</button><button type="button" data-do="quit">New game</button>' : ''}<button type="button" class="sound" data-do="sound" aria-pressed="${sound.isOn()}" aria-label="Sound" title="Sound">${SPEAKER}</button></div>`;
    }
    // At the end the sky tells you who won, whatever the tracks say.
    const ending = game && ui.step === 'over' ? game.winner : null;
    const lit = !game || ending === 'jedi' ? lanterns : ending === 'sith' ? 0 : ui.shown.light;
    const shade = !game ? 0.42 : ending ? Number(ending === 'sith') : Math.min(1, ui.shown.shadow / game.config.shadowGoal);
    bar.querySelectorAll('.lamp').forEach((l, i) => l.classList.toggle('lit', i < lit));
    root.style.setProperty('--shade', shade.toFixed(3));
    document.body.classList.toggle('peril', !!game && !ending && game.config.shadowGoal - ui.shown.shadow <= 2);
    fx.setMood(ending === 'jedi' ? 'dawn' : ending === 'sith' ? 'dusk' : null);
  }
  const steps = (now, goal, before) => `<span class="steps" aria-hidden="true">${Array.from({ length: goal }, (_, i) => `<i class="${i < now ? 'on' : ''}${i < now && i >= before ? ' new' : ''}"></i>`).join('')}</span>`;
  function drawHud() {
    hud.hidden = !game;
    if (!game) return;
    const { lightGoal, shadowGoal } = game.config;
    const { light, shadow } = ui.shown;
    const was = ui.drawn || ui.shown;
    // The engine has already moved on when votes are counted. Do not let the bar give the result away.
    const tonight = ['counting', 'verdict', 'counted', 'caught', 'duel', 'unmask'].includes(ui.step) ? latest() : game;
    hud.innerHTML = `<div class="hud-in"><span class="track light"><b>Light</b>${steps(light, lightGoal, was.light)}<span>${Math.min(light, lightGoal)} of ${lightGoal}</span></span>
      <span class="track shadow"><b>Shadow</b>${steps(shadow, shadowGoal, was.shadow)}<span>${Math.min(shadow, shadowGoal)} of ${shadowGoal}</span></span>
      <div class="when"><span><b>Vigil ${tonight.vigil}</b> <span class="soft">Warden: ${name(tonight.warden)}</span></span>${$('.record-panel', app) ? `<button type="button" class="open-record" data-do="record" aria-expanded="${document.body.classList.contains('reading')}" aria-controls="record">Record</button>` : ''}</div></div>`;
    ui.drawn = { light, shadow };
  }
  const drawTracks = () => { drawHud(); drawSky(); };

  // ---------- the record ----------
  function record() {
    const over = ui.step === 'over'; // the engine can know the ending a screen before you do
    // Tonight's column stays blank until its cards have been turned over.
    const history = ui.step === 'reveal' && !ui.revealed ? game.history.slice(0, -1) : game.history;
    const cell = (v, k, i) => {
      const c = v.chambers.find((x) => x.members.includes(i));
      if (!c) return '<td class="gone"><span class="sr">Caught</span></td>';
      const searched = c.searches.some((q) => q.by === i);
      const card = game.secrets[k][i];
      const guilty = over && ['dark', 'veil', 'eclipse'].includes(card);
      const bad = c.dark + c.eclipse;
      const omens = (c.omens || []).filter((x) => x === 'dark').length; // known to be the temple's, so nobody's fault
      const pips = '<i class="pip total"></i>'.repeat(c.eclipse) + '<i class="pip"></i>'.repeat(c.dark - omens) + '<i class="pip omen"></i>'.repeat(omens) + (c.kindled ? '<i class="pip lit"></i>' : bad ? '' : '<i class="pip none"></i>');
      const found = [c.eclipse && plural(c.eclipse, 'Eclipse'), c.dark > omens && `${c.dark - omens} Dark`, omens && 'a Dark omen', c.kindled ? 'kindled' : !bad && 'quiet', c.ward && plural(c.ward, 'Ward')].filter(Boolean).join(', ');
      const label = `${c.name}: ${found}${searched ? ', searched' : ''}${guilty ? `, played ${CARD_NAME[card]}` : ''}`;
      return `<td class="${guilty ? 'guilty' : ''}" title="${label}"><span class="pips" role="img" aria-label="${label}">${pips}${c.ward ? SHIELD : ''}${searched ? SMALL_GLASS : ''}</span></td>`;
    };
    const reports = history.flatMap((v) => v.chambers.flatMap((c) => c.searches.filter((q) => q.target !== null)
      .map((q) => `<li>Vigil ${v.vigil}: ${name(q.by)} searched ${name(q.target)} and reported <b>${q.says}</b>.${c.power.honest ? ` Nobody can lie in the ${c.name}.` : ''}</li>`)));
    const duels = history.filter((v) => v.duel).map(({ vigil, duel: d }) => `<li>Vigil ${vigil}: ${name(d.by)} challenged ${name(d.on)}. <b>${name(d.loser)}</b> lost, and is a ${d.wasSith ? 'Sith' : 'Jedi'}.</li>`);
    const ruled = game.rooms.filter((r) => r.rule);
    const marks = solo() && !over;
    const known = (i) => over || game.out.includes(i) || game.unmasked.includes(i); // whose role is on the table
    return `<aside class="panel stack record-panel" id="record" aria-labelledby="rec"><div class="row"><h2 id="rec">The record</h2><button type="button" class="plain shut" data-do="record">Close</button></div>
      <p class="soft">Read across a row to see what turned up in that person's chamber each vigil.</p>
      <div class="scroll"><table class="record"><thead><tr><th scope="col" style="text-align:left">Player</th>${marks ? '<th scope="col">Your note</th>' : ''}${history.map((v) => `<th scope="col" title="Vigil ${v.vigil}">${v.vigil}</th>`).join('')}</tr></thead>
      <tbody>${dealt().map((i) => `<tr><th scope="row"><span class="named">${face(i, 'small')}<span>${name(i)}${isYou(i) ? ' (you)' : ''}${known(i) ? `<br><b class="${game.players[i].isSith ? 'sith-tag' : ''}">${game.players[i].isSith ? 'Sith' : 'Jedi'}</b>` : ''}</span></span></th>${
        marks ? `<td>${isYou(i) || known(i) ? '' : `<button type="button" class="mark" data-do="mark" data-i="${i}" data-v="${ui.marks[i]}" aria-label="${markLabel(i)}">${MARKS[ui.marks[i]]}</button>`}</td>` : ''}${history.map((v, k) => cell(v, k, i)).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="key"><span><i class="pip"></i> Dark</span>${game.rooms.some((r) => r.power.shown) ? '<span><i class="pip omen"></i> Dark omen</span>' : ''}<span><i class="pip total"></i> Eclipse</span><span>${SHIELD} Ward</span><span><i class="pip lit"></i> kindled</span><span><i class="pip none"></i> quiet</span><span>${SMALL_GLASS} searched</span>${over ? '<span><i class="guilty" style="width:18px;height:18px"></i> really sabotaged</span>' : ''}</div>
      ${ruled.length ? `<div class="room-rules"><h3>Room rules</h3><ul class="reports">${ruled.map((r) => `<li><b>${r.name}:</b> ${r.rule}</li>`).join('')}</ul></div>` : ''}${reports.length ? `<h3>Search reports</h3><ul class="reports">${reports.join('')}</ul>` : ''}${duels.length ? `<h3>Duels</h3><ul class="reports">${duels.join('')}</ul>` : ''}</aside>`;
  }
  const markLabel = (i) => `Note on ${name(i)}: ${MARKS[ui.marks[i]]}. Click to change.`;

  // ---------- screens ----------
  const wrap = (main) => `<div class="table"><div class="stack">${main}</div>${record()}</div>`;
  const wardenLine = () => `<div class="panel row">${face(game.warden, 'mid')}<p>${isYou(game.warden) ? 'You have set the watch as Warden.' : `<b>${name(game.warden)}</b> is Warden and has set the watch.`}</p></div>`;
  // One speech bubble, with the face of whoever it accuses beside it.
  const said = (i, html, n, target) => {
    const accuses = target !== null && target !== undefined;
    return `<li style="--n:${n}">${face(i, 'mid', '', mood(i) || (accuses ? 'stern' : ''))}<span class="bubble">${html}</span>${accuses ? `<span class="accused" title="Accuses ${name(target)}">${face(target, 'small', '', mood(target))}</span>` : ''}</li>`;
  };
  const council = () => (ui.talk.length ? `<ul class="talk">${ui.talk.map((t, n) => said(t.by, `<b>${name(t.by)}</b>${esc(t.text)}`, n, t.target)).join('')}</ul>` : '');
  function votes() {
    const v = (latest().vote || {}).votes || {};
    return `<ul class="talk plainly">${voters().map((i) => `<li>${face(i, 'small')}<span>${name(i)} voted for ${v[i] === null || v[i] === undefined ? 'nobody' : `<b>${name(v[i])}</b>`}</span></li>`).join('')}</ul>`;
  }

  // The bots at this table, and what they are like.
  const company = () => `<section class="panel stack company" aria-labelledby="company"><h3 id="company">On watch with you</h3><ul class="people">${robots().map((i) => `<li>${face(i, 'mid')}<p><b>${name(i)}</b>${ui.people[i].about}</p></li>`).join('')}</ul></section>`;

  const SCREENS = {
    roles() {
      const i = ui.queue[0];
      const me = game.players[i];
      const partners = engine.everyone(game).filter((p) => p !== i && game.players[p].isSith);
      if (!ui.turned) {
        return `<div class="curtain"><div class="role">${flip(art.role(false), '', false, true)}<div class="stack"><h2>${solo() ? 'Your role is on this card' : `${name(i)}, this card is yours`}</h2><p class="lede">Every person on watch tonight was dealt one. ${game.config.sith === 1 ? 'One of them is' : 'Two of them are'} not like the others.</p><button class="go" type="button" data-do="turn">Turn it over</button></div></div></div>`;
      }
      const text = me.isSith
        ? `<p class="lede">Sabotage the watch, let the temple's own bad omens take the blame, and get the Council to convict one of its own.</p>${partners.length ? `<div class="row">${partners.map((p) => face(p, 'mid')).join('')}<p>Your fellow Sith is <b>${list(partners.map(name))}</b>.${game.config.both ? ' If one of you is caught, the other plays on.' : ''}</p></div>` : '<p class="lede">You are alone in this.</p>'}`
        : `<p class="lede">${game.config.sith === 1 ? 'One person at this table is' : 'Two people at this table are'} secretly Sith. Work out who, and convince the others before the Shadow covers the sun.${game.config.both ? ' The Council has to catch both.' : ''}</p>`;
      return `<div class="curtain${me.isSith ? ' sith' : ''}"><div class="role">${flip(art.role(me.isSith), me.isSith ? 'Sith' : 'Jedi', true, true)}<div class="stack"><h2>${solo() ? 'You are' : `${name(i)}, you are`} ${me.isSith ? 'a Sith' : 'a loyal Jedi'}</h2>${text}
        <button class="go" type="button" data-do="role-ok">${ui.queue.length > 1 ? 'Hide this and pass on' : solo() ? 'Begin the first vigil' : 'Hide this and begin'}</button></div></div></div>${solo() ? company() : ''}`;
    },
    assign() {
      const seated = ui.draft.flat();
      const bench = engine.everyone(game).filter((i) => !seated.includes(i));
      const problem = engine.assignmentProblem(game, ui.draft);
      return wrap(`<div class="panel stack split"><div class="stack sheet"><h2>${isYou(game.warden) ? 'You are' : `${name(game.warden)} is`} Warden. Set the watch.</h2>
        <p class="lede soft">Choose a name to seat them in the chamber with the gold border. Choose a seated person to take them out again. The Warden takes back a spent Search card.</p>
        <h3>Waiting for a seat</h3><div class="row bench">${bench.length ? bench.map((i) => person(i, `data-do="seat" data-i="${i}"`)).join('') : '<p class="soft">Everyone is seated.</p>'}</div></div>
        <div class="row dock"><button class="go" type="button" data-do="assign-ok"${problem ? ' disabled' : ''}>Send them to their chambers</button><button class="plain" type="button" data-do="random">Seat at random</button>${problem && !bench.length ? `<p role="status">${problem}</p>` : ''}</div></div>
        <div class="rooms">${ui.draft.map((g, k) => {
          const size = game.config.sizes[k];
          return `<section class="room${k === ui.room ? ' target' : ''}">${roomHead(game.rooms[k])}<div class="seats">${g.map((m) => person(m, `data-do="unseat" data-i="${m}"`)).join('')}${
            '<span class="who empty"><span class="face"></span><span class="name">Empty</span></span>'.repeat(size - g.length)}</div>${
            k !== ui.room && g.length < size ? `<button class="plain fill" type="button" data-do="room" data-i="${k}">Fill this chamber</button>` : ''}</section>`;
        }).join('')}</div>`);
    },
    watch() {
      return wrap(`${wardenLine()}${rooms()}<div class="panel"><button class="go" type="button" data-do="watch-ok">Choose cards in secret</button></div>`);
    },
    act() {
      const i = ui.queue[0];
      const { isSith } = game.players[i];
      const c = engine.chamberOf(game, i);
      const mates = c.members.filter((m) => m !== i);
      const holders = mates.filter((m) => engine.hasSearch(game, m));
      const hand = engine.playable(game, i);
      const { rule } = game.rooms.find((r) => r.id === c.room);
      const special = (rule && ROOM_TEXT[c.room]) || {};
      const play = (kind) => {
        const off = !hand.includes(kind);
        const refill = game.rooms.find((r) => r.power.refills.includes(kind));
        const text = !off ? special[kind] || CARD_TEXT[kind] : engine.SHARED.includes(kind) ? `Spent. It comes back when you are Warden${refill ? `, or sent to the ${refill.name}` : ''}.` : 'Spent for the rest of the game.';
        return `<button class="play" type="button" data-do="play" data-card="${kind}"${off ? ' disabled' : ''}>${art.card(kind)}<span class="sr">${CARD_NAME[kind]}.</span><small>${text}</small></button>`;
      };
      return wrap(`${solo() ? rooms(undefined, i) : ''}<div class="panel stack split"><div class="stack sheet${solo() ? ' known' : ''}"><h2>${solo() ? '' : `${name(i)}: `}You are in the ${c.name} with ${list(mates.map(name))}</h2>${rule && !solo() ? `<p>${rule}</p>` : ''}
        <p class="soft">${solo() ? `${isYou(game.warden) ? 'You' : name(game.warden)} set this watch. ` : ''}${holders.length ? `${list(holders.map(name))} still ${holders.length === 1 ? 'holds' : 'hold'} a Search card.` : 'Nobody else in this chamber has a Search card left.'} Choose a card to play.</p></div>
        <div class="stack dock tray${isSith ? ' full' : ''}"><div class="hand">${['light', ...engine.SHARED].map(play).join('')}</div>${isSith ? `<h3>Cards only a Sith holds</h3><div class="hand">${['dark', ...engine.SITH_ONLY].map(play).join('')}</div>` : ''}<div class="picked" aria-live="polite"><p>Tap a card to see what it does.</p><button class="go" type="button" disabled>Play</button></div></div></div>`);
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
      const bad = c.result.dark + c.result.eclipse;
      const truth = engine.isSabotage(q.saw) ? 'sabotage' : 'clean';
      const bound = engine.mustBeTrue(game, i);
      const veiled = q.saw === 'light' && !me.isSith ? " A Sith's Veil would look just like this." : '';
      return wrap(`<div class="curtain${truth === 'sabotage' ? ' sith' : ''}"><div class="role">${flip(art.card(q.saw), CARD_NAME[q.saw], true, true)}<div class="stack"><div class="row">${face(q.target, 'mid')}<h2>${q.saw === 'light' ? `${name(q.target)}'s card looks like a Light` : `${name(q.target)} played ${CARD_NAME[q.saw]}`}</h2></div>
        <p class="lede">When this chamber is revealed the Council will see ${bad ? [c.result.eclipse && 'an Eclipse', c.result.dark && plural(c.result.dark, 'Dark card')].filter(Boolean).join(' and ') : 'no Dark at all'}, counting the temple's ${c.power.omens > 1 ? 'omens' : 'omen'}.${veiled} ${!me.isSith ? 'Jedi report the truth.' : bound ? 'Nobody can lie in this room, not even you.' : bad ? 'What will you tell them you saw?' : 'Reporting sabotage now would give you away.'}</p>
        <div class="row">${!bound ? '<button class="go" type="button" data-do="report" data-card="clean">Report clean</button><button class="go" type="button" data-do="report" data-card="sabotage">Report sabotage</button>' : `<button class="go" type="button" data-do="report" data-card="${truth}">Report ${truth}</button>`}</div></div></div></div>`);
    },
    reveal() {
      const rule = `Each chamber shows its watchers' cards shuffled with one omen dealt by the temple${game.config.powers ? ', unless the room says otherwise' : ''}.`;
      if (!ui.revealed) {
        return wrap(`<div class="panel stack"><h2>The chambers open</h2><p class="lede soft">${rule}</p></div>${rooms('closed')}<div class="panel"><button class="plain" type="button" data-do="skip">Show everything</button></div>`);
      }
      const c = game.config;
      const h = game.history[game.history.length - 1];
      const dark = h.chambers.reduce((t, x) => t + x.dark, 0);
      const eclipse = h.chambers.some((x) => x.eclipse);
      const lit = h.chambers.filter((x) => x.kindled).length;
      const next = game.shadow >= c.shadowGoal || game.light >= c.lightGoal ? 'See how it ends' : game.vigil < c.firstTribunal ? 'Start vigil 2' : 'Call the tribunal';
      const says = h.chambers.flatMap((x) => x.searches.map((q) => said(q.by, q.target === null
        ? `<b>${name(q.by)}</b>I searched, but everyone else in the ${x.name} was searching too. There was no card to look at.`
        : `<b>${name(q.by)}</b>I searched ${name(q.target)}. The card was <strong>${q.says}</strong>.`, 0, q.says === 'sabotage' ? q.target : null)));
      return wrap(`<div class="panel stack"><h2>${eclipse ? 'An Eclipse falls on the temple' : dark ? `${plural(dark, 'Dark card')} in the temple tonight` : 'A clean night'}</h2>
        <p class="lede soft">${rule} ${lit ? `${plural(lit, 'chamber')} kindled.` : 'No chamber kindled.'}</p></div>${rooms('open')}
        <div class="panel stack split">${says.length || game.vigil < c.firstTribunal ? `<div class="stack sheet">${says.length ? `<ul class="talk">${says.join('')}</ul>` : ''}${game.vigil < c.firstTribunal ? '<p class="soft">There is no tribunal on the first vigil.</p>' : ''}</div>` : ''}<div class="dock"><button class="go" type="button" data-do="proceed">${next}</button></div></div>`);
    },
    // Before the vote: does anybody here want a duel?
    offer() {
      const able = judges();
      const by = challenger();
      const foes = engine.jury(game).filter((p) => p !== by);
      return wrap(`<div class="panel stack"><h2>The tribunal</h2>${council()}</div>
        <form class="panel stack split" data-form="challenge"><div class="stack sheet"><h2>${solo() ? 'Do you want a duel?' : 'Does anyone want a duel?'}</h2><p class="lede">There can be one before the vote. ${STAKES}</p>
        ${able.length > 1 ? `<fieldset class="choice"><legend>Who makes the challenge?</legend>${ballots('by', able)}</fieldset>` : ''}
        ${by === null ? '' : `<fieldset class="choice"><legend>Who do ${solo() ? 'you' : 'they'} challenge?</legend>${ballots('on', foes)}</fieldset>`}
        </div><div class="row dock"><button class="go" type="submit"${daring() ? '' : ' disabled'}>Challenge them</button><button class="plain" type="button" data-do="no-duel">No duel</button></div></form>`);
    },
    challenged() {
      const { by, on } = game.duel;
      return wrap(`<div class="panel stack"><h2>The tribunal</h2>${council()}</div>
        <div class="curtain council"><div class="row">${face(by, 'big', '', 'stern')}${face(on, 'big', '', 'worried')}</div><h2>${name(by)} challenges ${isYou(on) ? 'you' : name(on)} to a duel</h2><p class="lede">${STAKES}</p>
        <button class="go" type="button" data-do="fight">${[by, on].some((i) => game.players[i].human) ? 'Choose your moves' : 'Watch the duel'}</button></div>`);
    },
    pick() {
      const i = ui.queue[0];
      const d = game.duel;
      const rival = name(i === d.by ? d.on : d.by);
      const full = ui.moves.length === engine.DUEL.throws;
      return wrap(`<div class="panel stack"><h2>${solo() ? '' : `${name(i)}: `}${d.sets.length ? 'It was level. Choose three more' : `Choose three moves against ${rival}`}</h2>
        ${d.sets.length ? ring(d, true) : ''}<p class="lede soft">Your first move meets their first, and so on. Whoever wins more of the three wins the duel.</p>
        <div class="moves">${engine.MOVES.map((m) => `<button class="move" type="button" data-do="move" data-move="${m}"${full ? ' disabled' : ''}>${art.move(m)}<b>${MOVE_NAME[m]}</b><small>${MOVE_LINE[m]}</small></button>`).join('')}</div>
        <h3>Your moves, in order</h3><div class="row slots">${Array.from({ length: engine.DUEL.throws }, (_, k) => (ui.moves[k] ? `<button class="slot" type="button" data-do="unmove" data-i="${k}" aria-label="Move ${k + 1}: ${MOVE_NAME[ui.moves[k]]}. Take it back." title="Take it back">${art.move(ui.moves[k])}</button>` : `<span class="slot empty">${k + 1}</span>`)).join('')}
        <button class="go" type="button" data-do="moves-ok"${full ? '' : ' disabled'}>Lock them in</button></div></div>`);
    },
    duel() {
      return `<div class="curtain council"><h2>${bout().sets.length > 1 ? 'They go again' : 'The duel'}</h2>${ring(bout())}<p class="lede call" role="status">Three moves each.</p><button class="plain" type="button" data-do="skip">Skip the duel</button></div>`;
    },
    unmask() {
      const { loser } = bout();
      return `<div class="council moment">${face(loser, 'huge', '', 'shocked')}<h2>${isYou(loser) ? 'You lose' : `${name(loser)} loses`} the duel</h2><p class="lede">${isYou(loser) ? 'You turn over your role. You are' : `${name(loser)} turns over their role. ${name(loser)} is`}&hellip;</p><button class="plain" type="button" data-do="skip">Reveal now</button></div>`;
    },
    // A Jedi lost the duel, so the night goes on, unless the Shadow is full.
    yielded() {
      const d = latest().duel;
      const you = isYou(d.loser);
      const ended = game.phase === 'over';
      return wrap(`<div class="curtain"><div class="role">${face(d.loser, 'huge', '', 'sad')}<div class="stack"><h2>${you ? 'You are' : `${name(d.loser)} is`} a loyal Jedi</h2>
        <p class="lede">The Shadow moves ${plural(d.steps, 'step')}, because ${you ? 'you' : 'they'} ${d.loser === d.by ? 'made the challenge and lost it' : 'lost the duel'}.${ended ? '' : ` ${you ? 'You stay' : 'They stay'} on watch, but cannot vote or duel again.`}</p>
        <button class="go" type="button" data-do="yield-ok">${ended ? 'See how it ends' : 'On to the vote'}</button></div></div>${ring(d, true)}</div>`);
    },
    tribunal() {
      const poll = (field, me) => ballots(field, engine.jury(game).filter((p) => p !== me), true);
      const me = humans()[0];
      const able = judges();
      const mute = humans().filter((h) => !able.includes(h));
      const { duel } = latest();
      return wrap(`<div class="panel stack"><h2>The tribunal</h2><p class="lede"><b>${majority()} votes convict.</b> ${!game.config.both ? 'A conviction ends the game: name a Sith and the Jedi win, name a Jedi and the Sith win.' : game.out.length ? 'One Sith is left. Name them and the Jedi win. Name a Jedi and the Sith win.' : 'There are two Sith to find. Name one and the hunt goes on for the other. Name a Jedi and the Sith win.'}</p>
        ${duel ? `<p>${name(duel.loser)} lost the duel and is a Jedi, so ${voters().length === 1 ? 'only one person' : `${voters().length} people`} can vote.</p>` : ''}${council()}</div>
        <form class="panel stack split" data-form="vote"><div class="stack sheet">${!humans().length ? '<p class="soft">You were caught, so you have no vote.</p>' : solo()
          ? `<fieldset class="choice"><legend>Who do you accuse out loud?</legend>${poll('accuse', me)}</fieldset>${mute.length ? '<p class="soft">You lost a duel, so you have no vote. The others still hear your accusation before they cast theirs.</p>' : `<fieldset class="choice"><legend>Who do you vote to convict?</legend>${poll(`v${me}`, me)}</fieldset><p class="soft">The others hear your accusation before they vote.</p>`}`
          : `<p class="lede">Talk it over. Then, on three, everyone points at a suspect or keeps their hands down. Enter the votes.${robots().length ? ' Bots see who you point at before they vote.' : ''}</p>${mute.length ? `<p class="soft">${list(mute.map(name))} lost a duel and cannot vote.</p>` : ''}${able.map((h) => `<fieldset class="choice"><legend>${name(h)} votes for</legend>${poll(`v${h}`, h)}</fieldset>`).join('')}`}
        </div><div class="dock"><button class="go" type="submit">Count the votes</button></div></form>`);
    },
    counting() {
      return `<div class="curtain council"><h2>The Council votes</h2><p class="lede">${majority()} votes convict.</p>
        <div class="jurors">${voters().map((i) => `<div class="juror" data-i="${i}">${face(i, 'big')}<span class="count"></span><b>${name(i)}</b><div class="pile"></div></div>`).join('')}</div>
        <button class="plain" type="button" data-do="skip" style="justify-self:center">Skip the count</button></div>`;
    },
    verdict() {
      const { convicted } = latest().vote;
      return `<div class="council moment">${face(convicted, 'huge', '', 'shocked')}<h2>The Council convicts ${name(convicted)}</h2><p class="lede">There is no taking it back. ${name(convicted)} is&hellip;</p><button class="plain" type="button" data-do="skip">Reveal now</button></div>`;
    },
    counted() {
      return wrap(`<div class="panel stack"><h2>No majority</h2><p class="lede">The Council could not agree, so the watch goes on.</p>${votes()}<button class="go" type="button" data-do="next">Start vigil ${game.vigil}</button></div>`);
    },
    // One Sith has been caught, and there is another to find.
    caught() {
      const { vote, duel } = latest();
      const convicted = vote ? vote.convicted : duel.loser;
      const { eased } = vote || duel;
      const partner = solo() && !isYou(convicted) && game.players[dealt().find(isYou)].isSith;
      const rest = isYou(convicted) ? 'You leave the table, but your fellow Sith plays on. If they win, so do you.'
        : partner ? 'They leave the table, and you are on your own now.' : 'They leave the table, but the other Sith is still sitting at it.';
      return wrap(`<div class="curtain"><div class="role">${face(convicted, 'huge is-sith', '', 'stern')}<div class="stack"><h2>${isYou(convicted) ? 'You are' : `${name(convicted)} is`} a Sith</h2>
        <p class="lede">${vote ? 'The Council was right.' : `${isYou(convicted) ? 'You' : 'They'} lost the duel, and that is as good as a conviction.`} ${eased ? `The Shadow falls back ${plural(eased, 'step')}. ` : ''}${rest}</p><button class="go" type="button" data-do="next">Start vigil ${game.vigil}</button></div></div>${vote ? '' : ring(duel, true)}</div>`);
    },
    over() {
      const sith = dealt().filter((i) => game.players[i].isSith);
      const last = latest();
      const won = game.winner === 'jedi';
      const why = {
        convicted: () => `The Council convicted ${name(last.vote.convicted)}, ${game.config.both ? 'the last of the Sith' : 'and was right'}.`,
        wrongConviction: () => `The Council convicted ${name(last.vote.convicted)}, a loyal Jedi.`,
        light: () => 'Every lantern on the bridge is lit, and there is nowhere left in the temple to hide.',
        duel: () => `${name(last.duel.loser)} lost a duel to ${name(last.duel.loser === last.duel.by ? last.duel.on : last.duel.by)}, and ${game.config.both ? 'was the last of the Sith' : 'was a Sith'}.`,
        shadow: () => (last.duel ? `${name(last.duel.loser)}, a loyal Jedi, lost a duel, and the Shadow covered the sun.` : 'The Shadow covered the sun before the Council could agree on a name.'),
      }[game.reason]();
      const mine = solo() ? (game.players[dealt().find(isYou)].isSith === !won ? 'You win. ' : 'You lose. ') : '';
      return wrap(`<div class="curtain${won ? '' : ' sith'}"><h2>${mine}The ${won ? 'Jedi hold the temple' : 'Sith take the temple'}</h2><p class="lede">${why} ${sith.length === 1 ? 'The Sith was:' : 'The Sith were:'}</p>
        <div class="culprits">${sith.map((i) => `<div class="who" style="width:9rem">${face(i, 'big is-sith', '', won ? 'sad' : 'smug')}<span class="name" style="font-size:1.05rem"><b>${name(i)}</b>${isYou(i) ? ' (you)' : ''}</span></div><div class="played">${game.secrets.filter((v) => v[i]).map((v, k) => `<figure>${art.card(v[i])}<figcaption>Vigil ${k + 1}<span class="sr">: ${CARD_NAME[v[i]]}</span></figcaption></figure>`).join('')}</div>`).join('')}</div>
        <div class="row"><button class="go" type="button" data-do="again">Play again with new faces</button><button class="plain" type="button" data-do="rematch">Same table again</button></div></div>
        ${ui.gain ? gained(ui.gain) : ''}${lookBack()}${last.vote ? `<div class="panel stack"><h3>The final vote</h3>${votes()}</div>` : last.duel ? `<div class="panel stack"><h3>The last duel</h3>${ring(last.duel, true)}</div>` : ''}`);
    },
  };

  // ---------- how the night went ----------
  const aCard = (k) => `${k === 'eclipse' ? 'an' : 'a'} ${CARD_NAME[k]}`;
  const TRUTHS = {
    sabotage: (t) => `<b>${name(t.by)}</b> sabotaged the ${t.room} with ${aCard(t.card)}.`,
    hid: (t) => `<b>${name(t.by)}</b> lay low in the ${t.room} and played ${aCard(t.card)}.`,
    lied: (t) => `<b>${name(t.by)}</b> lied about ${name(t.on)}'s card. It was ${aCard(t.card)}, and they reported ${t.says === 'clean' ? 'it clean' : 'sabotage'}.`,
    fooled: (t) => `<b>${name(t.by)}</b> searched ${name(t.on)} and was fooled by the Veil.`,
    found: (t) => `<b>${name(t.by)}</b> searched ${name(t.on)} and caught the ${CARD_NAME[t.card]}.`,
  };
  function outcome(v) {
    if (!v.vote) return '';
    const { tally, convicted, wasSith } = v.vote;
    if (convicted !== null) return `The Council convicted <b>${name(convicted)}</b>, ${wasSith ? 'a Sith' : 'a loyal Jedi'}, with ${plural(tally[convicted], 'vote')}.`;
    const named = Object.keys(tally).sort((a, b) => tally[b] - tally[a]);
    return named.length ? `The Council could not agree. ${named.map((i) => `${name(i)} had ${plural(tally[i], 'vote')}`).join(', ')}.` : 'Nobody voted to convict.';
  }
  function lookBack() {
    const { nights, pointed: p } = recap.tell(game);
    const sum = !p ? 'The record never settled on one person.'
      : `${p.since === 1 ? 'From the very first vigil' : `From vigil ${p.since}`}, the record pointed at <b>${list(p.who.map(name))}</b> more than anybody else. ${p.right === p.who.length ? 'It was right.' : p.right ? 'It was half right.' : p.who.length > 1 ? 'It was wrong about them both.' : `It was wrong: ${isYou(p.who[0]) ? 'you were' : 'that was'} a loyal Jedi.`}`;
    const order = dealt().sort((a, b) => Number(game.players[b].isSith) - Number(game.players[a].isSith) || a - b);
    const cell = (x) => (x === null ? '<td class="gone">Caught</td>' : `<td style="--heat:${x.toFixed(2)}">${Math.round(100 * x)}%</td>`);
    return `<section class="panel stack recap" aria-labelledby="recap"><h2 id="recap">How the night went</h2><p class="lede">${sum}</p>
      <h3>Who looked guilty</h3><p class="soft">The odds that each person was a Sith, going only by what the whole table could see after each vigil's cards.</p>
      <div class="scroll"><table class="heat${nights.length > 4 ? ' long' : ''}"><thead><tr><th scope="col">Player</th>${nights.map((v) => `<th scope="col"><span class="word">Vigil </span>${v.vigil}</th>`).join('')}</tr></thead>
        <tbody>${order.map((i) => `<tr class="${game.players[i].isSith ? 'was-sith' : ''}"><th scope="row"><span class="named">${face(i, 'small')}<span>${name(i)}${isYou(i) ? ' (you)' : ''}${game.players[i].isSith ? '<br><b class="sith-tag">Sith</b>' : ''}</span></span></th>${nights.map((v) => cell(v.suspicion[i])).join('')}</tr>`).join('')}</tbody></table></div>
      <h3>What really happened</h3><ol class="nights">${nights.map((v) => `<li><h4>Vigil ${v.vigil} <span class="soft">Light +${v.light}, Shadow +${v.shadow}</span></h4>
        <ul>${v.truths.map((t) => `<li>${face(t.by, 'small', '', t.kind === 'fooled' ? 'worried' : '')}<span>${TRUTHS[t.kind](t)}</span></li>`).join('')}</ul>
        ${v.duel ? `<p>${name(v.duel.by)} challenged ${name(v.duel.on)} to a duel. ${name(v.duel.loser)} lost, and was a ${v.duel.wasSith ? 'Sith' : 'Jedi'}.</p>` : ''}${v.vote ? `<p>${outcome(v)}</p>` : ''}</li>`).join('')}</ol></section>`;
  }

  // ---------- the player's rank, records and achievements ----------
  const pct = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
  const rate = (s) => (s.played ? `${pct(s.won, s.played)}%` : '&ndash;');
  const meter = (share, label, kind) => `<span class="meter ${kind || ''}" role="img" aria-label="${label}"><i style="width:${share}%"></i></span>`;
  const medalFace = (m) => art.medal(m.icon, player.medals[m.id] ? m.metal : 'iron');
  const callsign = () => esc(player.name) || 'You';
  const rankLine = (r) => `<b class="title">${r.title}</b> <span class="soft">Level&nbsp;${r.level}</span>`;
  const toNext = (r) => `${r.into} of ${r.span} XP to level ${r.level + 1}`;
  const nameField = (id) => `<div class="field"><label for="${id}">Player name</label><input type="text" id="${id}" name="player" maxlength="${profile.NAME_LENGTH}" autocomplete="off" placeholder="What should we call you?" value="${esc(player.name)}"></div>`;

  function playerCard() {
    const r = profile.standing(player);
    const earned = Object.keys(player.medals).length;
    return `<form class="panel player" data-form="player">${art.rank(r.rank)}<div class="stack">${nameField('player')}
      <div><p>${rankLine(r)}</p>${meter(pct(r.into, r.span), toNext(r))}<p class="soft">${toNext(r)}</p></div>
      <div class="row"><button class="plain" type="button" data-do="records">Holocron</button><span class="soft">${earned} of ${profile.MEDALS.length} achievements</span></div></div></form>`;
  }

  // What the game that just ended was worth. Only the first drawing of the end screen moves the bar.
  function gained({ before, after, lines, medals }) {
    const total = after.xp - before.xp;
    const up = after.level > before.level;
    const promoted = after.rank > before.rank;
    return `<section class="panel stack gain" aria-labelledby="gain"><div class="gain-top">${art.rank(after.rank)}<div><h3 id="gain">${callsign()} earned ${total} XP</h3>
        <p>${promoted ? `<b class="title">New title: ${after.title}!</b> <span class="soft">Level&nbsp;${after.level}</span>` : `${rankLine(after)}${up ? ' <b class="title">Level up!</b>' : ''}`}</p>
        <span class="meter${up ? ' wraps' : ''}" role="img" aria-label="${toNext(after)}" style="--from:${pct(before.into, before.span)}%"><i style="width:${pct(after.into, after.span)}%"></i></span><p class="soft">${toNext(after)}</p></div></div>
      <ul class="xp">${lines.map((e) => `<li><span>${e.label}${e.times > 1 ? ` &times;${e.times}` : ''}</span><b>+${e.xp}</b></li>`).join('')}${medals.length ? `<li><span>${plural(medals.length, 'new achievement')}</span><b>+${medals.reduce((t, m) => t + profile.MEDAL_XP[m.metal], 0)}</b></li>` : ''}</ul>
      ${medals.length ? `<ul class="medals">${medals.map((m, n) => `<li class="won" style="--n:${n}">${medalFace(m)}<div><b>${m.name}</b><p class="soft">${m.text}</p></div></li>`).join('')}</ul>` : ''}</section>`;
  }

  function medalWords(m) {
    const got = player.medals[m.id];
    const now = Math.min(m.goal, m.value(player.games));
    const state = got ? `Earned ${day(got)}` : m.goal > 1 ? `${now} of ${m.goal}` : 'Not earned yet';
    return `<div><b>${m.name}</b><p>${m.text}</p>${!got && m.goal > 1 ? meter(pct(now, m.goal), state) : ''}<p class="soft">${state} &middot; ${profile.MEDAL_XP[m.metal]} XP</p></div>`;
  }
  function drawRecords() {
    const r = profile.standing(player);
    const s = profile.stats(player.games);
    const tile = (value, label) => `<div class="tile"><b>${value}</b><span>${label}</span></div>`;
    const row = (label, kind, x) => `<tr><th scope="row">${label}</th><td>${x.played}</td><td>${x.won}</td><td>${rate(x)}</td><td>${meter(pct(x.won, x.played), x.played ? `Won ${pct(x.won, x.played)}%` : 'No games yet', kind)}</td></tr>`;
    const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    const ENDS = { convicted: 'Sith convicted', duel: 'Sith beaten in a duel', light: 'Light track filled', wrongConviction: 'Loyal Jedi convicted', shadow: 'Shadow track filled' };
    // On a phone only the picture and name show, and tapping one puts the rest in the bar below.
    const medal = (m) => `<li class="${player.medals[m.id] ? 'won' : 'locked'}">${medalFace(m)}${medalWords(m)}<button type="button" class="tap" data-do="medal" data-id="${m.id}" aria-pressed="false" aria-label="${m.name}, ${player.medals[m.id] ? 'earned' : 'not earned yet'}"></button></li>`;
    const titles = profile.TITLES.map(([level, title], k) => `<li class="${k <= r.rank ? 'won' : 'locked'}"${k === r.rank ? ' aria-current="true"' : ''}>${art.rank(k)}<b>${title}</b><span class="soft">Level&nbsp;${level}</span></li>`).join('');
    const recent = player.games.slice(-10).reverse();
    records.innerHTML = `<div class="row"><h2 id="records-title" style="flex:1">Holocron</h2><button type="button" class="plain" data-do="close">Close</button></div>
      ${kept ? '' : '<p class="warn">This browser is not letting the page save anything, so these records will be gone when you close it.</p>'}
      <form class="player" data-form="player">${art.rank(r.rank)}<div class="stack">${nameField('player-2')}<div><p>${rankLine(r)}</p>${meter(pct(r.into, r.span), toNext(r))}<p class="soft">${toNext(r)}${r.next ? `. ${r.next[1]} at level ${r.next[0]}.` : ''}</p></div></div></form>
      <ol class="titles">${titles}</ol>
      <div class="tiles">${tile(s.all.played, 'Games played')}${tile(rate(s.all), 'Games won')}${tile(s.streak.now, 'Current win streak')}${tile(s.streak.best, 'Best win streak')}</div>
      <h3>By side and table</h3><div class="scroll"><table class="scores"><thead><tr><th scope="col"><span class="sr">Games</span></th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Win rate</th><th scope="col"><span class="sr">Win rate as a bar</span></th></tr></thead>
        <tbody>${row('As a Jedi', '', s.jedi)}${row('As a Sith', 'rose', s.sith)}</tbody><tbody>${s.sizes.map((x) => row(`${x.players} players`, 'plainly', x)).join('')}</tbody></table></div>
      <h3>Cards you have played</h3><ul class="tallies">${profile.CARDS.map((k) => `<li>${art.card(k)}<b>${s.cards[k]}</b><span class="sr">${CARD_NAME[k]}</span></li>`).join('')}</ul>
      <h3>How your games ended</h3><dl class="facts">${Object.keys(ENDS).map((k) => fact(ENDS[k], s.reasons[k])).join('')}</dl>
      <h3>Along the way</h3><dl class="facts">${fact('Votes that named a Sith, as a Jedi', `${s.hits} of ${s.jediVotes}`)}${fact('Wards that held', s.wards)}${fact('Beacons that lit a chamber', s.beacons)}${fact('Searches that found sabotage', s.finds)}${fact('Searchers fooled by your Veil', s.fooled)}${fact('Duels won', `${s.bested} of ${s.duels}`)}${fact('Vigils kept', s.vigils)}${fact('Quickest win', s.quickest ? plural(s.quickest, 'vigil') : '&ndash;')}${fact('Longest game', s.longest ? plural(s.longest, 'vigil') : '&ndash;')}</dl>
      <h3>Achievements: ${Object.keys(player.medals).length} of ${profile.MEDALS.length}</h3><div class="cabinet"><ul class="medals">${profile.MEDALS.map(medal).join('')}</ul><div class="medal-info" aria-live="polite"><p class="soft">Tap a medal to see how to earn it.</p></div></div>
      ${recent.length ? `<h3>Latest games</h3><div class="scroll"><table class="scores"><thead><tr><th scope="col">Date</th><th scope="col">Side</th><th scope="col">Result</th><th scope="col">Players</th><th scope="col">Vigils</th><th scope="col">XP</th></tr></thead><tbody>${recent.map((g) => `<tr><th scope="row">${day(g.at)}</th><td>${g.side === 'jedi' ? 'Jedi' : 'Sith'}</td><td>${g.won ? '<b>Won</b>' : 'Lost'}</td><td>${g.players}</td><td>${g.vigils}</td><td>${g.xp}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="row ends"><p class="soft">Kept in this browser only. Clearing its site data erases them.</p>${player.games.length ? '<button type="button" class="plain" data-do="erase">Erase my records</button>' : ''}</div>`;
  }
  const day = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  const about = () => { const p = cast.byId(setup.met); return `<b>${p.name}</b> ${p.about}`; };
  function home() {
    const { sith } = engine.SETUPS[setup.count];
    const seat = (i) => `<div><b class="seat-no" aria-hidden="true">${i + 1}</b><input type="text" name="n${i}" maxlength="18" aria-label="Name for seat ${i + 1}" placeholder="Surprise me" value="${esc(setup.seats[i].name)}"><button class="plain dice" type="button" data-do="name" data-field="n${i}" aria-label="Random name for seat ${i + 1}" title="Random name">${DICE}</button><select name="h${i}" aria-label="Seat ${i + 1} is played by"><option value="1"${setup.seats[i].human ? ' selected' : ''}>Person</option><option value=""${setup.seats[i].human ? '' : ' selected'}>Bot</option></select></div>`;
    const people = setup.seats.slice(0, setup.count).flatMap((s, i) => (s.human ? [i] : []));
    const mine = `<div class="field"><label for="me">Whose records does this game count for?</label><select id="me" name="me"><option value="">Nobody</option>${people.map((i) => `<option value="${i}"${setup.me === i ? ' selected' : ''}>${callsign()}, in seat ${i + 1}</option>`).join('')}</select></div>`;
    const radio = (field, value, label) => `<label><input type="radio" name="${field}" value="${value}"${String(setup[field]) === String(value) ? ' checked' : ''}>${label}</label>`;
    const sides = {
      any: sith === 1 ? 'Dealt at random. One Sith hides at this table.' : 'Dealt at random. Two Sith hide at this table, and they know each other.',
      jedi: sith === 1 ? 'You are loyal. Somebody else is the Sith.' : 'You are loyal. Two of the others are Sith.',
      sith: sith === 1 ? 'You are the only Sith.' : 'You are a Sith, with a partner at the table.',
    };
    const chosen = [`Duels ${setup.duels}`, `room powers ${setup.powers}`, sith > 1 && `convict ${setup.hunt === 'both' ? 'both' : 'either'} Sith`].filter(Boolean).join(', ');
    return `<div class="home-grid"><div class="stack"><h1>${art.wordmark()}</h1><h2>${sith === 1 ? 'One of the Jedi on watch tonight is a Sith.' : 'Two of the Jedi on watch tonight are Sith.'}</h2><p class="lede">Send people to guard the temple in small groups. When a chamber goes Dark, was it a bad omen or a traitor? ${sith > 1 && setup.hunt === 'both' ? 'The Council has to find them both, and one wrong name ends it.' : 'The Council gets one conviction, so be sure.'}</p></div>
      <form class="panel stack" data-form="start"><fieldset class="choice"><legend>How are you playing?</legend><div class="chips">${radio('mode', 'solo', 'Alone, with bots')}${radio('mode', 'pass', 'Together, passing one device')}</div></fieldset>
      <fieldset class="choice"><legend>Seats at the table</legend><div class="chips">${Object.keys(engine.SETUPS).map((n) => radio('count', n, n)).join('')}</div></fieldset>
      ${setup.mode === 'solo' ? `<fieldset class="choice"><legend>Your side</legend><div class="chips">${radio('side', 'any', 'Random')}${radio('side', 'jedi', 'Jedi')}${radio('side', 'sith', 'Sith')}</div><p class="soft">${sides[setup.side]}</p></fieldset>
      <div class="field"><label for="you">Your Jedi's name this game</label><div class="with-dice"><input type="text" id="you" name="you" maxlength="18" value="${esc(setup.you)}" placeholder="Surprise me"><button class="plain dice" type="button" data-do="name" data-field="you">${DICE} Random name</button></div></div>`
    : `<p class="soft">${sides.any}</p><div class="seatlist">${Array.from({ length: setup.count }, (_, i) => seat(i)).join('')}</div>${mine}`}
      <details class="options"${setup.more ? ' open' : ''}><summary><b>Game options</b> <span class="soft">${chosen}</span></summary><div class="stack">
      ${sith > 1 ? `<fieldset class="choice"><legend>The Jedi must convict</legend><div class="chips">${radio('hunt', 'one', 'Either Sith')}${radio('hunt', 'both', 'Both Sith')}</div>
      <p class="soft">${setup.hunt === 'both' ? `A longer game. The first Sith caught leaves the table, the Shadow falls back ${engine.BOTH.relief} steps, and the other plays on.` : 'One conviction ends the game, right or wrong.'}</p></fieldset>` : ''}
      <fieldset class="choice"><legend>Duels</legend><div class="chips">${radio('duels', 'on', 'On')}${radio('duels', 'off', 'Off')}</div>
      <p class="soft">${setup.duels === 'on' ? 'Before each vote, one player can challenge another. The loser has to show their role.' : 'The Council settles everything with a vote.'}</p></fieldset>
      <fieldset class="choice"><legend>Room powers</legend><div class="chips">${radio('powers', 'on', 'On')}${radio('powers', 'off', 'Off')}</div>
      <p class="soft">${setup.powers === 'on' ? 'Every room bends one rule, and says which. The temple picks new rooms each game.' : 'The temple picks new rooms each game, and they all play the same.'}</p></fieldset></div></details>
      <div class="row dock"><button class="go" type="submit">Take your seats</button><button class="plain" type="button" data-do="rules">How to play</button></div></form>${playerCard()}
      <section class="panel stack gallery" aria-labelledby="gallery"><h2 id="gallery">Who keeps the watch</h2><p class="soft">Each game seats different people. Pick a face to see what they are like.</p>
      <div class="cast">${cast.PEOPLE.map((p) => `<button type="button" data-do="meet" data-id="${p.id}" aria-label="${p.name}" aria-pressed="${p.id === setup.met}">${portrait(p.id, 'mid')}</button>`).join('')}</div><p class="about" aria-live="polite">${about()}</p></section></div>`;
  }

  function drawRules() {
    const entry = (k) => `<div>${art.card(k)}<p><b>${CARD_NAME[k]}</b>${CARD_TEXT[k]}</p></div>`;
    rules.innerHTML = `<div class="row"><h2 id="rules-title" style="flex:1">How to play</h2><button type="button" class="plain" data-do="close">Close</button></div>
      <h3>The goal</h3><ul><li><b>Jedi</b> win by convicting a Sith, or by filling the Light track.</li><li><b>Sith</b> win if the Shadow track fills, or if the Council convicts a loyal Jedi.</li></ul>
      <p>With 5 or 6 players there is one Sith. With 7 or 8 there are two, and convicting either one wins, unless you choose to hunt both.</p>
      <h3>Each vigil</h3><ol><li><b>Set the watch.</b> The Warden sends everyone to a chamber. No group may be exactly the same as last vigil. The job moves one seat each time.</li>
      <li><b>Play a card in secret.</b> You always have a Light. The other cards are used once.</li>
      <li><b>Reveal.</b> The temple deals one omen into each chamber, and 4 of its 12 omens are Dark. Cards and omen are shuffled together and shown. Each Dark moves the Shadow one step. If there is no Dark or Eclipse, and two people played Light or one played a Beacon, the chamber kindles and adds one Light.</li>
      <li><b>Report.</b> Searchers say whether the card they saw was clean or sabotage. Jedi tell the truth. Sith may lie.</li>
      <li><b>Tribunal.</b> From the second vigil on, argue and then vote. If more than half the table names one person, they are convicted and the game ends.</li></ol>
      <h3>Hunting both Sith</h3><p>With 7 or 8 players you can choose a longer game, where the Jedi must convict both Sith. The first one caught shows their role and leaves the table, and the Shadow falls back ${engine.BOTH.relief} steps. Everyone else plays on in smaller chambers. Convicting a Jedi still loses the game at once. The Shadow track is one step longer, and the Light track still wins.</p>
      <h3>Duels</h3><p>If you turn duels on, one player can challenge another before each vote. Nobody can refuse. Both choose three moves in secret, and the moves meet one pair at a time:</p>
      <ul>${engine.MOVES.map((m) => `<li>${MOVE_LINE[m]}</li>`).join('')}</ul>
      <p>Whoever wins more of the three wins the duel. If it is level, both choose three more. ${STAKES}</p>
      <h3>Cards anyone can play</h3><div class="cardlist">${['light', ...engine.SHARED].map(entry).join('')}</div>
      <p>Search, Ward and Beacon are spent once you play them, and come back when you are Warden. Search is played in the open, so everyone knows who still holds one. A second Beacon in the same chamber adds nothing.</p>
      <h3>Cards only a Sith can play</h3><div class="cardlist">${['dark', ...engine.SITH_ONLY].map(entry).join('')}</div>
      <p>A Sith can play Dark every vigil, but gets one Veil and one Eclipse for the whole game.</p>
      <h3>The rooms</h3><p>The temple has ${engine.ROOMS.length} rooms. Each game uses two or three of them, picked at random. Each room also bends one rule, unless you turn room powers off when you start a game:</p>
      <ul>${engine.ROOMS.map((r) => `<li><b>${r.name}.</b> ${r.rule}</li>`).join('')}</ul>
      <h3>Reading the signs</h3><ul><li>One Dark card proves nothing. The omen alone does that a third of the time.</li><li>Two Dark cards in one chamber, or a single Eclipse, mean somebody there is a Sith. With room powers on, it takes three Dark cards in the Wind Gallery, and only one in the Still Pool if it was not the omen.</li><li>If a searcher reports sabotage and the other person denies it, one of them is a Sith. Which one?</li><li>A clean search is a good sign, not proof. It could have been a Veil.</li></ul>`;
    rules.showModal();
  }

  // ---------- drawing ----------
  // fresh: '1' plays the entrance animations, 'turn' turns a large card over, '' just redraws.
  function draw(fresh) {
    app.dataset.fresh = fresh || '';
    if (game) {
      const secret = ['roles', 'act', 'search', 'pick'].includes(ui.step);
      if (secret && !solo() && !ui.open) {
        const i = ui.queue[0];
        app.innerHTML = `<div class="curtain"><div class="role">${face(i, 'huge')}<div class="stack"><h2>Pass the device to ${name(i)}</h2><p class="lede">Everyone else, look away.</p><button class="go" type="button" data-do="open">I am ${name(i)}</button></div></div></div>`;
      } else app.innerHTML = SCREENS[ui.step]();
    } else app.innerHTML = home();
    const table = $('.scroll');
    if (table) table.scrollLeft = table.scrollWidth; // keep the newest vigil in sight
    drawTracks();
  }
  const focusTop = () => app.focus({ preventScroll: true });
  // On a short phone the hand would cover the last chambers and their rules, so start below the sky, and most of the gap under it.
  function clearHand() {
    const tray = $('.tray', app);
    const table = $('.rooms', app);
    if (!tray || !table || !phone.matches) return;
    if (table.getBoundingClientRect().bottom > tray.getBoundingClientRect().top) window.scrollTo(0, hud.offsetTop + 18);
  }
  // Move to a new screen: start at the top, take keyboard focus along, and start its animation.
  function turnTo(step) {
    run += 1;
    if (step) ui.step = step;
    if (step === 'over') recordGame();
    ui.open = false;
    ui.turned = false;
    ui.picked = null;
    document.body.classList.remove('reading');
    if (calm.matches) {
      if (step === 'counting') { afterCount(); return; }
      if (step === 'verdict') { afterVerdict(); return; }
      if (step === 'duel') { afterClash(); return; }
      if (step === 'unmask') { afterUnmask(); return; }
    }
    if (step === 'reveal') {
      ui.revealed = calm.matches;
      if (ui.revealed) { ui.shown = { light: game.light, shadow: game.shadow }; soundVigil(); }
    }
    if (step === 'caught') { ui.shown.shadow = game.shadow; sound.play('kindle'); }
    if (step === 'challenged') sound.play('clash');
    if (step === 'yielded') { ui.shown.shadow = game.shadow; sound.play('dark'); }
    if (step === 'over') sound.play(game.winner === 'jedi' ? 'dawn' : 'dusk');
    draw('1');
    window.scrollTo(0, 0);
    clearHand();
    focusTop();
    if (step === 'reveal' && !ui.revealed) playReveal();
    if (step === 'counting') playCount();
    if (step === 'verdict') playVerdict(afterVerdict);
    if (step === 'duel') playDuel();
    if (step === 'unmask') playVerdict(afterUnmask);
    if (step === 'over') playGain();
  }

  // ---------- animation ----------
  // Each one checks `run` after every pause, and stops quietly if the screen has moved on.
  let run = 0;
  const pause = (ms) => new Promise((go) => { setTimeout(go, ms); });
  function jolt() {
    app.classList.remove('jolt');
    void app.offsetWidth; // restart the animation if it is still going
    app.classList.add('jolt');
  }
  // An Eclipse puts the whole room out for a moment, except for the card itself.
  function blackout(el) {
    const box = el.getBoundingClientRect();
    const shade = document.createElement('div');
    shade.className = 'blackout';
    shade.setAttribute('aria-hidden', 'true');
    shade.style.setProperty('--x', `${box.left + box.width / 2}px`);
    shade.style.setProperty('--y', `${box.top + box.height / 2}px`);
    document.body.appendChild(shade);
    setTimeout(() => shade.remove(), 1500);
  }
  function banner(title, line) {
    if (calm.matches) return;
    document.querySelectorAll('.banner').forEach((b) => b.remove());
    const el = document.createElement('div');
    el.className = 'banner';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<strong>${title}</strong><span>${line}</span>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  // Turn the chambers over one card at a time, moving the tracks as each card lands.
  async function playReveal() {
    const mine = run;
    const gone = () => mine !== run;
    const sections = [...app.querySelectorAll('.room')];
    await pause(900);
    for (let k = 0; k < sections.length; k++) {
      if (gone()) return;
      const c = game.chambers[k];
      const start = ui.shown.shadow;
      const cards = [...sections[k].querySelectorAll('.flip:not(.up)')];
      sections[k].classList.add('watched');
      if (sections[k].getBoundingClientRect().bottom > window.innerHeight) sections[k].scrollIntoView({ block: 'center', behavior: 'smooth' });
      await pause(320);
      for (let n = 0; n < cards.length; n++) {
        if (gone()) return;
        cards[n].classList.add('up');
        sound.play('flip');
        await pause(360);
        if (gone()) return;
        // Score the cards turned so far. A Ward can push the Shadow back after a Dark has landed.
        const card = c.cards[n];
        const before = ui.shown.shadow;
        ui.shown.shadow = start + engine.tally(c.cards.slice(0, n + 1), game.config, c.power).shadowSteps;
        if (card !== 'light') sound.play(card);
        if (card === 'eclipse') { blackout(cards[n]); await pause(700); if (gone()) return; }
        if (card !== 'light') fx.burst(cards[n], card);
        if (engine.isSabotage(card)) jolt();
        if (card === 'ward') sections[k].classList.add('guarded');
        if (ui.shown.shadow !== before) drawTracks();
        if (card !== 'light') await pause(480);
      }
      if (gone()) return;
      sections[k].classList.add(roomState(c));
      $('.verdict', sections[k]).classList.remove('waiting');
      if (c.result.kindled) {
        fx.burst(sections[k], c.result.beacon ? 'beacon' : 'light');
        sound.play('kindle');
        ui.shown.light += 1;
        drawTracks();
      }
      await pause(780);
      sections[k].classList.remove('watched');
    }
    if (!gone()) finishReveal();
  }
  function finishReveal() {
    run += 1;
    ui.revealed = true;
    ui.shown = { light: game.light, shadow: game.shadow };
    draw();
    focusTop();
  }

  // Drop each voter's face under the person they voted for.
  async function playCount() {
    const mine = run;
    const { votes: cast } = latest().vote;
    const order = engine.shuffle(voters(), Math.random);
    const seat = (i) => $(`.juror[data-i="${i}"]`, app);
    const tally = {};
    await pause(800);
    for (const v of order) {
      if (mine !== run) return;
      const t = cast[v];
      seat(v).classList.add('speaking');
      await pause(260);
      if (mine !== run) return;
      if (t === null || t === undefined) seat(v).classList.add('abstains');
      else {
        tally[t] = (tally[t] || 0) + 1;
        $('.pile', seat(t)).insertAdjacentHTML('beforeend', face(v, 'small'));
        $('.count', seat(t)).textContent = tally[t];
        $('.face.big', seat(t)).classList.add(tally[t] >= majority() ? 'shocked' : 'worried');
        sound.play(tally[t] === majority() ? 'gavel' : 'vote');
        if (tally[t] === majority()) { seat(t).classList.add('condemned'); jolt(); }
      }
      await pause(340);
      if (mine !== run) return;
      seat(v).classList.remove('speaking');
    }
    await pause(1000);
    if (mine === run) afterCount();
  }
  const afterCount = () => turnTo(latest().vote.convicted === null ? 'counted' : 'verdict');
  const afterVerdict = () => turnTo(game.phase === 'over' ? 'over' : 'caught');

  // Turn over one pair of moves at a time and keep the score.
  async function playDuel() {
    const mine = run;
    const { by, on, sets } = bout();
    const set = sets[sets.length - 1];
    const rows = [...app.querySelectorAll('.bout li')];
    const points = [...app.querySelectorAll('.points')];
    await pause(1000);
    for (let k = 0; k < set.length; k++) {
      if (mine !== run) return;
      const [a, b] = set[k];
      const won = engine.clash(a, b);
      rows[k].classList.add('up');
      sound.play('clash');
      await pause(420);
      if (mine !== run) return;
      rows[k].classList.add(CLASH[won]);
      $('.call').innerHTML = won ? `${MOVE_LINE[won > 0 ? a : b]} The point goes to <b>${name(won > 0 ? by : on)}</b>.` : `Both chose ${MOVE_NAME[a]}. No point.`;
      if (won) {
        const score = points[won > 0 ? 0 : 1];
        score.textContent = Number(score.textContent) + 1;
        fx.burst(rows[k].children[won > 0 ? 0 : 1], 'light');
      }
      await pause(1500);
    }
    if (mine === run) afterClash();
  }
  const afterClash = () => { if (game.duel) toMoves(); else turnTo('unmask'); };
  const afterUnmask = () => turnTo(!bout().wasSith ? 'yielded' : game.phase === 'over' ? 'over' : 'caught');

  // Three heartbeats before a role is turned over.
  async function playVerdict(then) {
    const mine = run;
    await pause(200);
    for (let beat = 0; beat < 3; beat++) {
      if (mine !== run) return;
      sound.play('heart');
      await pause(800);
    }
    if (mine === run) then();
  }

  // Let the ending land first, then mark a new title or achievement.
  async function playGain() {
    const mine = run;
    if (!ui.gain) return;
    const { before, after, medals } = ui.gain;
    if (after.rank > before.rank) {
      await pause(1100);
      if (mine === run) banner(after.title, `${callsign()} reached level ${after.level}`);
    }
    if (medals.length || after.rank > before.rank) {
      await pause(700);
      if (mine === run) { fx.burst($('.gain .rank'), 'light'); sound.play('medal'); }
    }
  }

  // ---------- running the game ----------
  // `seats` is a list of { name, human }, where a blank name means the character's own.
  // `me` is the seat this game is recorded for, or null for nobody. `people` keeps the characters from an earlier game.
  function begin(seats, me, people) {
    const rng = engine.makeRng((Math.random() * 2 ** 32) >>> 0);
    const drawn = people || cast.draw(seats.length, rng, seats.map((s) => s.name));
    const alone = seats.filter((s) => s.human).length === 1 && setup.mode === 'solo';
    game = engine.createGame({
      names: seats.map((s, i) => s.name || drawn[i].name), humans: seats.map((s) => s.human), rng,
      side: alone && setup.side !== 'any' ? { seat: seats.findIndex((s) => s.human), sith: setup.side === 'sith' } : null,
      config: { powers: setup.powers === 'on', both: setup.hunt === 'both', duels: setup.duels === 'on' },
    });
    ui = { me, seats, people: drawn, recorded: false, gain: null, step: 'roles', queue: [], open: false, turned: false, revealed: true, picked: null, shown: { light: 0, shadow: 0 }, draft: [], room: 0, talk: [], form: {}, moves: [], waiting: [], marks: seats.map(() => 0), minds: drawn.map((p) => bots.createMind(seats.length, rng, p)), rng };
    ui.queue = humans();
    sound.play('card');
    turnTo();
  }
  function toAssign() {
    ui.talk = []; // last night's accusations have been dealt with
    sound.play('bell');
    banner(`Vigil ${game.vigil}`, isYou(game.warden) ? 'You are Warden' : `${name(game.warden)} is Warden`);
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
    if (ui.queue.length) turnTo('act');
    else afterCards(); // the only person here was a Sith who has been caught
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
      const said = bots.speak(view(by), ui.minds[by], ui.rng);
      if (said.target !== null) engine.accuse(game, by, said.target);
      ui.talk.push({ by, text: said.text, target: said.target });
    });
    // The Warden can ask for a duel first, and then everyone in turn. Bots seated before the first person ask before they do.
    const order = engine.canDuel(game) ? engine.challengers(game) : [];
    const person = order.findIndex((i) => game.players[i].human);
    ui.waiting = person < 0 ? [] : order.slice(person).filter((i) => !game.players[i].human);
    if (dare(person < 0 ? order : order.slice(0, person))) return;
    turnTo(person < 0 ? 'tribunal' : 'offer');
  }
  // Lets each of these bots ask for a duel. Returns whether one of them did.
  function dare(seats) {
    let on = null;
    const by = seats.find((i) => { on = bots.chooseChallenge(view(i), ui.minds[i], ui.rng); return on !== null; });
    if (by === undefined) return false;
    engine.challenge(game, by, on);
    turnTo('challenged');
    return true;
  }
  // The person making the challenge on the form, and whether the form is complete.
  const challenger = () => (judges().length === 1 ? judges()[0] : ui.form.by === undefined ? null : Number(ui.form.by));
  const daring = () => challenger() !== null && ui.form.on !== undefined;
  function toMoves() {
    const pair = [game.duel.by, game.duel.on];
    ui.moves = [];
    ui.queue = pair.filter((i) => game.players[i].human);
    pair.filter((i) => !game.players[i].human).forEach((i) => engine.stance(game, i, bots.chooseMoves(ui.rng)));
    turnTo(ui.queue.length ? 'pick' : 'duel');
  }
  function countVotes() {
    const pick = (field) => (ui.form[field] === undefined || ui.form[field] === '' ? null : Number(ui.form[field]));
    const cast = {};
    judges().forEach((h) => { cast[h] = pick(`v${h}`); });
    humans().forEach((h) => engine.accuse(game, h, solo() ? pick('accuse') : h in cast ? cast[h] : null));
    robots().filter((i) => engine.jury(game).includes(i)).forEach((i) => { cast[i] = bots.chooseVote(view(i), ui.minds[i], ui.rng); });
    engine.vote(game, cast);
    turnTo('counting');
  }

  const DO = {
    sound: () => {
      sound.turn(!sound.isOn());
      try { storage.setItem(SOUND_KEY, sound.isOn() ? 'on' : 'off'); } catch (e) { /* it still works until the page closes */ }
      $('.sound').setAttribute('aria-pressed', sound.isOn());
      sound.wake();
      sound.play('kindle'); // so you can tell how loud it is
    },
    rules: drawRules,
    records: () => { drawRecords(); records.showModal(); records.scrollTop = 0; },
    medal: (d) => {
      records.querySelectorAll('.tap').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === d.id));
      const m = profile.MEDALS.find((x) => x.id === d.id);
      $('.medal-info').innerHTML = medalFace(m) + medalWords(m);
      $(`.tap[data-id="${d.id}"]`).parentNode.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
    },
    erase: () => {
      if (!window.confirm('Erase your games, level and achievements? This cannot be undone.')) return;
      change((p) => { p.games = []; p.medals = {}; });
      if (ui) ui.gain = null;
      if (!game || ui.step === 'over') draw();
      drawRecords();
      $('[data-do=close]', records).focus(); // the button that had the focus is gone
    },
    close: () => $('dialog[open]').close(),
    quit: () => {
      if (game.phase !== 'over' && !window.confirm('Leave this game? It will not be saved.')) return;
      if (game.phase === 'over') recordGame(); // left while the last votes were still being counted
      game = null; ui = null; run += 1; draw();
    },
    again: () => begin(ui.seats, ui.me),
    rematch: () => begin(ui.seats, ui.me, ui.people),
    // The record is a drawer on narrow screens.
    record: () => {
      const open = document.body.classList.toggle('reading');
      const tab = $('.open-record');
      if (tab) tab.setAttribute('aria-expanded', open);
      $(open ? '.shut' : '.open-record').focus({ preventScroll: true });
    },
    meet: (d) => {
      setup.met = d.id;
      app.querySelectorAll('[data-do=meet]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === d.id));
      $('.about', app).innerHTML = about();
    },
    open: () => { ui.open = true; draw('1'); focusTop(); },
    turn: () => { ui.turned = true; draw('turn'); focusTop(); },
    skip: () => ({ reveal: () => { soundVigil(); finishReveal(); }, counting: afterCount, verdict: afterVerdict, duel: afterClash, unmask: afterUnmask })[ui.step](),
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
      if (phone.matches && !d.sure) { pick(d.card); return; }
      const i = ui.queue.shift();
      engine.act(game, i, d.card);
      if (ui.queue.length) turnTo(); else afterCards();
    },
    'play-picked': () => DO.play({ card: ui.picked, sure: true }),
    look: (d) => { engine.search(game, ui.queue[0], Number(d.i)); draw('turn'); focusTop(); },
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
    'no-duel': () => { if (!dare(ui.waiting)) turnTo('tribunal'); },
    fight: toMoves,
    move: (d) => {
      ui.moves.push(d.move);
      draw();
      $(ui.moves.length < engine.DUEL.throws ? `[data-move=${d.move}]` : '[data-do=moves-ok]').focus({ preventScroll: true });
    },
    unmove: (d) => { ui.moves.splice(Number(d.i), 1); draw(); $('.move').focus({ preventScroll: true }); },
    'moves-ok': () => {
      engine.stance(game, ui.queue.shift(), ui.moves);
      ui.moves = [];
      turnTo(ui.queue.length ? 'pick' : 'duel');
    },
    'yield-ok': () => { if (game.phase === 'over') turnTo('over'); else toTribunal(); },
    name: (d) => {
      const form = $('[data-form=start]');
      const taken = [...form.querySelectorAll('input[type=text]')].map((x) => x.value);
      form.elements[d.field].value = namer.randomName(Math.random, [...taken, ...cast.PEOPLE.map((p) => p.name)]);
      keepNames(form);
    },
    mark: (d) => {
      ui.marks[d.i] = (ui.marks[d.i] + 1) % MARKS.length;
      const b = $(`.mark[data-i="${d.i}"]`);
      b.dataset.v = ui.marks[d.i];
      b.textContent = MARKS[ui.marks[d.i]];
      b.setAttribute('aria-label', markLabel(d.i));
    },
  };

  // On a phone the cards are too small to explain themselves, so the first tap says what one does.
  function pick(card) {
    ui.picked = card;
    app.querySelectorAll('.play').forEach((b) => b.setAttribute('aria-pressed', b.dataset.card === card));
    $('.picked', app).innerHTML = `<p>${$(`.play[data-card=${card}] small`, app).innerHTML}</p><button class="go" type="button" data-do="play-picked">Play<span class="sr"> ${CARD_NAME[card]}</span></button>`;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('reading')) DO.record();
  });
  document.addEventListener('click', (e) => {
    sound.wake();
    // Tapping anywhere outside the open record puts it away, and does nothing else.
    if (document.body.classList.contains('reading') && !e.target.closest('.record-panel')) { DO.record(); return; }
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    if (PRESS[b.dataset.do]) sound.play(b.dataset.do === 'play' && phone.matches ? 'tap' : PRESS[b.dataset.do]);
    DO[b.dataset.do](b.dataset);
  });
  [rules, records].forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  document.addEventListener('change', (e) => {
    const f = e.target.closest('form');
    if (!f) return;
    const { name: field, value } = e.target;
    if (f.dataset.form === 'vote') ui.form[field] = value;
    else if (f.dataset.form === 'challenge') {
      ui.form[field] = value;
      if (ui.form.on === ui.form.by) delete ui.form.on;
      draw();
      $(`[name=${field}]:checked`).focus({ preventScroll: true });
    }
    else if (field === 'player') rename(value);
    else if (['mode', 'count', 'side', 'powers', 'hunt', 'duels'].includes(field)) {
      keepNames(f);
      setup[field] = field === 'count' ? Number(value) : value;
      draw();
      $(`[name="${field}"]:checked`).focus();
    } else {
      keepNames(f);
      if (/^h\d$/.test(field)) { draw(); $(`[name="${field}"]`).focus(); } // who can own the records depends on who is a person
    }
  });
  function rename(value) {
    change((p) => { p.name = value.trim(); });
    document.querySelectorAll('[name=player]').forEach((x) => { x.value = player.name; });
    const own = $('#me');
    if (own) [...own.options].forEach((o) => { if (o.value) o.textContent = `${player.name || 'You'}, in seat ${Number(o.value) + 1}`; });
    const title = $('#gain');
    if (title) title.textContent = title.textContent.replace(/^.* earned /, () => `${player.name || 'You'} earned `);
  }
  function keepNames(f) {
    const data = new FormData(f);
    setup.more = $('.options', f).open;
    if (data.has('you')) setup.you = data.get('you');
    if (data.has('me')) setup.me = data.get('me') === '' ? null : Number(data.get('me'));
    setup.seats.forEach((s, i) => { if (data.has(`n${i}`)) { s.name = data.get(`n${i}`); s.human = !!data.get(`h${i}`); } });
  }
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.dataset.form === 'vote') { countVotes(); return; }
    if (e.target.dataset.form === 'challenge') { engine.challenge(game, challenger(), Number(ui.form.on)); toMoves(); return; }
    if (e.target.dataset.form === 'player') { e.target.elements.player.blur(); return; } // leaving the field saves it
    keepNames(e.target);
    const seats = setup.seats.slice(0, setup.count);
    if (setup.mode === 'solo') begin(seats.map((_, i) => ({ name: i === 0 ? setup.you.trim() : '', human: i === 0 })), 0);
    else {
      if (!seats.some((s) => s.human)) seats[0].human = true;
      begin(seats.map((s) => ({ name: s.name.trim(), human: s.human })), setup.me !== null && seats[setup.me] && seats[setup.me].human ? setup.me : null);
    }
  });

  document.body.insertAdjacentHTML('afterbegin', art.defs());
  draw('1');
})();
