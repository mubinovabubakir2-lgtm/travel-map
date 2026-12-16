// =========================================================
//  Life’s One True Choice — My Travel (trip planner)
// =========================================================

import {
  api, state, t, icon, escapeHTML, toast, openModal, confirmDialog,
  dateFmt, shortDate, fmtNum, L, debounce, shareOrCopy, store
} from '../core.js';
import { emptyState, openAuthModal } from '../components.js';

const DAY = 86_400_000;
const CHECK_KEYS = ['passport', 'visa', 'tickets', 'insurance', 'money', 'charger', 'meds', 'adapter', 'copies'];

function parseDate(value) {
  if (!value) return null;
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function tripDayCount(trip) {
  let days = Math.max(1, ...(trip.items || []).map((i) => Number(i.day) || 1));
  const start = parseDate(trip.start_date);
  const end = parseDate(trip.end_date);
  if (start && end && end >= start) days = Math.max(days, Math.round((end - start) / DAY) + 1);
  return Math.min(30, days);
}

function checkKey(tripId) {
  return `tm_check_${state.user?.id || 'guest'}_${tripId}`;
}
function loadChecklist(tripId) {
  try {
    const raw = JSON.parse(localStorage.getItem(checkKey(tripId)) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}
function saveChecklist(tripId, set) {
  try { localStorage.setItem(checkKey(tripId), JSON.stringify([...set])); } catch { /* ignore */ }
}

export async function renderTravel(view) {
  if (!state.user) {
    view.innerHTML = `
      <div class="view-enter">
        <div class="page-head">
          <div>
            <span class="eyebrow">${t('travel.eyebrow')}</span>
            <h1>${t('travel.title')}</h1>
            <p>${t('travel.subtitle')}</p>
          </div>
        </div>
        <div class="card auth-card">
          <div class="center">
            <div style="font-size:44px">🎒</div>
            <h2 style="font-size:21px;font-weight:800;margin-top:8px">${t('profile.guestDesc')}</h2>
            <p class="small muted" style="margin-top:6px">${t('travel.emptyDesc')}</p>
          </div>
          <div class="stack mt-3">
            ${[['🗺️', 'travel.new'], ['📅', 'travel.dayN'], ['✅', 'travel.checklist']].map(([emoji]) => '').join('')}
            <div class="row" style="gap:10px;padding:11px;background:var(--surface-2);border-radius:11px"><span>🗓️</span><span class="small">${t('travel.dayN', { n: 1 })} · ${t('travel.addPlace')}</span></div>
            <div class="row" style="gap:10px;padding:11px;background:var(--surface-2);border-radius:11px"><span>✅</span><span class="small">${t('travel.checklist')}</span></div>
            <div class="row" style="gap:10px;padding:11px;background:var(--surface-2);border-radius:11px"><span>💬</span><span class="small">${t('travel.share')}</span></div>
          </div>
          <div class="row mt-3" style="gap:8px">
            <button class="btn btn-primary btn-block" data-login>${t('profile.login')}</button>
            <button class="btn btn-ghost btn-block" data-register>${t('profile.register')}</button>
          </div>
        </div>
      </div>`;
    view.querySelector('[data-login]').onclick = () => openAuthModal('login');
    view.querySelector('[data-register]').onclick = () => openAuthModal('register');
    return;
  }

  view.innerHTML = `<div class="view-enter"><div class="skeleton" style="height:110px;border-radius:22px;margin-bottom:14px"></div><div class="skeleton" style="height:300px;border-radius:22px"></div></div>`;

  let trips = [];
  let places = [];
  try {
    const [tripRes, placeRes] = await Promise.all([
      api.get('/api/trips'),
      api.get('/api/places?limit=200')
    ]);
    trips = tripRes.trips;
    places = placeRes.places;
  } catch (err) {
    view.innerHTML = `<div class="view-enter">${emptyState('🧳', t('common.error'), err.message,
      `<button class="btn btn-primary btn-sm" onclick="location.reload()">${t('common.retry')}</button>`)}</div>`;
    return;
  }

  const placesById = new Map(places.map((p) => [p.id, p]));
  const totalItems = trips.reduce((sum, trip) => sum + trip.items.length, 0);
  const totalDays = trips.reduce((sum, trip) => sum + tripDayCount(trip), 0);

  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('travel.eyebrow')}</span>
          <h1>${t('travel.title')}</h1>
          <p>${t('travel.subtitle')}</p>
        </div>
        <button class="btn btn-primary" id="tripNew">${icon('plus')} ${t('travel.new')}</button>
      </div>

      <div class="stat-grid mb-3">
        <div class="stat"><span>${t('profile.stat.trips')}</span><strong>${fmtNum(trips.length)}</strong><small>${t('travel.eyebrow')}</small></div>
        <div class="stat"><span>${t('travel.stat.places')}</span><strong>${fmtNum(totalItems)}</strong><small>${t('travel.stat.placesSub')}</small></div>
        <div class="stat"><span>${t('travel.stat.days')}</span><strong>${fmtNum(totalDays)}</strong><small>${t('travel.stat.daysSub')}</small></div>
        <div class="stat"><span>${t('profile.stat.favorites')}</span><strong>${fmtNum(state.favorites.size)}</strong><small>${t('profile.favorites')}</small></div>
      </div>

      <div id="tripList" class="stack"></div>
    </div>`;

  const listEl = view.querySelector('#tripList');

  view.querySelector('#tripNew').onclick = createTrip;

  if (!trips.length) {
    listEl.innerHTML = emptyState('🧳', t('travel.empty'), t('travel.emptyDesc'),
      `<button class="btn btn-primary btn-sm" data-create-trip>${icon('plus')} ${t('travel.new')}</button>`);
    listEl.querySelector('[data-create-trip]').onclick = createTrip;
  } else {
    listEl.innerHTML = trips.map((trip) => tripCard(trip)).join('');
    bindTrips();
  }

  async function reload() {
    await renderTravel(view);
  }

  function tripCard(trip) {
    const days = tripDayCount(trip);
    const checks = loadChecklist(trip.id);
    const city = [trip.city, trip.country].filter(Boolean).join(', ');
    const dateLine = trip.start_date
      ? `${shortDate(trip.start_date)}${trip.end_date ? ' — ' + shortDate(trip.end_date) : ''}`
      : t('travel.dates');

    const dayBlocks = Array.from({ length: days }, (_, index) => {
      const day = index + 1;
      const items = trip.items.filter((item) => Number(item.day) === day);
      return `
        <div class="day-block">
          <div class="day-head">
            ${icon('calendar')} ${t('travel.dayN', { n: day })}
            <span class="badge">${items.length} ${t('common.items')}</span>
            <button class="icon-btn plain" data-add-place="${trip.id}" data-day="${day}" title="${t('travel.addPlace')}" style="width:26px;height:26px">${icon('plus')}</button>
          </div>
          <div class="timeline">
            ${items.length ? items.map((item) => tripItem(item)).join('') : `<div class="tl-item" style="color:var(--muted)"><span class="tl-dot" style="background:var(--border-strong);box-shadow:none"></span><div><small>${t('travel.noItems')}</small></div></div>`}
          </div>
        </div>`;
    }).join('');

    return `
      <article class="card trip-card" data-trip-card="${trip.id}">
        <div class="trip-head">
          <div class="trip-icon">🧭</div>
          <div>
            <h3>${escapeHTML(trip.title)}</h3>
            <small>${city ? escapeHTML(city) : t('common.optional')}</small>
            <div class="trip-meta" style="margin-top:6px">
              <span class="badge">${escapeHTML(dateLine)}</span>
              <span class="badge">${t('travel.dayCount', { n: days })}</span>
              <span class="badge primary">${trip.items.length} ${t('common.items')}</span>
            </div>
          </div>
          <div class="row" style="gap:4px;margin-left:auto">
            <button class="icon-btn plain" data-share-trip="${trip.id}" title="${t('travel.share')}">${icon('share')}</button>
            <button class="icon-btn plain" data-delete-trip="${trip.id}" title="${t('travel.deleteTrip')}" style="color:var(--danger)">${icon('trash')}</button>
          </div>
        </div>
        ${trip.notes ? `<p class="small muted" style="background:var(--surface-2);padding:9px 11px;border-radius:10px">${escapeHTML(trip.notes)}</p>` : ''}
        <div class="trip-days">${dayBlocks}</div>

        <div class="card" style="box-shadow:none;padding:13px 14px;background:var(--surface-2)">
          <div class="row" style="justify-content:space-between;margin-bottom:4px">
            <strong class="small">${t('travel.checklist')}</strong>
            <span class="badge" data-check-progress="${trip.id}">${checks.size}/${CHECK_KEYS.length}</span>
          </div>
          <div class="checklist" data-checklist="${trip.id}">
            ${CHECK_KEYS.map((key) => `<label class="check-row ${checks.has(key) ? 'done' : ''}"><input type="checkbox" data-check="${key}" ${checks.has(key) ? 'checked' : ''} /><span>${t('check.' + key)}</span></label>`).join('')}
          </div>
        </div>
      </article>`;
  }

  function tripItem(item) {
    const place = item.place_id ? placesById.get(item.place_id) : null;
    const name = place ? L(place) : (item.place_name || item.service_name || '—');
    const subtitle = place
      ? `${place.city || ''} · ★ ${Number(place.rating || 0).toFixed(1)}`
      : (item.category ? `${item.category} · ${item.address || item.place_city || ''}` : (item.place_city || ''));
    const openAttr = item.place_id ? `data-open-place="${item.place_id}"` : (item.service_id ? `data-open-service="${item.service_id}"` : '');
    return `
      <div class="tl-item">
        <span class="tl-dot"></span>
        <div>
          <strong ${openAttr} style="cursor:pointer">${escapeHTML(name)}</strong>
          <small>${escapeHTML(subtitle)}</small>
        </div>
        <button class="icon-btn plain" data-remove-item="${item.id}" data-trip="${item.trip_id}" title="${t('travel.removeItem')}" style="width:26px;height:26px;color:var(--muted)">${icon('x')}</button>
      </div>`;
  }

  function createTrip() {
    const modal = openModal({
      title: t('travel.new'),
      size: 'slim',
      body: `
        <form id="tripForm" class="stack" style="gap:10px">
          <label class="field"><span class="label">${t('travel.titleLabel')}</span><input class="input" name="title" placeholder="${t('travel.titlePlaceholder')}" required /></label>
          <div class="form-grid">
            <label class="field"><span class="label">${t('travel.cityLabel')}</span><input class="input" name="city" placeholder="${t('common.searchCity')}" /></label>
            <label class="field"><span class="label">${t('travel.countryLabel')}</span><input class="input" name="country" placeholder="${t('weather.chooseCity')}" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="label">${t('travel.start')}</span><input class="input" type="date" name="start_date" /></label>
            <label class="field"><span class="label">${t('travel.end')}</span><input class="input" type="date" name="end_date" /></label>
          </div>
          <label class="field"><span class="label">${t('travel.notes')}</span><textarea class="textarea" name="notes" placeholder="${t('travel.notesPlaceholder')}"></textarea></label>
          <button class="btn btn-primary btn-block" type="submit">${t('travel.createBtn')}</button>
        </form>`
    });
    const form = modal.body.querySelector('#tripForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(form).entries());
      if (!String(payload.title || '').trim()) return toast(t('error.fill'), 'error');
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        await api.post('/api/trips', payload);
        toast(t('toast.tripCreated'), 'ok');
        modal.close();
        document.dispatchEvent(new CustomEvent('tm:trips'));
        await reload();
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });
  }

  function bindTrips() {
    listEl.querySelectorAll('[data-delete-trip]').forEach((btn) => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.deleteTrip);
      const ok = await confirmDialog({ title: t('travel.deleteTrip'), message: t('travel.deleteConfirm'), confirmText: t('common.delete'), danger: true });
      if (!ok) return;
      try {
        await api.del(`/api/trips/${id}`);
        toast(t('toast.tripDeleted'));
        await reload();
      } catch (err) { toast(err.message, 'error'); }
    }));

    listEl.querySelectorAll('[data-add-place]').forEach((btn) => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const trip = trips.find((x) => x.id === Number(btn.dataset.addPlace));
      if (trip) addPlace(trip, Number(btn.dataset.day) || 1);
    }));

    listEl.querySelectorAll('[data-remove-item]').forEach((btn) => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const itemId = Number(btn.dataset.removeItem);
      const tripId = Number(btn.dataset.trip);
      try {
        await api.del(`/api/trips/${tripId}/items/${itemId}`);
        await reload();
      } catch (err) { toast(err.message, 'error'); }
    }));

    listEl.querySelectorAll('[data-share-trip]').forEach((btn) => btn.addEventListener('click', () => {
      const trip = trips.find((x) => x.id === Number(btn.dataset.shareTrip));
      if (!trip) return;
      const lines = [`${trip.title}${trip.city ? ' — ' + trip.city : ''}`];
      if (trip.start_date) lines.push(t('travel.dates') + ': ' + dateFmt(trip.start_date) + (trip.end_date ? ' — ' + dateFmt(trip.end_date) : ''));
      for (let day = 1; day <= tripDayCount(trip); day++) {
        const items = trip.items.filter((i) => Number(i.day) === day);
        if (!items.length) continue;
        lines.push(`\n${t('travel.dayN', { n: day })}:`);
        items.forEach((item) => {
          const place = item.place_id ? placesById.get(item.place_id) : null;
          lines.push(`• ${place ? L(place) : item.place_name || item.service_name}`);
        });
      }
      shareOrCopy({ title: trip.title, text: lines.join('\n'), url: `${location.origin}${location.pathname}#/travel` });
    }));

    listEl.querySelectorAll('[data-checklist]').forEach((sheet) => {
      const tripId = Number(sheet.dataset.checklist);
      const checks = loadChecklist(tripId);
      sheet.querySelectorAll('[data-check]').forEach((input) => input.addEventListener('change', () => {
        if (input.checked) checks.add(input.dataset.check);
        else checks.delete(input.dataset.check);
        input.closest('.check-row').classList.toggle('done', input.checked);
        saveChecklist(tripId, checks);
        const badge = listEl.querySelector(`[data-check-progress="${tripId}"]`);
        if (badge) badge.textContent = `${checks.size}/${CHECK_KEYS.length}`;
      }));
    });
  }

  function addPlace(trip, day) {
    const modal = openModal({
      title: `${t('travel.addPlace')} · ${t('travel.dayN', { n: day })}`,
      size: 'slim',
      body: `
        <input class="input" id="addPlaceSearch" type="search" placeholder="${t('travel.searchPlace')}" />
        <div class="stack" id="addPlaceList" style="gap:6px;margin-top:10px;max-height:340px;overflow-y:auto"></div>`
    });
    const search = modal.body.querySelector('#addPlaceSearch');
    const list = modal.body.querySelector('#addPlaceList');
    let busy = false;

    const paint = (q = '') => {
      const query = q.toLowerCase().trim();
      const rows = places.filter((p) => !query
        || `${p.name} ${p.name_en || ''} ${p.name_ru || ''} ${p.city || ''}`.toLowerCase().includes(query));
      list.innerHTML = rows.length ? rows.slice(0, 50).map((p) => `
        <button class="row" data-pick="${p.id}" style="width:100%;text-align:left;gap:9px;padding:8px;border-radius:10px;border:1px solid var(--border);background:var(--surface)">
          <span class="map-thumb" style="width:40px;height:40px;font-size:18px;--hue:${p.hue || 168}">${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" loading="lazy" onerror="this.remove()" />` : (p.type === 'nature' ? '🏔️' : p.type === 'museum' ? '🖼️' : '📍')}</span>
          <div style="flex:1;min-width:0;display:grid;line-height:1.25">
            <strong style="font-size:12.5px">${escapeHTML(L(p))}</strong>
            <small class="muted" style="font-size:10.5px">${escapeHTML(p.city || '')} · ★ ${Number(p.rating || 0).toFixed(1)}</small>
          </div>
          <span style="color:var(--primary)">${icon('plus')}</span>
        </button>`).join('') : `<p class="small muted center" style="padding:16px">${t('common.noResults')}</p>`;
    };
    paint();
    search.addEventListener('input', debounce((e) => paint(e.target.value), 120));

    list.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-pick]');
      if (!btn || busy) return;
      busy = true;
      btn.disabled = true;
      try {
        await api.post(`/api/trips/${trip.id}/items`, { place_id: Number(btn.dataset.pick), day });
        toast(t('travel.added'), 'ok');
        modal.close();
        document.dispatchEvent(new CustomEvent('tm:trips'));
        await reload();
      } catch (err) {
        toast(err.message, 'error');
        busy = false;
        btn.disabled = false;
      }
    });
  }
}
