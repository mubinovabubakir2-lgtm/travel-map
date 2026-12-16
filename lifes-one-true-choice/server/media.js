// =========================================================
//  Life’s One True Choice v2 — media: audio-gid matni, foto, video, TTS
//
//  Kalitsiz ishlaydi:  Wikipedia (matn), Wikimedia Commons (foto/video)
//  Ixtiyoriy kalitlar (.env):
//    YOUTUBE_API_KEY                         → ilova ichida YouTube videolari
//    GEMINI_TTS_KEY (yoki GEMINI_API_KEY)    → Gemini TTS: tabiiy ovoz
//    AZURE_SPEECH_KEY + AZURE_SPEECH_REGION  → tabiiy o'zbekcha ovoz (uz-UZ)
//    TTS_PROVIDER=gemini|azure|browser       → majburan tanlash
// =========================================================
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cacheGet, cacheSet } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UA = 'LifesOneTrueChoice/2.0 (educational travel app)';
const DAY = 86_400_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, attempt = 0) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
  if (res.status === 429 && attempt < 2) {
    await sleep(1500 * (attempt + 1));
    return getJSON(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const wikiApi = (lang, params) => {
  const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({ format: 'json', formatversion: '2', redirects: '1', ...params });
  return url;
};

function trimSentences(text, max = 900) {
  const clean = String(text || '')
    .replace(/\s*\([^)]*\)/g, (m) => (m.length > 60 ? '' : m)) // drop long parenthesised pronunciations
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 200 ? cut.slice(0, end + 1) : cut + '…';
}

/* ---------------------------------------------------------
   Wikipedia extract in the requested language
--------------------------------------------------------- */
async function wikiExtract(enTitle, lang) {
  if (!enTitle) return null;
  const base = await getJSON(wikiApi('en', {
    action: 'query', prop: 'extracts|langlinks', exintro: '1', explaintext: '1',
    lllang: lang === 'en' ? 'ru' : lang, titles: enTitle
  }));
  const page = base?.query?.pages?.[0];
  if (!page || page.missing) return null;

  if (lang === 'en') {
    return { text: page.extract, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`, lang: 'en' };
  }
  const local = page.langlinks?.[0]?.title;
  if (local) {
    try {
      const data = await getJSON(wikiApi(lang, { action: 'query', prop: 'extracts', exintro: '1', explaintext: '1', titles: local }));
      const lp = data?.query?.pages?.[0];
      if (lp?.extract && lp.extract.length > 80) {
        return { text: lp.extract, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(local.replace(/ /g, '_'))}`, lang };
      }
    } catch { /* fall back to English */ }
  }
  return { text: page.extract, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`, lang: 'en' };
}

const LABELS = {
  uz: { intro: 'Tanishuv', history: 'Tarix va qiziqarli faktlar', practical: 'Amaliy maʼlumot', tip: 'Gid maslahati',
    welcome: (n, c) => `Xush kelibsiz! Hozir siz ${n} haqida audio-gidni tinglayapsiz. Bu joy ${c} hududida joylashgan.`,
    hours: 'Ish vaqti', fee: 'Kirish narxi', best: 'Borish uchun eng yaxshi vaqt',
    tip1: 'Olomondan qochish uchun ertalab erta boring, suv va qulay poyabzal oling.',
    tip2: 'Mahalliy gid yollasangiz, joyning afsonalari va yashirin burchaklarini bilib olasiz.',
    end: 'Sayohatingiz maroqli o‘tsin!' },
  ru: { intro: 'Знакомство', history: 'История и интересные факты', practical: 'Практическая информация', tip: 'Совет гида',
    welcome: (n, c) => `Добро пожаловать! Вы слушаете аудиогид о месте «${n}». Оно находится в регионе ${c}.`,
    hours: 'Часы работы', fee: 'Стоимость входа', best: 'Лучшее время для визита',
    tip1: 'Приходите рано утром, чтобы избежать толп; возьмите воду и удобную обувь.',
    tip2: 'Местный гид расскажет легенды и покажет скрытые уголки.',
    end: 'Приятного путешествия!' },
  en: { intro: 'Introduction', history: 'History and fun facts', practical: 'Practical info', tip: 'Guide’s tip',
    welcome: (n, c) => `Welcome! You are listening to the audio guide for ${n}, located in ${c}.`,
    hours: 'Opening hours', fee: 'Entrance fee', best: 'Best time to visit',
    tip1: 'Arrive early in the morning to beat the crowds, and bring water and comfortable shoes.',
    tip2: 'A local guide will share legends and show you hidden corners.',
    end: 'Enjoy your journey!' }
};

export async function getGuide(place, lang = 'uz') {
  const key = `guide:${place.id}:${lang}`;
  const cached = cacheGet(key, 14 * DAY);
  if (cached) return cached;

  const L = LABELS[lang] || LABELS.uz;
  const name = lang === 'ru' ? (place.name_ru || place.name) : lang === 'en' ? (place.name_en || place.name) : place.name;
  const country = lang === 'ru' ? place.country_ru : lang === 'en' ? place.country_en : place.country_uz;
  const desc = place[`description_${lang}`] || place.description_uz || '';

  let wiki = null;
  try { wiki = await wikiExtract(place.wiki || place.name_en, lang); } catch { /* offline */ }

  const chapters = [
    { key: 'intro', title: L.intro, text: `${L.welcome(name, [place.city, country].filter(Boolean).join(', '))} ${desc}` }
  ];
  if (wiki?.text) chapters.push({ key: 'history', title: L.history, text: trimSentences(wiki.text, 1100) });
  chapters.push({
    key: 'practical',
    title: L.practical,
    text: [
      place.hours ? `${L.hours}: ${place.hours}.` : '',
      place.entrance_fee ? `${L.fee}: ${place.entrance_fee}.` : '',
      place.best_time ? `${L.best}: ${place.best_time}.` : ''
    ].filter(Boolean).join(' ')
  });
  chapters.push({ key: 'tip', title: L.tip, text: `${L.tip1} ${L.tip2} ${L.end}` });

  const guide = {
    place_id: place.id,
    lang,
    title: name,
    chapters,
    source: wiki?.text ? 'wikipedia' : 'local',
    source_url: wiki?.url || null,
    source_lang: wiki?.lang || lang
  };
  // Cache only complete guides so a temporary Wikipedia outage is retried later.
  if (wiki?.text) cacheSet(key, guide);
  return guide;
}

/* ---------------------------------------------------------
   Photos + videos
--------------------------------------------------------- */
const BAD_FILE = /(flag|map|locator|location|logo|icon|coat[_ ]of[_ ]arms|emblem|seal|symbol|diagram|plan\b|\.svg$|\.tif|\.pdf$|commons-logo|wiki)/i;

async function commonsInfo(titles) {
  if (!titles.length) return [];
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata', iiurlwidth: '1280', titles: titles.slice(0, 40).join('|')
  });
  const data = await getJSON(url);
  return (data?.query?.pages || []).filter((p) => p.imageinfo?.[0]).map((p) => {
    const info = p.imageinfo[0];
    const meta = info.extmetadata || {};
    const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').trim();
    return {
      title: p.title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
      url: info.url,
      thumb: info.thumburl || info.url,
      mime: info.mime,
      width: info.width,
      height: info.height,
      author: strip(meta.Artist?.value).slice(0, 80),
      license: strip(meta.LicenseShortName?.value),
      page: info.descriptionurl
    };
  });
}

async function pageFiles(enTitle) {
  const data = await getJSON(wikiApi('en', { action: 'query', prop: 'images', imlimit: '60', titles: enTitle }));
  return (data?.query?.pages?.[0]?.images || []).map((i) => i.title.replace(/^(File|Image):/, 'File:'));
}

async function commonsSearch(query, limit = 12) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', list: 'search',
    srnamespace: '6', srlimit: String(limit), srsearch: query
  });
  const data = await getJSON(url);
  return (data?.query?.search || []).map((s) => s.title);
}

async function youtubeSearch(query, lang) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({
    key, part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '6',
    q: query, relevanceLanguage: lang === 'uz' ? 'uz' : lang, safeSearch: 'strict'
  });
  const data = await getJSON(url);
  return (data?.items || []).map((v) => ({
    type: 'youtube',
    id: v.id.videoId,
    title: v.snippet.title.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'),
    channel: v.snippet.channelTitle,
    thumb: v.snippet.thumbnails?.high?.url || v.snippet.thumbnails?.medium?.url
  }));
}

export async function getMedia(place, lang = 'uz') {
  const key = `media:${place.id}:${process.env.YOUTUBE_API_KEY ? 'yt' : 'free'}:${lang}`;
  const cached = cacheGet(key, 7 * DAY);
  if (cached) return cached;

  const enTitle = place.wiki || place.name_en || place.name;
  const searchName = place.name_en || place.name;
  const out = { photos: [], videos: [], errors: [] };

  // 1) curated video id
  if (place.video_id) out.videos.push({ type: 'youtube', id: place.video_id, title: searchName, thumb: `https://i.ytimg.com/vi/${place.video_id}/hqdefault.jpg` });

  // 2) YouTube Data API (optional key)
  try {
    const yt = await youtubeSearch(`${searchName} ${place.country_en || ''} travel 4K`, lang);
    for (const v of yt) if (!out.videos.some((x) => x.id === v.id)) out.videos.push(v);
  } catch (err) { out.errors.push(`youtube: ${err.message}`); }

  // 3) Wikimedia Commons: files on the Wikipedia page + a Commons search
  try {
    let files = await pageFiles(enTitle);
    files = files.filter((f) => !BAD_FILE.test(f));
    let search = [];
    if (files.length < 6) {
      try { search = await commonsSearch(`${searchName} ${place.country_en || ''}`, 14); } catch { /* optional */ }
    }
    const all = [...new Set([...files, ...search.filter((f) => !BAD_FILE.test(f))])];
    const infos = await commonsInfo(all);
    for (const item of infos) {
      if (/^video\//.test(item.mime) || /\.(webm|ogv)$/i.test(item.url)) {
        out.videos.push({ type: 'file', url: item.url, thumb: item.thumb, title: item.title, author: item.author, license: item.license, page: item.page });
      } else if (/^image\/(jpeg|png|webp)/.test(item.mime) && item.width >= 600) {
        out.photos.push(item);
      }
    }
  } catch (err) { out.errors.push(`commons: ${err.message}`); }

  out.photos = out.photos.slice(0, 14);
  out.videos = out.videos.slice(0, 8);
  out.youtube_search_url = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${searchName} ${place.country_en || ''} 4K`)}`;
  out.youtube_enabled = Boolean(process.env.YOUTUBE_API_KEY);
  out.street_view_url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${place.lat},${place.lon}`;
  out.google_earth_url = `https://earth.google.com/web/search/${encodeURIComponent(`${place.lat},${place.lon}`)}`;

  if (!out.errors.length) cacheSet(key, out);
  return out;
}

