// =========================================================
//  Life’s One True Choice v2 — 3D sayohat
//  Kalitsiz: MapLibre + AWS Terrain Tiles (relyef) + Esri (sun'iy yo'ldosh)
//  Ixtiyoriy: CESIUM_ION_TOKEN → Google Photorealistic 3D Tiles (CesiumJS)
// =========================================================

import { api, state, t, L, Ldesc, icon, escapeHTML, toast, effectiveSeason, TYPE_EMOJI, typeLabel } from '../core.js';
import { openPlace } from '../components.js';
import { guidePlayer, getConfig } from '../media.js';
import { sunPosition, skyPhase, weatherKind, localTime, createWeatherFX, PHASE_EMOJI } from '../live-sky.js';

const CA_CENTER = [66.5, 41.2];

// Per-season sky + imagery grading — the 3D world follows the chosen season.
const SEASON_LOOK = {
  spring: { sky: '#8ec9f0', horizon: '#f6d4e3', fog: '#eaf3fa', sat: 0.12, hue: 0, bright: [0.06, 1], contrast: 0.05 },
  summer: { sky: '#5fb2ec', horizon: '#ffe6a8', fog: '#fff4d6', sat: 0.22, hue: 0, bright: [0.04, 1], contrast: 0.12 },
  autumn: { sky: '#7a9fc4', horizon: '#f2b880', fog: '#f4e1c8', sat: 0.1, hue: -14, bright: [0.03, 0.97], contrast: 0.08 },
  winter: { sky: '#b9d3ea', horizon: '#f4f8fc', fog: '#eef4fa', sat: -0.45, hue: 6, bright: [0.16, 1], contrast: -0.05 }
};

// Real time of day overrides the season sky when the sun is low or down.
const PHASE_SKY = {
  golden: { sky: '#6aa6dc', horizon: '#ffd08a', fog: '#fbe3c0', bright: 1 },
  sunrise: { sky: '#5a7fbf', horizon: '#ffb27a', fog: '#f6c3a0', bright: 0.92 },
  sunset: { sky: '#4a6aae', horizon: '#ff8f5a', fog: '#f0a985', bright: 0.88 },
  dawn: { sky: '#2e4276', horizon: '#c98fa0', fog: '#6a6f96', bright: 0.7 },
  dusk: { sky: '#26386c', horizon: '#b9708a', fog: '#5a5c88', bright: 0.66 },
  night: { sky: '#081129', horizon: '#1b2a52', fog: '#141e3a', bright: 0.48 }
};
const GREY_SKY = { sky: '#9aa7b4', horizon: '#c9d0d8', fog: '#d6dce2' };

function buildStyle(season) {
  const look = SEASON_LOOK[season] || SEASON_LOOK.spring;
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      satellite: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© Esri, Maxar, Earthstar Geographics'
      },
      dem: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 14,
        encoding: 'terrarium',
        attribution: 'Terrain: Mapzen / AWS Open Data'
      },
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }
    },
    sky: {
      'sky-color': look.sky,
      'horizon-color': look.horizon,
      'fog-color': look.fog,
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.25,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0]
    },
    terrain: { source: 'dem', exaggeration: 1.5 },
    layers: [
      {
        id: 'satellite', type: 'raster', source: 'satellite',
        paint: {
          'raster-saturation': look.sat,
          'raster-hue-rotate': look.hue,
          'raster-brightness-min': look.bright[0],
          'raster-brightness-max': look.bright[1],
          'raster-contrast': look.contrast,
          'raster-fade-duration': 250
        }
      },
      {
        id: 'hillshade', type: 'hillshade', source: 'dem',
        paint: {
          'hillshade-exaggeration': 0.35,
          'hillshade-shadow-color': season === 'winter' ? '#5a6f88' : '#2d2416',
          'hillshade-highlight-color': season === 'winter' ? '#ffffff' : '#fff3d6',
          'hillshade-accent-color': '#3a3a3a'
        }
      },
      {
        id: 'buildings', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14,
        paint: {
          'fill-extrusion-color': season === 'winter' ? '#f1f5fa' : '#e9dcc4',
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.82
        }
      },
      {
        id: 'boundaries', type: 'line', source: 'omt', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': 'rgba(255,255,255,.75)', 'line-width': 1.4, 'line-dasharray': [2, 1.5] }
      },
      {
        id: 'place-labels', type: 'symbol', source: 'omt', 'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'country']]],
        layout: {
          'text-field': ['coalesce', ['get', `name:${state.lang === 'uz' ? 'uz' : state.lang}`], ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['match', ['get', 'class'], 'country', 15, 'city', 13, 11],
          'text-transform': ['match', ['get', 'class'], 'country', 'uppercase', 'none'],
          'text-letter-spacing': ['match', ['get', 'class'], 'country', 0.2, 0.02]
        },
        paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,.65)', 'text-halo-width': 1.4 }
      }
    ]
  };
}

