/*
 * Secret Sith: sparks and smoke, on one canvas laid over the page.
 * Does nothing at all for people who ask their device for less motion.
 */
(function () {
  'use strict';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const LIMIT = 260;
  let bits = [];
  let mood = null;
  let frame = 0;
  let last = 0;

  // One soft dot per colour, drawn once and stamped many times.
  const dot = (rgb) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${rgb},1)`);
    r.addColorStop(0.35, `rgba(${rgb},.55)`);
    r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return c;
  };
  const DOTS = { spark: dot('255,206,92'), smoke: dot('150,45,118'), ash: dot('232,120,176'), frost: dot('130,196,255'), ember: dot('255,128,64') };
  const some = (a, b) => a + Math.random() * (b - a);

  function size() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  function add(b) { if (bits.length < LIMIT) bits.push(Object.assign({ age: 0 }, b)); }

  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const { width: w, height: h } = canvas;
    if (mood === 'dawn' && Math.random() < dt * 14) add({ art: 'spark', x: some(0, w), y: h + 10, vx: some(-12, 12), vy: some(-90, -40), r: some(4, 13), life: some(5, 9), lift: 0 });
    if (mood === 'dusk' && Math.random() < dt * 12) add({ art: Math.random() < 0.5 ? 'smoke' : 'ash', x: some(0, w), y: -10, vx: some(-18, 18), vy: some(25, 70), r: some(4, 16), life: some(6, 10), lift: 0 });
    ctx.clearRect(0, 0, w, h);
    bits = bits.filter((b) => {
      b.age += dt;
      b.vy += b.lift * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const t = b.age / b.life;
      if (t >= 1) return false;
      ctx.globalAlpha = Math.min(1, t * 8) * (1 - t) * 0.9;
      ctx.globalCompositeOperation = b.art === 'smoke' ? 'source-over' : 'lighter';
      const r = b.r * (b.art === 'smoke' ? 1 + t * 1.6 : 1);
      ctx.drawImage(DOTS[b.art], b.x - r, b.y - r, r * 2, r * 2);
      return true;
    });
    frame = (bits.length || mood) && !document.hidden ? requestAnimationFrame(step) : 0;
    if (!frame) ctx.clearRect(0, 0, w, h);
  }
  function wake() {
    if (frame || calm.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  // What flies out when a card lands: how many, which dots, how fast, how big, and whether they rise or fall.
  const BURSTS = {
    light: { count: 44, art: ['spark'], speed: 260, up: 60, size: [3, 11], lift: 120 },
    beacon: { count: 80, art: ['spark', 'ember'], speed: 380, up: 140, size: [4, 15], lift: 160 },
    ward: { count: 40, art: ['frost'], speed: 230, up: 0, size: [4, 13], lift: 0 },
    dark: { count: 30, art: ['smoke', 'smoke', 'ash'], speed: 130, up: 20, size: [12, 34], lift: -60 },
    eclipse: { count: 110, art: ['smoke', 'ash', 'ash'], speed: 420, up: 20, size: [10, 44], lift: -40 },
  };
  function burst(el, kind) {
    if (calm.matches || !el) return;
    const b = BURSTS[kind];
    const box = el.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    for (let i = 0; i < b.count; i++) {
      const a = some(0, Math.PI * 2);
      const v = some(30, b.speed);
      add({ art: b.art[i % b.art.length], x: x + some(-1, 1) * box.width * 0.2, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - b.up, r: some(...b.size), life: some(0.7, 1.7), lift: b.lift });
    }
    wake();
  }
  // 'dawn' or 'dusk' keeps going until it is changed; null lets the air clear.
  function setMood(next) { mood = next; if (next) wake(); }

  window.addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (bits.length || mood)) wake(); });
  size();
  window.SecretSith.fx = { burst, setMood };
})();
