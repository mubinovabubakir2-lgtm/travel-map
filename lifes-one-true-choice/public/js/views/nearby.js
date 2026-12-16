// =========================================================
//  Life’s One True Choice — Nearby services view
// =========================================================

import {
  api, state, t, icon, escapeHTML, getPosition, toast, debounce,
  CAT_EMOJI, CATEGORY_LIST, catLabel, store, fmtNum
} from '../core.js';
import { serviceCardHTML, emptyState } from '../components.js';

const DEFAULT_RADIUS = 8;

export async function renderNearby(view) {
  view.innerHTML = `<div class="view-enter" id="nearbyRoot"><div class="skeleton" style="height:120px;border-radius:22px;margin-bottom:16px"></div></div>`;
  const root = view.querySelector('#nearbyRoot');

  let cities = state.cities;
  if (!cities || !cities.length) {
    try {
      const res = await api.get('/api/cities');
      cities = res.cities;
      state.cities = cities;
    } catch {
      cities = [];
    }
  }

  const savedCity = store.get('tm_city');
  const initialCity = cities.find((c) => c.city === savedCity)
    || cities.find((c) => /toshkent|tashkent/i.test(c.city))
    || cities[0] || null;

  let activeCity = initialCity;
  let category = 'all';
  let radius = Number(store.get('tm_nearby_radius')) || DEFAULT_RADIUS;
  let usingGps = false;
  let center = activeCity ? { lat: activeCity.lat, lon: activeCity.lon } : null;
  let services = [];
  let seq = 0;

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">${t('nearby.eyebrow')}</span>
        <h1>${t('nearby.title')}</h1>
        <p>${t('nearby.subtitle')}</p>
      </div>
      <div class="row" style="gap:8px">
        <select class="select" id="nearbyCity" style="width:190px" aria-label="${t('weather.chooseCity')}">
          ${cities.map((c) => `<option value="${escapeHTML(c.city)}" ${c.city === activeCity?.city ? 'selected' : ''}>${escapeHTML(c.city)} · ${escapeHTML(c.country?.flag || '')}</option>`).join('')}
        </select>
        <button class="btn btn-primary" id="nearbyGps">${icon('locate')} ${t('nearby.locate')}</button>
      </div>
    </div>

    <div class="card" style="padding:15px">
      <div class="cat-grid" id="nearbyCats"></div>
      <div class="row" style="justify-content:space-between;margin-top:14px;gap:12px">
        <div class="near-radius">
          ${icon('ruler')}
          <input type="range" id="nearbyRadius" min="1" max="30" value="${radius}" />
          <strong style="font-size:12px;white-space:nowrap"><span id="radiusValue">${radius}</span> ${t('common.km')}</strong>
        </div>
        <span class="small muted row" style="gap:6px" id="nearbyCenter">${icon('mapPin')} ${t('nearby.usingCity')}</span>
      </div>
    </div>

    <div class="section-title">
      <h2>${t('nearby.title')}</h2>
      <span class="small muted" id="nearbyCount"></span>
    </div>
    <div id="nearbyResults" class="grid g3"></div>`;

  const catsEl = root.querySelector('#nearbyCats');
  const resultsEl = root.querySelector('#nearbyResults');
  const countEl = root.querySelector('#nearbyCount');
  const centerEl = root.querySelector('#nearbyCenter');
  const cityEl = root.querySelector('#nearbyCity');
  const radiusEl = root.querySelector('#nearbyRadius');

  function paintCats() {
    const list = [{ key: 'all', emoji: '🌐', label: t('common.all') }, ...CATEGORY_LIST.map((key) => ({
      key, emoji: CAT_EMOJI[key], label: catLabel(key)
    }))];
    catsEl.innerHTML = list.map((c) => `
      <button class="cat-tile ${category === c.key ? 'active' : ''}" data-cat="${c.key}">
        <span class="emoji">${c.emoji}</span>
        <span>${escapeHTML(c.label)}</span>
      </button>`).join('');
  }

  function paintCenter() {
    if (usingGps) {
      centerEl.innerHTML = `${icon('locate')} ${t('nearby.usingGps')}`;
      centerEl.classList.add('muted');
    } else {
      centerEl.innerHTML = `${icon('mapPin')} ${escapeHTML(activeCity?.city || '')} · ${t('nearby.usingCity')}`;
    }
  }

  async function load() {
    if (!center) {
      resultsEl.innerHTML = emptyState('🗺️', t('nearby.empty'));
      countEl.textContent = '';
      return;
    }
    const my = ++seq;
    resultsEl.innerHTML = `<div class="skeleton sk-card"></div><div class="skeleton sk-card"></div><div class="skeleton sk-card"></div>`;
    countEl.textContent = '…';
    try {
      const res = await api.get(`/api/nearby?lat=${center.lat}&lon=${center.lon}&radius=${radius}&category=${category}&limit=60`);
      if (my !== seq) return;
      services = res.services;
      countEl.textContent = `${fmtNum(services.length)} ${t('nearby.found')}`;
      if (!services.length) {
        resultsEl.innerHTML = `<div style="grid-column:1/-1">${emptyState('🧭', t('nearby.empty'), '',
          `<button class="btn btn-soft btn-sm" id="nearbyExpand">${t('nearby.radius')} +10 ${t('common.km')}</button>`)}</div>`;
        resultsEl.querySelector('#nearbyExpand')?.addEventListener('click', () => {
          radius = Math.min(30, radius + 10);
          radiusEl.value = radius;
          root.querySelector('#radiusValue').textContent = radius;
          load();
        });
        return;
      }
      resultsEl.innerHTML = services.map((s) => serviceCardHTML(s, { distance: Number(s.distance_km).toFixed(1) })).join('');
    } catch (err) {
      if (my !== seq) return;
      countEl.textContent = '';
      resultsEl.innerHTML = `<div style="grid-column:1/-1">${emptyState('📡', t('common.error'), err.message)}</div>`;
    }
  }

  paintCats();
  paintCenter();
  await load();

  catsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    category = btn.dataset.cat;
    paintCats();
    load();
  });

  radiusEl.addEventListener('input', () => {
    root.querySelector('#radiusValue').textContent = radiusEl.value;
  });
  radiusEl.addEventListener('change', debounce(() => {
    radius = Number(radiusEl.value) || DEFAULT_RADIUS;
    store.set('tm_nearby_radius', String(radius));
    load();
  }, 220));

  cityEl.addEventListener('change', () => {
    activeCity = cities.find((c) => c.city === cityEl.value) || activeCity;
    usingGps = false;
    center = activeCity ? { lat: activeCity.lat, lon: activeCity.lon } : null;
    store.set('tm_city', activeCity?.city || '');
    paintCenter();
    load();
  });

  root.querySelector('#nearbyGps').addEventListener('click', async () => {
    const btn = root.querySelector('#nearbyGps');
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${t('safety.locating')}`;
    try {
      center = await getPosition();
      usingGps = true;
      paintCenter();
      toast(t('toast.locationReady'), 'ok');
      await load();
    } catch {
      toast(t('toast.geoDenied'), 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${icon('locate')} ${t('nearby.locate')}`;
    }
  });
}
