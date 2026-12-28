/*
 * Secret Sith: every picture in the game, drawn as SVG.
 * All original. Please keep it that way: no characters, props, logos or places from the films.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SecretSith = root.SecretSith || {}).art = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const f1 = (x) => Number(x.toFixed(1));
  // A tiny fixed-seed generator, so stars and books land in the same place every time.
  function dice(seed) {
    let a = seed;
    return () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  }

  // Shared gradients. Put this in the page once; everything else refers to it.
  function defs() {
    const lin = (id, stops, x2, y2) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 || 0}" y2="${y2 === undefined ? 1 : y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
    const rad = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="a-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky-a"/><stop offset=".55" class="sky-b"/><stop offset="1" class="sky-c"/></linearGradient>
      ${rad('a-sun', [[0, '#fff6d5', 1], [0.6, '#ffcf5c', 1], [1, '#f2a324', 1]])}
      ${rad('a-halo', [[0, '#ffd977', 0.75], [0.35, '#f5a93a', 0.35], [1, '#f5a93a', 0]])}
      ${rad('a-corona', [[0, '#ff7fb2', 0.9], [0.4, '#d9468a', 0.45], [1, '#7a1f5c', 0]])}
      ${rad('a-glow', [[0, '#fff0bd', 0.95], [0.25, '#ffc54d', 0.6], [1, '#f59a23', 0]])}
      ${rad('a-mist', [[0, '#cfe6e4', 0.32], [1, '#cfe6e4', 0]])}
      ${rad('a-smoke', [[0, '#8e2f73', 0.85], [0.5, '#4a1640', 0.55], [1, '#2a0b25', 0]])}
      ${lin('a-streak', [[0, '#ffc54d', 0.7], [1, '#ffc54d', 0]])}
      ${lin('a-gold', [[0, '#ffe08a'], [0.5, '#f5b733'], [1, '#d98a16']], 0.6)}
      ${lin('a-plum', [[0, '#5b1a4c'], [1, '#1d0719']], 0.4)}
      ${lin('a-ward', [[0, '#5fa8ea'], [1, '#17406f']], 0.4)}
      ${lin('a-beacon', [[0, '#ff9a4a'], [1, '#b8321c']], 0.3)}
      ${rad('a-void', [[0, '#ff5fa8', 1], [0.45, '#7a1650', 1], [1, '#12030e', 1]])}
      ${lin('a-bronze', [[0, '#f0b98a'], [0.5, '#b86f3c'], [1, '#7a3f1c']], 0.6)}
      ${lin('a-silver', [[0, '#f4fafc'], [0.5, '#a9bcc4'], [1, '#6a808a']], 0.6)}
      ${lin('a-iron', [[0, '#45626b'], [1, '#22383f']], 0.6)}
      ${lin('a-glass', [[0, '#d8efe6'], [1, '#7fb3ab']], 0.5)}
      ${lin('a-back', [[0, '#1f4a57'], [1, '#0b1c23']], 0.5)}
      ${lin('a-wall', [[0, '#275562'], [1, '#0f262e']])}
      ${lin('a-water', [[0, '#3aa0a0'], [1, '#12414b']])}
      ${lin('a-floor', [[0, '#0f2830'], [1, '#1f4551']])}
    </defs></svg>`;
  }

  // ---------- the temple bridge under the eclipse ----------
  const deck = (x) => { const t = (x - 440) / 720; return (1 - t) ** 2 * 300 + 2 * t * (1 - t) * 262 + t * t * 300; };

  function tower(x, base, w, h, cap) {
    const top = base - h;
    const roof = {
      dome: `<path d="M${x - 4} ${top}h${w + 8}c0-${f1(w * 0.75)}-${f1(w * 0.4)}-${f1(w * 0.7)}-${f1(w / 2 + 4)}-${f1(w * 1.15)}c-${f1(w * 0.15)} ${f1(w * 0.45)}-${f1(w / 2 + 4)} ${f1(w * 0.4)}-${f1(w / 2 + 4)} ${f1(w * 1.15)}z"/>`,
      cone: `<path d="M${x - 6} ${top}h${w + 12}l-${w / 2 + 6}-${f1(w * 1.7)}z"/>`,
      flat: `<path d="M${x - 5} ${top}v-8h${w + 10}v8z"/>`,
    }[cap];
    const rows = Math.floor(h / 34);
    const panes = range(rows).map((r) => `<path d="M${f1(x + w / 2 - 3)} ${top + 16 + r * 34}q3-5 6 0v9h-6z"/>`).join('');
    return `<rect x="${x}" y="${top}" width="${w}" height="${h}"/>${roof}<g class="panes">${panes}</g>`;
  }

  // `lanterns` hang on the bridge, one for each step of the Light track.
  function scene(lanterns) {
    const r = dice(77);
    const stars = range(130).map(() => `<circle cx="${f1(r() * 2400 - 400)}" cy="${f1(30 + r() * 210)}" r="${f1(0.6 + r() * 1.5)}" style="animation-delay:-${f1(r() * 6)}s"/>`).join('');
    const rays = range(28).map((i) => `<path d="M0-96L${i % 2 ? 3 : 5}-${i % 2 ? 122 : 146}L0-${i % 2 ? 128 : 158}L-${i % 2 ? 3 : 5}-${i % 2 ? 122 : 146}Z" transform="rotate(${f1((i * 360) / 28)})"/>`).join('');
    const gap = lanterns > 4 ? 112 : 136;
    const lamps = range(lanterns).map((i) => {
      const x = 800 + (i - (lanterns - 1) / 2) * gap;
      const y = f1(deck(x));
      return `<g class="lamp"><path class="post" d="M${x - 9} ${y + 2}V${y - 46}q0-8 9-8" /><g class="bulb"><circle class="glow" cx="${x}" cy="${y - 34}" r="46" fill="url(#a-glow)"/><path class="shell" d="M${x - 6} ${y - 48}h12l3 16-4 9h-10l-4-9z"/></g><rect class="streak" x="${x - 5}" y="352" width="10" height="66" fill="url(#a-streak)"/></g>`;
    }).join('');
    const arches = range(6).map((i) => {
      const a = 470 + i * 110;
      const b = a + 110;
      return `M${a} ${f1(deck(a) + 10)}V400h12V352Q${a + 12} ${f1(deck(a + 55) + 26)} ${a + 55} ${f1(deck(a + 55) + 26)}T${b} 352V${f1(deck(b) + 10)}Z`;
    }).join('');
    const waves = range(16).map(() => { const x = r() * 1600; const y = 362 + r() * 52; return `<path d="M${f1(x)} ${f1(y)}h${f1(30 + r() * 90)}" style="animation-delay:-${f1(r() * 5)}s"/>`; }).join('');
    return `<svg class="scene" viewBox="-400 40 2400 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-400" width="2400" height="420" fill="url(#a-sky)"/><g class="stars">${stars}</g>
      <g transform="translate(800 146)"><circle class="halo" r="250" fill="url(#a-halo)"/><circle class="corona" r="230" fill="url(#a-corona)"/><g class="rays">${rays}</g><circle r="84" fill="url(#a-sun)"/>
        <clipPath id="sun-clip"><circle r="85"/></clipPath><g clip-path="url(#sun-clip)"><circle class="moon" r="87"/></g><circle class="rim" r="85"/></g>
      <path class="far" d="M-400 420V290l120-70 130 64 90-30L0 306 90 236l70 40 130-96 90 78 86-40 104 66 110-34 120 40 110-46 96 40 120-70 84 54 120-92 110 80 90-40 70 46 110-64 130 50 160-30v170Z"/>
      <path class="mid" d="M-400 420V310l180-40 120 40L0 330l110-50 90 34 120-66 150 72 130-16 200 26 210-24 140 14 140-70 120 60 100-34 90 44 160-40 240 30v120Z"/>
      <g class="mist"><ellipse cx="420" cy="330" rx="380" ry="46" fill="url(#a-mist)"/><ellipse cx="1220" cy="322" rx="420" ry="52" fill="url(#a-mist)"/></g>
      <rect class="water" x="-400" y="346" width="2400" height="74"/><g class="waves">${waves}</g>
      <g class="stonework"><path d="M-400 420V176l70-16 90 24 80-18 90 26 70 22 60-12 46 20 84-16 70 26 88-8 56 34 40 38 22 44 28 80Z"/>${tower(-350, 170, 40, 60, 'cone')}${tower(-270, 176, 58, 40, 'flat')}${tower(-180, 180, 34, 84, 'dome')}${tower(-96, 200, 46, 60, 'flat')}${tower(-86, 140, 26, 38, 'cone')}${tower(46, 212, 44, 92, 'dome')}${tower(112, 224, 30, 132, 'cone')}${tower(176, 214, 62, 74, 'flat')}${tower(192, 142, 30, 46, 'dome')}${tower(268, 236, 34, 104, 'dome')}${tower(336, 244, 26, 62, 'cone')}
        <path d="M2000 420V170l-80-14-70 24-90-16-80 30-80 2-52 14-64-22-70 26-78-8-66 30-60 18-34 40-30 46-22 80Z"/>${tower(1912, 164, 42, 66, 'dome')}${tower(1826, 178, 54, 44, 'flat')}${tower(1738, 176, 32, 88, 'cone')}${tower(1640, 200, 48, 70, 'dome')}${tower(1516, 204, 46, 118, 'cone')}${tower(1446, 200, 34, 74, 'dome')}${tower(1370, 214, 56, 90, 'flat')}${tower(1384, 126, 28, 40, 'cone')}${tower(1296, 232, 32, 122, 'dome')}${tower(1240, 250, 26, 54, 'flat')}
        <path d="${arches}"/><path d="M400 301Q800 256 1200 301V319Q800 276 400 319Z"/></g>${lamps}</svg>`;
  }

  // ---------- the chambers ----------
  const hang = (x, y, s) => `<path class="chain" d="M${x} 0V${y}"/><circle class="glow" cx="${x}" cy="${y + 12 * s}" r="${44 * s}" fill="url(#a-glow)"/><path class="shell" d="M${f1(x - 7 * s)} ${y}h${14 * s}l${3 * s} ${f1(16 * s)}-${4 * s} ${8 * s}h-${12 * s}l-${4 * s}-${8 * s}z"/>`;

  const mount = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-27c9 7 18 9 27 9 0 27-8 43-27 52-19-9-27-25-27-52 9 0 18-2 27-9Z" fill="url(#a-silver)"/><path d="M0-19c6 5 13 7 20 7 0 20-6 33-20 40-14-7-20-20-20-40 7 0 14-2 20-7Z" fill="${fill}"/><path d="M0-19v47M-20 3h40" stroke="#d6e6ea" stroke-width="2.5"/></g>`;

  // One picture for each room in the engine, by id.
  const ROOMS = {
    // Lantern Stair: a stair climbing past hanging lamps
    stair: () => {
      const steps = range(11).map((i) => `<path d="M${i * 27 - 6} ${236 - i * 15}h320v26h-320z" fill="hsl(195 ${36 - i}% ${11 + i * 1.7}%)"/><path d="M${i * 27 - 6} ${236 - i * 15}h320" stroke="#5f97a0" stroke-opacity=".5"/>`).join('');
      return `<rect width="300" height="240" fill="url(#a-wall)"/><path d="M96 170V70q0-46 46-46t46 46v100z" fill="#0a1a20"/><path d="M104 170V72q0-38 38-38t38 38v98z" fill="#1d5566"/><path d="M142 34v136M104 92h76" stroke="#0a1a20" stroke-width="4"/>${steps}${hang(40, 58, 1)}${hang(92, 30, 0.8)}${hang(206, 40, 0.9)}${hang(262, 20, 1.05)}`;
    },
    // Still Pool: arches around dark water that holds a reflection
    pool: () => {
      const arch = (x) => `<path d="M${x} 158V76q0-34 32-34t32 34v82z" fill="#0a1a20"/><path d="M${x + 6} 158V78q0-28 26-28t26 28v80z" fill="#16414e"/>`;
      const column = (x) => `<path d="M${x} 0h22v176h-22z" fill="#336673"/><path d="M${x + 14} 0h8v176h-8z" fill="#1c424d"/><path d="M${x - 6} 168h34v14h-34z" fill="#3f7884"/>`;
      return `<rect width="300" height="240" fill="url(#a-wall)"/>${arch(38)}${arch(118)}${arch(198)}<path d="M0 158h300v82H0z" fill="url(#a-floor)"/><ellipse cx="150" cy="204" rx="138" ry="34" fill="#3f7884"/><ellipse cx="150" cy="202" rx="130" ry="29" fill="url(#a-water)"/>
        <g class="rings"><ellipse cx="150" cy="202" rx="40" ry="9"/><ellipse cx="150" cy="202" rx="76" ry="17"/><ellipse cx="150" cy="202" rx="108" ry="24"/></g><ellipse class="glow" cx="150" cy="200" rx="110" ry="42" fill="url(#a-glow)"/>${column(14)}${column(264)}`;
    },
    // Long Archive: shelves running away to a lit door
    archive: () => {
      const r = dice(5);
      const inks = ['#8c4a2c', '#2f7f7a', '#c79436', '#7c3a63', '#4d6f94', '#a9b7a6', '#5d7a3a'];
      // u runs from the front of a wall (0) to the back (1); v from its top (0) to its bottom (1).
      const at = (side, u, v) => { const x = u * 112; const top = -14 + u * 82; const bottom = 226 - u * 82; return `${f1(side ? 300 - x : x)} ${f1(top + v * (bottom - top))}`; };
      const wall = (side) => {
        let out = `<path d="M${at(side, 0, 0)}L${at(side, 1, 0)}L${at(side, 1, 1)}L${at(side, 0, 1)}Z" fill="#132f38"/>`;
        range(5).forEach((row) => {
          let u = 0.02;
          while (u < 0.96) {
            const wide = (0.03 + r() * 0.03) * (1 - u * 0.45);
            const tall = 0.05 + r() * 0.06;
            const base = 0.18 + row * 0.19;
            if (r() > 0.12) out += `<path d="M${at(side, u, base - tall)}L${at(side, u + wide, base - tall)}L${at(side, u + wide, base)}L${at(side, u, base)}Z" fill="${inks[Math.floor(r() * inks.length)]}"/>`;
            u += wide + 0.006;
          }
          out += `<path d="M${at(side, 0, 0.18 + row * 0.19)}L${at(side, 1, 0.18 + row * 0.19)}" stroke="#6a94a0" stroke-width="2.5"/>`;
        });
        return out;
      };
      return `<rect width="300" height="240" fill="#0d2229"/><path d="M0 240 112 144h76l112 96z" fill="url(#a-floor)"/><path d="M126 240 142 144h16l16 96z" fill="#7c3a63" opacity=".55"/><path d="M112 68h76v76h-76z" fill="#1b4350"/><circle class="glow" cx="150" cy="112" r="92" fill="url(#a-glow)"/><path d="M132 144v-34q0-18 18-18t18 18v34z" fill="#ffdf94"/>${wall(0)}${wall(1)}`;
    },
    // Sunken Crypt: tombs under low vaults, with black water creeping in
    crypt: () => {
      const vault = (x) => `<path d="M${x} 156V88q0-46 50-46t50 46v68z" fill="#0a1a20"/><path d="M${x + 9} 156V90q0-38 41-38t41 38v66z" fill="#2a2340"/>`;
      const tomb = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-44 0h88l-6 36h-76z" fill="#2b4c5a"/><path d="M-51-9h102v11h-102z" fill="#6c98a3"/><path d="M-32-9q3-14 16-14h32q13 0 16 14z" fill="#4a7683"/><path d="M-26 9h52v17h-52z" fill="none" stroke="#132c35" stroke-width="3"/></g>`;
      return `<rect width="300" height="240" fill="url(#a-wall)"/>${vault(0)}${vault(100)}${vault(200)}<circle cx="150" cy="98" r="25" fill="#d9468a" opacity=".55"/><circle cx="150" cy="98" r="21" fill="#12030e"/><path d="M0 154h300v86H0z" fill="url(#a-floor)"/>${tomb(58, 170, 0.85)}${tomb(242, 170, 0.85)}${tomb(150, 188, 1.2)}
        <path d="M0 216q37-10 75 0t75 0 75 0 75 0v24H0z" fill="#082329" opacity=".9"/><path d="M0 216q37-10 75 0t75 0 75 0 75 0" fill="none" stroke="#5fa7ac" stroke-width="2" opacity=".7"/>${hang(50, 40, 0.8)}${hang(250, 40, 0.8)}`;
    },
    // Shield Hall: old shields along a panelled wall
    hall: () => {
      const banner = (x) => `<path d="M${x} 24h34v96l-17-16-17 16z" fill="#7c3a63"/><path d="M${x + 6} 24h4v88l-4 4zM${x + 24} 24h4v92l-4-4z" fill="#c79436"/>`;
      return `<rect width="300" height="240" fill="url(#a-wall)"/>${range(7).map((i) => `<path d="M${i * 50 - 3} 0h6v170h-6z" fill="#16343e"/>`).join('')}<path d="M0 26h300v10H0zM0 146h300v12H0z" fill="#3f7884"/>${banner(83)}${banner(183)}${mount(50, 84, 1.15, 'url(#a-ward)')}${mount(150, 82, 1.5, 'url(#a-gold)')}${mount(250, 84, 1.15, 'url(#a-ward)')}
        <path d="M0 170h300v70H0z" fill="url(#a-floor)"/><path d="M96 240l22-70h64l22 70z" fill="#1c4f78" opacity=".7"/>${hang(100, 20, 0.8)}${hang(200, 20, 0.8)}`;
    },
    // Signal Tower: a fire on the roof, seen from every hill
    tower: () => {
      const r = dice(31);
      const stars = range(34).map(() => `<circle cx="${f1(r() * 300)}" cy="${f1(20 + r() * 90)}" r="${f1(0.5 + r() * 1.1)}" fill="#dff1ee"/>`).join('');
      return `<rect width="300" height="240" fill="#143748"/>${stars}<path d="M0 158V122l40-24 36 26 40-34 44 36 34-22 40 30 34-24 32 18v30z" fill="#0f2b38"/><circle class="glow" cx="150" cy="104" r="120" fill="url(#a-glow)"/>
        <path d="M0 176v-30h28v14h30v-14h28v14h30v-14h68v14h30v-14h28v14h30v-14h28v30z" fill="#336673"/><path d="M0 170h300v70H0z" fill="url(#a-floor)"/><path d="M142 158h16l8 42h-32z" fill="#7a3f1c"/><path d="M106 134h88q-6 30-44 30t-44-30z" fill="url(#a-bronze)"/>
        <path d="M120 136c-14-26 8-36 8-60 14 8 16 20 16 28 6-10 8-26 2-42 26 14 26 38 24 48 5-4 7-9 7-15 12 14 11 30 3 41z" fill="url(#a-beacon)"/><path d="M134 136c-8-16 6-22 8-36 12 8 12 18 11 24 4-2 6-5 7-9 7 8 6 15 2 21z" fill="url(#a-gold)"/><path d="M12 0h20v176H12zM268 0h20v176h-20z" fill="#1c424d"/><path d="M0 0h300v20q-150 26-300 0z" fill="#16343e"/>`;
    },
    // Moon Forge: an anvil in front of a furnace with a crescent mouth
    forge: () => {
      const tool = (x, head) => `<path d="M${x} 62v50" stroke="#b86f3c" stroke-width="4"/>${head}`;
      return `<rect width="300" height="240" fill="url(#a-wall)"/><path d="M78 176V84l34-28V0h76v56l34 28v92z" fill="#1a3a45"/><path d="M112 56h76M78 84h144" stroke="#4d7d88" stroke-width="3"/><circle class="glow" cx="150" cy="122" r="92" fill="url(#a-glow)"/><circle cx="150" cy="122" r="40" fill="#0a1a20"/><circle cx="150" cy="122" r="34" fill="url(#a-beacon)"/><circle cx="164" cy="114" r="28" fill="#0a1a20"/>
        <path d="M14 60h52M234 60h52" stroke="#6a94a0" stroke-width="4"/>${tool(28, '<path d="M18 106h20v14h-20z" fill="url(#a-silver)"/>')}${tool(52, '<path d="M44 108h16l-3 22h-10z" fill="url(#a-silver)"/>')}${tool(248, '<path d="M240 108q8 26 16 0z" fill="url(#a-silver)"/>')}${tool(272, '<path d="M262 106h20v14h-20z" fill="url(#a-silver)"/>')}
        <path d="M0 176h300v64H0z" fill="url(#a-floor)"/><path d="M126 206h48l8 34h-64z" fill="#4c342a"/><path d="M98 178h92q-4 12-24 14l4 16h-40l4-16q-30-2-36-14z" fill="url(#a-iron)" stroke="#8aa9b2" stroke-width="2"/>`;
    },
    // Wind Gallery: a high open colonnade with its banners streaming
    gallery: () => {
      const gust = (x, y, w) => `<path d="M${x} ${y}q${w / 4}-9 ${w / 2} 0t${w / 2} 0" fill="none" stroke="#d6eeea" stroke-width="2" stroke-linecap="round" opacity=".5"/>`;
      const pillar = (x) => `<path d="M${x} 24h18v150h-18z" fill="#4a8390"/><path d="M${x + 11} 24h7v150h-7z" fill="#275562"/><path d="M${x - 5} 24h28v9h-28zM${x - 5} 166h28v11h-28z" fill="#6fa3ac"/>`;
      const flag = (x, y, ink) => `<path d="M${x} ${y}q18-11 34 0t34-2l-9 13 10 11q-18 11-35 2t-34 2z" fill="${ink}"/>`;
      return `<rect width="300" height="240" fill="#2b7383"/><circle cx="196" cy="74" r="21" fill="#f4e9c4"/><circle cx="188" cy="70" r="19" fill="#2b7383"/><path d="M0 170v-34l46-22 40 20 52-34 48 30 44-18 70 34v24z" fill="#1c5160"/>${gust(20, 62, 84)}${gust(96, 100, 110)}${gust(206, 118, 80)}${gust(120, 48, 60)}
        ${pillar(8)}${pillar(96)}${pillar(186)}${pillar(274)}<path d="M0 0h300v26H0z" fill="#275562"/>${flag(26, 54, '#c79436')}${flag(114, 62, '#a9446f')}${flag(204, 54, '#c79436')}<path d="M0 174h300v66H0z" fill="url(#a-floor)"/><path d="M0 174h300" stroke="#6fa3ac" stroke-width="3"/>${hang(62, 34, 0.7)}${hang(240, 34, 0.7)}`;
    },
    // Echo Chamber: ring within ring of stone, around one great bell
    echo: () => {
      const ring = (k) => { const w = 150 - k * 23; const top = 6 + k * 13; const foot = 240 - k * 15; return `<path d="M${150 - w} ${foot}V${top + w * 0.72}Q${150 - w} ${top} 150 ${top}T${150 + w} ${top + w * 0.72}V${foot}z" fill="hsl(${194 + k * 6} ${40 - k * 2}% ${27 - k * 3.6}%)" stroke="#6fa3ac" stroke-opacity="${f1(0.7 - k * 0.1)}" stroke-width="2"/>`; };
      return `<rect width="300" height="240" fill="#1b4350"/>${range(5).map(ring).join('')}<path d="M0 240 96 176h108l96 64z" fill="url(#a-floor)"/><circle class="glow" cx="150" cy="116" r="86" fill="url(#a-glow)"/><path d="M150 58v24" stroke="#0a1a20" stroke-width="5"/><path d="M150 78c18 0 24 14 26 34 1 14 4 20 11 27h-74c7-7 10-13 11-27 2-20 8-34 26-34z" fill="url(#a-gold)"/><path d="M116 132h68" stroke="#96600f" stroke-width="3"/><circle cx="150" cy="144" r="7" fill="#d98a16"/>`;
    },
  };
  const smoke = () => `<g class="smoke">${[[40, 214, 70], [120, 230, 86], [205, 222, 78], [270, 208, 66], [160, 190, 60]].map(([x, y, s], i) => `<circle cx="${x}" cy="${y}" r="${s}" fill="url(#a-smoke)" style="animation-delay:-${i * 1.3}s"/>`).join('')}</g>`;
  const room = (id) => `<svg class="backdrop" viewBox="0 0 300 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${ROOMS[id]()}${smoke()}</svg>`;

  // ---------- the people ----------
  const eyes = (y, iris, o) => {
    const { l = 42.5, r = 57.5, w = 4.4, h = 3, white = '#fbf6ec' } = o || {};
    return `<g class="look"><g class="eyes" style="transform-origin:50px ${y}px">${[l, r].map((x) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${white}"/><circle class="iris" cx="${x}" cy="${y}" r="${f1(h * 0.82)}" fill="${iris}"/>`).join('')}</g></g>`;
  };
  const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w || 2}" stroke-linecap="round"/>`;
  const shape = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const HEAD = 'M33 43c0-14 7-21 17-21s17 7 17 21c0 14-8 26-17 26S33 57 33 43Z';
  const NECK = 'M42 58h16v17q-8 7-16 0z';

  // Each face is its art, then two eyebrows and a mouth that can change with the mood, then anything worn over them.
  // brow: [left, right, color, width]. mouth: [x, y, width, color, the usual mouth]. Leave the mouth out for a mask or a beak.
  const PEOPLE = {
    ilen: { // collar still stiff
      sky: '#3aa39a', art: shape('M8 102C11 82 28 73 50 73s39 9 42 29Z', '#1c6662') + shape('M27 80 50 99 73 80 64 66H36Z', '#e4efe4') + shape('M36 66 50 84 64 66l4 6-18 24-18-24Z', '#123f41')
        + shape(NECK, '#7a4a30') + shape(HEAD, '#a06a47') + shape('M29 46C23 20 41 10 57 13c17 3 20 19 14 34-1-9-4-14-9-17-9 3-20 2-27-1-3 5-4 10-6 17Z', '#231719')
        + eyes(46, '#2b1a12') + line('M50 48l-2 7h3', '#7a4a30') + '<circle cx="50" cy="90" r="4" fill="#f5b733"/>',
      brow: ['M38 40l8-1', 'M54 39l8 1', '#231719', 2.4], mouth: [50, 61, 10, '#6b3526', line('M45 61q5 3 10 0', '#6b3526')],
    },
    tamsin: { // loud laugh, louder hair
      sky: '#d9793f', art: [[28, 34, 13], [38, 21, 13], [54, 17, 14], [69, 25, 13], [75, 40, 12], [25, 48, 12], [76, 55, 11], [27, 61, 10], [72, 67, 9]].map(([x, y, s]) => `<circle cx="${x}" cy="${y}" r="${s}" fill="#b8401f"/>`).join('')
        + shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#7f3218') + shape(NECK, '#d9a184') + shape('M30 76q20 16 40 0l4 12q-24 16-48 0Z', '#f0c766') + shape(HEAD, '#f1c3a4')
        + shape('M32 42c1-14 9-21 19-21s17 8 17 21c-5-9-12-13-19-12-7 0-13 4-17 12Z', '#cc5228') + eyes(46, '#2f7f55')
        + line('M50 48l-2 6h3', '#d08e6e') + [[38, 53], [41, 55], [59, 55], [62, 53]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#c57a55"/>`).join(''),
      brow: ['M38 39q4-3 8 0', 'M54 39q4-3 8 0', '#8c2f14', 2.2], mouth: [50, 60, 13, '#8c2f2a', shape('M43 59q7 8 14 0Z', '#8c2f2a')],
    },
    bodrick: { // a wall with a beard
      sky: '#6e97c4', art: shape('M2 102c2-24 22-32 48-32s46 8 48 32Z', '#2c4a70') + shape('M2 102c1-16 9-24 22-28l6 28ZM98 102c-1-16-9-24-22-28l-6 28Z', '#8fa9c4') + shape('M38 56h24v20H38z', '#a8734f')
        + shape('M31 40c0-15 8-23 19-23s19 8 19 23c0 16-8 26-19 26S31 56 31 40Z', '#c68e66') + shape('M30 46c-2 24 6 40 20 44 14-4 22-20 20-44-3 9-8 11-13 10H43c-5 1-10-1-13-10Z', '#8d8f92')
        + line('M42 68l-2 14M50 70v16M58 68l2 14', '#6d6f73', 1.6) + eyes(45, '#33465c', { h: 2.6 })
        + line('M50 46l-3 8h6', '#9a6442') + line('M59 27l5 11', '#f0c9a8', 2),
      brow: ['M36 38l10 2', 'M54 40l10-2', '#6d6f73', 3.4], mouth: [50, 61, 14, '#5c3226', shape('M42 58h16q-1 6-8 6t-8-6Z', '#5c3226')],
    },
    vesh: { // nobody has seen the rest of that face
      sky: '#c4567f', art: shape('M6 102c4-20 20-26 44-26s40 6 44 26Z', '#5e1c38') + shape('M50 6C26 8 20 32 22 56c1 14 6 24 12 30h32c6-6 11-16 12-30C80 32 74 8 50 6Z', '#8a2a50') + shape('M50 15c-16 1-22 17-20 36 2 15 9 24 20 26 11-2 18-11 20-26 2-19-4-35-20-36Z', '#3a0f22')
        + shape('M34 42c0-13 7-19 16-19s16 6 16 19v10H34Z', '#6b4232') + shape('M32 51q18 9 36 0c0 14-7 25-18 28-11-3-18-14-18-28Z', '#e0a43c') + line('M36 60q14 7 28 0M40 68q10 5 20 0', '#a8701c', 1.6)
        + eyes(46, '#c98a1c', { h: 2.4 }) + '<path d="M50 24l3 5-3 5-3-5z" fill="#f5b733"/>',
      brow: ['M37 38l9 3', 'M54 41l9-3', '#23100c', 2.6],
    },
    ophira: { // moth-kin, awake all night anyway
      sky: '#9cb35a', art: line('M43 24C38 8 26 4 14 8M57 24C62 8 74 4 86 8', '#e9e2c4', 2.4) + range(6).map((i) => line(`M${38 - i * 4.4} ${f1(14 - i * 1.4)}l-3 9M${62 + i * 4.4} ${f1(14 - i * 1.4)}l3 9`, '#e9e2c4', 1.8)).join('')
        + shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#4c5f24') + range(9).map((i) => `<ellipse cx="${18 + i * 8}" cy="${f1(82 - Math.sin((i / 8) * Math.PI) * 6)}" rx="8" ry="12" fill="${i % 2 ? '#efe8cf' : '#d9cfa8'}"/>`).join('')
        + shape('M31 42c0-14 8-21 19-21s19 7 19 21c0 15-9 28-19 28S31 57 31 42Z', '#d6cbe3') + shape('M40 24q10 14 20 0-4-4-10-4t-10 4Z', '#b7a6cc')
        + '<g class="look"><g class="eyes" style="transform-origin:50px 46px"><ellipse cx="41" cy="46" rx="6.5" ry="8" fill="#2a1836" transform="rotate(14 41 46)"/><ellipse cx="59" cy="46" rx="6.5" ry="8" fill="#2a1836" transform="rotate(-14 59 46)"/><circle class="iris" cx="43" cy="43" r="2.2" fill="#fff"/><circle class="iris" cx="61" cy="43" r="2.2" fill="#fff"/></g></g>',
      brow: ['M35 35q4-2 8 0', 'M57 35q4-2 8 0', '#9d8ab8', 2], mouth: [50, 62, 9, '#7d6a94', line('M46 61q4 2 8 0', '#7d6a94')],
    },
    jorun: { // tunes the temple bells
      sky: '#9b83d8', art: shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#1f5f6b') + shape('M26 78 50 92 74 78l5 10-29 16-29-16Z', '#e8734a') + shape(NECK, '#4f3022') + '<circle cx="31.500" cy="48" r="5" fill="#5f3b2a"/><circle cx="68.500" cy="48" r="5" fill="#5f3b2a"/>' + shape(HEAD, '#70472f')
        + [[34, 27, 7], [42, 21, 8], [52, 19, 8], [61, 22, 8], [67, 29, 6]].map(([x, y, s]) => `<circle cx="${x}" cy="${y}" r="${s}" fill="#d9d5e4"/>`).join('') + shape('M50 56c-6-3-14 0-19 5 6 4 14 4 19 0 5 4 13 4 19 0-5-5-13-8-19-5Z', '#d9d5e4')
        + eyes(46, '#2b1a12') + line('M50 47l-3 7h6', '#4f3022') + '<circle cx="31.500" cy="56" r="3" fill="none" stroke="#f5b733" stroke-width="2"/><circle cx="68.500" cy="56" r="3" fill="none" stroke="#f5b733" stroke-width="2"/>',
      brow: ['M36 39q5-3 9 0', 'M55 39q5-3 9 0', '#d9d5e4', 3], mouth: [50, 66, 9, '#3a2017', line('M46 66q4 2 8 0', '#3a2017')],
    },
    nim: { // broken once, mended with gold
      sky: '#d8b04c', art: shape('M8 102c2-20 18-29 42-29s40 9 42 29Z', '#5d4414') + shape('M24 84 50 74l26 10-6 18H30Z', '#8b6a26') + shape('M40 58h20v18H40z', '#55656b') + shape('M32 28 42 16h18l9 13 1 22-9 16-11 5-11-5-9-16Z', '#8a9ba0') + shape('M60 16l9 13 1 22-9 16-11 5 4-28Z', '#6d7f85')
        + line('M44 16l3 12-6 9M69 34l-9 5 4 12-6 8M36 58l8 4 1 8', '#ffd257', 2.2) + eyes(47, '#c77f12', { white: '#ffe9a8', h: 2.8 }),
      brow: ['M37 41.5h9', 'M54 41.5h9', '#46565c', 3], mouth: [50, 61, 12, '#46565c', line('M44 61h12', '#46565c', 2.6)],
    },
    sabeth: { // one eye, misses nothing
      sky: '#8aa0ab', art: line('M66 6 34 26M72 14 38 28', '#e0b04a', 2.6) + '<circle cx="50" cy="15" r="11" fill="#16181f"/>' + shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#313c45') + shape('M32 80 50 74l18 6-8 22H40Z', '#a33a45') + shape(NECK, '#a97e58') + shape(HEAD, '#d2a67c')
        + shape('M30 48c-3-20 8-29 20-29s23 9 20 29c-3-10-8-15-16-18-9 1-18 6-24 18Z', '#16181f') + eyes(46, '#3b2a1a') + line('M50 48l-2 7h3', '#a97e58'),
      brow: ['M37 40l9 1', 'M54 41l9-2', '#16181f', 2.4], mouth: [49.5, 62, 9, '#8a3a34', line('M45 62h9', '#8a3a34', 2.2)],
      over: shape('M52 41h13l-1 8q-6 5-11 0Z', '#16181f') + line('M52 42 34 33M65 42l4-3', '#16181f', 2),
    },
    wick: { // the smallest coat in the temple, and it is still too big
      sky: '#e58d7b', art: shape('M12 102c3-18 18-26 38-26s35 8 38 26Z', '#4a4f63') + shape('M30 78q20 14 40 0l3 9q-23 15-46 0Z', '#c9d18a') + shape('M43 60h14v15q-7 6-14 0z', '#d3a67c') + '<circle cx="32" cy="48" r="5" fill="#e0b68c"/><circle cx="68" cy="48" r="5" fill="#e0b68c"/>' + shape(HEAD, '#f0c9a0')
        + shape('M31 46c-1-6 0-10 3-13h32c3 3 4 7 3 13-3-5-5-7-8-8l-4 4-3-5-5 5-4-5-5 5-2-4c-3 2-5 4-7 8Z', '#7a4c2a') + shape('M27 35c-1-15 9-22 23-22s24 7 23 21c-14-4-32-4-46 1Z', '#3f3a52') + shape('M25 36c15-7 35-7 50-1l2 5c-17-6-37-6-54 1Z', '#2b2738')
        + '<circle cx="42" cy="26" r="7" fill="#ffe08a" stroke="#c98a2c" stroke-width="2.6"/><circle cx="58" cy="26" r="7" fill="#ffe08a" stroke="#c98a2c" stroke-width="2.6"/>' + eyes(48, '#4a7a8c', { h: 3.7, w: 4.6 }) + line('M50 51l-1 4h2', '#d3a67c') + '<ellipse cx="61" cy="56" rx="4" ry="2" fill="#6b5a55" opacity=".55" transform="rotate(-18 61 56)"/>',
      brow: ['M38 42q4-2 8 0', 'M54 42q4-2 8 0', '#7a4c2a', 2], mouth: [50, 61, 11, '#8a3b2e', shape('M44 59.500q6 7.500 12 0Z', '#8a3b2e') + '<path d="M48.500 60h3v2.200h-3z" fill="#fff"/>'],
    },
    oda: { // the temple garden is spotless, and so is the scarf
      sky: '#7fb89a', art: shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#5b7a3c') + shape('M24 80 50 102 76 80l-10-8H34Z', '#efe3c8') + shape(NECK, '#c89672') + shape('M50 11C28 11 22 30 25 50c1 9 4 15 9 20h32c5-5 8-11 9-20 3-20-3-39-25-39Z', '#c9544e')
        + shape('M33 45c0-14 7-20 17-20s17 6 17 20c0 13-8 24-17 24S33 58 33 45Z', '#e3b591') + shape('M33 42c1-12 8-17 17-17s16 5 17 17c-3-6-8-9-12-9l-5 3-5-3c-4 0-9 3-12 9Z', '#f2efe8')
        + [[33, 24], [44, 16], [57, 16], [67, 24], [28, 38], [72, 38], [29, 53], [71, 53]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#ffe3a0"/>`).join('') + line('M36 53q2 2 4 2M64 53q-2 2-4 2', '#c08a68', 1.4) + eyes(47, '#4c5f2c', { h: 2.6 }) + line('M50 49l-2 7h3', '#c08a68')
        + '<g fill="none" stroke="#3a2a20" stroke-width="1.800"><circle cx="42" cy="47" r="7"/><circle cx="58" cy="47" r="7"/><path d="M49 46h2"/></g><circle cx="73" cy="84" r="5" fill="#fff"/><circle cx="73" cy="84" r="2.200" fill="#f5b733"/>',
      brow: ['M37 38.500q4-3 8-1', 'M55 37.500q4-2 8 1', '#d8d2c6', 2.6], mouth: [50, 62, 11, '#a04a40', line('M44 61q6 5 12 0', '#a04a40', 2.2)],
    },
    casimir: { // a very good coat, not paid for
      sky: '#8a5bb0', art: shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#6b1f33') + shape('M20 78 34 60l12 24-10 18H22ZM80 78 66 60 54 84l10 18h14Z', '#a5304a') + line('M34 60l12 24M66 60 54 84', '#f5b733', 1.8) + shape(NECK, '#a8774f') + shape('M41 74h18l-9 14Z', '#f4efe2') + shape(HEAD, '#cf9c6f')
        + shape('M31 45C25 22 38 12 54 12c16 0 21 15 15 33-1-9-4-14-8-17-9 0-18-2-24-5-3 6-4 13-6 22Z', '#1d1a24') + line('M40 17q12-3 24 5', '#4d4860', 2.2) + eyes(46, '#3d6b52', { h: 2.6 }) + line('M50 47l-2 8h4', '#a8774f') + shape('M47 67h6l-3 6Z', '#1d1a24') + '<circle cx="32.500" cy="55" r="2.400" fill="#f5b733"/>',
      brow: ['M37 40l9 0', 'M54 38q5-4 9-1', '#1d1a24', 2.4], mouth: [50, 62.5, 10, '#7d3a30', line('M45 62q6 3 10-2', '#7d3a30', 2)],
      over: line('M50 57.500c-4-1-7 0-9 1.500-2 1-4 0-4-2M50 57.500c4-1 7 0 9 1.500 2 1 4 0 4-2', '#1d1a24', 2.2),
    },
    isolde: { // tends the crypt, dresses for it
      sky: '#5c6b8f', art: shape('M6 102c4-20 20-26 44-26s40 6 44 26Z', '#1a1c2c') + shape('M50 5C25 7 17 34 19 60c1 13 6 22 12 28h38c6-6 11-15 12-28C83 34 75 7 50 5Z', '#2a2d45') + shape('M50 14c-17 1-24 19-22 40 1 15 9 25 22 28 13-3 21-13 22-28 2-21-5-39-22-40Z', '#12131f')
        + shape('M30 44c0-17 8-26 20-26s20 9 20 26l3 32-9-3V46H36v27l-9 3Z', '#eceff5') + shape('M44 60h12v14q-6 6-12 0z', '#b9bfcc') + shape('M35 44c0-12 6-18 15-18s15 6 15 18c0 13-7 23-15 23s-15-10-15-23Z', '#dfe3ea') + shape('M35 45c0-13 6-20 15-20s15 7 15 20c-4-6-8-9-14-10-7 1-12 4-16 10Z', '#eceff5')
        + line('M38 51.500q4 2.500 8 0M54 51.500q4 2.500 8 0', '#a49fc0', 1.8) + eyes(47, '#6f7fb0', { h: 2.7 }) + line('M50 49l-1 6h2', '#b3b9c8') + '<path d="M50 80l4 4-4 8-4-8z" fill="#c9d8de"/>',
      brow: ['M38 41l8 0', 'M54 41l8 0', '#a9afc2', 2], mouth: [50, 61, 8, '#7c5a78', line('M46 61h8', '#7c5a78', 2.4)],
    },
    tolliver: { // toad-kin, still thinking about it
      sky: '#d3b17a', art: shape('M6 102c3-20 20-27 44-27s41 7 44 27Z', '#5a4632') + shape('M22 80 50 98l28-18-8-8H30Z', '#a8763c') + '<circle cx="34" cy="31" r="12" fill="#7d9b4e"/><circle cx="66" cy="31" r="12" fill="#7d9b4e"/>' + shape('M20 52c0-15 13-22 30-22s30 7 30 22c0 16-13 27-30 27S20 68 20 52Z', '#7d9b4e') + shape('M25 60q25 12 50 0c-3 13-13 19-25 19S28 73 25 60Z', '#cfd793')
        + [[28, 46, 2.4], [72, 47, 2], [50, 36, 1.8], [44, 40, 1.4], [70, 53, 1.6], [31, 53, 1.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#5f7c37"/>`).join('') + '<circle cx="46.500" cy="49" r="1.300" fill="#3f5424"/><circle cx="53.500" cy="49" r="1.300" fill="#3f5424"/>'
        + eyes(31, '#241f0c', { l: 34, r: 66, w: 7.6, h: 6.4, white: '#f4d35e' }),
      brow: ['M26 22q8-5 15 0', 'M59 22q7-5 15 0', '#5f7c37', 3], mouth: [50, 58, 30, '#3f5424', line('M27 57q23 9 46 0', '#3f5424', 2.4)],
    },
    sorrel: { // fox-kin, faster than the news
      sky: '#4f9db3', art: shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#2f4356') + shape('M28 80q22 16 44 0l4 9q-26 18-52 0Z', '#e6c34a') + shape('M27 42 22 7l24 18ZM73 42 78 7 54 25Z', '#c85f24') + shape('M29 32 27 16l11 9ZM71 32l2-16-11 9Z', '#3a1c14')
        + shape('M24 42c0-14 11-22 26-22s26 8 26 22c0 13-10 20-17 31q-9 9-18 0C34 62 24 55 24 42Z', '#dd7431') + shape('M24 45c8 1 15 5 19 12l7 9 7-9c4-7 11-11 19-12-1 12-11 18-17 28q-9 9-18 0C35 63 25 57 24 45Z', '#f7ecdb')
        + eyes(45, '#3f7d3c', { l: 40, r: 60, h: 2.8 }) + '<ellipse cx="50" cy="65" rx="4.500" ry="3.200" fill="#2a1714"/>' + line('M31 58l-9-2M31 61l-8 2M69 58l9-2M69 61l8 2', '#c9b9a0', 1.2),
      brow: ['M34 38l10 1', 'M56 39l10-1', '#7d3410', 2.4], mouth: [50, 72, 9, '#2a1714', line('M50 68v2.500M45 70q2.500 3 5 .5 2.500 2.500 5-.5', '#2a1714', 1.7)],
    },
    zahra: { // charts the stars, and wears a few
      sky: '#4668b0', art: shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#1b2850') + [[20, 92, 1.4], [30, 97, 1], [72, 95, 1.4], [82, 90, 1], [64, 99, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe3a0"/>`).join('')
        + shape('M50 9C27 9 20 29 22 50c1 18 5 30 13 38h30c8-8 12-20 13-38 2-21-5-41-28-41Z', '#1f8a86') + shape('M28 72q22 22 46-4l-3 18q-22 16-40 2Z', '#176b69') + line('M27 40c2-14 10-22 23-23M72 62q-6 14-20 18', '#4db3ab', 1.8)
        + shape('M34 44c0-13 6-20 16-20s16 7 16 20c0 14-7 25-16 25S34 58 34 44Z', '#b9825a') + shape('M34 42c1-12 7-18 16-18s15 6 16 18c-4-8-9-11-16-11s-12 3-16 11Z', '#f5b733') + eyes(47, '#3a2414') + line('M50 49l-2 7h3', '#94623f') + '<path d="M66 78l2 4 4 .6-3 3 .8 4.400-3.800-2-3.800 2 .8-4.400-3-3 4-.6z" fill="#ffe3a0"/>',
      brow: ['M38 41q4-2.500 8-.5', 'M54 40.500q4-2 8 .5', '#2c1a10', 2.4], mouth: [50, 62, 10, '#8a3f3a', line('M45 61.500q5 3 10 0', '#8a3f3a', 2.2)],
    },
    hollis: { // owl-kin, and yes, that is a second-best robe
      sky: '#b4785a', art: shape('M8 102c3-20 20-28 42-28s39 8 42 28Z', '#5a2f3a') + shape('M34 78 50 90l16-12 5 8-21 16-21-16Z', '#e9dcc0') + shape('M22 34 26 8l15 12q9-3 18 0L74 8l4 26c4 24-8 46-28 46S18 58 22 34Z', '#8a6242') + shape('M26 26 27 14l9 8ZM74 26 73 14l-9 8Z', '#5f3f28')
        + '<circle cx="38" cy="44" r="14" fill="#ecdcbd"/><circle cx="62" cy="44" r="14" fill="#ecdcbd"/>' + [[40, 68], [50, 71], [60, 68], [45, 74], [55, 74]].map(([x, y]) => shape(`M${x - 3} ${y}q3 5 6 0Z`, '#c9a679')).join('')
        + eyes(44, '#2a1a10', { l: 38, r: 62, w: 7.8, h: 7.6, white: '#f5b733' }) + shape('M50 48l5 6-5 10-5-10Z', '#d8913a') + line('M50 50v10', '#a8662a', 1.2),
      brow: ['M28 31l17 5', 'M55 36l17-5', '#5f3f28', 3.4],
    },
  };

  // Moods are drawn on every face and shown by a class on whatever holds it: worried, shocked, stern, smug or sad.
  const brows = ([l, r, c, w]) => `<g class="brow l">${line(l, c, w)}</g><g class="brow r">${line(r, c, w)}</g>`;
  const mouths = ([x, y, w, c, usual]) => `<g class="usual">${usual}</g><g class="frown">${line(`M${f1(x - w / 2)} ${y + 2}q${w / 2}-4.500 ${w} 0`, c, 2.4)}</g><g class="smirk">${line(`M${f1(x - w / 2)} ${y}q${f1(w * 0.6)} 5 ${w}-2.500`, c, 2.4)}</g><ellipse class="gasp" cx="${x}" cy="${y + 1}" rx="3.600" ry="4.600" fill="${c}"/>`;
  const SWEAT = '<path class="sweat" d="M78 22q9 11 0 15-9-4 0-15Z" fill="#c8ecff" stroke="#2c5a78" stroke-width="1.500"/>';
  function portrait(id) {
    const p = PEOPLE[id];
    const blink = Object.keys(PEOPLE).indexOf(id) * 1.7;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="${p.sky}"/><circle cx="50" cy="38" r="38" fill="#fff" opacity=".16"/><g style="--blink:-${f1(blink)}s">${p.art}${brows(p.brow)}${p.mouth ? mouths(p.mouth) : ''}${p.over || ''}</g>${SWEAT}</svg>`;
  }

  // ---------- the cards ----------
  const burst = (n, r1, r2, c, o) => range(n).map((i) => `<path d="M50 62 ${f1(50 + r2 * Math.cos(((i - 0.28) * 2 * Math.PI) / n))} ${f1(62 + r2 * Math.sin(((i - 0.28) * 2 * Math.PI) / n))} ${f1(50 + r2 * Math.cos(((i + 0.28) * 2 * Math.PI) / n))} ${f1(62 + r2 * Math.sin(((i + 0.28) * 2 * Math.PI) / n))}Z" fill="${c}" opacity="${o}"/>`).join('');
  const frame = (c) => `<rect x="5" y="5" width="90" height="130" rx="6" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M5 18 18 5M82 5l13 13M5 122l13 13M82 135l13-13" stroke="${c}" stroke-width="1.6"/>`;
  const word = (t, c) => `<text x="50" y="126" text-anchor="middle" fill="${c}">${t}</text>`;
  const CARDS = {
    light: () => `<rect width="100" height="140" rx="9" fill="url(#a-gold)"/><g>${burst(16, 0, 90, '#fff6cf', 0.5)}</g>${frame('#7a4a08')}<circle cx="50" cy="62" r="27" fill="#fff6d5"/><path d="M39 46h22l5 24-7 13H41l-7-13z" fill="#3a2408"/><path d="M43 51h14l4 18-5 9H44l-5-9z" fill="#ffd257"/><path d="M50 54c7 7 7 12 5 16-2 4-8 4-10 0-2-5 3-8 5-16Z" fill="#fff9e6"/><path d="M44 46q6-12 12 0" fill="none" stroke="#3a2408" stroke-width="3"/>${word('Light', '#3a2408')}`,
    dark: () => `<rect width="100" height="140" rx="9" fill="url(#a-plum)"/><g fill="none" stroke="#c24a8b" stroke-linecap="round">${range(7).map((i) => `<path d="M${12 + i * 13} 136C${2 + i * 16} 112 ${30 + i * 7} 104 ${26 + i * 8} 84" stroke-width="${3.4 - Math.abs(i - 3) * 0.5}" opacity="${0.75 - Math.abs(i - 3) * 0.12}"/>`).join('')}</g>${frame('#d9669f')}<circle cx="50" cy="56" r="44" fill="url(#a-corona)"/><circle cx="50" cy="56" r="23" fill="#0c0309"/><circle cx="50" cy="56" r="23" fill="none" stroke="#ffb3d4" stroke-width="2.5"/><path d="M68 42a23 23 0 0 1 4 9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>${word('Dark', '#ffd3e6')}`,
    search: () => `<rect width="100" height="140" rx="9" fill="url(#a-glass)"/><g fill="none" stroke="#2f7f7a" opacity=".45">${[34, 42, 50, 58].map((r) => `<circle cx="46" cy="56" r="${r}"/>`).join('')}</g>${frame('#1c5a5a')}<path d="M62 74 80 100" stroke="#3a2408" stroke-width="9" stroke-linecap="round"/><circle cx="46" cy="56" r="25" fill="#f4fbf6" stroke="#123a40" stroke-width="5"/><path d="M27 56q19-20 38 0-19 20-38 0Z" fill="#fff" stroke="#123a40" stroke-width="2.5"/><circle cx="46" cy="56" r="8.500" fill="#2f8f88"/><circle cx="46" cy="56" r="4" fill="#0b1c23"/><circle cx="49" cy="53" r="2" fill="#fff"/>${word('Search', '#123a40')}`,
    ward: () => `<rect width="100" height="140" rx="9" fill="url(#a-ward)"/><g fill="none" stroke="#d5ebff" opacity=".4">${[38, 48, 58, 68].map((r) => `<path d="M${50 - r} 62a${r} ${r} 0 0 1 ${2 * r} 0"/>`).join('')}</g>${frame('#d5ebff')}<path d="M50 28c9 7 18 9 26 9 1 28-7 44-26 54-19-10-27-26-26-54 8 0 17-2 26-9Z" fill="#eaf5ff" stroke="#0c2444" stroke-width="4.5" stroke-linejoin="round"/><path d="M50 31c8 6 16 8 24 8.500 0 25-7 39-24 48.500Z" fill="#8dbfee"/><circle cx="50" cy="57" r="10" fill="url(#a-sun)" stroke="#0c2444" stroke-width="3"/>${word('Ward', '#f2f9ff')}`,
    beacon: () => `<rect width="100" height="140" rx="9" fill="url(#a-beacon)"/><path d="M50 48-8 18v52ZM50 48l58-30v52Z" fill="#fff3c4" opacity=".5"/>${frame('#ffe3a0')}<circle cx="50" cy="46" r="34" fill="url(#a-glow)"/><path d="M39 106 43 68h14l4 38Z" fill="#3a1008"/><path d="M42.500 80h15.500M41 92h18.500" stroke="#ff9a4a" stroke-width="2"/><path d="M33 60h34l-6 10H39Z" fill="#3a1008"/><path d="M50 22c13 13 17 22 12 32-4 8-20 8-24 0-4-9 6-14 12-32Z" fill="#fff6d5"/><path d="M50 38c6 7 7 11 5 16-2 4-8 4-10 0-2-5 3-8 5-16Z" fill="#ff8a2b"/>${word('Beacon', '#fff3d6')}`,
    // Half a Light card, with the Dark showing through where the cloth falls away.
    veil: () => `<rect width="100" height="140" rx="9" fill="url(#a-plum)"/><circle cx="50" cy="60" r="42" fill="url(#a-corona)"/><circle cx="50" cy="60" r="23" fill="#0c0309" stroke="#ffb3d4" stroke-width="2.500"/><path d="M0 0h74c-16 16-6 30-16 44S46 72 42 88 22 116 0 124Z" fill="url(#a-gold)"/><path d="M74 0c-16 16-6 30-16 44S46 72 42 88 22 116 0 124" fill="none" stroke="#fff2c2" stroke-width="3"/><path d="M52 0c-10 20-8 34-20 52S14 90 0 98M28 0c-6 18-12 30-28 44" fill="none" stroke="#9a5d10" stroke-width="2" opacity=".55"/>${frame('#d9669f')}${word('Veil', '#ffd3e6')}`,
    eclipse: () => `<rect width="100" height="140" rx="9" fill="url(#a-void)"/>${burst(22, 0, 96, '#ff8cc0', 0.42)}${frame('#ffb3d4')}<circle cx="50" cy="62" r="33" fill="#ffd9ea"/><circle cx="50" cy="62" r="30" fill="#080106"/><path d="M72 39a32 32 0 0 1 9 15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="76" cy="44" r="4.500" fill="#fff"/>${word('Eclipse', '#ffe3f0')}`,
    back: () => `<rect width="100" height="140" rx="9" fill="url(#a-back)"/><g fill="none" stroke="#d9a53a" opacity=".42">${range(5).flatMap((x) => range(7).map((y) => `<circle cx="${x * 25}" cy="${y * 25 - 5}" r="17.700"/>`)).join('')}</g>${frame('#d9a53a')}<circle cx="50" cy="70" r="24" fill="#0b1c23" stroke="#d9a53a" stroke-width="2"/><circle cx="50" cy="70" r="16" fill="url(#a-sun)"/><circle cx="44" cy="67" r="15" fill="#0b1c23"/>`,
  };
  const card = (kind) => `<svg class="cardface" viewBox="0 0 100 140" aria-hidden="true">${CARDS[kind]()}</svg>`;

  // Loyal: a clear sun. Traitor: the same sun, covered.
  const role = (sith) => `<svg class="cardface" viewBox="0 0 100 140" aria-hidden="true"><rect width="100" height="140" rx="9" fill="url(#${sith ? 'a-plum' : 'a-back'})"/><g>${burst(20, 0, 100, sith ? '#c24a8b' : '#ffd977', 0.28)}</g>${frame(sith ? '#d9669f' : '#f5b733')}<circle cx="50" cy="62" r="46" fill="url(#${sith ? 'a-corona' : 'a-halo'})"/><circle cx="50" cy="62" r="25" fill="url(#a-sun)"/>${sith ? '<circle cx="50" cy="62" r="24.500" fill="#0c0309"/><path d="M66 45a24 24 0 0 1 7 11" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>' : ''}${word(sith ? 'Sith' : 'Jedi', sith ? '#ffd3e6' : '#ffe9b0')}</svg>`;

  // ---------- ranks and achievements ----------
  // A rank is the sun coming out from behind the moon: a sliver for an Initiate, all of it for a Grand Master.
  const RANKS = [
    { metal: 'iron', apart: 9 }, { metal: 'bronze', apart: 17 }, { metal: 'bronze', apart: 25 }, { metal: 'silver', apart: 33 }, { metal: 'silver', apart: 41 }, { metal: 'gold', apart: 48 }, // no moon left
  ];
  function rank(k) {
    const { metal, apart } = RANKS[k];
    const R = 24;
    const half = f1(Math.sqrt(R * R - (apart * apart) / 4));
    const x = f1(-apart / 2);
    const lit = `M${x} -${half}A${R} ${R} 0 1 1 ${x} ${half}A${R} ${R} 0 0 0 ${x} -${half}Z`;
    const rays = k < 2 ? '' : range(8 + k * 4).map((i) => `<path d="M-2.200-27 0-${i % 2 ? 33 : 32 + k * 1.6} 2.200-27Z" transform="rotate(${f1((i * 360) / (8 + k * 4))})" fill="#ffd36b"/>`).join('');
    const studs = range(k + 1).map((i) => { const a = ((i - k / 2) * 17 * Math.PI) / 180; return `<circle cx="${f1(50 + 44.5 * Math.sin(a))}" cy="${f1(50 + 44.5 * Math.cos(a))}" r="2.600" fill="#0b1a20"/>`; }).join('');
    return `<svg class="rank" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="url(#a-${metal})"/><circle cx="50" cy="50" r="40" fill="#0b1c23"/><circle cx="50" cy="50" r="40" fill="url(#a-halo)" opacity="${f1(0.3 + k * 0.14)}"/><g transform="translate(50 50) rotate(32)">${rays}<circle r="${R}" fill="#05090d" stroke="#ffe9b0" stroke-width="1.200"/>${half ? `<path d="${lit}" fill="url(#a-sun)"/>` : `<circle r="${R}" fill="url(#a-sun)"/>`}</g>${studs}</svg>`;
  }

  const ICONS = {
    lantern: '<path d="M39 34h22l5 26-7 12H41l-7-12z"/><path d="M42 34q8-15 16 0" fill="none" stroke="currentColor" stroke-width="4"/><path class="cut" d="M50 41c8 8 8 13 5 18-2 4-8 4-10 0-3-5 0-9 5-18Z"/>',
    moon: '<path d="M60 26a26 26 0 1 0 14 34A22 22 0 0 1 60 26Z"/><circle cx="68" cy="36" r="2.500"/><circle cx="76" cy="46" r="1.800"/>',
    tower: '<path d="M36 74V44h28v30z"/><path d="M31 45h38L50 22z"/><path d="M27 74h46v5H27z"/><path class="cut" d="M46 74V62q4-6 8 0v12zM47 56v-6q3-4 6 0v6z"/>',
    sun: `<circle cx="50" cy="50" r="14"/>${range(12).map((i) => `<path d="M47-22h6l-3-8z" transform="translate(0 50) rotate(${i * 30} 50 0)"/>`).join('')}`,
    mask: '<path d="M26 38q24-14 48 0c2 20-8 36-24 38-16-2-26-18-24-38Z"/><path class="cut" d="M33 47q8-5 14 3-8 6-14-3ZM67 47q-8-5-14 3 8 6 14-3ZM41 62q9 6 18 0-9 10-18 0Z"/>',
    vote: '<path d="M30 54h40v22H30z"/><path class="cut" d="M39 58h22v4H39z"/><path d="M40 26h20v28H40z" transform="rotate(8 50 40)"/><path class="cut" d="m45 40 4 5 8-10" style="fill:none;stroke:var(--cut);stroke-width:3.500"/>',
    star: '<path d="m50 24 7.600 17 18.400 2-13.800 12.500L66 74 50 64.500 34 74l3.800-18.500L24 43l18.400-2z"/>',
    bolt: '<path d="M56 22 32 54h15l-4 25 25-34H53z"/>',
    crescent: '<circle cx="50" cy="50" r="24" opacity=".35"/><path d="M58 27.500a24 24 0 0 1-22 42A26 26 0 0 0 58 27.500Z"/>',
    eye: '<path d="M22 50q28-32 56 0-28 32-56 0Z"/><circle class="cut" cx="50" cy="50" r="11"/><circle cx="50" cy="50" r="5"/>',
    shield: '<path d="M50 22c9 7 17 9 25 9 1 25-7 40-25 49-18-9-26-24-25-49 8 0 16-2 25-9Z"/><path class="cut" d="M50 31v39c11-7 17-17 17.500-32-6-1-11-3-17.500-7Z" opacity=".55"/>',
    torch: '<path d="M44 78 41 50h18l-3 28z"/><path d="M35 42h30l-5 9H40z"/><path d="M50 16c11 11 13 18 9 24H41c-4-6 0-12 9-24Z"/>',
    veil: '<circle cx="56" cy="50" r="22" opacity=".4"/><path d="M26 24h34c-10 10-4 20-10 28s-6 18-24 26z"/>',
    eclipse: `${range(16).map((i) => `<path d="M48-23h4l-2-8z" transform="translate(0 50) rotate(${i * 22.5} 50 0)"/>`).join('')}<circle cx="50" cy="50" r="20"/><circle class="cut" cx="50" cy="50" r="16"/>`,
    hand: '<path d="M34 52V34q0-4 3.500-4t3.500 4v-7q0-4 3.500-4t3.500 4v-3q0-4 3.500-4t3.500 4v5q0-4 3.500-4t3.500 4v23l5-7q3-4 6-1.500t.500 6L64 72q-4 6-12 6-18 0-18-18z"/>',
    flame: '<path d="M52 18c4 14 20 20 18 40-1 13-10 21-20 21s-20-8-20-21c0-9 6-14 9-22 4 3 6 7 7 11 5-8 7-17 6-29Z"/><path class="cut" d="M50 52c6 7 9 11 7 18-2 6-12 6-14 0-2-7 2-10 7-18Z"/>',
    seats: `<circle cx="50" cy="50" r="13"/>${range(8).map((i) => `<circle cx="50" cy="25" r="5.500" transform="rotate(${i * 45} 50 50)"/>`).join('')}`,
    cards: '<rect x="28" y="32" width="24" height="36" rx="4" transform="rotate(-16 40 50)" opacity=".55"/><rect x="38" y="29" width="24" height="38" rx="4" opacity=".8"/><rect x="49" y="32" width="24" height="36" rx="4" transform="rotate(16 60 50)"/>',
    hourglass: '<path d="M31 24h38v6H31zM31 70h38v6H31z"/><path d="M35 31h30c0 11-6 14-11 19 5 5 11 8 11 19H35c0-11 6-14 11-19-5-5-11-8-11-19Z"/><path class="cut" d="M41 66q9-13 18 0z"/>',
  };
  const medal = (icon, metal) => `<svg class="medal ${metal}" viewBox="0 0 100 100" aria-hidden="true"><path d="${range(24).map((i) => { const a = (i * Math.PI) / 12; const r = i % 2 ? 45 : 49; return `${i ? 'L' : 'M'}${f1(50 + r * Math.cos(a))} ${f1(50 + r * Math.sin(a))}`; }).join('')}Z" fill="url(#a-${metal})"/><circle cx="50" cy="50" r="38" fill="none" stroke="#0b1a20" stroke-opacity=".35" stroke-width="2"/><g fill="currentColor">${ICONS[icon]}</g></svg>`;

  // ---------- duels ----------
  const MOVES = {
    strike: () => `<circle cx="50" cy="50" r="49" fill="url(#a-beacon)"/><path d="M16 80C44 70 70 46 84 14 82 54 54 84 16 80Z" fill="#fff6d5"/><path d="M14 60C32 54 50 38 60 18" fill="none" stroke="#ffe3a0" stroke-width="4" stroke-linecap="round" opacity=".75"/><path d="M42 88C62 84 80 68 88 48" fill="none" stroke="#ffe3a0" stroke-width="4" stroke-linecap="round" opacity=".75"/>`,
    guard: () => `<circle cx="50" cy="50" r="49" fill="url(#a-ward)"/><path d="M50 16c10 8 20 10 29 10 1 31-8 48-29 59-21-11-30-28-29-59 9 0 19-2 29-10Z" fill="#eaf5ff" stroke="#0c2444" stroke-width="4.500" stroke-linejoin="round"/><path d="M50 20c9 7 18 9 27 9.500 0 28-8 42-27 52Z" fill="#8dbfee"/>`,
    push: () => `<circle cx="50" cy="50" r="49" fill="url(#a-glass)"/><g fill="none" stroke="#1c5a5a" stroke-width="4" stroke-linecap="round">${[30, 38, 46].map((r, i) => `<path d="M${f1(50 - r * 0.8)} ${f1(50 - r * 0.6)}A${r} ${r} 0 0 1 ${f1(50 + r * 0.8)} ${f1(50 - r * 0.6)}" opacity="${f1(0.9 - i * 0.25)}"/>`).join('')}</g><g fill="#123a40" transform="translate(0 9)">${ICONS.hand}</g>`,
  };
  const move = (kind) => `<svg class="token" viewBox="0 0 100 100" aria-hidden="true">${MOVES[kind]()}</svg>`;

  // ---------- the title, drawn as letters ----------
  function wordmark() {
    const G = {
      S: [42, 'M36 13C31 3 8 2 8 17c0 15 28 10 28 26 0 16-25 15-31 3'], E: [38, 'M33 5H8v50h25M8 30h20'], C: [43, 'M38 14C31 1 6 2 6 30s25 29 32 16'],
      R: [42, 'M8 57V5h13c19 0 19 27 0 27H8M22 32l15 25'], T: [40, 'M3 5h34M20 5v52'], I: [20, 'M10 25v32'], H: [44, 'M8 3v54M36 3v54M8 30h28'], ' ': [22, ''],
    };
    let x = 0;
    const out = 'SECRET SITH'.split('').map((ch) => {
      const [w, d] = G[ch];
      const s = `<g transform="translate(${x} 4)"><path d="${d}"/>${ch === 'I' ? '<circle class="dot" cx="10" cy="8" r="8"/><circle class="dot-moon" cx="6.500" cy="6.500" r="7"/>' : ''}</g>`;
      x += w;
      return s;
    }).join('');
    return `<svg class="wordmark" viewBox="-2 0 ${x} 68" role="img" aria-label="Secret Sith">${out}</svg>`;
  }

  return { PEOPLE, ROOMS, CARDS, RANKS, ICONS, MOVES, defs, scene, room, portrait, card, role, rank, medal, move, wordmark };
});