/* ---------------------------------------------------------
   TTS — Azure Speech (optional). Browser speech is the fallback.
--------------------------------------------------------- */
const VOICES = {
  uz: { locale: 'uz-UZ', voice: 'uz-UZ-MadinaNeural' },
  ru: { locale: 'ru-RU', voice: 'ru-RU-SvetlanaNeural' },
  en: { locale: 'en-US', voice: 'en-US-JennyNeural' }
};

const geminiKey = () => process.env.GEMINI_TTS_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
const azureReady = () => Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);

export function ttsProvider() {
  const forced = (process.env.TTS_PROVIDER || '').toLowerCase();
  if (forced === 'browser') return 'browser';
  if (forced === 'gemini' && geminiKey()) return 'gemini';
  if (forced === 'azure' && azureReady()) return 'azure';
  if (process.env.GEMINI_TTS_KEY) return 'gemini';
  if (azureReady()) return 'azure';
  if (geminiKey()) return 'gemini';
  return 'browser';
}

const ttsDir = path.join(__dirname, '..', 'data', 'tts');

const xmlEscape = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

async function azureSynth(text, lang) {
  const v = VOICES[lang] || VOICES.uz;
  const ssml = `<speak version="1.0" xml:lang="${v.locale}"><voice name="${v.voice}"><prosody rate="-4%">${xmlEscape(text)}</prosody></voice></speak>`;
  const res = await fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'LifesOneTrueChoice'
    },
    body: ssml,
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`Azure TTS HTTP ${res.status}`);
  return { buf: Buffer.from(await res.arrayBuffer()), type: 'audio/mpeg', ext: 'mp3' };
}