// How close to fly: mountains/lakes need distance to read as 3D, monuments can come close.
function shotFor(place) {
  const nature = ['nature', 'beach'].includes(place.type);
  return {
    city: !nature,
    zoom: nature ? 12.6 : 16.9,
    pitch: nature ? 72 : 76, // cities: low, drone-like pass between the buildings
    orbitSpeed: nature ? 2.2 : 2.6 // degrees per second (slow = imagery stays sharp)
  };
}

export async function renderTour3d(view, params = {}) {
  const maplibregl = window.maplibregl;
  const [{ places }, { countries }, cfg] = await Promise.all([
    api.get('/api/places?limit=200'),
    api.get('/api/countries'),
    getConfig()
  ]);

  let country = params.country || 'all';
  let list = [];
  let idx = 0;
  let mode = 'orbit';
  let playing = false;
  let narrate = false;
  let speed = 1;
  let rafId = 0;
  let lastFrame = 0;
  let userHold = 0;
  let tourTimer = 0;
  let cesium = null;
  let season = effectiveSeason();

  const startPlace = places.find((p) => p.id === Number(params.place));
  if (startPlace) country = 'all';

  view.innerHTML = `
    <div class="tour-page">
      <div id="tourMap"></div>
      <div id="cesiumHost" hidden></div>
      <div class="tour-vignette"></div>
      <div class="tour-sky" id="tourSky"></div>
      <div class="tour-cloud" id="tourCloud"></div>
      <canvas class="tour-weather" id="tourWeather"></canvas>
      <div class="tour-flash" id="tourFlash"></div>
      <div class="tour-loading" id="tourLoading"><span class="spinner"></span> ${t('tour.loading')}</div>

      <aside class="tour-panel glass">
        <div class="tour-head">
          <span class="eyebrow">${icon('cube')} ${t('tour.title')}</span>
          <h1>${t('tour.subtitle')}</h1>
        </div>
        <div class="chips tour-countries">
          <button class="chip" data-country="all">${t('tour.allCountries')}</button>
          ${countries.map((c) => `<button class="chip" data-country="${c.code}">${c.flag} ${escapeHTML(L(c))}</button>`).join('')}
        </div>
        <ol class="tour-list" id="tourList"></ol>
      </aside>

      <article class="tour-card glass" id="tourCard"></article>

      <div class="tour-bar glass">
        <button class="icon-btn plain" data-tb="prev" title="${t('tour.prev')}">${icon('skipBack')}</button>
        <button class="tour-play" data-tb="play" title="${t('tour.play')}">${icon('play')}</button>
        <button class="icon-btn plain" data-tb="next" title="${t('tour.next')}">${icon('skipForward')}</button>
        <div class="seg tour-modes">
          <button data-mode="orbit" class="active">${icon('orbit')} ${t('tour.mode.orbit')}</button>
          <button data-mode="fly">${icon('plane')} ${t('tour.mode.fly')}</button>
          <button data-mode="tour">${icon('route')} ${t('tour.mode.tour')}</button>
        </div>
        <label class="tour-range" title="${t('tour.relief')}">${icon('mountain')}<input type="range" min="1" max="3" step="0.1" value="1.5" data-tb="relief" /></label>
        <label class="tour-range" title="${t('tour.speed')}">${icon('rotate')}<input type="range" min="0.3" max="3" step="0.1" value="1" data-tb="speed" /></label>
        <label class="switch" title="${t('tour.narrate')}"><input type="checkbox" data-tb="narrate" /><span></span>${icon('headphones')}</label>
        <button class="btn btn-sm ${cfg.cesium_token ? 'btn-soft' : 'btn-ghost'}" data-tb="photoreal" title="${cfg.cesium_token ? t('tour.photoreal') : t('tour.photorealOff')}">${icon('sparkles')} ${t('tour.photoreal')}</button>
      </div>
      <p class="tour-hint">${t('tour.dragHint')}</p>
    </div>`;

  if (!maplibregl) {
    view.querySelector('#tourMap').innerHTML = `<div class="empty"><div class="emoji">🗺️</div><p>MapLibre yuklanmadi</p></div>`;
    return;
  }

  const map = new maplibregl.Map({
    container: view.querySelector('#tourMap'),
    style: buildStyle(season),
    center: CA_CENTER,
    zoom: 3.6,
    pitch: 35,
    bearing: -10,
    maxPitch: 85,
    attributionControl: false,
    antialias: true,
    pixelRatio: Math.min(2.5, Math.max(1, window.devicePixelRatio || 1)),
    maxTileCacheSize: 1500,
    fadeDuration: 150
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

  const ro = new ResizeObserver(() => { try { map.resize(); } catch { /* removed */ } });
  ro.observe(view.querySelector('#tourMap'));

  const listEl = view.querySelector('#tourList');
  const cardEl = view.querySelector('#tourCard');
  const playBtn = view.querySelector('[data-tb="play"]');

  /* ---------------- list + card ---------------- */
  function buildList() {
    list = places.filter((p) => country === 'all' || p.country_code === country)
      .sort((a, b) => (a.country_code === b.country_code ? b.featured - a.featured || b.rating - a.rating : a.country_code.localeCompare(b.country_code)));
    view.querySelectorAll('[data-country]').forEach((b) => b.classList.toggle('active', b.dataset.country === country));
    listEl.innerHTML = list.map((p, i) => `
      <li data-i="${i}" class="${i === idx ? 'active' : ''}">
        <span class="tl-thumb">${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" loading="lazy" />` : (TYPE_EMOJI[p.type] || '📍')}</span>
        <div><strong>${escapeHTML(L(p))}</strong><small>${p.flag || ''} ${escapeHTML(p.city || '')} · ${escapeHTML(typeLabel(p.type))}</small></div>
        <span class="tl-num">${i + 1}</span>
      </li>`).join('');
    listEl.querySelectorAll('[data-i]').forEach((li) => { li.onclick = () => goTo(Number(li.dataset.i), { fly: true }); });
  }

  function renderCard(p) {
    cardEl.classList.remove('show');
    void cardEl.offsetWidth;
    cardEl.innerHTML = `
      ${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" />` : ''}
      <div class="tc-body">
        <span class="badge">${p.flag || ''} ${escapeHTML(p.city || '')} · ${t('tour.stop')} ${idx + 1}/${list.length}</span>
        <h2>${escapeHTML(L(p))}</h2>
        <p>${escapeHTML(Ldesc(p))}</p>
        <div class="tc-live" id="tcLive"><span class="tc-live-dot"></span> ${t('tour.live')}…</div>
        <div class="tc-meta"><span>${icon('mountain')} ${t('tour.altitude')}: <b id="tcAlt">—</b></span><span>★ ${Number(p.rating).toFixed(1)}</span></div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" data-tc="listen">${icon('headphones')} ${t('media.listen')}</button>
          <button class="btn btn-soft btn-sm" data-tc="video">${icon('film')} ${t('media.watch')}</button>
          <button class="btn btn-ghost btn-sm" data-tc="info">${icon('info')} ${t('map.details')}</button>
        </div>
      </div>`;
    cardEl.classList.add('show');
    cardEl.querySelector('[data-tc="listen"]').onclick = () => guidePlayer.load(p);
    cardEl.querySelector('[data-tc="video"]').onclick = () => openPlace(p.id, { tab: 'video' });
    cardEl.querySelector('[data-tc="info"]').onclick = () => openPlace(p.id);
    updateAltitude();
    updateLive();
  }

  async function updateAltitude() {
    const p = list[idx];
    const el = cardEl.querySelector('#tcAlt');
    if (!p || !el) return;
    const h = Number.isFinite(p.elevation) ? p.elevation : await elevationAt(p.lon, p.lat);
    if (list[idx] === p && Number.isFinite(h)) el.textContent = `${Math.round(h).toLocaleString()} m`;
  }

  /* ---------------- live sky: real sun + current weather ---------------- */
  const pageEl = view.querySelector('.tour-page');
  const flashEl = view.querySelector('#tourFlash');
  const weatherFx = createWeatherFX(view.querySelector('#tourWeather'), {
    onFlash: () => { flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); }
  });
  const weatherCache = new Map();
  let live = { phase: 'day', sun: null, weather: null, kind: 'clear' };
  // ?at=2026-06-21T15:00:00Z previews another moment (sun + clock); the default is the real current time.
  const simAt = params.at ? new Date(params.at) : null;
  const nowTime = () => (simAt && !Number.isNaN(simAt.valueOf()) ? simAt : new Date());

  async function getWeather(p) {
    const hit = weatherCache.get(p.id);
    if (hit && Date.now() - hit.at < 600_000) return hit.data;
    try {
      const data = await api.get(`/api/weather?lat=${p.lat}&lon=${p.lon}&lang=${state.lang}`);
      weatherCache.set(p.id, { at: Date.now(), data });
      return data;
    } catch { return null; }
  }

  async function updateLive() {
    const p = list[idx];
    if (!p) return;
    const sun = sunPosition(nowTime(), p.lat, p.lon);
    live.sun = sun;
    live.phase = skyPhase(sun);
    renderLive(p);
    applySky();
    const w = await getWeather(p);
    if (list[idx] !== p) return;
    live.weather = w?.current || null;
    const { kind, level } = weatherKind(live.weather?.code);
    live.kind = kind;
    weatherFx.set(kind, level);
    renderLive(p);
    applySky();
  }

  function renderLive(p) {
    pageEl.dataset.phase = live.phase;
    pageEl.dataset.weather = live.kind;
    document.body.classList.toggle('live-weather', ['rain', 'drizzle', 'snow', 'storm'].includes(live.kind));
    const el = cardEl.querySelector('#tcLive');
    if (!el) return;
    const w = live.weather;
    el.innerHTML = `<span class="tc-live-dot"></span>
      <span>${icon('clock')} ${localTime(p.timezone, nowTime())}</span>
      <span>${PHASE_EMOJI[live.phase]} ${t('tour.phase.' + live.phase)}</span>
      ${w ? `<span>${w.icon || ''} ${Math.round(w.temp)}° ${escapeHTML(w.text || '')}</span>` : ''}`;
    el.title = `${t('tour.sunAlt')}: ${live.sun.altitude.toFixed(0)}°`;
  }

  // Sky colours, light on the relief and imagery brightness follow the real moment.
  function applySky() {
    const look = SEASON_LOOK[season] || SEASON_LOOK.spring;
    const phaseSky = PHASE_SKY[live.phase];
    const grey = ['overcast', 'fog', 'rain', 'drizzle', 'snow', 'storm'].includes(live.kind);
    const sky = phaseSky || (grey ? GREY_SKY : look);
    const fogBlend = live.kind === 'fog' ? 0.6 : grey ? 0.3 : 0.22;
    try {
      map.setSky({ 'sky-color': sky.sky, 'horizon-color': sky.horizon, 'fog-color': sky.fog, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': fogBlend, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0] });
      map.setPaintProperty('satellite', 'raster-brightness-max', (phaseSky?.bright ?? 1) * (grey ? 0.9 : 1) * look.bright[1]);
      const sun = live.sun;
      if (sun && sun.altitude > -2) {
        // shadows on the mountains fall away from the real sun; low sun = longer, deeper shading
        map.setPaintProperty('hillshade', 'hillshade-illumination-anchor', 'map');
        map.setPaintProperty('hillshade', 'hillshade-illumination-direction', Math.round(sun.azimuth));
        map.setPaintProperty('hillshade', 'hillshade-exaggeration', sun.altitude < 15 ? 0.6 : sun.altitude < 35 ? 0.45 : 0.3);
      } else {
        map.setPaintProperty('hillshade', 'hillshade-exaggeration', 0.15);
      }
      map.setLight({ anchor: 'map', position: [1.5, sun ? sun.azimuth : 210, sun ? Math.max(10, 90 - Math.max(0, sun.altitude)) : 40], intensity: live.phase === 'night' ? 0.15 : 0.5 });
    } catch { /* style not ready */ }
    cesium?.setTime(nowTime());
  }

  const liveTimer = setInterval(updateLive, 60_000);

  /* ---------------- camera ---------------- */
  function goTo(i, { fly = true } = {}) {
    if (!list.length) return;
    idx = (i + list.length) % list.length;
    const p = list[idx];
    listEl.querySelectorAll('li').forEach((li) => li.classList.toggle('active', Number(li.dataset.i) === idx));
    listEl.querySelector('li.active')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    renderCard(p);
    history.replaceState(null, '', `#/tour3d?place=${p.id}`);
    const shot = shotFor(p);
    if (cesium) { cesium.flyTo(p, shot); }
    else if (fly) {
      map.flyTo({
        center: [p.lon, p.lat], zoom: shot.zoom, pitch: shot.pitch,
        bearing: (map.getBearing() + 70) % 360, duration: mode === 'fly' ? 9000 : 6000, curve: 1.6, essential: true
      });
    }
    if (narrate) guidePlayer.load(p);
    if (mode === 'tour' && playing) scheduleNext();
  }

  function scheduleNext() {
    clearTimeout(tourTimer);
    tourTimer = setTimeout(() => { if (playing && mode === 'tour') goTo(idx + 1); }, narrate ? 45000 : 18000);
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    if (!playing || cesium || map.isMoving() || now < userHold) return;
    const p = list[idx];
    if (!p) return;
    if (mode === 'orbit' || mode === 'tour') {
      map.setBearing(map.getBearing() + shotFor(p).orbitSpeed * speed * dt);
    } else if (mode === 'fly') {
      // slow forward drift + gentle turn = a drone flyover
      const b = (map.getBearing() * Math.PI) / 180;
      const c = map.getCenter();
      const step = 0.00045 * speed * dt * Math.pow(2, 14 - map.getZoom()) * 60;
      map.setCenter([c.lng + Math.sin(b) * step, c.lat + Math.cos(b) * step]);
      map.setBearing(map.getBearing() + 1.2 * speed * dt);
    }
  }

  function setPlaying(on) {
    playing = on;
    playBtn.innerHTML = icon(on ? 'pause' : 'play');
    playBtn.classList.toggle('on', on);
    if (on && mode === 'tour') scheduleNext();
    if (!on) clearTimeout(tourTimer);
    cesium?.setOrbit(on);
  }

  // user grabbing the map pauses the auto camera for a moment
  ['mousedown', 'touchstart', 'wheel'].forEach((ev) => map.getCanvas().addEventListener(ev, () => { userHold = performance.now() + 4000; }, { passive: true }));

  /* ---------------- season sync ---------------- */
  function applySeasonLook() {
    season = effectiveSeason();
    const look = SEASON_LOOK[season];
    try {
      map.setSky({ 'sky-color': look.sky, 'horizon-color': look.horizon, 'fog-color': look.fog, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.25, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 10, 1, 12, 0] });
      map.setPaintProperty('satellite', 'raster-saturation', look.sat);
      map.setPaintProperty('satellite', 'raster-hue-rotate', look.hue);
      map.setPaintProperty('satellite', 'raster-brightness-min', look.bright[0]);
      map.setPaintProperty('satellite', 'raster-contrast', look.contrast);
      map.setPaintProperty('hillshade', 'hillshade-highlight-color', season === 'winter' ? '#ffffff' : '#fff3d6');
      map.setPaintProperty('buildings', 'fill-extrusion-color', season === 'winter' ? '#f1f5fa' : '#e9dcc4');
    } catch { /* style not ready */ }
  }
  const onSeason = () => { applySeasonLook(); applySky(); };
  document.addEventListener('tm:season-applied', onSeason);

  /* ---------------- controls ---------------- */
  view.querySelectorAll('[data-country]').forEach((b) => {
    b.onclick = () => { country = b.dataset.country; idx = 0; buildList(); goTo(0); };
  });
  view.querySelector('[data-tb="prev"]').onclick = () => goTo(idx - 1);
  view.querySelector('[data-tb="next"]').onclick = () => goTo(idx + 1);
  playBtn.onclick = () => setPlaying(!playing);
  view.querySelectorAll('[data-mode]').forEach((b) => {
    b.onclick = () => {
      mode = b.dataset.mode;
      view.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('active', x === b));
      if (mode === 'fly') {
        const p = list[idx];
        if (p) map.flyTo({ center: [p.lon, p.lat], zoom: shotFor(p).zoom - 1.2, pitch: 78, duration: 2500 });
      }
      setPlaying(true);
    };
  });
  view.querySelector('[data-tb="relief"]').oninput = (e) => {
    try { map.setTerrain({ source: 'dem', exaggeration: Number(e.target.value) }); } catch { /* */ }
  };
  view.querySelector('[data-tb="speed"]').oninput = (e) => { speed = Number(e.target.value); };
  view.querySelector('[data-tb="narrate"]').onchange = (e) => {
    narrate = e.target.checked;
    if (narrate && list[idx]) guidePlayer.load(list[idx]);
    else if (!narrate) guidePlayer.pause();
    if (mode === 'tour' && playing) scheduleNext();
  };
  view.querySelector('[data-tb="photoreal"]').onclick = async (e) => {
    const btn = e.currentTarget;
    if (!cfg.cesium_token) { toast(t('tour.photorealOff'), 'error'); return; }
    if (btn.disabled) return;
    if (cesium) { cesium.destroy(); cesium = null; btn.classList.remove('active'); return; }
    btn.classList.add('active');
    btn.disabled = true;
    view.querySelector('#tourLoading')?.classList.remove('done');
    try {
      cesium = await startCesium(view.querySelector('#cesiumHost'), cfg.cesium_token, list[idx], shotFor(list[idx]));
      cesium.setOrbit(playing);
      cesium.setTime(nowTime());
    } catch (err) {
      console.warn(err);
      toast(t('tour.cesiumFail'), 'error');
      btn.classList.remove('active');
      cesium = null;
    } finally {
      btn.disabled = false;
      view.querySelector('#tourLoading')?.classList.add('done');
    }
  };

  /* ---------------- start ---------------- */
  map.on('load', () => {
    view.querySelector('#tourLoading')?.classList.add('done');
    buildList();
    const startIdx = startPlace ? list.findIndex((p) => p.id === startPlace.id) : 0;
    idx = Math.max(0, startIdx);
    setTimeout(() => { goTo(idx); setPlaying(true); }, 600);
  });
  map.on('moveend', updateAltitude);
  rafId = requestAnimationFrame(frame);

  window.__tmCleanup = () => {
    cancelAnimationFrame(rafId);
    clearTimeout(tourTimer);
    clearInterval(liveTimer);
    weatherFx.destroy();
    document.body.classList.remove('live-weather');
    ro.disconnect();
    document.removeEventListener('tm:season-applied', onSeason);
    cesium?.destroy();
    try { map.remove(); } catch { /* */ }
  };
}

/* ---------------------------------------------------------
   Optional: Google Photorealistic 3D Tiles via CesiumJS
--------------------------------------------------------- */
const CESIUM_VER = '1.124';
function loadCesium() {
  if (window.Cesium) return Promise.resolve(window.Cesium);
  return new Promise((resolve, reject) => {
    const base = `https://cesium.com/downloads/cesiumjs/releases/${CESIUM_VER}/Build/Cesium/`;
    window.CESIUM_BASE_URL = base;
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = base + 'Widgets/widgets.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = base + 'Cesium.js';
    s.onload = () => resolve(window.Cesium);
    s.onerror = () => reject(new Error('Cesium load failed'));
    document.head.appendChild(s);
  });
}

// Height above sea level, read from the AWS terrarium tile (z12 ≈ 30 m/pixel).
// (map.queryTerrainElevation is relative to the camera centre, so it can't be used here.)
const elevCache = new Map();
function elevationAt(lon, lat, z = 12) {
  const key = `${lon.toFixed(4)},${lat.toFixed(4)}`;
  if (elevCache.has(key)) return elevCache.get(key);
  const job = new Promise((resolve) => {
    const n = 2 ** z;
    const fx = ((lon + 180) / 360) * n;
    const rad = (lat * Math.PI) / 180;
    const fy = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
    const tx = Math.floor(fx), ty = Math.floor(fy);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const [r, g, b] = ctx.getImageData(Math.min(255, Math.floor((fx - tx) * 256)), Math.min(255, Math.floor((fy - ty) * 256)), 1, 1).data;
        resolve(r * 256 + g + b / 256 - 32768);
      } catch (err) { console.warn('[elev] decode', err.message); resolve(NaN); }
    };
    img.onerror = () => { console.warn('[elev] load failed', img.src); elevCache.delete(key); resolve(NaN); };
    // virtual-hosted URL: separate connection pool from the map's DEM tiles, so it isn't queued behind them
    img.src = `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${tx}/${ty}.png`;
  });
  elevCache.set(key, job);
  return job;
}

