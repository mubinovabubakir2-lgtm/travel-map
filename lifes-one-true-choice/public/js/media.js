// =========================================================
//  Life’s One True Choice v2 — media: audio-gid, video, foto, video-tur
//  Audio: Azure TTS (agar sozlangan bo'lsa) yoki brauzer ovozi
// =========================================================

import { api, state, t, L, icon, escapeHTML, toast, hueOf } from './core.js';

/* ---------------------------------------------------------
   Config (feature flags from the server)
--------------------------------------------------------- */
let configPromise = null;
export function getConfig() {
  if (!configPromise) {
    configPromise = api.get('/api/config').catch(() => ({ tts: 'browser', youtube: false, cesium_token: null }));
  }
  return configPromise;
}

const LOCALE = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };
// Uzbek voices are rare in browsers; Turkish/Kazakh read Uzbek Latin script best.
const VOICE_FALLBACK = { uz: ['uz', 'tr', 'kk', 'az', 'en'], ru: ['ru', 'uk', 'en'], en: ['en'] };

function splitSentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+(?=[A-ZА-ЯЁʻ‘'"“«0-9O‘G‘])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

function loadVoices() {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve([]);
    const list = speechSynthesis.getVoices();
    if (list.length) return resolve(list);
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1200);
  });
}

function pickVoice(voices, lang, preferredName) {
  if (preferredName) {
    const v = voices.find((x) => x.name === preferredName);
    if (v) return { voice: v, exact: v.lang.toLowerCase().startsWith(lang) };
  }
  for (const code of VOICE_FALLBACK[lang] || ['en']) {
    const matches = voices.filter((v) => v.lang.toLowerCase().startsWith(code));
    if (matches.length) {
      const best = matches.find((v) => /natural|neural|google|online/i.test(v.name)) || matches[0];
      return { voice: best, exact: code === lang };
    }
  }
  return { voice: null, exact: false };
}

/* ---------------------------------------------------------
   Guide player — one global instance, survives navigation
--------------------------------------------------------- */
class GuidePlayer extends EventTarget {
  constructor() {
    super();
    this.place = null;
    this.guide = null;
    this.chapter = 0;
    this.sentence = 0;
    this.playing = false;
    this.loading = false;
    this.rate = Number(localStorage.getItem('tm_guide_rate')) || 1;
    this.voiceName = localStorage.getItem('tm_guide_voice') || '';
    this.mode = 'browser';
    this.audio = null;
    this.voices = [];
    this.voiceExact = true;
    this.token = 0;
  }

  emit() { this.dispatchEvent(new Event('change')); }

  get sentences() {
    return this.guide ? this.guide.chapters.map((c) => splitSentences(c.text)) : [];
  }

  get progress() {
    if (!this.guide) return 0;
    const all = this.sentences;
    const total = all.reduce((n, s) => n + s.length, 0) || 1;
    let done = 0;
    for (let i = 0; i < this.chapter; i++) done += all[i].length;
    if (this.mode === 'server' && this.audio?.duration) {
      done += (this.audio.currentTime / this.audio.duration) * (all[this.chapter]?.length || 0);
    } else {
      done += this.sentence;
    }
    return Math.min(1, done / total);
  }

  get durationMin() {
    if (!this.guide) return 0;
    const words = this.guide.chapters.reduce((n, c) => n + c.text.split(/\s+/).length, 0);
    return Math.max(1, Math.round(words / 140 / this.rate));
  }

  async load(place, { autoplay = true } = {}) {
    const lang = state.lang;
    if (this.place?.id === place.id && this.guide?.lang === lang) {
      if (autoplay && !this.playing) this.play();
      return;
    }
    this.stop(false);
    this.place = place;
    this.guide = null;
    this.chapter = 0;
    this.sentence = 0;
    this.loading = true;
    this.emit();
    const cfg = await getConfig();
    this.mode = cfg.tts && cfg.tts !== 'browser' ? 'server' : 'browser';
    this.provider = cfg.tts;
    try {
      const res = await api.get(`/api/places/${place.id}/guide?lang=${lang}`);
      if (this.place?.id !== place.id) return;
      this.guide = res.guide;
    } catch (err) {
      this.loading = false;
      this.emit();
      toast(err.message || t('common.error'), 'error');
      return;
    }
    if (this.mode === 'browser') {
      this.voices = await loadVoices();
      if (!this.voices.length && !('speechSynthesis' in window)) toast(t('media.noSpeech'), 'error');
    }
    this.loading = false;
    showMiniPlayer();
    this.emit();
    if (autoplay) this.play();
  }