// --- Gemini TTS -------------------------------------------------------------
const GEMINI_TTS_MODELS = () => [
  process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts',
  'gemini-2.5-flash-preview-tts'
].filter((m, i, a) => a.indexOf(m) === i);
const LANG_NAME = { uz: 'Uzbek', ru: 'Russian', en: 'English' };

function pcmToWav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function geminiSynth(text, lang) {
  const voice = process.env.GEMINI_TTS_VOICE || 'Kore';
  const prompt = `Read the following ${LANG_NAME[lang] || 'Uzbek'} text aloud in a warm, calm, friendly museum tour guide voice, with natural pauses:\n\n${text}`;
  let lastErr;
  for (const model of GEMINI_TTS_MODELS()) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
          }
        }),
        signal: AbortSignal.timeout(90000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`Gemini TTS ${model} HTTP ${res.status}: ${data.error?.message?.slice(0, 120) || ''}`);
      const inline = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
      if (!inline?.data) throw new Error(`Gemini TTS ${model}: audio yo'q`);
      const raw = Buffer.from(inline.data, 'base64');
      const mime = inline.mimeType || '';
      if (/wav/i.test(mime) || raw.subarray(0, 4).toString() === 'RIFF') return { buf: raw, type: 'audio/wav', ext: 'wav' };
      if (/mpeg|mp3/i.test(mime)) return { buf: raw, type: 'audio/mpeg', ext: 'mp3' };
      const rate = Number(/rate=(\d+)/.exec(mime)?.[1] || 24000);
      return { buf: pcmToWav(raw, rate), type: 'audio/wav', ext: 'wav' };
    } catch (err) {
      lastErr = err;
      console.warn('[tts]', err.message);
    }
  }
  throw lastErr || new Error('Gemini TTS ishlamadi');
}

