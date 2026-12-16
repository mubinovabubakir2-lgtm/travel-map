// =========================================================
//  Life’s One True Choice v2 — seasonal particle engine (canvas)
//  spring: o'rik gul barglari · summer: quyosh zarralari
//  autumn: chinor barglari · winter: qor parchalari
// =========================================================

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const CONFIG = {
  spring: { density: 1 / 26000, max: 46, colors: ['#ffd1e1', '#ffc0d6', '#ffe6ef', '#fff4f8', '#f7a8c4'] },
  summer: { density: 1 / 24000, max: 50, colors: ['#ffe58a', '#fff3c4', '#ffd25e', '#ffffff'] },
  autumn: { density: 1 / 30000, max: 38, colors: ['#e2892b', '#c8501e', '#e8b230', '#a5541c', '#d96f32'] },
  winter: { density: 1 / 9000, max: 150, colors: ['#ffffff', '#f2f8ff', '#e3efff'] }
};

function makeParticle(season, w, h, initial) {
  const c = CONFIG[season];
  const p = {
    x: rand(-40, w + 40),
    y: initial ? rand(-h * 0.1, h) : rand(-80, -10),
    color: pick(c.colors),
    rot: rand(0, TAU),
    spin: rand(-1.2, 1.2),
    phase: rand(0, TAU),
    depth: rand(0.35, 1)
  };
  if (season === 'spring') {
    p.size = rand(5, 11) * p.depth;
    p.vy = rand(18, 38) * p.depth;
    p.vx = rand(8, 26);
    p.sway = rand(18, 40);
  } else if (season === 'summer') {
    p.y = initial ? rand(0, h) : h + rand(10, 60);
    p.size = rand(1.2, 3.4) * p.depth;
    p.vy = -rand(6, 18) * p.depth;
    p.vx = rand(-6, 6);
    p.sway = rand(10, 26);
    p.twinkle = rand(1, 3);
  } else if (season === 'autumn') {
    p.size = rand(9, 17) * p.depth;
    p.vy = rand(26, 52) * p.depth;
    p.vx = rand(-12, 22);
    p.sway = rand(30, 70);
    p.spin = rand(-2.4, 2.4);
  } else {
    p.size = rand(1, 3.6) * p.depth + (Math.random() < 0.08 ? 3.5 : 0);
    p.vy = rand(22, 58) * p.depth;
    p.vx = rand(-8, 8);
    p.sway = rand(6, 22);
    p.crystal = p.size > 4;
  }
  return p;
}

function drawPetal(ctx, p, t) {
  const flutter = Math.cos(t * 2.2 + p.phase);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(1, 0.55 + 0.45 * flutter);
  ctx.globalAlpha = 0.55 + 0.4 * p.depth;
  const g = ctx.createRadialGradient(-p.size * 0.3, 0, 1, 0, 0, p.size);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, p.color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -p.size);
  ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.6, p.size * 0.8, p.size * 0.7, 0, p.size);
  ctx.bezierCurveTo(-p.size * 0.8, p.size * 0.7, -p.size * 0.9, -p.size * 0.6, 0, -p.size);
  ctx.fill();
  ctx.restore();
}