  play() {
    if (!this.guide) return;
    this.playing = true;
    this.emit();
    this.speakCurrent();
  }

  pause() {
    this.playing = false;
    this.token++;
    if (this.mode === 'server') this.audio?.pause();
    else if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.emit();
  }

  toggle() { this.playing ? this.pause() : this.play(); }

  stop(emit = true) {
    this.pause();
    if (this.audio) { this.audio.src = ''; this.audio = null; }
    if (emit) {
      this.place = null;
      this.guide = null;
      hideMiniPlayer();
      this.emit();
    }
  }

  seekChapter(i) {
    if (!this.guide) return;
    this.chapter = Math.max(0, Math.min(this.guide.chapters.length - 1, i));
    this.sentence = 0;
    if (this.audio) { this.audio.src = ''; this.audio = null; }
    this.token++;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.playing = true;
    this.emit();
    this.speakCurrent();
  }

  next() { if (this.guide && this.chapter < this.guide.chapters.length - 1) this.seekChapter(this.chapter + 1); }
  prev() { this.seekChapter(this.sentence > 1 ? this.chapter : this.chapter - 1); }

  setRate(rate) {
    this.rate = rate;
    localStorage.setItem('tm_guide_rate', String(rate));
    if (this.audio) this.audio.playbackRate = rate;
    if (this.playing && this.mode === 'browser') { this.token++; speechSynthesis.cancel(); this.speakCurrent(); }
    this.emit();
  }

  setVoice(name) {
    this.voiceName = name;
    localStorage.setItem('tm_guide_voice', name);
    if (this.playing) { this.token++; speechSynthesis.cancel(); this.speakCurrent(); }
    this.emit();
  }

  finishChapter() {
    if (this.chapter < this.guide.chapters.length - 1) {
      this.chapter += 1;
      this.sentence = 0;
      this.emit();
      this.speakCurrent();
    } else {
      this.playing = false;
      this.sentence = this.sentences[this.chapter].length;
      this.emit();
      this.dispatchEvent(new Event('ended'));
    }
  }