const inflight = new Map();

// Returns { buf, type } or null when no server voice is configured. Results are cached on disk.
export async function synthesize(text, lang = 'uz') {
  const provider = ttsProvider();
  if (provider === 'browser') return null;
  const voiceId = provider === 'azure' ? (VOICES[lang] || VOICES.uz).voice : `gemini:${process.env.GEMINI_TTS_VOICE || 'Kore'}:${lang}`;
  const hash = crypto.createHash('sha1').update(`${voiceId}|${text}`).digest('hex');
  for (const [ext, type] of [['mp3', 'audio/mpeg'], ['wav', 'audio/wav']]) {
    const file = path.join(ttsDir, `${hash}.${ext}`);
    if (fs.existsSync(file)) return { buf: fs.readFileSync(file), type };
  }
  if (inflight.has(hash)) return inflight.get(hash);
  const job = (provider === 'azure' ? azureSynth(text, lang) : geminiSynth(text, lang))
    .then((out) => {
      fs.mkdirSync(ttsDir, { recursive: true });
      fs.writeFileSync(path.join(ttsDir, `${hash}.${out.ext}`), out.buf);
      return { buf: out.buf, type: out.type };
    })
    .finally(() => inflight.delete(hash));
  inflight.set(hash, job);
  return job;
}
