// =========================================================
//  Life’s One True Choice — Safety centre
// =========================================================

import {
  api, state, t, icon, escapeHTML, toast, openModal, copyText, getPosition,
  L, store, shareOrCopy, fmtNum
} from '../core.js';
import { emptyState, serviceCardHTML } from '../components.js';

const HOLD_SECONDS = 3;

export async function renderSafety(view) {
  let countries = [];
  try {
    const res = await api.get('/api/countries');
    countries = res.countries;
  } catch {
    countries = [];
  }

  const saved = store.get('tm_safety_country');
  let code = countries.some((c) => c.code === saved) ? saved
    : countries.some((c) => c.code === 'UZ') ? 'UZ'
      : countries[0]?.code;
  let seq = 0;

  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('safety.eyebrow')}</span>
          <h1>${t('safety.title')}</h1>
          <p>${t('safety.subtitle')}</p>
        </div>
        <select class="select" id="safetyCountry" style="width:230px" aria-label="${t('safety.country')}">
          ${countries.map((c) => `<option value="${c.code}" ${c.code === code ? 'selected' : ''}>${c.flag || ''} ${escapeHTML(L(c))}</option>`).join('')}
        </select>
      </div>
      <div id="safetyBody"></div>
    </div>`;

  const body = view.querySelector('#safetyBody');
  const countryEl = view.querySelector('#safetyCountry');

  async function load() {
    const my = ++seq;
    body.innerHTML = `<div class="tool-grid"><div class="skeleton" style="height:320px;border-radius:30px"></div><div class="skeleton" style="height:320px;border-radius:22px"></div></div>`;
    try {
      const detail = await api.get(`/api/countries/${encodeURIComponent(code)}`);
      let hospitals = [];
      try {
        const res = await api.get(`/api/nearby?lat=${detail.country.lat}&lon=${detail.country.lon}&radius=200&category=hospital&limit=3`);
        hospitals = res.services;
      } catch { /* ignore */ }
      if (my !== seq) return;
      paint(detail.country, detail.safety, hospitals);
    } catch (err) {
      if (my !== seq) return;
      body.innerHTML = emptyState('🛡️', t('common.error'), err.message,
        `<button class="btn btn-primary btn-sm" id="safetyRetry">${t('common.retry')}</button>`);
      body.querySelector('#safetyRetry')?.addEventListener('click', load);
    }
  }

  function emergency(a, b, c, d, safety) {
    return [
      { icon: '🚔', label: t('safety.police'), number: safety.police },
      { icon: '🚑', label: t('safety.ambulance'), number: safety.ambulance },
      { icon: '🚒', label: t('safety.fire'), number: safety.fire },
      { icon: '📞', label: t('safety.general'), number: safety.general }
    ].filter((e) => e.number);
  }

  function paint(country, safety, hospitals) {
    if (!safety) {
      body.innerHTML = emptyState('🛡️', t('common.none'), t('safety.subtitle'));
      return;
    }
    const embassy = state.lang === 'ru'
      ? (safety.embassy_note_en || safety.embassy_note_uz)
      : (safety[`embassy_note_${state.lang}`] || safety.embassy_note_en || safety.embassy_note_uz);
    const numbers = [
      { icon: '🚔', label: t('safety.police'), number: safety.police, color: 'var(--danger)' },
      { icon: '🚑', label: t('safety.ambulance'), number: safety.ambulance, color: 'var(--ok)' },
      { icon: '🚒', label: t('safety.fire'), number: safety.fire, color: 'var(--accent)' },
      { icon: '📞', label: t('safety.general'), number: safety.general, color: 'var(--info)' }
    ].filter((e) => e.number);

    body.innerHTML = `
      <div class="tool-grid">
        <div class="stack">
          <div class="sos-card">
            <div style="position:relative;z-index:1;display:flex;align-items:center;gap:18px;flex-wrap:wrap">
              <button class="sos-btn" id="sosBtn" aria-label="${t('safety.sos')}">${t('safety.sos')}</button>
              <div style="flex:1;min-width:190px">
                <h2 style="font-size:21px;font-weight:800">${t('safety.sos')}</h2>
                <p style="font-size:12px;color:rgba(255,255,255,.78);margin-top:4px;max-width:340px">${t('safety.sosDesc')}</p>
                <div class="row mt-2" style="gap:6px">
                  <span class="badge" style="background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.22);color:#fff">${icon('clock')} ${t('safety.sosHold')}</span>
                  <span class="badge" style="background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.22);color:#fff" id="sosHint">${t('safety.sosAuto')}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="card tool-card">
            <div class="row" style="justify-content:space-between">
              <div><h3>${t('safety.country')}</h3><p class="hint" style="margin-bottom:0">${country.flag || ''} ${escapeHTML(L(country))} · ${escapeHTML(country.capital_uz ? L(country, 'capital') : '')}</p></div>
              <span class="badge primary">${escapeHTML(country.code)}</span>
            </div>
            <div class="emergency-grid mt-2">
              ${numbers.map((e) => `
                <a class="emergency" href="tel:${escapeHTML(String(e.number).replace(/\s/g, ''))}">
                  <span class="em">${e.icon}</span>
                  <div><span>${e.label}</span><strong>${escapeHTML(e.number)}</strong></div>
                  <span style="margin-left:auto;color:var(--muted)">${icon('phone')}</span>
                </a>`).join('')}
            </div>
          </div>

          <div class="card tool-card">
            <h3>${t('safety.embassy')}</h3>
            <p class="hint">${escapeHTML(country.capital_uz || '')} · ${escapeHTML(country.timezone || '')}</p>
            <div style="font-size:12.5px;line-height:1.65;color:var(--text-soft)">${escapeHTML(embassy || '—')}</div>
            <div class="row mt-2">
              <button class="btn btn-ghost btn-sm" id="safetyLocate">${icon('locate')} ${t('safety.locate')}</button>
              <button class="btn btn-ghost btn-sm" id="safetyCopy" ${state.geo ? '' : 'disabled'}>${icon('copy')} ${t('safety.copyCoords')}</button>
              <button class="btn btn-ghost btn-sm" id="safetyShare" ${state.geo ? '' : 'disabled'}>${icon('share')} ${t('safety.shareLocation')}</button>
            </div>
            <p class="small muted mt-2" id="safetyCoords">${state.geo ? `${state.geo.lat.toFixed(5)}, ${state.geo.lon.toFixed(5)}` : t('safety.geoDenied')}</p>
          </div>
        </div>

        <div class="stack">
          <div class="card tool-card">
            <h3>${t('safety.tips')}</h3>
            <div class="stack" style="gap:0;margin-top:6px">
              ${[1, 2, 3, 4, 5, 6].map((n) => `<div class="row" style="align-items:flex-start;gap:9px;padding:10px 0;border-bottom:1px solid var(--border)"><span style="width:20px;height:20px;border-radius:50%;background:var(--primary-soft);color:var(--primary-strong);display:grid;place-items:center;font-size:10px;font-weight:700;flex:0 0 auto">${n}</span><span class="small" style="line-height:1.5">${t('safety.tip' + n)}</span></div>`).join('')}
            </div>
          </div>

          <div class="card tool-card">
            <div class="row" style="justify-content:space-between">
              <h3>${t('safety.nearestHospital')}</h3>
              <span class="badge">${icon('hospital')} ${hospitals.length}</span>
            </div>
            <div class="stack mt-2">
              ${hospitals.length
                ? hospitals.map((h) => serviceCardHTML(h, { distance: Number(h.distance_km).toFixed(0), compact: true })).join('')
                : `<p class="small muted">${t('common.noResults')}</p>`}
            </div>
          </div>
        </div>
      </div>`;

    bindSos(safety, country);
    bindLocation();
  }

  function bindSos(safety, country) {
    const btn = body.querySelector('#sosBtn');
    const hint = body.querySelector('#sosHint');
    if (!btn) return;
    let timer = null;
    let startedAt = 0;
    let busy = false;

    const reset = () => {
      if (timer) clearInterval(timer);
      timer = null;
      if (!busy) btn.textContent = t('safety.sos');
      if (hint) hint.textContent = t('safety.sosAuto');
    };

    const start = (event) => {
      event.preventDefault();
      if (busy) return;
      startedAt = Date.now();
      const tick = () => {
        const left = HOLD_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
        if (left <= 0) {
          clearInterval(timer);
          timer = null;
          busy = true;
          btn.innerHTML = `<span class="spinner" style="border-color:rgba(184,38,58,.25);border-top-color:#b8263a"></span>`;
          activateSos(safety, country).finally(() => {
            busy = false;
            btn.textContent = t('safety.sos');
            if (hint) hint.textContent = t('safety.sosAuto');
          });
          return;
        }
        btn.innerHTML = `<span style="font-size:36px;line-height:1">${left}</span>`;
        if (hint) hint.textContent = t('safety.sosHold');
      };
      tick();
      timer = setInterval(tick, 100);
    };

    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', () => { if (!busy) reset(); });
    btn.addEventListener('pointerleave', () => { if (!busy) reset(); });
    btn.addEventListener('pointercancel', () => { if (!busy) reset(); });
  }

  function sosBody(safety, country, coords) {
    return `
      <div class="center" style="padding:4px 0 12px">
        <div style="width:70px;height:70px;border-radius:50%;background:var(--danger-soft);display:grid;place-items:center;margin:0 auto 10px;font-size:32px">🚨</div>
        <h2 style="font-size:18px;font-weight:800">${escapeHTML(L(country))}</h2>
        <p class="small muted" id="sosGeoLine" style="margin-top:4px">${coords ? t('safety.sosReady') : t('safety.locating')}</p>
        ${coords ? `<code style="display:inline-block;margin-top:8px;padding:6px 10px;border-radius:8px;background:var(--surface-2);font-size:12px">${coords}</code>` : ''}
      </div>
      <div class="emergency-grid">
        ${safety.general ? `<a class="emergency" href="tel:${escapeHTML(safety.general)}"><span class="em">📞</span><div><span>${t('safety.general')}</span><strong>${escapeHTML(safety.general)}</strong></div></a>` : ''}
        ${safety.police ? `<a class="emergency" href="tel:${escapeHTML(safety.police)}"><span class="em">🚔</span><div><span>${t('safety.police')}</span><strong>${escapeHTML(safety.police)}</strong></div></a>` : ''}
        ${safety.ambulance ? `<a class="emergency" href="tel:${escapeHTML(safety.ambulance)}"><span class="em">🚑</span><div><span>${t('safety.ambulance')}</span><strong>${escapeHTML(safety.ambulance)}</strong></div></a>` : ''}
      </div>
      <div class="row mt-2" id="sosActions">
        ${coords ? `<button class="btn btn-ghost btn-sm" data-copy="${coords}">${icon('copy')} ${t('common.copy')}</button>` : ''}
        ${coords ? `<button class="btn btn-ghost btn-sm" id="sosShare">${icon('share')} ${t('common.share')}</button>` : ''}
      </div>
      <p class="small muted mt-2" style="line-height:1.5">${t('safety.sosNote')}</p>
      <p class="small muted" style="margin-top:6px">${escapeHTML(state.lang === 'ru' ? safety.embassy_note_en : (safety[`embassy_note_${state.lang}`] || safety.embassy_note_en || safety.embassy_note_uz) || '')}</p>`;
  }

  function bindSosModal(modal, safety, country, coords) {
    modal.body.querySelector('#sosShare')?.addEventListener('click', () => {
      shareOrCopy({
        title: t('safety.shareLocation'),
        text: coords,
        url: `https://maps.google.com/?q=${coords.replace(/\s/g, '')}`
      });
    });
  }

  async function activateSos(safety, country) {
    let pos = state.geo;
    let coords = pos ? `${pos.lat.toFixed(5)}, ${pos.lon.toFixed(5)}` : '';
    if (coords) copyText(coords);

    // Open the emergency panel immediately, even while the GPS prompt is open.
    const modal = openModal({
      title: t('safety.sosConfirm'),
      size: 'slim',
      body: sosBody(safety, country, coords)
    });
    bindSosModal(modal, safety, country, coords);
    if (pos) return;

    getPosition().then((next) => {
      if (!modal.el.isConnected) return;
      const nextCoords = `${next.lat.toFixed(5)}, ${next.lon.toFixed(5)}`;
      copyText(nextCoords);
      modal.body.innerHTML = sosBody(safety, country, nextCoords);
      bindSosModal(modal, safety, country, nextCoords);
      toast(t('toast.locationReady'), 'ok');
    }).catch(() => {
      const line = modal.body.querySelector('#sosGeoLine');
      if (line) line.textContent = t('safety.geoDenied');
      toast(t('toast.geoDenied'), 'error');
    });
  }

  function bindLocation() {
    const locate = body.querySelector('#safetyLocate');
    const copy = body.querySelector('#safetyCopy');
    const share = body.querySelector('#safetyShare');
    const label = body.querySelector('#safetyCoords');

    locate?.addEventListener('click', async () => {
      locate.disabled = true;
      try {
        const pos = await getPosition();
        if (label) label.textContent = `${pos.lat.toFixed(5)}, ${pos.lon.toFixed(5)}`;
        if (copy) copy.disabled = false;
        if (share) share.disabled = false;
        toast(t('toast.locationReady'), 'ok');
      } catch {
        toast(t('toast.geoDenied'), 'error');
      } finally {
        locate.disabled = false;
      }
    });

    copy?.addEventListener('click', () => {
      if (state.geo) copyText(`${state.geo.lat.toFixed(5)}, ${state.geo.lon.toFixed(5)}`);
    });
    share?.addEventListener('click', () => {
      if (!state.geo) return;
      const coords = `${state.geo.lat.toFixed(5)}, ${state.geo.lon.toFixed(5)}`;
      shareOrCopy({ title: t('safety.shareLocation'), text: coords, url: `https://maps.google.com/?q=${state.geo.lat},${state.geo.lon}` });
    });
  }

  countryEl.addEventListener('change', () => {
    code = countryEl.value;
    store.set('tm_safety_country', code);
    load();
  });

  await load();
}
