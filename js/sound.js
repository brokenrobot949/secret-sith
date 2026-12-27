/*
 * Secret Sith: sound effects, built from tones and noise with the Web Audio API.
 * There are no sound files. All original: please do not add sounds that imitate the films.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SecretSith = root.SecretSith || {}).sound = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Each sound is a list of parts that start `at` a moment, last `len` seconds and fade away.
  // A part with a `wave` is a tone that slides from `hz` to `to`. A part with a `pass` is noise through a filter that slides the same way.
  // `rise` is how long a part takes to reach its full `vol`.
  // Phone speakers cannot play very low notes, so every deep sound also has a part above 150 Hz.
  const chord = (notes, gap, len, vol, wave) => notes.map((hz, i) => ({ wave: wave || 'triangle', hz, at: i * gap, len, vol, rise: 0.012 }));
  const CUES = {
    // At the table
    tap: [{ wave: 'triangle', hz: 620, to: 430, at: 0, len: 0.07, vol: 0.42 }],
    card: [
      { pass: 'bandpass', hz: 2600, to: 700, at: 0, len: 0.16, vol: 0.7, rise: 0.03 },
      { wave: 'triangle', hz: 260, to: 140, at: 0.08, len: 0.12, vol: 0.45 },
    ],
    flip: [
      { pass: 'bandpass', hz: 1200, to: 3800, at: 0, len: 0.13, vol: 0.7, rise: 0.04 },
      { wave: 'triangle', hz: 340, to: 210, at: 0.09, len: 0.07, vol: 0.4 },
    ],
    bell: [
      { wave: 'sine', hz: 220, at: 0, len: 2.4, vol: 0.26 },
      { wave: 'sine', hz: 443, at: 0, len: 1.9, vol: 0.16 },
      { wave: 'sine', hz: 607, at: 0, len: 1.3, vol: 0.1 },
      { wave: 'sine', hz: 1190, at: 0, len: 0.6, vol: 0.06 },
    ],
    // What the chambers show
    dark: [
      { wave: 'sine', hz: 150, to: 46, at: 0, len: 0.7, vol: 0.55 },
      { wave: 'triangle', hz: 196, to: 165, at: 0, len: 0.85, vol: 0.22, rise: 0.02 },
      { wave: 'triangle', hz: 208, to: 175, at: 0, len: 0.85, vol: 0.22, rise: 0.02 },
      { wave: 'triangle', hz: 415, to: 349, at: 0, len: 0.7, vol: 0.16, rise: 0.02 },
      { pass: 'lowpass', hz: 1200, to: 200, at: 0, len: 0.5, vol: 0.6 },
    ],
    // The light drains away for 0.7 seconds, and then it hits. The blackout on screen keeps the same time.
    eclipse: [
      { pass: 'bandpass', hz: 200, to: 1500, at: 0, len: 0.75, vol: 0.45, rise: 0.66 },
      { wave: 'sine', hz: 120, to: 32, at: 0.7, len: 1.5, vol: 0.6 },
      { wave: 'triangle', hz: 156, to: 131, at: 0.7, len: 1.7, vol: 0.24, rise: 0.02 },
      { wave: 'triangle', hz: 165, to: 139, at: 0.7, len: 1.7, vol: 0.24, rise: 0.02 },
      { wave: 'triangle', hz: 233, to: 196, at: 0.7, len: 1.4, vol: 0.14, rise: 0.02 },
      { pass: 'lowpass', hz: 1500, to: 120, at: 0.7, len: 1.1, vol: 0.5 },
    ],
    ward: [
      { wave: 'sine', hz: 659, at: 0, len: 0.9, vol: 0.2 },
      { wave: 'sine', hz: 988, at: 0.02, len: 0.7, vol: 0.14 },
      { wave: 'sine', hz: 1780, at: 0, len: 0.35, vol: 0.08 },
      { pass: 'highpass', hz: 5000, at: 0, len: 0.08, vol: 0.12 },
    ],
    beacon: chord([523, 659, 784, 1047], 0.06, 0.6, 0.15),
    kindle: [
      { pass: 'bandpass', hz: 500, to: 1900, at: 0, len: 0.35, vol: 0.2, rise: 0.12 },
      ...chord([392, 523, 659], 0.1, 0.9, 0.18),
    ],
    // The Council
    vote: [
      { wave: 'triangle', hz: 430, to: 250, at: 0, len: 0.13, vol: 0.7 },
      { pass: 'bandpass', hz: 1300, at: 0, len: 0.04, vol: 0.8 },
    ],
    gavel: [0, 0.2].flatMap((at) => [
      { wave: 'sine', hz: 170, to: 75, at, len: 0.2, vol: 0.5 },
      { wave: 'triangle', hz: 320, to: 170, at, len: 0.14, vol: 0.4 },
      { pass: 'bandpass', hz: 1000, at, len: 0.05, vol: 0.5 },
    ]),
    // Two moves meet in a duel: a knock, with a bright ring after it.
    clash: [
      { pass: 'bandpass', hz: 2400, to: 900, at: 0, len: 0.09, vol: 0.8 },
      { wave: 'triangle', hz: 360, to: 190, at: 0, len: 0.16, vol: 0.5 },
      { wave: 'sine', hz: 1320, at: 0.01, len: 0.5, vol: 0.1 },
      { wave: 'sine', hz: 1865, at: 0.01, len: 0.35, vol: 0.06 },
    ],
    heart: [[0, 1], [0.24, 0.65]].flatMap(([at, loud]) => [
      { wave: 'sine', hz: 95, to: 48, at, len: 0.18, vol: 0.6 * loud },
      { wave: 'triangle', hz: 330, to: 150, at, len: 0.18, vol: 0.45 * loud },
    ]),
    // The end. An achievement can ring over either one, so all three share the same notes.
    dawn: chord([262, 330, 392, 523, 659], 0.13, 1.7, 0.16),
    dusk: [
      ...chord([330, 262, 220, 165], 0.2, 1.8, 0.2),
      { wave: 'sine', hz: 55, at: 0.6, len: 2, vol: 0.4, rise: 0.05 },
      { pass: 'lowpass', hz: 500, to: 120, at: 0.6, len: 1.4, vol: 0.25, rise: 0.05 },
    ],
    medal: chord([659, 784, 1047], 0.09, 0.8, 0.14),
  };

  const SILENCE = 0.001; // a fade can get very close to nothing, but never reach it
  let on = true;
  let ctx = null;
  let out = null;

  function hiss(c) {
    if (!hiss.buffer || hiss.buffer.sampleRate !== c.sampleRate) {
      hiss.buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const data = hiss.buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = c.createBufferSource();
    source.buffer = hiss.buffer;
    return source;
  }

  // Line up every part of a sound on an audio context, starting `when` seconds along its clock.
  function perform(c, target, name, when) {
    CUES[name].forEach((p) => {
      const start = when + p.at;
      const end = start + p.len;
      const source = p.wave ? c.createOscillator() : hiss(c);
      const shaper = p.wave ? source : c.createBiquadFilter();
      const level = c.createGain();
      shaper.type = p.wave || p.pass;
      shaper.frequency.setValueAtTime(p.hz, start);
      if (p.to) shaper.frequency.exponentialRampToValueAtTime(p.to, end);
      level.gain.setValueAtTime(SILENCE, start);
      level.gain.linearRampToValueAtTime(p.vol, start + (p.rise || 0.004));
      level.gain.exponentialRampToValueAtTime(SILENCE, end);
      if (shaper !== source) source.connect(shaper);
      shaper.connect(level).connect(target);
      source.start(start);
      source.stop(end);
    });
  }

  // Keeps several sounds at once from adding up to a crackle.
  function mixer(c) {
    const volume = c.createGain();
    volume.gain.value = 0.7;
    volume.connect(c.createDynamicsCompressor()).connect(c.destination);
    return volume;
  }

  // Browsers only allow sound after a click, and phones stop it after a call. Call this on every click.
  function wake() {
    if (!on || typeof AudioContext === 'undefined') return;
    if (!ctx) { ctx = new AudioContext(); out = mixer(ctx); }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function play(name) {
    if (!on || !ctx) return;
    if (ctx.state === 'running') { perform(ctx, out, name, ctx.currentTime); return; }
    // Still waking up. Drop the sound if that takes too long, or they would all play at once later.
    const asked = Date.now();
    ctx.resume().then(() => { if (on && Date.now() - asked < 300) perform(ctx, out, name, ctx.currentTime); }).catch(() => {});
  }

  // Turning sound off also cuts short anything still ringing.
  function turn(next) {
    on = next;
    if (!on && ctx) { ctx.close().catch(() => {}); ctx = null; }
  }

  return { CUES, perform, mixer, wake, play, turn, isOn: () => on };
});