  // Server voice: one request per chapter. The server caches the audio, and requests are shared while in flight.
  fetchChapterAudio(i) {
    const c = this.guide.chapters[i];
    const key = `${this.guide.place_id}:${this.guide.lang}:${i}`;
    this.audioCache ||= new Map();
    if (!this.audioCache.has(key)) {
      const p = fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `${c.title}. ${c.text}`, lang: this.guide.lang })
      }).then((res) => { if (!res.ok) this.audioCache.delete(key); return res; },
        (err) => { this.audioCache.delete(key); throw err; });
      this.audioCache.set(key, p);
    }
    return this.audioCache.get(key).then((res) => res.clone());
  }

  prefetchChapter(i) {
    if (this.mode !== 'server' || !this.guide || i >= this.guide.chapters.length) return;
    this.fetchChapterAudio(i).catch(() => {});
  }

  async speakCurrent() {
    const token = ++this.token;
    if (!this.playing || !this.guide) return;
    const chapter = this.guide.chapters[this.chapter];

    if (this.mode === 'server') {
      try {
        if (!this.audio || this.audio.dataset.chapter !== String(this.chapter)) {
          this.buffering = true;
          this.emit();
          const res = await this.fetchChapterAudio(this.chapter);
          if (token === this.token) this.buffering = false;
          if (!res.ok) throw new Error('tts');
          const blob = await res.blob();
          if (token !== this.token) { this.emit(); return; }
          this.audio = new Audio(URL.createObjectURL(blob));
          this.audio.dataset.chapter = String(this.chapter);
          this.audio.playbackRate = this.rate;
          this.audio.ontimeupdate = () => {
            const n = this.sentences[this.chapter].length;
            this.sentence = Math.min(n - 1, Math.floor((this.audio.currentTime / (this.audio.duration || 1)) * n));
            this.emit();
          };
          this.audio.onended = () => { if (token === this.token || this.playing) { this.audio = null; this.finishChapter(); } };
        }
        await this.audio.play();
        this.emit();
        this.prefetchChapter(this.chapter + 1);
        return;
      } catch {
        if (token !== this.token) return;
        this.buffering = false;
        toast(t('media.ttsFallback'), 'info');
        // Azure failed: fall back to the browser voice for the rest of the session
        this.mode = 'browser';
        this.voices = await loadVoices();
        if (token !== this.token) return;
      }
    }

    if (!('speechSynthesis' in window)) {
      toast(t('media.noSpeech'), 'error');
      this.pause();
      return;
    }
    const list = this.sentences[this.chapter];
    if (this.sentence >= list.length) { this.finishChapter(); return; }
    const text = (this.sentence === 0 ? `${chapter.title}. ` : '') + list[this.sentence];
    const lang = this.guide.source_lang && this.guide.chapters[this.chapter].key === 'history' ? this.guide.source_lang : this.guide.lang;
    const { voice, exact } = pickVoice(this.voices, lang, this.voiceName);
    this.voiceExact = exact;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang || LOCALE[lang] || 'en-US';
    if (voice) u.voice = voice;
    u.rate = this.rate * 0.95;
    u.onend = () => {
      if (token !== this.token || !this.playing) return;
      this.sentence += 1;
      this.emit();
      this.speakCurrent();
    };
    u.onerror = (e) => {
      if (token !== this.token) return;
      if (e.error !== 'interrupted' && e.error !== 'canceled') { this.sentence += 1; this.speakCurrent(); }
    };
    speechSynthesis.speak(u);
    this.emit();
  }
}

export const guidePlayer = new GuidePlayer();
window.addEventListener('beforeunload', () => { try { speechSynthesis.cancel(); } catch { /* */ } });

/* ---------------------------------------------------------
   Mini player (fixed, global)
--------------------------------------------------------- */
let miniEl = null;
function ensureMini() {
  if (miniEl) return miniEl;
  miniEl = document.createElement('div');
  miniEl.className = 'mini-player';
  miniEl.hidden = true;
  document.body.appendChild(miniEl);
  miniEl.addEventListener('click', (e) => {
    const act = e.target.closest('[data-mp]')?.dataset.mp;
    if (act === 'toggle') guidePlayer.toggle();
    else if (act === 'next') guidePlayer.next();
    else if (act === 'close') guidePlayer.stop();
    else if (act === 'open' && guidePlayer.place) {
      import('./components.js').then((m) => m.openPlace(guidePlayer.place.id, { tab: 'audio' }));
    }
  });
  guidePlayer.addEventListener('change', renderMini);
  return miniEl;
}
function showMiniPlayer() { ensureMini().hidden = false; document.body.classList.add('has-mini-player'); renderMini(); }
function hideMiniPlayer() { if (miniEl) miniEl.hidden = true; document.body.classList.remove('has-mini-player'); }

