// =========================================================
//  Life’s One True Choice — Weather forecast
// =========================================================

import {
  api, state, t, icon, escapeHTML, toast, fmtNum, locale, store, getPosition, debounce,
  weekdayShort, monthDay, timeFmt
} from '../core.js';
import { emptyState } from '../components.js';

const WMO_EMOJI = {
  0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️',
  51: '🌦️', 53: '🌦️', 55: '🌧️', 56: '🌧️', 57: '🌧️',
  61: '🌧️', 63: '🌧️', 65: '⛈️', 66: '🌧️', 67: '🌧️',
  71: '🌨️', 73: '🌨️', 75: '❄️', 77: '❄️',
  80: '🌦️', 81: '🌧️', 82: '⛈️', 85: '🌨️', 86: '🌨️',
  95: '⛈️', 96: '⛈️', 99: '⛈️'
};
const emojiFor = (code) => WMO_EMOJI[code] || '🌡️';

const clockOf = (value) => (String(value || '').includes('T') ? String(value).slice(11, 16) : '—');
const dayName = (value, index) => {
  if (index === 0) return t('common.today');
  return weekdayShort(value);
};
const dayDate = (value) => monthDay(value);

export async function renderWeather(view) {
  let cities = state.cities;
  if (!cities?.length) {
    try {
      const res = await api.get('/api/cities');
      cities = res.cities;
      state.cities = cities;
    } catch {
      cities = [];
    }
  }

  const saved = store.get('tm_weather_city');
  let city = cities.find((c) => c.city === saved)
    || cities.find((c) => /toshkent|tashkent/i.test(c.city))
    || cities[0] || null;
  let gps = null;
  let seq = 0;

  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('weather.eyebrow')}</span>
          <h1>${t('weather.title')}</h1>
          <p>${t('weather.subtitle')}</p>
        </div>
        <div class="row" style="gap:8px">
          <select class="select" id="weatherCity" style="width:190px">
            ${cities.map((c) => `<option value="${escapeHTML(c.city)}" ${c.city === city?.city ? 'selected' : ''}>${escapeHTML(c.city)} ${c.country?.flag || ''}</option>`).join('')}
          </select>
          <button class="btn btn-ghost" id="weatherGps">${icon('locate')} ${t('common.myLocation')}</button>
        </div>
      </div>
      <div id="weatherBody"></div>
    </div>`;

  const body = view.querySelector('#weatherBody');
  const cityEl = view.querySelector('#weatherCity');

  async function load(useGps = false) {
    const my = ++seq;
    body.innerHTML = `<div class="skeleton" style="height:230px;border-radius:30px;margin-bottom:14px"></div><div class="skeleton" style="height:150px;border-radius:22px"></div>`;
    try {
      let url;
      if (useGps && gps) {
        url = `/api/weather?lat=${gps.lat}&lon=${gps.lon}&lang=${state.lang}`;
      } else {
        if (!city) throw new Error(t('weather.chooseCity'));
        url = `/api/weather?city=${encodeURIComponent(city.city)}&lang=${state.lang}`;
      }
      const data = await api.get(url);
      if (my !== seq) return;
      paint(data, useGps);
    } catch (err) {
      if (my !== seq) return;
      body.innerHTML = emptyState('🌦️', t('weather.error'), err.message,
        `<button class="btn btn-primary btn-sm" id="weatherRetry">${t('common.retry')}</button>`);
      body.querySelector('#weatherRetry')?.addEventListener('click', () => load(useGps));
    }
  }

  function paint(data, useGps) {
    const current = data.current;
    const daily = data.daily || [];
    const hourly = data.hourly || [];
    const today = daily[0] || {};
    const flag = city?.country?.flag || '';
    const title = useGps ? t('common.myLocation') : `${flag} ${city?.city || data.city || ''}`.trim();
    const weekMin = Math.min(...daily.map((d) => d.min), current.temp);
    const weekMax = Math.max(...daily.map((d) => d.max), current.temp);

    body.innerHTML = `
      <div class="weather-hero ${current.is_day ? '' : 'night'}">
        <div class="wh-top">
          <div>
            <div class="wh-city">${escapeHTML(title)} · ${data.timezone || ''}</div>
            <div class="wh-temp">${Math.round(current.temp)}°</div>
            <div class="wh-desc">${escapeHTML(current.text)} · ${t('weather.feels')} ${Math.round(current.feels)}°</div>
          </div>
          <div class="wh-icon" aria-hidden="true">${emojiFor(current.code)}</div>
        </div>
        <div class="wh-metrics">
          <div class="wh-metric"><span>${t('weather.humidity')}</span><strong>${Math.round(current.humidity)}%</strong></div>
          <div class="wh-metric"><span>${t('weather.wind')}</span><strong>${Math.round(current.wind)} ${t('common.kmh')}</strong></div>
          <div class="wh-metric"><span>${t('weather.sunrise')}</span><strong>${clockOf(today.sunrise)}</strong></div>
          <div class="wh-metric"><span>${t('weather.sunset')}</span><strong>${clockOf(today.sunset)}</strong></div>
          <div class="wh-metric"><span>${t('weather.rain')}</span><strong>${Number(today.rain || 0)}%</strong></div>
        </div>
        <div class="row" style="position:relative;z-index:1;margin-top:16px;color:rgba(255,255,255,.7);font-size:10.5px">
          ${icon('refresh')} ${t('weather.updated')} ${timeFmt(data.updated_at, { seconds: true })}
        </div>
      </div>

      <div class="section-title"><h2>${t('weather.hourly')}</h2><span class="small muted">24 ${t('units.h')}</span></div>
      <div class="hourly" id="weatherHourly">
        ${hourly.map((h, i) => `
          <div class="hour-cell">
            <time>${i === 0 ? t('weather.now') : clockOf(h.time)}</time>
            <span class="emoji">${emojiFor(h.code)}</span>
            <strong>${Math.round(h.temp)}°</strong>
            <small class="muted" style="font-size:9.5px">${Number(h.rain || 0)}%</small>
          </div>`).join('')}
      </div>

      <div class="section-title"><h2>${t('weather.daily')}</h2><span class="small muted">${daily.length} ${t('common.days')}</span></div>
      <div class="card" style="padding:8px 16px">
        ${daily.map((d, i) => {
          const left = weekMax === weekMin ? 0 : ((d.min - weekMin) / (weekMax - weekMin)) * 100;
          const width = weekMax === weekMin ? 100 : ((d.max - d.min) / (weekMax - weekMin)) * 100;
          return `
            <div class="day-row">
              <div><strong>${escapeHTML(dayName(d.date, i))}</strong><small class="muted" style="display:block;font-size:10px">${dayDate(d.date)}</small></div>
              <span style="font-size:20px;text-align:center">${emojiFor(d.code)}</span>
              <div class="bar" title="${Math.round(d.min)}° … ${Math.round(d.max)}°"><span style="left:${left}%;width:${Math.max(5, width)}%"></span></div>
              <div class="day-temps"><span>${Math.round(d.min)}°</span><b>${Math.round(d.max)}°</b></div>
            </div>`;
        }).join('')}
      </div>

      <div class="grid g3 mt-3">
        <div class="card tool-card"><h3>${t('weather.humidity')}</h3><div class="result-box" style="margin-top:8px"><div class="big">${Math.round(current.humidity)}%</div><small>${t('weather.feels')} ${Math.round(current.feels)}°</small></div></div>
        <div class="card tool-card"><h3>${t('weather.wind')}</h3><div class="result-box" style="margin-top:8px"><div class="big">${Math.round(current.wind)}</div><small>${t('common.kmh')}</small></div></div>
        <div class="card tool-card"><h3>${t('weather.rain')}</h3><div class="result-box" style="margin-top:8px"><div class="big">${Number(today.rain || 0)}%</div><small>${escapeHTML(today.text || '')}</small></div></div>
      </div>`;

    body.querySelector('#weatherHourly')?.scrollTo({ left: 0 });
  }

  cityEl.addEventListener('change', () => {
    city = cities.find((c) => c.city === cityEl.value) || city;
    gps = null;
    store.set('tm_weather_city', city?.city || '');
    load(false);
  });

  view.querySelector('#weatherGps').addEventListener('click', async () => {
    const btn = view.querySelector('#weatherGps');
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> ${t('safety.locating')}`;
    try {
      gps = await getPosition();
      await load(true);
    } catch {
      toast(t('toast.geoDenied'), 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${icon('locate')} ${t('common.myLocation')}`;
    }
  });

  await load(false);
}