async function startCesium(host, token, place, shot) {
  const Cesium = await loadCesium();
  Cesium.Ion.defaultAccessToken = token;
  host.hidden = false;
  const viewer = new Cesium.Viewer(host, {
    timeline: false, animation: false, baseLayerPicker: false, geocoder: false, homeButton: false,
    sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false,
    selectionIndicator: false, globe: false, skyAtmosphere: new Cesium.SkyAtmosphere(),
    requestRenderMode: false,
    // Render at the screen's real pixel density (Cesium defaults to CSS pixels = blurry on HiDPI)
    useBrowserRecommendedResolution: false,
    msaaSamples: 4
  });
  // full device density, capped at 2x so 3x phones stay smooth
  const dpr = window.devicePixelRatio || 1;
  if (dpr > 2) viewer.resolutionScale = 2 / dpr;
  viewer.scene.skyAtmosphere.show = true;
  // Real sun: the clock runs at the actual current time, so light and shadows match the moment.
  viewer.clock.currentTime = Cesium.JulianDate.now();
  viewer.clock.multiplier = 1;
  viewer.clock.shouldAnimate = true;
  viewer.scene.light = new Cesium.SunLight();
  viewer.shadows = true;
  viewer.shadowMap.softShadows = true;
  viewer.shadowMap.darkness = 0.45;
  viewer.shadowMap.maximumDistance = 5000;
  const tileset = await Cesium.createGooglePhotorealistic3DTileset(undefined, {
    shadows: Cesium.ShadowMode.ENABLED,
    maximumScreenSpaceError: 6,        // default 16: ask for much finer tiles
    cullRequestsWhileMoving: false,    // keep refining while the camera orbits
    foveatedScreenSpaceError: false,   // no lower detail at the screen edges
    cacheBytes: 768 * 1024 * 1024,     // keep loaded detail instead of re-fetching
    maximumCacheOverflowBytes: 512 * 1024 * 1024
  });
  viewer.scene.primitives.add(tileset);

  // Ground height (ellipsoidal) so the camera orbits the real surface, not sea level.
  let terrain = null;
  const heights = new Map();
  async function groundHeight(p) {
    if (heights.has(p.id)) return heights.get(p.id);
    let h = 0;
    try {
      terrain ||= await Cesium.createWorldTerrainAsync();
      const [c] = await Cesium.sampleTerrainMostDetailed(terrain, [Cesium.Cartographic.fromDegrees(p.lon, p.lat)]);
      h = Number.isFinite(c?.height) ? c.height : (p.elevation || 0);
    } catch { h = p.elevation || 0; }
    heights.set(p.id, h);
    return h;
  }

  let heading = 0;
  let orbit = true;
  let flying = false;
  let target = place;
  let center = null;
  // Cities: a low drone pass that slowly rises and dips; nature: a wide, high orbit.
  const range = (s) => (s?.city ? 420 : 5200);
  const basePitch = (s) => Cesium.Math.toRadians(s?.city ? -17 : -26);
  let t0 = performance.now();
  const look = () => {
    if (!center) return;
    const k = (performance.now() - t0) / 1000;
    const breathe = shot?.city ? Math.sin(k / 9) : Math.sin(k / 14) * 0.5;
    const r = range(shot) * (1 + 0.08 * breathe);
    const pt = basePitch(shot) + Cesium.Math.toRadians(-2.5 * breathe);
    viewer.camera.lookAt(center, new Cesium.HeadingPitchRange(Cesium.Math.toRadians(heading), pt, r));
  };
  const onTick = () => {
    // slow enough for the tiles to sharpen while orbiting
    if (orbit && !flying && center) { heading = (heading + (shot?.city ? 0.04 : 0.03)) % 360; look(); }
  };
  viewer.clock.onTick.addEventListener(onTick);

  async function goTo(p, s, animate) {
    target = p; shot = s;
    const h = await groundHeight(p);
    if (target !== p) return;
    center = Cesium.Cartesian3.fromDegrees(p.lon, p.lat, h + (s?.city ? 15 : 60));
    heading = 0;
    t0 = performance.now();
    if (!animate) { look(); return; }
    flying = true;
    viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(center, 1), {
      offset: new Cesium.HeadingPitchRange(0, basePitch(s), range(s)),
      duration: 4.5,
      complete: () => { if (target === p) { flying = false; look(); } },
      cancel: () => { if (target === p) flying = false; }
    });
  }
  await goTo(place, shot, false);

  return {
    flyTo(p, s) { goTo(p, s, true); },
    setOrbit(on) { orbit = on; },
    setTime(date) { viewer.clock.currentTime = Cesium.JulianDate.fromDate(date); },
    destroy() {
      viewer.clock.onTick.removeEventListener(onTick);
      viewer.destroy();
      host.hidden = true;
      host.innerHTML = '';
    }
  };
}
