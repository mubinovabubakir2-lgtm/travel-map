// =========================================================
//  Life’s One True Choice v2 — Explore (home): seasonal hero, countries,
//  season picks, audio-guide teaser, 3D tour teaser
// =========================================================

import { api, state, t, L, Ldesc, icon, escapeHTML, effectiveSeason, fmtNum, typeLabel, TYPE_EMOJI, hueOf } from '../core.js';
import { placeCardHTML } from '../components.js';
import { guidePlayer } from '../media.js';
import { SEASON_PHOTOS } from '../season-photos.js';

const COUNTRY_ART = {
  UZ: { a: '#1e88c9', b: '#2fb0a3', icon: '🕌' },
  KZ: { a: '#00a3c4', b: '#f2c230', icon: '🦅' },
  KG: { a: '#d7262f', b: '#f2a33a', icon: '🏔️' },
  TJ: { a: '#2c8a3f', b: '#d23b3b', icon: '⛰️' },
  TM: { a: '#1c8f5a', b: '#c8a24a', icon: '🔥' }
};

function heroSlides(season) {
  const list = SEASON_PHOTOS[season] || [];
  return list.map((p, i) => `
    <figure class="hero-slide ${i === 0 ? 'active' : ''}" style="--kb:${i % 3}">
      <img src="${escapeHTML(p.src)}" alt="${escapeHTML(p.place || '')}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} />
    </figure>`).join('');
}

function creditHTML(p) {
  if (!p) return '';
  return `${icon('camera')} ${escapeHTML(p.place || '')} · © ${escapeHTML(p.author || '')} · ${escapeHTML(p.license || '')}
    <a href="${escapeHTML(p.page)}" target="_blank" rel="noopener">Commons</a>`;
}

