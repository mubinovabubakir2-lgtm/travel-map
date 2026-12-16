// =========================================================
//  Life’s One True Choice v2 — real sky for the 3D tour
//  • sun position for the real moment and place (SunCalc algorithm)
//  • time-of-day phase: day / golden hour / sunrise-sunset / twilight / night
//  • current-weather particles (Open-Meteo WMO codes): rain, snow, storm
// =========================================================

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;

/** Sun altitude and azimuth in degrees. Azimuth is measured from north, clockwise. */
export function sunPosition(date, lat, lon) {
  const d = date.valueOf() / DAY_MS - 0.5 + J1970 - J2000;
  const M = RAD * (357.5291 + 0.98560028 * d);
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + RAD * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(OBLIQUITY) * Math.sin(L));
  const ra = Math.atan2(Math.sin(L) * Math.cos(OBLIQUITY), Math.cos(L));
  const H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
  const phi = RAD * lat;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  return { altitude: alt / RAD, azimuth: (az / RAD + 180 + 360) % 360 };
}

/** Time-of-day phase. Morning phases are told apart by the sun being in the east. */
export function skyPhase({ altitude, azimuth }) {
  const morning = azimuth < 180;
  if (altitude >= 12) return 'day';
  if (altitude >= 3) return 'golden';
  if (altitude >= -4) return morning ? 'sunrise' : 'sunset';
  if (altitude >= -12) return morning ? 'dawn' : 'dusk';
  return 'night';
}

export const PHASE_EMOJI = { day: '☀️', golden: '🌤', sunrise: '🌅', sunset: '🌇', dawn: '🌄', dusk: '🌆', night: '🌙' };

/** WMO weather code to the effect kind and intensity. */
export function weatherKind(code) {
  const c = Number(code);
  if ([95, 96, 99].includes(c)) return { kind: 'storm', level: 1 };
  if ([71, 73, 75, 77, 85, 86].includes(c)) return { kind: 'snow', level: { 71: 0.4, 73: 0.7, 75: 1, 77: 0.35, 85: 0.6, 86: 1 }[c] };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return { kind: 'rain', level: { 61: 0.45, 63: 0.7, 65: 1, 66: 0.5, 67: 0.9, 80: 0.5, 81: 0.75, 82: 1 }[c] };
  if ([51, 53, 55, 56, 57].includes(c)) return { kind: 'drizzle', level: 0.3 };
  if ([45, 48].includes(c)) return { kind: 'fog', level: 1 };
  if (c === 3) return { kind: 'overcast', level: 1 };
  if (c === 2) return { kind: 'cloudy', level: 0.5 };
  return { kind: 'clear', level: 0 };
}

/** Local clock time for an IANA timezone, e.g. "18:42". */
export function localTime(tz, date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(date);
  }
}

/* ---------------------------------------------------------
   Weather particles (canvas)
--------------------------------------------------------- */
export function createWeatherFX(canvas, { onFlash } = {}) {
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let kind = 'clear';
  let level = 0;
  let parts = [];
  let raf = 0;
  let last = 0;
  let w = 0;
  let h = 0;
  let nextFlash = 0;
  let fill = true; // first frame after a change: scatter drops over the whole screen
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const target = () => {
    const area = (w * h) / (1280 * 720);
    if (kind === 'rain' || kind === 'storm') return Math.round((kind === 'storm' ? 420 : 340) * level * area);
    if (kind === 'drizzle') return Math.round(140 * area);
    if (kind === 'snow') return Math.round(260 * level * area);
    return 0;
  };
  const spawn = (anywhere) => {
    const snow = kind === 'snow';
    const z = Math.random(); // depth: 0 = far, 1 = near
    return {
      x: Math.random() * (w + 200) - 100,
      y: anywhere ? Math.random() * h : -20 - Math.random() * 60,
      z,
      vy: snow ? 30 + z * 60 : (kind === 'drizzle' ? 380 : 700) + z * 600,
      vx: snow ? 0 : (kind === 'storm' ? -160 : -60) - z * 40,
      r: snow ? 1 + z * 2.6 : 0.6 + z * 0.9,
      len: snow ? 0 : (kind === 'drizzle' ? 7 : 14) + z * 18,
      ph: Math.random() * Math.PI * 2
    };
  };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    ctx.clearRect(0, 0, w, h);
    const want = target();
    while (parts.length < want) parts.push(spawn(fill));
    fill = false;
    if (parts.length > want) parts.length = want;
    const snow = kind === 'snow';
    ctx.lineCap = 'round';
    for (const p of parts) {
      p.y += p.vy * dt;
      p.x += (p.vx + (snow ? Math.sin(now / 900 + p.ph) * 22 : 0)) * dt;
      if (p.y > h + 20 || p.x < -120) Object.assign(p, spawn(false));
      if (snow) {
        ctx.globalAlpha = 0.45 + p.z * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.18 + p.z * 0.35;
        ctx.strokeStyle = '#dfe9f5';
        ctx.lineWidth = p.r;
        const k = p.len / Math.hypot(p.vx, p.vy);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (kind === 'storm' && now > nextFlash) {
      nextFlash = now + 5000 + Math.random() * 9000;
      onFlash?.();
    }
  }

  return {
    set(nextKind, nextLevel = 1) {
      if (nextKind !== kind) { parts = []; fill = true; }
      kind = nextKind;
      level = nextLevel;
      const animated = !reduce && ['rain', 'drizzle', 'snow', 'storm'].includes(kind);
      if (animated && !raf) { last = 0; raf = requestAnimationFrame(frame); }
      if (!animated && raf) { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, w, h); }
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
    }
  };
}