function renderMini() {
  if (!miniEl || miniEl.hidden) return;
  const p = guidePlayer.place;
  const g = guidePlayer.guide;
  if (!p) return;
  const chapter = g?.chapters[guidePlayer.chapter];
  miniEl.innerHTML = `
    <button class="mp-cover" data-mp="open" style="--hue:${hueOf(p)}" aria-label="open">
      ${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" />` : '🎧'}
      <span class="eq ${guidePlayer.playing ? 'on' : ''}"><i></i><i></i><i></i><i></i></span>
    </button>
    <div class="mp-text" data-mp="open">
      <small>${t('media.nowPlaying')} · ${chapter ? escapeHTML(chapter.title) : t('common.loading')}</small>
      <strong>${escapeHTML(L(p))}</strong>
      <div class="mp-bar"><span style="width:${(guidePlayer.progress * 100).toFixed(1)}%"></span></div>
    </div>
    <button class="icon-btn mp-play" data-mp="toggle" aria-label="play">${icon(guidePlayer.playing ? 'pause' : 'play')}</button>
    <button class="icon-btn plain" data-mp="next" aria-label="next">${icon('skipForward')}</button>
    <button class="icon-btn plain" data-mp="close" aria-label="close">${icon('x')}</button>`;
}

/* ---------------------------------------------------------
   Audio guide panel (inside place details)
--------------------------------------------------------- */
function audioPanel(root, place) {
  let detach = null;
  const paint = () => {
    const gp = guidePlayer;
    const mine = gp.place?.id === place.id;
    const g = mine ? gp.guide : null;
    if (!g) {
      root.innerHTML = `
        <div class="ag-hero" style="--hue:${hueOf(place)}">
          ${place.image_url ? `<img src="${escapeHTML(place.image_url)}" alt="" />` : ''}
          <div class="ag-hero-body">
            <span class="badge">${icon('headphones')} ${t('media.tab.audio')}</span>
            <h3>${escapeHTML(L(place))}</h3>
            <p>${t('explore.audioSub')}</p>
            <button class="btn btn-primary btn-lg ag-start" ${mine && gp.loading ? 'disabled' : ''}>
              ${mine && gp.loading ? '<span class="spinner"></span>' : icon('play')} ${t('media.listen')}
            </button>
          </div>
        </div>`;
      root.querySelector('.ag-start').onclick = () => guidePlayer.load(place);
      return;
    }
    const sentences = gp.sentences;
    const voiceOptions = gp.mode === 'browser'
      ? gp.voices.filter((v) => (VOICE_FALLBACK[g.lang] || []).some((c) => v.lang.toLowerCase().startsWith(c)))
      : [];
    root.innerHTML = `
      <div class="ag-player">
        <div class="ag-top">
          <button class="ag-big ${gp.playing ? 'on' : ''}" data-ag="toggle" aria-label="play">
            ${icon(gp.playing ? 'pause' : 'play')}
            <svg class="ag-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="ag-ring-fill" cx="50" cy="50" r="46" style="stroke-dashoffset:${(289 * (1 - gp.progress)).toFixed(1)}"/></svg>
          </button>
          <div class="ag-meta">
            <small>${icon('headphones')} ${g.chapters.length} ${t('media.chapters')} · ~${gp.durationMin} ${t('media.minutes')} · ${gp.mode === 'server' ? (gp.provider === 'gemini' ? t('media.geminiVoice') : t('media.naturalVoice')) : t('media.browserVoice')}</small>
            <strong>${escapeHTML(g.chapters[gp.chapter].title)}</strong>
            ${gp.buffering ? `<small class="ag-buffer"><span class="spinner"></span> ${t('media.preparing')}</small>` : ''}
            <div class="ag-wave ${gp.playing ? 'on' : ''}">${Array.from({ length: 28 }, (_, i) => `<i style="--d:${(i * 37) % 11}"></i>`).join('')}</div>
          </div>
          <div class="ag-ctrl">
            <button class="icon-btn plain" data-ag="prev" aria-label="prev">${icon('skipBack')}</button>
            <button class="icon-btn plain" data-ag="next" aria-label="next">${icon('skipForward')}</button>
          </div>
        </div>
        <div class="ag-progress"><span style="width:${(gp.progress * 100).toFixed(1)}%"></span></div>
        <div class="ag-options">
          <div class="seg" role="group" aria-label="${t('media.speed')}">
            ${[0.8, 1, 1.25, 1.5].map((r) => `<button data-rate="${r}" class="${gp.rate === r ? 'active' : ''}">${r}×</button>`).join('')}
          </div>
          ${voiceOptions.length > 1 ? `<select class="select ag-voice" aria-label="${t('media.voice')}">
            ${voiceOptions.map((v) => `<option value="${escapeHTML(v.name)}" ${v.name === gp.voiceName ? 'selected' : ''}>${escapeHTML(v.name)} (${v.lang})</option>`).join('')}
          </select>` : ''}
        </div>
        ${gp.mode === 'browser' && !gp.voiceExact ? `<p class="ag-note">${icon('info')} ${t('media.noVoice')}</p>` : ''}
        <ol class="ag-chapters">
          ${g.chapters.map((c, i) => `
            <li class="${i === gp.chapter ? 'active' : ''} ${i < gp.chapter ? 'done' : ''}" data-chapter="${i}">
              <span class="ag-num">${i < gp.chapter ? icon('check') : i + 1}</span>
              <div>
                <strong>${escapeHTML(c.title)}</strong>
                <p>${sentences[i].map((s, j) => `<span class="${i === gp.chapter && j === gp.sentence ? 'speaking' : ''}">${escapeHTML(s)}</span>`).join(' ')}</p>
              </div>
            </li>`).join('')}
        </ol>
        ${g.source_url ? `<p class="tiny muted">${t('media.source')}: <a href="${escapeHTML(g.source_url)}" target="_blank" rel="noopener">Wikipedia</a> (CC BY-SA)</p>` : ''}
      </div>`;
    root.querySelector('[data-ag="toggle"]').onclick = () => gp.toggle();
    root.querySelector('[data-ag="prev"]').onclick = () => gp.prev();
    root.querySelector('[data-ag="next"]').onclick = () => gp.next();
    root.querySelectorAll('[data-rate]').forEach((b) => { b.onclick = () => gp.setRate(Number(b.dataset.rate)); });
    root.querySelectorAll('[data-chapter]').forEach((li) => { li.onclick = () => gp.seekChapter(Number(li.dataset.chapter)); });
    root.querySelector('.ag-voice')?.addEventListener('change', (e) => gp.setVoice(e.target.value));
    root.querySelector('.speaking')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  // light-weight updates while speaking (avoid rebuilding the whole panel every tick)
  let lastKey = '';
  const onChange = () => {
    if (!root.isConnected) { guidePlayer.removeEventListener('change', onChange); return; }
    const gp = guidePlayer;
    const key = `${gp.place?.id}|${!!gp.guide}|${gp.loading}|${gp.chapter}|${gp.playing}|${gp.rate}|${gp.voiceName}|${gp.mode}`;
    if (key !== lastKey) { lastKey = key; paint(); return; }
    if (gp.place?.id !== place.id) return;
    root.querySelectorAll('.ag-chapters li.active p span').forEach((s, j) => s.classList.toggle('speaking', j === gp.sentence));
    const pct = (gp.progress * 100).toFixed(1);
    root.querySelector('.ag-progress span')?.style.setProperty('width', `${pct}%`);
    root.querySelector('.ag-ring-fill')?.style.setProperty('stroke-dashoffset', (289 * (1 - gp.progress)).toFixed(1));
    root.querySelector('.speaking')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  guidePlayer.addEventListener('change', onChange);
  paint();
  detach = () => guidePlayer.removeEventListener('change', onChange);
  return detach;
}

/* ---------------------------------------------------------
   Media data (photos/videos), cached per place in memory
--------------------------------------------------------- */
const mediaCache = new Map();
export function loadMedia(place) {
  const key = `${place.id}:${state.lang}`;
  if (!mediaCache.has(key)) {
    mediaCache.set(key, api.get(`/api/places/${place.id}/media?lang=${state.lang}`).catch((err) => {
      mediaCache.delete(key);
      throw err;
    }));
  }
  return mediaCache.get(key);
}

/* ---------------------------------------------------------
   Cinematic story player — an auto-generated "video"
   (Ken Burns over real photos + titles + optional narration)
--------------------------------------------------------- */
function storyPlayer(host, place, photos) {
  const slides = [];
  if (place.image_url) slides.push({ src: place.image_url, caption: L(place) });
  for (const p of photos) if (slides.length < 9 && !slides.some((s) => s.src === p.thumb)) slides.push({ src: p.thumb, caption: p.title, author: p.author, license: p.license });
  if (!slides.length) {
    host.innerHTML = '';
    return () => {};
  }
  const SLIDE_MS = 6500;
  host.innerHTML = `
    <div class="story" tabindex="0">
      <div class="story-stage">
        ${slides.map((s, i) => `<figure class="story-slide ${i === 0 ? 'active' : ''}" data-i="${i}" style="--kb:${i % 4}">
          <img src="${escapeHTML(s.src)}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" onerror="this.closest('figure').classList.add('broken')" />
        </figure>`).join('')}
        <div class="story-shade"></div>
        <div class="story-title">
          <span class="badge">${icon('film')} ${t('media.story')}</span>
          <h3>${escapeHTML(L(place))}</h3>
          <p class="story-caption">${escapeHTML(slides[0].caption || '')}</p>
        </div>
        <div class="story-bars">${slides.map(() => '<span><i></i></span>').join('')}</div>
        <button class="story-play" aria-label="play">${icon('play')}</button>
        <p class="story-credit"></p>
      </div>
      <div class="story-controls">
        <button class="icon-btn plain" data-st="toggle">${icon('play')}</button>
        <label class="switch"><input type="checkbox" data-st="voice" checked /><span></span> ${t('media.withVoice')}</label>
        <span class="spacer"></span>
        <button class="icon-btn plain" data-st="full" title="${t('media.fullscreen')}">${icon('maximize')}</button>
      </div>
    </div>`;
  const root = host.querySelector('.story');
  const figs = [...root.querySelectorAll('.story-slide')];
  const bars = [...root.querySelectorAll('.story-bars i')];
  const caption = root.querySelector('.story-caption');
  const credit = root.querySelector('.story-credit');
  let idx = 0;
  let playing = false;
  let elapsed = 0;
  let last = 0;
  let raf = 0;

  const show = (i) => {
    idx = (i + slides.length) % slides.length;
    figs.forEach((f, k) => f.classList.toggle('active', k === idx));
    bars.forEach((b, k) => { b.style.width = k < idx ? '100%' : '0%'; });
    caption.textContent = slides[idx].caption || '';
    credit.textContent = slides[idx].author ? `© ${slides[idx].author}${slides[idx].license ? ' · ' + slides[idx].license : ''}` : '';
    elapsed = 0;
  };
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (!playing) { last = now; return; }
    elapsed += now - (last || now);
    last = now;
    bars[idx].style.width = `${Math.min(100, (elapsed / SLIDE_MS) * 100)}%`;
    if (elapsed >= SLIDE_MS) {
      if (idx === slides.length - 1) { setPlaying(false); show(0); return; }
      show(idx + 1);
    }
  };
  const setPlaying = (on) => {
    playing = on;
    root.classList.toggle('playing', on);
    root.querySelector('[data-st="toggle"]').innerHTML = icon(on ? 'pause' : 'play');
    const voice = root.querySelector('[data-st="voice"]').checked;
    if (voice) {
      if (on) guidePlayer.load(place).then(() => { if (!guidePlayer.playing && playing) guidePlayer.play(); });
      else if (guidePlayer.place?.id === place.id) guidePlayer.pause();
    }
  };
  root.querySelector('.story-play').onclick = () => setPlaying(true);
  root.querySelector('[data-st="toggle"]').onclick = () => setPlaying(!playing);
  root.querySelector('[data-st="voice"]').onchange = (e) => {
    if (!e.target.checked && guidePlayer.place?.id === place.id) guidePlayer.pause();
    else if (e.target.checked && playing) guidePlayer.load(place);
  };
  root.querySelector('[data-st="full"]').onclick = () => {
    const el = root.querySelector('.story-stage');
    document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.();
  };
  root.querySelector('.story-stage').addEventListener('click', (e) => {
    if (e.target.closest('.story-play')) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!playing) return setPlaying(true);
    show(e.clientX - r.left < r.width / 3 ? idx - 1 : idx + 1);
  });
  show(0);
  raf = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(raf); playing = false; };
}

/* ---------------------------------------------------------
   Video panel
--------------------------------------------------------- */
function videoPanel(root, place) {
  let cleanup = () => {};
  root.innerHTML = `<div class="media-loading"><span class="spinner"></span> ${t('media.loadingMedia')}</div>`;
  loadMedia(place).then((m) => {
    if (!root.isConnected) return;
    const videos = m.videos || [];
    root.innerHTML = `
      <div class="story-host"></div>
      <div class="section-title"><h2>${icon('film')} ${t('media.videos')}</h2><span class="small muted">${videos.length || ''}</span></div>
      ${videos.length ? `
        <div class="video-main"></div>
        <div class="video-list">
          ${videos.map((v, i) => `<button class="video-thumb ${i === 0 ? 'active' : ''}" data-v="${i}">
            <span class="vt-img">${v.thumb ? `<img src="${escapeHTML(v.thumb)}" alt="" loading="lazy" />` : ''}<i>${icon('play')}</i></span>
            <span class="vt-title">${escapeHTML(v.title || '')}</span>
          </button>`).join('')}
        </div>` : `<p class="small muted media-empty">${t('media.noVideos')}</p>`}
      <div class="media-links">
        <a class="btn btn-soft btn-sm" href="${escapeHTML(m.youtube_search_url)}" target="_blank" rel="noopener">${icon('play')} ${t('media.moreYoutube')}</a>
        <a class="btn btn-ghost btn-sm" href="${escapeHTML(m.street_view_url)}" target="_blank" rel="noopener">${icon('eye')} ${t('media.streetView')}</a>
        <a class="btn btn-ghost btn-sm" href="${escapeHTML(m.google_earth_url)}" target="_blank" rel="noopener">${icon('globe')} ${t('media.earth')}</a>
      </div>`;
    cleanup = storyPlayer(root.querySelector('.story-host'), place, m.photos || []);
    const main = root.querySelector('.video-main');
    const playVideo = (i, autoplay = false) => {
      const v = videos[i];
      root.querySelectorAll('.video-thumb').forEach((b) => b.classList.toggle('active', Number(b.dataset.v) === i));
      if (v.type === 'youtube') {
        main.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?rel=0&modestbranding=1${autoplay ? '&autoplay=1' : ''}&hl=${state.lang}" title="${escapeHTML(v.title || '')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
      } else {
        main.innerHTML = `<video src="${escapeHTML(v.url)}" poster="${escapeHTML(v.thumb || '')}" controls playsinline preload="metadata" ${autoplay ? 'autoplay' : ''}></video>
          ${v.author ? `<p class="tiny muted" style="margin-top:6px">© ${escapeHTML(v.author)} · ${escapeHTML(v.license || '')} · <a href="${escapeHTML(v.page)}" target="_blank" rel="noopener">Wikimedia Commons</a></p>` : ''}`;
      }
    };
    if (videos.length) {
      playVideo(0);
      root.querySelectorAll('.video-thumb').forEach((b) => { b.onclick = () => playVideo(Number(b.dataset.v), true); });
    }
  }).catch((err) => {
    if (root.isConnected) root.innerHTML = `<p class="small muted media-empty">${escapeHTML(err.message || t('common.error'))}</p>`;
  });
  return () => cleanup();
}

/* ---------------------------------------------------------
   Photo gallery + lightbox
--------------------------------------------------------- */
function photoPanel(root, place) {
  root.innerHTML = `<div class="media-loading"><span class="spinner"></span> ${t('media.loadingMedia')}</div>`;
  loadMedia(place).then((m) => {
    if (!root.isConnected) return;
    const photos = m.photos || [];
    if (!photos.length) { root.innerHTML = `<p class="small muted media-empty">${t('media.noPhotos')}</p>`; return; }
    root.innerHTML = `<div class="gallery">${photos.map((p, i) => `
      <button class="gallery-item ${i === 0 ? 'wide' : ''}" data-p="${i}" style="--i:${i}">
        <img src="${escapeHTML(p.thumb)}" alt="${escapeHTML(p.title)}" loading="lazy" onerror="this.parentElement.remove()" />
        <span>${escapeHTML(p.author ? '© ' + p.author : p.title)}</span>
      </button>`).join('')}</div>
      <p class="tiny muted" style="margin-top:8px">${t('media.source')}: Wikimedia Commons (CC)</p>`;
    root.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => openLightbox(photos, Number(b.dataset.p)); });
  }).catch(() => { if (root.isConnected) root.innerHTML = `<p class="small muted media-empty">${t('media.noPhotos')}</p>`; });
  return () => {};
}

function openLightbox(photos, start) {
  let i = start;
  const el = document.createElement('div');
  el.className = 'lightbox';
  const paint = () => {
    const p = photos[i];
    el.innerHTML = `
      <button class="lb-close" aria-label="close">${icon('x')}</button>
      <button class="lb-nav prev" aria-label="prev">${icon('chevronRight')}</button>
      <figure><img src="${escapeHTML(p.thumb)}" alt="${escapeHTML(p.title)}" />
        <figcaption>${escapeHTML(p.title)}${p.author ? ` · ${t('media.photoBy')}: ${escapeHTML(p.author)}` : ''}${p.license ? ` · ${escapeHTML(p.license)}` : ''}
        · <a href="${escapeHTML(p.page)}" target="_blank" rel="noopener">Commons</a> · ${i + 1}/${photos.length}</figcaption></figure>
      <button class="lb-nav next" aria-label="next">${icon('chevronRight')}</button>`;
  };
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'ArrowRight') { i = (i + 1) % photos.length; paint(); }
    if (e.key === 'ArrowLeft') { i = (i - 1 + photos.length) % photos.length; paint(); }
  };
  el.addEventListener('click', (e) => {
    if (e.target.closest('.lb-close') || e.target === el) return close();
    if (e.target.closest('.lb-nav.next')) { i = (i + 1) % photos.length; paint(); }
    if (e.target.closest('.lb-nav.prev')) { i = (i - 1 + photos.length) % photos.length; paint(); }
  });
  document.addEventListener('keydown', onKey, true);
  paint();
  document.body.appendChild(el);
}

/* ---------------------------------------------------------
   Public: tabbed media block used in place details
--------------------------------------------------------- */
export const MEDIA_TABS = [
  { key: 'info', icon: 'info', label: 'media.tab.info' },
  { key: 'audio', icon: 'headphones', label: 'media.tab.audio' },
  { key: 'video', icon: 'film', label: 'media.tab.video' },
  { key: 'photos', icon: 'image', label: 'media.tab.photos' },
  { key: 'tour3d', icon: 'cube', label: 'media.tab.3d' }
];

export function mediaTabsHTML(active = 'info') {
  return `<div class="media-tabs" role="tablist">
    ${MEDIA_TABS.map((tab) => `<button role="tab" class="media-tab ${tab.key === active ? 'active' : ''}" data-mtab="${tab.key}">${icon(tab.icon)}<span>${t(tab.label)}</span></button>`).join('')}
    <span class="media-tab-ink"></span>
  </div>`;
}

export function bindMediaTabs(container, place, { initial = 'info', onTour3d } = {}) {
  const panels = {
    info: container.querySelector('[data-mpanel="info"]'),
    audio: container.querySelector('[data-mpanel="audio"]'),
    video: container.querySelector('[data-mpanel="video"]'),
    photos: container.querySelector('[data-mpanel="photos"]')
  };
  const cleanups = {};
  const ink = container.querySelector('.media-tab-ink');
  const moveInk = () => {
    const btn = container.querySelector('.media-tab.active');
    if (btn && ink) { ink.style.width = `${btn.offsetWidth}px`; ink.style.transform = `translateX(${btn.offsetLeft}px)`; }
  };
  const activate = (key) => {
    if (key === 'tour3d') { onTour3d?.(); return; }
    container.querySelectorAll('.media-tab').forEach((b) => b.classList.toggle('active', b.dataset.mtab === key));
    Object.entries(panels).forEach(([k, el]) => { if (el) el.hidden = k !== key; });
    if (!cleanups[key] && key !== 'info') {
      const fn = key === 'audio' ? audioPanel : key === 'video' ? videoPanel : photoPanel;
      cleanups[key] = fn(panels[key], place) || (() => {});
    }
    requestAnimationFrame(moveInk);
  };
  container.querySelectorAll('.media-tab').forEach((b) => { b.onclick = () => activate(b.dataset.mtab); });
  activate(initial);
  return () => Object.values(cleanups).forEach((fn) => fn?.());
}