function animateCounters(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    const start = performance.now();
    const dur = 1300;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      el.textContent = fmtNum(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function revealOnScroll(root) {
  if (!('IntersectionObserver' in window)) return () => {};
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  root.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  return () => io.disconnect();
}

function tilt(root) {
  root.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}

export async function renderExplore(view) {
  const [{ countries }, { places }] = await Promise.all([
    api.get('/api/countries'),
    api.get('/api/places?limit=200')
  ]);
  const cityCount = new Set(places.map((p) => p.city)).size;

  let season = effectiveSeason();
  let slideTimer = 0;

  const paint = () => {
    season = effectiveSeason();
    const picks = places
      .filter((p) => (p.seasons || '').split(',').includes(season))
      .sort((a, b) => b.featured - a.featured || b.rating - a.rating)
      .slice(0, 8);
    const featured = picks.find((p) => p.image_url) || places.find((p) => p.featured) || places[0];
    const tourPlace = places.find((p) => p.type === 'nature' && p.featured && p.image_url) || featured;
    const photos = SEASON_PHOTOS[season] || [];

    view.innerHTML = `
      <div class="explore">
        <section class="hero-x season-${season}">
          <div class="hero-media">${heroSlides(season)}</div>
          <div class="hero-shade"></div>
          <div class="hero-x-body">
            <span class="eyebrow light">${t('explore.eyebrow')} · ${t('season.' + season)}</span>
            <h1 class="hero-title">${t('explore.hero.' + season).split(' ').map((w, i) => `<span style="--w:${i}">${escapeHTML(w)}</span>`).join(' ')}</h1>
            <p>${t('explore.heroSub')}</p>
            <div class="hero-actions">
              <a class="btn btn-primary btn-lg magnetic" href="#/map">${icon('map')} ${t('explore.openMap')}</a>
              <a class="btn btn-glass btn-lg magnetic" href="#/tour3d">${icon('cube')} ${t('explore.start3d')}</a>
            </div>
            <div class="hero-counters">
              <div><strong data-count="${countries.length}">0</strong><span>${t('explore.stat.countries')}</span></div>
              <div><strong data-count="${places.length}">0</strong><span>${t('explore.stat.places')}</span></div>
              <div><strong data-count="${cityCount}">0</strong><span>${t('explore.stat.cities')}</span></div>
              <div><strong data-count="${places.length}">0</strong><span>${t('explore.stat.guides')}</span></div>
            </div>
          </div>
          <div class="hero-dots">${photos.map((_, i) => `<button class="${i === 0 ? 'active' : ''}" data-slide="${i}" aria-label="${i + 1}"></button>`).join('')}</div>
          <p class="hero-credit">${creditHTML(photos[0])}</p>
          <div class="hero-season-switch">
            ${['spring', 'summer', 'autumn', 'winter'].map((s) => `<button class="${s === season ? 'active' : ''}" data-hero-season="${s}" title="${t('season.' + s)}">
              <span style="background-image:url('${escapeHTML(SEASON_PHOTOS[s]?.[0]?.src || '')}')"></span><em>${t('season.' + s)}</em></button>`).join('')}
          </div>
        </section>

        <section class="reveal">
          <div class="section-title"><div><h2>${t('explore.countries')}</h2><p class="small muted">${t('explore.countriesSub')}</p></div></div>
          <div class="country-grid">
            ${countries.map((c, i) => {
              const art = COUNTRY_ART[c.code] || { a: '#0e7c74', b: '#c9a227', icon: '🌍' };
              const cover = places.find((p) => p.country_code === c.code && p.featured && p.image_url);
              return `<a class="country-card tilt" href="#/map?country=${c.code}" style="--ca:${art.a};--cb:${art.b};--i:${i}">
                ${cover ? `<img src="${escapeHTML(cover.image_url)}" alt="" loading="lazy" />` : ''}
                <span class="cc-glare"></span>
                <span class="cc-flag">${c.flag}</span>
                <div class="cc-body">
                  <h3>${escapeHTML(L(c))}</h3>
                  <small>${icon('mapPin')} ${escapeHTML(L(c, 'capital'))} · ${c.places} ${t('explore.places')}</small>
                  <p>${escapeHTML(Ldesc(c))}</p>
                </div>
                <span class="cc-go">${icon('arrowRight')}</span>
              </a>`;
            }).join('')}
          </div>
        </section>

        <section class="reveal">
          <div class="section-title"><div><h2>${t('explore.seasonPicks')} · ${t('season.' + season)}</h2><p class="small muted">${t('explore.seasonPicksSub')}</p></div>
            <a class="link small" href="#/map">${t('explore.openMap')} ${icon('arrowRight')}</a></div>
          <div class="picks-scroll">${picks.map((p) => placeCardHTML(p)).join('')}</div>
        </section>

        <section class="teasers reveal">
          ${featured ? `<article class="teaser audio-teaser" style="--hue:${hueOf(featured)}">
            ${featured.image_url ? `<img src="${escapeHTML(featured.image_url)}" alt="" loading="lazy" />` : ''}
            <div class="teaser-body">
              <span class="badge">${icon('headphones')} ${t('media.tab.audio')}</span>
              <h3>${t('explore.audioTitle')}</h3>
              <p>${t('explore.audioSub')}</p>
              <div class="teaser-place">
                <button class="play-orb" data-listen="${featured.id}" aria-label="${t('media.listen')}">${icon('play')}</button>
                <div><strong>${escapeHTML(L(featured))}</strong><small>${escapeHTML(featured.city || '')} · ${TYPE_EMOJI[featured.type] || ''} ${escapeHTML(typeLabel(featured.type))}</small></div>
              </div>
            </div>
          </article>` : ''}
          ${tourPlace ? `<article class="teaser tour-teaser">
            ${tourPlace.image_url ? `<img src="${escapeHTML(tourPlace.image_url)}" alt="" loading="lazy" />` : ''}
            <div class="tour-grid" aria-hidden="true"></div>
            <div class="teaser-body">
              <span class="badge">${icon('cube')} 3D</span>
              <h3>${t('explore.tourTitle')}</h3>
              <p>${t('explore.tourSub')}</p>
              <a class="btn btn-primary" href="#/tour3d?place=${tourPlace.id}">${icon('play')} ${t('explore.start3d')}</a>
            </div>
          </article>` : ''}
        </section>
      </div>`;

    // hero slideshow
    const slides = [...view.querySelectorAll('.hero-slide')];
    const dots = [...view.querySelectorAll('[data-slide]')];
    const credit = view.querySelector('.hero-credit');
    let cur = 0;
    const show = (i) => {
      if (!slides.length) return;
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('active', k === cur));
      dots.forEach((d, k) => d.classList.toggle('active', k === cur));
      credit.innerHTML = creditHTML(photos[cur]);
    };
    clearInterval(slideTimer);
    if (slides.length > 1) slideTimer = setInterval(() => { if (!view.querySelector('.hero-x')) return clearInterval(slideTimer); show(cur + 1); }, 7000);
    dots.forEach((d) => { d.onclick = () => show(Number(d.dataset.slide)); });

    // parallax on the hero
    const hero = view.querySelector('.hero-x');
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });

    view.querySelectorAll('[data-hero-season]').forEach((b) => {
      b.onclick = (e) => import('../app.js').then((m) => m.changeSeason(b.dataset.heroSeason, e));
    });
    view.querySelectorAll('[data-listen]').forEach((b) => {
      b.onclick = () => {
        const p = places.find((x) => x.id === Number(b.dataset.listen));
        if (p) guidePlayer.load(p);
      };
    });
    view.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });

    animateCounters(view);
    tilt(view);
    stopReveal?.();
    stopReveal = revealOnScroll(view);
  };

  let stopReveal = null;
  paint();

  const onSeason = () => { if (view.querySelector('.explore')) paint(); };
  document.addEventListener('tm:season-applied', onSeason);
  window.__tmCleanup = () => {
    clearInterval(slideTimer);
    stopReveal?.();
    document.removeEventListener('tm:season-applied', onSeason);
  };
}