function drawMote(ctx, p, t) {
  const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * p.twinkle + p.phase));
  ctx.save();
  ctx.globalAlpha = tw * (0.35 + 0.5 * p.depth);
  const r = p.size * 4;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  g.addColorStop(0, p.color);
  g.addColorStop(0.35, 'rgba(255, 214, 102, .45)');
  g.addColorStop(1, 'rgba(255, 214, 102, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawLeaf(ctx, p) {
  const s = p.size;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(1, 0.7 + 0.3 * Math.sin(p.rot * 2));
  ctx.globalAlpha = 0.6 + 0.35 * p.depth;
  ctx.fillStyle = p.color;
  // stylised plane-tree (chinor) leaf: five lobes
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.62;
    const lx = Math.cos(a) * s;
    const ly = Math.sin(a) * s;
    const a2 = a + 0.31;
    ctx.quadraticCurveTo(Math.cos(a - 0.31) * s * 0.45, Math.sin(a - 0.31) * s * 0.45, lx, ly);
    ctx.quadraticCurveTo(Math.cos(a2) * s * 0.42, Math.sin(a2) * s * 0.42, Math.cos(a2) * s * 0.3, Math.sin(a2) * s * 0.3);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 40, 10, .35)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.2);
  ctx.lineTo(0, s * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawFlake(ctx, p, dark) {
  ctx.save();
  ctx.globalAlpha = 0.45 + 0.5 * p.depth;
  if (p.crystal) {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.strokeStyle = dark ? 'rgba(235,245,255,.9)' : 'rgba(255,255,255,.95)';
    ctx.shadowColor = 'rgba(120,160,210,.45)';
    ctx.shadowBlur = 4;
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(TAU / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -p.size);
      ctx.moveTo(0, -p.size * 0.55);
      ctx.lineTo(p.size * 0.28, -p.size * 0.78);
      ctx.moveTo(0, -p.size * 0.55);
      ctx.lineTo(-p.size * 0.28, -p.size * 0.78);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = p.color;
    ctx.shadowColor = 'rgba(110,150,200,.5)';
    ctx.shadowBlur = dark ? 0 : 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function createSeasonFX(canvas) {
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let season = 'spring';
  let dark = false;
  let particles = [];
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let t = 0;
  let intensity = 1;
  let wind = 0;
  let gust = 0;
  const mouse = { x: -9999, y: -9999 };

  function target() {
    const c = CONFIG[season];
    return Math.round(Math.min(c.max, w * h * c.density) * intensity);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    particles = Array.from({ length: target() }, () => makeParticle(season, w, h, true));
  }

  function step(now) {
    raf = requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    if (document.hidden) return;

    // occasional wind gusts
    gust += dt;
    if (gust > 6 + Math.random() * 6) { gust = 0; wind = rand(-30, 45); }
    wind *= 0.992;

    ctx.clearRect(0, 0, w, h);
    const want = target();
    while (particles.length < want) particles.push(makeParticle(season, w, h, false));
    // extra particles from burst() fade out naturally; only hard-trim big overshoots
    if (particles.length > want + 40) particles.length = want + 40;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const sway = Math.sin(t * 0.9 + p.phase) * p.sway;
      p.x += (p.vx + sway * 0.6 + wind * p.depth) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;

      // gentle repulsion around the cursor
      const dx = p.x - mouse.x;
      const dy = p.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 9000) {
        const f = (1 - d2 / 9000) * 120 * dt;
        const d = Math.sqrt(d2) || 1;
        p.x += (dx / d) * f;
        p.y += (dy / d) * f;
      }

      const out = season === 'summer' ? p.y < -30 : p.y > h + 30;
      if (out || p.x < -80 || p.x > w + 80) {
        if (particles.length > want) { particles.splice(i, 1); i--; continue; }
        particles[i] = makeParticle(season, w, h, false);
        continue;
      }
      if (season === 'spring') drawPetal(ctx, p, t);
      else if (season === 'summer') drawMote(ctx, p, t);
      else if (season === 'autumn') drawLeaf(ctx, p);
      else drawFlake(ctx, p, dark);
    }
  }

  function start() {
    cancelAnimationFrame(raf);
    if (reduce.matches) { ctx.clearRect(0, 0, w, h); return; }
    last = 0;
    raf = requestAnimationFrame(step);
  }

  const onMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
  const onLeave = () => { mouse.x = -9999; mouse.y = -9999; };
  const onResize = () => { resize(); };
  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  reduce.addEventListener?.('change', start);

  resize();
  reset();
  start();

  return {
    setSeason(next, isDark = false) {
      dark = isDark;
      if (next === season && particles.length) return;
      season = CONFIG[next] ? next : 'spring';
      reset();
      start();
    },
    burst() {
      // a celebratory burst when the season changes
      for (let i = 0; i < 26; i++) particles.push(makeParticle(season, w, h, false));
    },
    setIntensity(v) { intensity = Math.max(0, Math.min(2, v)); },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
    }
  };
}
