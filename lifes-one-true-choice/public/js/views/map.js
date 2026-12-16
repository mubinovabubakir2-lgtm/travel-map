// =========================================================
//  Life’s One True Choice — interactive map view
// =========================================================

import {
  api, state, t, icon, escapeHTML, L, typeLabel, TYPE_EMOJI, openModal,
  getPosition, toast, debounce, fmtNum, CAT_EMOJI
} from '../core.js';
import { isFavorite, openPlace } from '../components.js';
import { guidePlayer } from '../media.js';

const OFM = 'https://tiles.openfreemap.org/styles/';
const STYLES = {
  day: OFM + 'positron',
  night: OFM + 'dark',
  satellite: {
    version: 8,
    sources: {
      sat: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© Esri, Maxar, Earthstar Geographics'
      }
    },
    layers: [{ id: 'satellite', type: 'raster', source: 'sat' }],
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'
  }
};

const TYPE_COLORS = {
  ancient: '#b5651d', landmark: '#0e7c74', museum: '#7c5cbf', nature: '#2f855a',
  beach: '#0e8fa8', religious: '#9a5b13', city: '#355c7d', shop: '#b23a6b'
};

export async function renderMap(view, params = {}) {
  const maplibregl = window.maplibregl;
  view.innerHTML = `
    <div class="map-page">
      <div id="map"></div>
      <div class="map-panel">
        <div class="map-search">
          ${icon('search')}
          <input id="mapSearch" type="search" placeholder="${t('map.search')}" autocomplete="off" />
        </div>
        <button class="map-filter-toggle" id="mapFilterToggle" aria-expanded="false">
          ${icon('filter')}<span>${t('map.filters')}</span><b id="mapFilterCount" hidden></b>
        </button>
        <div class="map-filters" id="mapFilters"></div>
        <div class="map-list">
          <div class="map-list-head">
            <strong>${escapeHTML(params.country ? t('nav.map') : t('map.results'))}</strong>
            <span id="mapCount">—</span>
          </div>
          <div class="map-list-body" id="mapList"></div>
        </div>
      </div>
      <div class="map-tools">
        <button class="icon-btn" id="mapLocate" title="${t('map.locate')}">${icon('locate')}</button>
        <button class="icon-btn" id="map3d" title="${t('map.3d')}">${icon('layers')}</button>
        <div class="map-mode-group">
          <button data-mode="day" class="active" title="${t('map.day')}">☀️</button>
          <button data-mode="night" title="${t('map.night')}">🌙</button>
          <button data-mode="satellite" title="${t('map.satellite')}">🛰️</button>
        </div>
      </div>
    </div>`;

  if (!maplibregl) {
    view.querySelector('.map-page').innerHTML = `
      <div class="empty" style="height:100%">
        <div class="emoji">🗺️</div>
        <h3>${t('common.error')}</h3>
        <p>MapLibre yuklanmadi. Internet aloqasini tekshiring.</p>
        <button class="btn btn-primary btn-sm" onclick="location.reload()">${t('common.retry')}</button>
      </div>`;
    return;
  }

  const mapEl = view.querySelector('#map');
  const map = new maplibregl.Map({
    container: mapEl,
    style: STYLES.day,
    center: [66.5, 41.6],
    zoom: 4.1,
    minZoom: 3,
    maxBounds: [[38, 28], [98, 58]],
    pitch: 0,
    bearing: 0,
    maxPitch: 70,
    attributionControl: false,
    antialias: true
  });

  // MapLibre only tracks window resizes; the app shell and mobile keyboard can
  // change the canvas container without a window resize event.
  const resize = () => { try { map.resize(); } catch { /* map removed */ } };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(mapEl);
  requestAnimationFrame(resize);
  setTimeout(resize, 120);

  window.__tmCleanup = () => {
    ro?.disconnect();
    try { map.remove(); } catch { /* ignore */ }
  };

  map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');

  let places = [];
  let filtered = [];
  let markers = [];
  let activeId = null;
  let mode = 'day';
  let buildings = false;
  let activeType = 'all';
  let only24 = false;
  let onlyFree = false;
  let query = '';
  let countryCode = params.country || null;

  const markerByPlace = new Map();

  const filtersEl = view.querySelector('#mapFilters');
  const listEl = view.querySelector('#mapList');
  const countEl = view.querySelector('#mapCount');
  const filterToggle = view.querySelector('#mapFilterToggle');
  const filterCountEl = view.querySelector('#mapFilterCount');

  filtersEl.innerHTML = `
    <div class="chips" style="gap:5px">
      <button class="chip ${activeType === 'all' ? 'active' : ''}" data-type="all">${t('common.all')}</button>
      ${['ancient', 'landmark', 'museum', 'nature', 'beach', 'religious'].map((type) => `
        <button class="chip ${activeType === type ? 'active' : ''}" data-type="${type}">${TYPE_EMOJI[type]} ${typeLabel(type)}</button>`).join('')}
    </div>
    <div class="row" style="gap:6px">
      <button class="chip ${only24 ? 'active' : ''}" data-toggle="24">${t('common.open24')}</button>
      <button class="chip ${onlyFree ? 'active' : ''}" data-toggle="free">${t('common.free')}</button>
      ${countryCode ? `<button class="chip active" data-clear-country>${escapeHTML(countryCode)} ✕</button>` : ''}
    </div>`;

  function syncFilterToggle() {
    const count = (activeType !== 'all' ? 1 : 0) + (only24 ? 1 : 0) + (onlyFree ? 1 : 0) + (countryCode ? 1 : 0);
    filterCountEl.textContent = String(count);
    filterCountEl.hidden = count === 0;
  }
  syncFilterToggle();
  filterToggle.addEventListener('click', () => {
    const open = filtersEl.classList.toggle('open');
    filterToggle.setAttribute('aria-expanded', String(open));
  });

  function add3D() {
    if (mode === 'satellite' || !buildings) return;
    if (map.getLayer('tm-3d-buildings')) return;
    if (!map.getSource('openmaptiles')) return;
    try {
      map.addLayer({
        id: 'tm-3d-buildings',
        source: 'openmaptiles',
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 13,
        paint: {
          'fill-extrusion-color': [
            'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8],
            0, '#dbe7ea', 40, '#a9c0c9', 120, '#7a9aa8', 240, '#527a8c'
          ],
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.9
        }
      });
    } catch (err) { console.warn('3D layer', err); }
  }

  function setMode(next) {
    mode = next;
    view.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === next));
    map.setStyle(STYLES[next], { diff: false });
    map.once('style.load', () => {
      add3D();
      if (next === 'satellite') map.setPitch(0);
    });
    if (next === 'night') {
      document.documentElement.style.setProperty('--map-dim', '1');
    }
  }

  async function loadPlaces() {
    const res = await api.get('/api/places?limit=200');
    places = res.places;
    applyFilters(false);
    if (countryCode) {
      const match = places.find((p) => p.country_code === countryCode);
      if (match) map.flyTo({ center: [match.lon, match.lat], zoom: 6.2, duration: 1200 });
    }
  }

  function applyFilters(fit = true) {
    filtered = places.filter((p) => {
      if (activeType !== 'all' && p.type !== activeType) return false;
      if (only24 && !p.open_24_7) return false;
      if (onlyFree && !p.free_entry) return false;
      if (countryCode && p.country_code !== countryCode) return false;
      if (query) {
        const hay = `${p.name} ${p.name_en || ''} ${p.city || ''} ${p.country_uz || ''}`.toLowerCase();
        if (!hay.includes(query.toLowerCase())) return false;
      }
      return true;
    });
    renderMarkers(fit);
    renderList();
  }

  function renderMarkers(fit = true) {
    markers.forEach((m) => m.remove());
    markers = [];
    markerByPlace.clear();

    filtered.forEach((place) => {
      const el = document.createElement('button');
      el.className = 'marker';
      el.style.setProperty('--marker-color', TYPE_COLORS[place.type] || '#0e7c74');
      el.style.background = TYPE_COLORS[place.type] || '#0e7c74';
      el.innerHTML = `<span>${TYPE_EMOJI[place.type] || '📍'}</span>`;
      el.setAttribute('aria-label', L(place));
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        selectPlace(place, { fly: true, openPopup: true });
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([place.lon, place.lat])
        .addTo(map);
      markers.push(marker);
      markerByPlace.set(place.id, { marker, el });
    });

    if (fit && filtered.length) {
      const bounds = new maplibregl.LngLatBounds();
      filtered.forEach((p) => bounds.extend([p.lon, p.lat]));
      map.fitBounds(bounds, { padding: panelPadding(30), maxZoom: 5.4, duration: 900 });
    }
  }

  function renderList() {
    countEl.textContent = `${filtered.length} ${t('map.found')}`;
    listEl.innerHTML = filtered.length ? filtered.map((p) => `
      <div class="map-item ${p.id === activeId ? 'active' : ''}" data-pid="${p.id}">
        <div class="map-thumb" style="--hue:${p.hue || 168}">${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" loading="lazy" onerror="this.remove()" />` : (TYPE_EMOJI[p.type] || '📍')}</div>
        <div class="map-item-body">
          <strong>${escapeHTML(L(p))}</strong>
          <small>${escapeHTML(p.city || '')} · ${escapeHTML(typeLabel(p.type))}</small>
          <small>★ ${Number(p.rating).toFixed(1)} · ${fmtNum(p.reviews_count)} ${t('common.reviews')}</small>
        </div>
      </div>`).join('') : `<div class="empty" style="padding:26px 12px"><div class="emoji">🔍</div><p>${t('map.noResults')}</p></div>`;

    listEl.querySelectorAll('[data-pid]').forEach((row) => {
      row.addEventListener('click', () => {
        const place = places.find((p) => p.id === Number(row.dataset.pid));
        if (place) selectPlace(place, { fly: true, openPopup: true });
      });
    });
  }

  function panelPadding(extra = 24) {
    return window.innerWidth > 960
      ? { left: 380 + extra, top: 40, right: 74, bottom: 40 }
      : 70;
  }

  function selectPlace(place, { fly = false, openPopup = false } = {}) {
    activeId = place.id;
    listEl.querySelectorAll('.map-item').forEach((row) => row.classList.toggle('active', Number(row.dataset.pid) === place.id));
    markerByPlace.forEach(({ el }, id) => el.classList.toggle('active', id === place.id));
    if (fly) map.flyTo({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), 10), duration: 1100, essential: true, padding: panelPadding() });
    if (openPopup) showPopup(place);
  }

  function showPopup(place) {
    const color = TYPE_COLORS[place.type] || '#0e7c74';
    const html = `
      <div class="map-popup">
        <div class="cover" style="--hue:${place.hue || 168}">
          ${place.image_url ? `<img class="cover-img" src="${escapeHTML(place.image_url)}" alt="${escapeHTML(L(place))}" loading="lazy" onerror="this.remove()" />` : ''}
          <span class="cover-emoji">${TYPE_EMOJI[place.type] || '📍'}</span>
        </div>
        <div class="map-popup-body">
          <div class="row" style="gap:5px"><span class="badge primary">${escapeHTML(typeLabel(place.type))}</span><span class="badge">★ ${Number(place.rating).toFixed(1)}</span></div>
          <h4>${escapeHTML(L(place))}</h4>
          <p>${escapeHTML(place.city || '')}${place.country_uz ? ' · ' + escapeHTML(L({ name: place.country_uz, name_en: place.country_en, name_ru: place.country_ru })) : ''}</p>
          <div class="popup-actions">
            <button class="btn btn-primary btn-sm" data-pop="audio" data-pid="${place.id}">🎧 ${t('media.listen')}</button>
            <button class="btn btn-soft btn-sm" data-pop="video" data-pid="${place.id}">🎬 ${t('media.watch')}</button>
            <a class="btn btn-soft btn-sm" href="#/tour3d?place=${place.id}">🧊 3D</a>
          </div>
          <button class="btn btn-ghost btn-block btn-sm" data-open-place="${place.id}">${t('map.details')}</button>
        </div>
      </div>`;
    const popup = new maplibregl.Popup({ offset: 26, closeButton: true, maxWidth: '280px' })
      .setLngLat([place.lon, place.lat])
      .setHTML(html)
      .addTo(map);
    popup.getElement().querySelectorAll('[data-pop]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.pop === 'audio') guidePlayer.load(place);
      else openPlace(place.id, { tab: 'video' });
    }));
  }

  map.on('load', () => {
    resize();
    add3D();
    loadPlaces().catch(() => toast(t('common.error'), 'error'));
  });

  // controls
  filtersEl.addEventListener('click', (e) => {
    const typeBtn = e.target.closest('[data-type]');
    if (typeBtn) {
      activeType = typeBtn.dataset.type;
      filtersEl.querySelectorAll('[data-type]').forEach((b) => b.classList.toggle('active', b.dataset.type === activeType));
      syncFilterToggle();
      applyFilters();
      return;
    }
    const toggle = e.target.closest('[data-toggle]');
    if (toggle) {
      if (toggle.dataset.toggle === '24') only24 = !only24;
      if (toggle.dataset.toggle === 'free') onlyFree = !onlyFree;
      toggle.classList.toggle('active');
      syncFilterToggle();
      applyFilters();
      return;
    }
    if (e.target.closest('[data-clear-country]')) {
      countryCode = null;
      filtersEl.querySelector('[data-clear-country]')?.remove();
      syncFilterToggle();
      applyFilters();
    }
  });

  view.querySelector('#mapSearch').addEventListener('input', debounce((e) => {
    query = e.target.value.trim();
    applyFilters();
  }, 200));

  view.querySelectorAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));

  view.querySelector('#map3d').addEventListener('click', () => {
    buildings = !buildings;
    view.querySelector('#map3d').classList.toggle('active', buildings);
    if (buildings) {
      add3D();
      map.easeTo({ pitch: 55, bearing: -18, duration: 900 });
      if (map.getZoom() < 13) {
        map.easeTo({ zoom: 14.4, duration: 1400 });
        toast(t('map.zoomHint'));
      }
    } else {
      if (map.getLayer('tm-3d-buildings')) map.removeLayer('tm-3d-buildings');
      map.easeTo({ pitch: 0, bearing: 0, duration: 700 });
    }
  });

  view.querySelector('#mapLocate').addEventListener('click', async () => {
    try {
      const pos = await getPosition();
      state.geo = pos;
      map.flyTo({ center: [pos.lon, pos.lat], zoom: 12.5, duration: 1400 });
      new maplibregl.Marker({ color: 'var(--primary)' }).setLngLat([pos.lon, pos.lat]).addTo(map);
      toast(t('toast.locationReady'), 'ok');
    } catch {
      toast(t('toast.geoDenied'), 'error');
    }
  });

  // close mobile sidebar irrelevant
  document.getElementById('scrim')?.classList.remove('open');
}
