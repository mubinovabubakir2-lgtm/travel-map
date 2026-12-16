import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { seedIfNeeded } from './seed.js';
import { hashPassword, verifyPassword, createSession, destroySession, currentUser, requireUser } from './auth.js';
import { getGuide, getMedia, synthesize, ttsProvider } from './media.js';
import { registerCrafts } from './crafts.js';
import { applyPlaceImages } from './place-images.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 4173);

// Load .env (project root) if present: GEMINI_API_KEY, OPENAI_API_KEY, AI_MODEL...
try {
  process.loadEnvFile(path.join(__dirname, '..', '.env'));
} catch { /* no .env file */ }

seedIfNeeded();
applyPlaceImages();

app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, '..', 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  etag: process.env.NODE_ENV === 'production',
  index: 'index.html'
}));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const norm = (v) => String(v || '').toLowerCase().replace(/[‘’'`´]/g, "'").replace(/\s+/g, ' ').trim();

function roundCoord(value) {
  return Math.round(num(value) * 100) / 100;
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const userPublic = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  avatar_color: u.avatar_color,
  language: u.language,
  currency: u.currency,
  theme: u.theme,
  season: u.season,
  created_at: u.created_at
});

// ---------------------------------------------------------------------------
// AUTH
// ---------------------------------------------------------------------------

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.post('/api/auth/register', wrap((req, res) => {
  const name = str(req.body.name, 80);
  const email = str(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2) return res.status(400).json({ error: "Ism kamida 2 ta harfdan iborat bo'lishi kerak" });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: "Email noto'g'ri kiritilgan" });
  if (password.length < 6) return res.status(400).json({ error: "Parol kamida 6 ta belgidan iborat bo'lishi kerak" });

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan' });

  const colors = ['#168b83', '#d94b86', '#c18a27', '#6366f1', '#0ea5e9', '#ef6c4d'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const result = db.prepare('INSERT INTO users (name, email, password_hash, avatar_color) VALUES (?,?,?,?)')
    .run(name, email, hashPassword(password), color);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(result.lastInsertRowid));
  createSession(res, user.id);
  res.json({ user: userPublic(user) });
}));

app.post('/api/auth/login', wrap((req, res) => {
  const email = str(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
  }
  createSession(res, user.id);
  res.json({ user: userPublic(user) });
}));

app.post('/api/auth/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = currentUser(req);
  res.json({ user: user ? userPublic(user) : null });
});

app.patch('/api/me', requireUser, wrap((req, res) => {
  const fields = [];
  const values = [];
  const b = req.body || {};

  if (b.name !== undefined) {
    const name = str(b.name, 80);
    if (name.length < 2) return res.status(400).json({ error: 'Ism juda qisqa' });
    fields.push('name = ?'); values.push(name);
  }
  if (b.language !== undefined) {
    if (!['uz', 'ru', 'en'].includes(b.language)) return res.status(400).json({ error: 'Til qo‘llab-quvvatlanmaydi' });
    fields.push('language = ?'); values.push(b.language);
  }
  if (b.currency !== undefined) {
    if (!db.prepare('SELECT 1 FROM currencies WHERE code = ?').get(str(b.currency, 6).toUpperCase())) {
      return res.status(400).json({ error: 'Valyuta topilmadi' });
    }
    fields.push('currency = ?'); values.push(str(b.currency, 6).toUpperCase());
  }
  if (b.theme !== undefined) {
    if (!['light', 'dark', 'auto'].includes(b.theme)) return res.status(400).json({ error: 'Mavzu noto‘g‘ri' });
    fields.push('theme = ?'); values.push(b.theme);
  }
  if (b.season !== undefined) {
    if (!['spring', 'summer', 'autumn', 'winter', 'auto'].includes(b.season)) return res.status(400).json({ error: 'Fasl noto‘g‘ri' });
    fields.push('season = ?'); values.push(b.season);
  }
  if (!fields.length) return res.status(400).json({ error: 'O‘zgartirish uchun ma’lumot yo‘q' });

  values.push(req.user.id);
  db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: userPublic(user) });
}));

app.get('/api/me/stats', requireUser, (req, res) => {
  const id = req.user.id;
  const one = (sql) => Object.values(db.prepare(sql).get(id))[0] || 0;
  res.json({
    trips: one('SELECT COUNT(*) FROM trips WHERE user_id = ?'),
    favorites: one('SELECT COUNT(*) FROM favorites WHERE user_id = ?'),
    reviews: one('SELECT COUNT(*) FROM reviews WHERE user_id = ?'),
    posts: one('SELECT COUNT(*) FROM posts WHERE user_id = ?'),
    expenses: one('SELECT COUNT(*) FROM expenses WHERE user_id = ?')
  });
});

// ---------------------------------------------------------------------------
// REFERENCE DATA
// ---------------------------------------------------------------------------

app.get('/api/countries', (req, res) => {
  const rows = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM places WHERE country_id = c.id) AS places,
           (SELECT COUNT(DISTINCT city) FROM places WHERE country_id = c.id) AS cities
    FROM countries c ORDER BY c.name_uz
  `).all();
  res.json({ countries: rows });
});

app.get('/api/countries/:code', (req, res) => {
  const country = db.prepare('SELECT * FROM countries WHERE code = ? COLLATE NOCASE').get(str(req.params.code, 3));
  if (!country) return res.status(404).json({ error: 'Davlat topilmadi' });
  const places = db.prepare('SELECT * FROM places WHERE country_id = ? ORDER BY featured DESC, rating DESC').all(country.id);
  const safety = db.prepare('SELECT * FROM safety WHERE country_id = ?').get(country.id) || null;
  res.json({ country, places, safety });
});

app.get('/api/cities', (req, res) => {
  const rows = db.prepare(`
    SELECT city, ROUND(AVG(lat), 4) AS lat, ROUND(AVG(lon), 4) AS lon,
           COUNT(*) AS count, MIN(country_id) AS country_id
    FROM (
      SELECT city, lat, lon, country_id FROM places WHERE city IS NOT NULL AND city <> ''
      UNION ALL
      SELECT city, lat, lon, country_id FROM services WHERE city IS NOT NULL AND city <> ''
    )
    GROUP BY city ORDER BY count DESC, city
  `).all();
  const countries = db.prepare('SELECT id, code, name_uz, name_en, name_ru, flag, timezone FROM countries').all();
  const byId = new Map(countries.map((c) => [c.id, c]));
  res.json({
    cities: rows.map((r) => ({
      city: r.city,
      lat: r.lat,
      lon: r.lon,
      count: r.count,
      country: byId.get(r.country_id) || null
    }))
  });
});

app.get('/api/currencies', (req, res) => {
  res.json({ currencies: db.prepare('SELECT * FROM currencies ORDER BY code').all() });
});

// ---------------------------------------------------------------------------
// PLACES
// ---------------------------------------------------------------------------

app.get('/api/places', wrap((req, res) => {
  const where = [];
  const params = [];
  const { type, country, city, q, free, open24, featured, limit, offset, sort, season } = req.query;

  if (type && type !== 'all') { where.push('p.type = ?'); params.push(str(type, 30)); }
  if (country && country !== 'all') { where.push('c.code = ? COLLATE NOCASE'); params.push(str(country, 3)); }
  if (city) { where.push('p.city = ? COLLATE NOCASE'); params.push(str(city, 80)); }
  if (q) {
    where.push('(p.name LIKE ? OR p.name_en LIKE ? OR p.city LIKE ? OR p.description_uz LIKE ?)');
    const like = `%${str(q, 80)}%`;
    params.push(like, like, like, like);
  }
  if (free === '1') where.push('p.free_entry = 1');
  if (open24 === '1') where.push('p.open_24_7 = 1');
  if (featured === '1') where.push('p.featured = 1');
  if (season && ['spring', 'summer', 'autumn', 'winter'].includes(season)) { where.push("(',' || p.seasons || ',') LIKE ?"); params.push(`%,${season},%`); }

  const order = sort === 'name' ? 'p.name ASC'
    : sort === 'rating' ? 'p.rating DESC'
      : 'p.featured DESC, p.rating DESC, p.reviews_count DESC';

  const lim = clamp(num(limit, 60), 1, 200);
  const off = clamp(num(offset, 0), 0, 10000);

  const sql = `
    SELECT p.*, c.code AS country_code, c.name_uz AS country_uz, c.name_en AS country_en,
           c.name_ru AS country_ru, c.flag, c.timezone
    FROM places p LEFT JOIN countries c ON c.id = p.country_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY ${order} LIMIT ? OFFSET ?`;
  const places = db.prepare(sql).all(...params, lim, off);
  res.json({ places, total: places.length });
}));

app.get('/api/places/:id', wrap((req, res) => {
  const place = db.prepare(`
    SELECT p.*, c.code AS country_code, c.name_uz AS country_uz, c.name_en AS country_en,
           c.name_ru AS country_ru, c.flag, c.timezone, c.currency AS country_currency
    FROM places p LEFT JOIN countries c ON c.id = p.country_id WHERE p.id = ?
  `).get(num(req.params.id));
  if (!place) return res.status(404).json({ error: 'Joy topilmadi' });

  const reviews = db.prepare(`
    SELECT r.*, u.name AS author, u.avatar_color FROM reviews r
    JOIN users u ON u.id = r.user_id WHERE r.place_id = ? ORDER BY r.created_at DESC LIMIT 20
  `).all(place.id);

  const services = db.prepare('SELECT * FROM services WHERE city = ? COLLATE NOCASE LIMIT 24').all(place.city || '')
    .map((s) => ({ ...s, distance_km: haversine(place.lat, place.lon, s.lat, s.lon) }))
    .filter((s) => s.distance_km <= 30)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, 8);

  const user = currentUser(req);
  const favorite = user ? !!db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND place_id = ?').get(user.id, place.id) : false;

  res.json({ place, reviews, services, favorite });
}));

// ---------------------------------------------------------------------------
// MEDIA: audio guide, photos/videos, TTS, feature config
// ---------------------------------------------------------------------------

function placeFull(id) {
  return db.prepare(`
    SELECT p.*, c.code AS country_code, c.name_uz AS country_uz, c.name_en AS country_en, c.name_ru AS country_ru, c.flag
    FROM places p LEFT JOIN countries c ON c.id = p.country_id WHERE p.id = ?
  `).get(num(id));
}

const pickLang = (v) => (['uz', 'ru', 'en'].includes(v) ? v : 'uz');

app.get('/api/config', (req, res) => {
  res.json({
    tts: ttsProvider(),
    youtube: Boolean(process.env.YOUTUBE_API_KEY),
    cesium_token: process.env.CESIUM_ION_TOKEN || null,
    ai: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.OPENAI_API_KEY)
  });
});

app.get('/api/places/:id/guide', wrap(async (req, res) => {
  const place = placeFull(req.params.id);
  if (!place) return res.status(404).json({ error: 'Joy topilmadi' });
  res.json({ guide: await getGuide(place, pickLang(req.query.lang)), tts: ttsProvider() });
}));

app.get('/api/places/:id/media', wrap(async (req, res) => {
  const place = placeFull(req.params.id);
  if (!place) return res.status(404).json({ error: 'Joy topilmadi' });
  res.json(await getMedia(place, pickLang(req.query.lang)));
}));

const ttsHits = new Map();
app.post('/api/tts', wrap(async (req, res) => {
  if (ttsProvider() === 'browser') return res.status(501).json({ error: 'TTS sozlanmagan', code: 'TTS_DISABLED' });
  const ip = req.ip || 'x';
  const now = Date.now();
  const hits = (ttsHits.get(ip) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 30) return res.status(429).json({ error: 'Juda ko‘p so‘rov, birozdan keyin urinib ko‘ring' });
  hits.push(now);
  ttsHits.set(ip, hits);

  const text = str(req.body.text, 1800);
  if (!text) return res.status(400).json({ error: 'Matn yo‘q' });
  try {
    const audio = await synthesize(text, pickLang(req.body.lang));
    if (!audio) return res.status(501).json({ error: 'TTS sozlanmagan', code: 'TTS_DISABLED' });
    res.set({ 'Content-Type': audio.type, 'Cache-Control': 'public, max-age=604800' });
    res.send(audio.buf);
  } catch (err) {
    console.warn('[tts]', err.message);
    res.status(502).json({ error: 'Ovoz xizmatiga ulanib bo‘lmadi', code: 'TTS_FAILED' });
  }
}));

app.get('/api/places/:id/reviews', (req, res) => {
  const rows = db.prepare(`
    SELECT r.*, u.name AS author, u.avatar_color FROM reviews r
    JOIN users u ON u.id = r.user_id WHERE r.place_id = ? ORDER BY r.created_at DESC LIMIT 50
  `).all(num(req.params.id));
  res.json({ reviews: rows });
});

app.post('/api/places/:id/reviews', requireUser, wrap((req, res) => {
  const place = db.prepare('SELECT * FROM places WHERE id = ?').get(num(req.params.id));
  if (!place) return res.status(404).json({ error: 'Joy topilmadi' });
  const rating = clamp(Math.round(num(req.body.rating)), 1, 5);
  const text = str(req.body.text, 600);
  if (!text) return res.status(400).json({ error: 'Izoh matnini kiriting' });

  db.prepare('INSERT INTO reviews (user_id, place_id, rating, text) VALUES (?,?,?,?)')
    .run(req.user.id, place.id, rating, text);
  const newRating = Math.round(((place.rating * place.reviews_count + rating) / (place.reviews_count + 1)) * 10) / 10;
  db.prepare('UPDATE places SET rating = ?, reviews_count = reviews_count + 1 WHERE id = ?').run(newRating, place.id);

  const review = db.prepare(`
    SELECT r.*, u.name AS author, u.avatar_color FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.id = last_insert_rowid()
  `).get();
  res.json({ review, rating: newRating });
}));

app.get('/api/reviews', wrap((req, res) => {
  const limit = clamp(num(req.query.limit, 10), 1, 50);
  const reviews = db.prepare(`
    SELECT r.*, u.name AS author, u.avatar_color, p.name AS place_name, p.city AS place_city,
           p.id AS place_id
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    JOIN places p ON p.id = r.place_id
    ORDER BY r.created_at DESC, r.id DESC LIMIT ?
  `).all(limit);
  res.json({ reviews });
}));

// ---------------------------------------------------------------------------
// SERVICES / NEARBY
// ---------------------------------------------------------------------------

app.get('/api/services', wrap((req, res) => {
  const where = [];
  const params = [];
  if (req.query.category && req.query.category !== 'all') { where.push('category = ?'); params.push(str(req.query.category, 30)); }
  if (req.query.city) { where.push('city = ? COLLATE NOCASE'); params.push(str(req.query.city, 80)); }
  if (req.query.q) {
    where.push('(name LIKE ? OR address LIKE ?)');
    const like = `%${str(req.query.q, 80)}%`;
    params.push(like, like);
  }
  const rows = db.prepare(`SELECT * FROM services ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY rating DESC LIMIT ${clamp(num(req.query.limit, 60), 1, 200)}`).all(...params);
  res.json({ services: rows });
}));

app.get('/api/nearby', wrap((req, res) => {
  const lat = num(req.query.lat);
  const lon = num(req.query.lon);
  const radius = clamp(num(req.query.radius, 8), 0.2, 200);
  const category = req.query.category && req.query.category !== 'all' ? str(req.query.category, 30) : null;
  const limit = clamp(num(req.query.limit, 60), 1, 200);
  if (!req.query.lat || !req.query.lon) return res.status(400).json({ error: 'lat va lon kerak' });

  let rows = db.prepare('SELECT * FROM services').all();
  if (category) rows = rows.filter((r) => r.category === category);
  rows = rows.map((r) => ({ ...r, distance_km: Math.round(haversine(lat, lon, r.lat, r.lon) * 10) / 10 }))
    .filter((r) => r.distance_km <= radius)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, limit);

  res.json({ services: rows, center: { lat, lon }, radius });
}));

// ---------------------------------------------------------------------------
// SEARCH
// ---------------------------------------------------------------------------

app.get('/api/search', wrap((req, res) => {
  const q = str(req.query.q, 80);
  if (q.length < 2) return res.json({ places: [], services: [], countries: [] });
  const like = `%${q}%`;
  const places = db.prepare(`
    SELECT p.id, p.name, p.name_en, p.city, p.lat, p.lon, p.type, p.rating, c.code AS country_code, c.flag
    FROM places p LEFT JOIN countries c ON c.id = p.country_id
    WHERE p.name LIKE ? OR p.name_en LIKE ? OR p.city LIKE ? ORDER BY p.featured DESC, p.rating DESC LIMIT 8
  `).all(like, like, like);
  const services = db.prepare(`
    SELECT s.id, s.name, s.city, s.category, s.lat, s.lon, s.rating, s.address
    FROM services s WHERE s.name LIKE ? OR s.city LIKE ? ORDER BY s.rating DESC LIMIT 6
  `).all(like, like);
  const countries = db.prepare(`
    SELECT code, name_uz, name_en, name_ru, capital_uz, capital_en, capital_ru, flag, lat, lon
    FROM countries WHERE name_uz LIKE ? OR name_en LIKE ? OR name_ru LIKE ? LIMIT 6
  `).all(like, like, like);
  res.json({ places, services, countries });
}));

// ---------------------------------------------------------------------------
// FAVORITES
// ---------------------------------------------------------------------------

app.get('/api/favorites', requireUser, (req, res) => {
  const places = db.prepare(`
    SELECT p.*, c.code AS country_code, c.name_uz AS country_uz, c.flag, f.created_at AS saved_at
    FROM favorites f JOIN places p ON p.id = f.place_id
    LEFT JOIN countries c ON c.id = p.country_id
    WHERE f.user_id = ? ORDER BY f.created_at DESC
  `).all(req.user.id);
  res.json({ places });
});

app.post('/api/favorites', requireUser, wrap((req, res) => {
  const placeId = num(req.body.place_id);
  if (!db.prepare('SELECT 1 FROM places WHERE id = ?').get(placeId)) return res.status(404).json({ error: 'Joy topilmadi' });
  db.prepare('INSERT OR IGNORE INTO favorites (user_id, place_id) VALUES (?,?)').run(req.user.id, placeId);
  res.json({ ok: true, favorite: true });
}));

app.delete('/api/favorites/:placeId', requireUser, (req, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND place_id = ?').run(req.user.id, num(req.params.placeId));
  res.json({ ok: true, favorite: false });
});

// ---------------------------------------------------------------------------
// TRIPS
// ---------------------------------------------------------------------------

function tripWithItems(userId, tripId) {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(tripId, userId);
  if (!trip) return null;
  const items = db.prepare(`
    SELECT ti.*, p.name AS place_name, p.city AS place_city, p.lat, p.lon, p.type, p.rating,
           c.flag, s.name AS service_name, s.category, s.address
    FROM trip_items ti
    LEFT JOIN places p ON p.id = ti.place_id
    LEFT JOIN countries c ON c.id = p.country_id
    LEFT JOIN services s ON s.id = ti.service_id
    WHERE ti.trip_id = ? ORDER BY ti.day, ti.position, ti.id
  `).all(tripId);
  return { ...trip, items };
}

app.get('/api/trips', requireUser, (req, res) => {
  const trips = db.prepare('SELECT * FROM trips WHERE user_id = ? ORDER BY COALESCE(start_date, created_at) DESC').all(req.user.id)
    .map((t) => tripWithItems(req.user.id, t.id));
  res.json({ trips });
});

app.post('/api/trips', requireUser, wrap((req, res) => {
  const title = str(req.body.title, 100);
  if (!title) return res.status(400).json({ error: 'Sayohat nomini kiriting' });
  const result = db.prepare(`INSERT INTO trips (user_id, title, country, city, start_date, end_date, notes)
    VALUES (?,?,?,?,?,?,?)`).run(req.user.id, title, str(req.body.country, 60), str(req.body.city, 60),
    str(req.body.start_date, 20) || null, str(req.body.end_date, 20) || null, str(req.body.notes, 800));
  res.json({ trip: tripWithItems(req.user.id, Number(result.lastInsertRowid)) });
}));

app.patch('/api/trips/:id', requireUser, wrap((req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!trip) return res.status(404).json({ error: 'Sayohat topilmadi' });
  const fields = [];
  const values = [];
  for (const key of ['title', 'country', 'city', 'start_date', 'end_date', 'notes']) {
    if (req.body[key] !== undefined) {
      fields.push(`${key} = ?`);
      values.push(str(req.body[key], key === 'notes' ? 800 : 120) || null);
    }
  }
  if (!fields.length) return res.status(400).json({ error: 'Ma’lumot yo‘q' });
  values.push(trip.id);
  db.prepare(`UPDATE trips SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  res.json({ trip: tripWithItems(req.user.id, trip.id) });
}));

app.delete('/api/trips/:id', requireUser, (req, res) => {
  db.prepare('DELETE FROM trips WHERE id = ? AND user_id = ?').run(num(req.params.id), req.user.id);
  res.json({ ok: true });
});

app.post('/api/trips/:id/items', requireUser, wrap((req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!trip) return res.status(404).json({ error: 'Sayohat topilmadi' });
  const placeId = req.body.place_id ? num(req.body.place_id) : null;
  const serviceId = req.body.service_id ? num(req.body.service_id) : null;
  if (!placeId && !serviceId) return res.status(400).json({ error: 'Joy tanlanmagan' });
  if (placeId && !db.prepare('SELECT 1 FROM places WHERE id = ?').get(placeId)) return res.status(404).json({ error: 'Joy topilmadi' });
  if (serviceId && !db.prepare('SELECT 1 FROM services WHERE id = ?').get(serviceId)) return res.status(404).json({ error: 'Xizmat topilmadi' });

  const next = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS p FROM trip_items WHERE trip_id = ? AND day = ?')
    .get(trip.id, clamp(num(req.body.day, 1), 1, 60)).p;
  db.prepare('INSERT INTO trip_items (trip_id, place_id, service_id, day, note, position) VALUES (?,?,?,?,?,?)')
    .run(trip.id, placeId, serviceId, clamp(num(req.body.day, 1), 1, 60), str(req.body.note, 300), next);
  res.json({ trip: tripWithItems(req.user.id, trip.id) });
}));

app.delete('/api/trips/:tripId/items/:itemId', requireUser, (req, res) => {
  const trip = db.prepare('SELECT id FROM trips WHERE id = ? AND user_id = ?').get(num(req.params.tripId), req.user.id);
  if (!trip) return res.status(404).json({ error: 'Sayohat topilmadi' });
  db.prepare('DELETE FROM trip_items WHERE id = ? AND trip_id = ?').run(num(req.params.itemId), trip.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// COMMUNITY
// ---------------------------------------------------------------------------

app.get('/api/posts', wrap((req, res) => {
  const user = currentUser(req);
  const limit = clamp(num(req.query.limit, 40), 1, 100);
  const posts = db.prepare(`
    SELECT p.*, u.name AS author, u.avatar_color, pl.name AS place_name, pl.city AS place_city,
      (SELECT COUNT(*) FROM post_likes WHERE post_id = p.id) AS likes,
      ${user ? 'EXISTS(SELECT 1 FROM post_likes WHERE post_id = p.id AND user_id = ?)' : '0'} AS liked
    FROM posts p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN places pl ON pl.id = p.place_id
    ORDER BY p.created_at DESC, p.id DESC LIMIT ?
  `).all(...(user ? [user.id, limit] : [limit]));
  res.json({ posts });
}));

app.post('/api/posts', requireUser, wrap((req, res) => {
  const text = str(req.body.text, 1000);
  if (!text) return res.status(400).json({ error: 'Matn kiriting' });
  const placeId = req.body.place_id ? num(req.body.place_id) : null;
  if (placeId && !db.prepare('SELECT 1 FROM places WHERE id = ?').get(placeId)) {
    return res.status(404).json({ error: 'Joy topilmadi' });
  }
  const r = db.prepare('INSERT INTO posts (user_id, place_id, text) VALUES (?,?,?)').run(req.user.id, placeId, text);
  const post = db.prepare(`
    SELECT p.*, u.name AS author, u.avatar_color, pl.name AS place_name, pl.city AS place_city, 0 AS likes, 0 AS liked
    FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN places pl ON pl.id = p.place_id WHERE p.id = ?
  `).get(Number(r.lastInsertRowid));
  res.json({ post });
}));

app.post('/api/posts/:id/like', requireUser, wrap((req, res) => {
  const postId = num(req.params.id);
  if (!db.prepare('SELECT 1 FROM posts WHERE id = ?').get(postId)) return res.status(404).json({ error: 'Post topilmadi' });
  const existing = db.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?').get(postId, req.user.id);
  if (existing) db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(postId, req.user.id);
  else db.prepare('INSERT INTO post_likes (post_id, user_id) VALUES (?,?)').run(postId, req.user.id);
  const likes = db.prepare('SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ?').get(postId).n;
  res.json({ liked: !existing, likes });
}));

app.delete('/api/posts/:id', requireUser, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(num(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post topilmadi' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'Ruxsat yo‘q' });
  db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// BUDGET
// ---------------------------------------------------------------------------

app.get('/api/expenses', requireUser, (req, res) => {
  const rows = db.prepare(`
    SELECT e.*, t.title AS trip_title FROM expenses e
    LEFT JOIN trips t ON t.id = e.trip_id
    WHERE e.user_id = ? ORDER BY e.date DESC, e.id DESC
  `).all(req.user.id);
  res.json({ expenses: rows });
});

app.post('/api/expenses', requireUser, wrap((req, res) => {
  const amount = num(req.body.amount);
  if (!(amount > 0)) return res.status(400).json({ error: 'Summa 0 dan katta bo‘lishi kerak' });
  const category = str(req.body.category, 30) || 'other';
  const currency = str(req.body.currency, 6).toUpperCase() || 'USD';
  if (!db.prepare('SELECT 1 FROM currencies WHERE code = ?').get(currency)) return res.status(400).json({ error: 'Valyuta topilmadi' });
  let tripId = req.body.trip_id ? num(req.body.trip_id) : null;
  if (tripId) {
    const trip = db.prepare('SELECT 1 FROM trips WHERE id = ? AND user_id = ?').get(tripId, req.user.id);
    if (!trip) tripId = null;
  }
  const r = db.prepare(`INSERT INTO expenses (user_id, trip_id, category, amount, currency, note, date)
    VALUES (?,?,?,?,?,?,?)`).run(req.user.id, tripId, category, amount, currency, str(req.body.note, 200),
    str(req.body.date, 12) || new Date().toISOString().slice(0, 10));
  res.json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(Number(r.lastInsertRowid)) });
}));

app.delete('/api/expenses/:id', requireUser, (req, res) => {
  db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(num(req.params.id), req.user.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// CURRENCY (live with static fallback)
// ---------------------------------------------------------------------------

const currencyCache = { at: 0, rates: null, source: 'static' };

async function loadRates() {
  if (currencyCache.rates && Date.now() - currencyCache.at < 3600_000) return currencyCache;
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(6000) });
    if (r.ok) {
      const data = await r.json();
      if (data && data.rates && data.rates.USD) {
        currencyCache.rates = data.rates;
        currencyCache.at = Date.now();
        currencyCache.source = 'live';
        return currencyCache;
      }
    }
  } catch { /* fall through to static */ }

  const rows = db.prepare('SELECT code, rate_usd FROM currencies').all();
  const rates = { USD: 1 };
  for (const row of rows) {
    if (row.code === 'USD') continue;
    rates[row.code] = row.rate_usd ? Math.round((1 / row.rate_usd) * 10000) / 10000 : null;
  }
  currencyCache.rates = rates;
  currencyCache.at = Date.now();
  currencyCache.source = 'static';
  return currencyCache;
}

function convertAmount(amount, from, to, rates) {
  const f = rates[from];
  const t = rates[to];
  if (!f || !t) throw new Error('Valyuta kursi mavjud emas');
  return (amount / f) * t;
}

app.get('/api/currency/rates', wrap(async (req, res) => {
  const cache = await loadRates();
  const list = db.prepare('SELECT code, name, symbol FROM currencies ORDER BY code').all();
  const rates = {};
  for (const c of list) {
    if (cache.rates[c.code]) rates[c.code] = cache.rates[c.code];
  }
  res.json({ base: 'USD', rates, source: cache.source, updated_at: new Date(cache.at).toISOString(), currencies: list });
}));

app.post('/api/currency/convert', wrap(async (req, res) => {
  const amount = num(req.body.amount);
  const from = str(req.body.from, 6).toUpperCase() || 'USD';
  const to = str(req.body.to, 6).toUpperCase() || 'UZS';
  const cache = await loadRates();
  const result = convertAmount(amount, from, to, cache.rates);
  res.json({ amount, from, to, result, rate: convertAmount(1, from, to, cache.rates), source: cache.source });
}));

// ---------------------------------------------------------------------------
// WEATHER (Open-Meteo proxy, 10 min cache)
// ---------------------------------------------------------------------------

const weatherCache = new Map();

const WEATHER_CODES = {
  0: ['Ochiq osmon', 'Clear sky', 'Ясно', '☀️'], 1: ['Asosan ochiq', 'Mainly clear', 'Малооблачно', '🌤'],
  2: ['Qisman bulutli', 'Partly cloudy', 'Переменная облачность', '⛅'], 3: ['Bulutli', 'Overcast', 'Облачно', '☁️'],
  45: ['Tuman', 'Fog', 'Туман', '🌫'], 48: ['Sovuq tuman', 'Rime fog', 'Изморозь', '🌫'],
  51: ['Yengil yomg‘ir', 'Light drizzle', 'Морось', '🌦'], 53: ['Yomg‘ir', 'Drizzle', 'Морось', '🌦'],
  55: ['Kuchli yomg‘ir', 'Dense drizzle', 'Сильная морось', '🌧'], 61: ['Yomg‘ir', 'Rain', 'Дождь', '🌧'],
  63: ['O‘rtacha yomg‘ir', 'Moderate rain', 'Умеренный дождь', '🌧'], 65: ['Kuchli yomg‘ir', 'Heavy rain', 'Ливень', '⛈'],
  71: ['Yengil qor', 'Light snow', 'Небольшой снег', '🌨'], 73: ['Qor', 'Snow', 'Снег', '🌨'],
  75: ['Kuchli qor', 'Heavy snow', 'Сильный снег', '❄️'], 80: ['Yomg‘ir', 'Rain showers', 'Ливни', '🌦'],
  81: ['Kuchli yomg‘ir', 'Rain showers', 'Ливни', '🌧'], 82: ['Jala', 'Violent showers', 'Сильные ливни', '⛈'],
  95: ['Momaqaldiroq', 'Thunderstorm', 'Гроза', '⛈'], 96: ['Do‘l', 'Thunderstorm with hail', 'Гроза с градом', '⛈'],
  99: ['Kuchli do‘l', 'Heavy hail', 'Сильный град', '⛈']
};

function weatherLabel(code, lang = 'uz') {
  const w = WEATHER_CODES[code] || ['Noma’lum', 'Unknown', 'Неизвестно', '🌡'];
  const idx = lang === 'ru' ? 2 : lang === 'en' ? 1 : 0;
  return { text: w[idx], icon: w[3] };
}

app.get('/api/weather', wrap(async (req, res) => {
  let lat = num(req.query.lat, NaN);
  let lon = num(req.query.lon, NaN);
  let cityName = str(req.query.city, 80);

  if ((!Number.isFinite(lat) || !Number.isFinite(lon)) && cityName) {
    const row = db.prepare(`SELECT lat, lon, city FROM (
      SELECT city, lat, lon FROM places WHERE city = ? COLLATE NOCASE
      UNION ALL SELECT city, lat, lon FROM services WHERE city = ? COLLATE NOCASE
    ) LIMIT 1`).get(cityName, cityName);
    if (!row) return res.status(404).json({ error: 'Shahar topilmadi' });
    lat = row.lat; lon = row.lon; cityName = row.city;
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return res.status(400).json({ error: 'lat/lon yoki city kerak' });

  const key = `${roundCoord(lat)},${roundCoord(lon)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.at < 600_000) return res.json(cached.data);

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat.toFixed(4));
  url.searchParams.set('longitude', lon.toFixed(4));
  url.searchParams.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m');
  url.searchParams.set('hourly', 'temperature_2m,weather_code,precipitation_probability');
  url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '7');

  let data;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('weather service error');
    data = await r.json();
  } catch {
    return res.status(502).json({ error: 'Ob-havo xizmatiga ulanib bo‘lmadi' });
  }

  const lang = ['uz', 'ru', 'en'].includes(req.query.lang) ? req.query.lang : 'uz';
  const nowIndex = (() => {
    const now = new Date();
    const local = new Date(now.toLocaleString('en-US', { timeZone: data.timezone || 'UTC' }));
    const hours = data.hourly.time.map((t) => t.slice(0, 13));
    const target = local.toISOString().slice(0, 13);
    const idx = hours.indexOf(target);
    return idx >= 0 ? idx : 0;
  })();

  const payload = {
    city: cityName || null,
    latitude: data.latitude,
    longitude: data.longitude,
    timezone: data.timezone,
    current: {
      temp: data.current.temperature_2m,
      feels: data.current.apparent_temperature,
      humidity: data.current.relative_humidity_2m,
      wind: data.current.wind_speed_10m,
      is_day: data.current.is_day,
      code: data.current.weather_code,
      ...weatherLabel(data.current.weather_code, lang)
    },
    hourly: data.hourly.time.slice(nowIndex, nowIndex + 24).map((time, i) => ({
      time,
      temp: data.hourly.temperature_2m[nowIndex + i],
      code: data.hourly.weather_code[nowIndex + i],
      rain: data.hourly.precipitation_probability[nowIndex + i]
    })),
    daily: data.daily.time.map((date, i) => ({
      date,
      code: data.daily.weather_code[i],
      max: data.daily.temperature_2m_max[i],
      min: data.daily.temperature_2m_min[i],
      rain: data.daily.precipitation_probability_max[i],
      sunrise: data.daily.sunrise[i],
      sunset: data.daily.sunset[i],
      ...weatherLabel(data.daily.weather_code[i], lang)
    })),
    updated_at: new Date().toISOString()
  };

  weatherCache.set(key, { at: Date.now(), data: payload });
  res.json(payload);
}));

// ---------------------------------------------------------------------------
// SAFETY, PHRASES, TIMEZONES
// ---------------------------------------------------------------------------

app.get('/api/safety', (req, res) => {
  const code = str(req.query.country, 3).toUpperCase();
  const row = db.prepare(`
    SELECT s.*, c.code, c.name_uz, c.name_en, c.name_ru, c.flag FROM safety s
    JOIN countries c ON c.id = s.country_id WHERE c.code = ? COLLATE NOCASE
  `).get(code);
  if (!row) return res.status(404).json({ error: 'Ma’lumot topilmadi' });
  res.json({ safety: row });
});

app.get('/api/phrases', (req, res) => {
  const rows = db.prepare('SELECT * FROM phrases ORDER BY category, id').all();
  res.json({ phrases: rows });
});

app.get('/api/timezones', (req, res) => {
  const codes = String(req.query.codes || '').split(',').map((c) => str(c, 3).toUpperCase()).filter(Boolean);
  const all = db.prepare('SELECT code, name_uz, name_en, name_ru, timezone, flag, capital_uz, capital_en FROM countries').all();
  const selected = codes.length ? all.filter((c) => codes.includes(c.code)) : all;
  const now = new Date();
  const zones = selected.filter((c) => c.timezone).map((c) => {
    let localTime = '—';
    let offset = '';
    try {
      localTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: c.timezone, hour: '2-digit', minute: '2-digit', hour12: false
      }).format(now);
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: c.timezone, timeZoneName: 'shortOffset' }).formatToParts(now);
      offset = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    } catch { /* ignore invalid zone */ }
    return { ...c, local_time: localTime, offset };
  });
  res.json({ zones });
});

// ---------------------------------------------------------------------------
// TRANSLATOR (MyMemory free API + local phrase fallback)
// ---------------------------------------------------------------------------

const translateCache = new Map();
const LANG_FULL = { uz: 'Uzbek (Latin script)', ru: 'Russian', en: 'English' };

async function geminiTranslate(text, from, to) {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_TTS_KEY || '';
  if (!key) return null;
  const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/$/, '');
  const out = await postChat(`${base}/chat/completions`, key, {
    model: process.env.GEMINI_TRANSLATE_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    temperature: 0,
    max_tokens: 400,
    messages: [
      { role: 'system', content: `You are a professional translator for travellers in Central Asia. Translate the user's text from ${LANG_FULL[from]} to ${LANG_FULL[to]}. Keep the meaning, tone and politeness; use natural everyday phrasing a local would say. Output ONLY the translation — no quotes, notes, transliteration or explanations.` },
      { role: 'user', content: text }
    ]
  });
  const clean = String(out || '').trim().replace(/^["«“']+|["»”']+$/g, '').trim();
  return clean || null;
}

app.post('/api/translate', wrap(async (req, res) => {
  const text = str(req.body.text, 500);
  const from = ['uz', 'ru', 'en'].includes(req.body.from) ? req.body.from : 'en';
  const to = ['uz', 'ru', 'en'].includes(req.body.to) ? req.body.to : 'uz';
  if (!text) return res.status(400).json({ error: 'Tarjima uchun matn kiriting' });
  if (from === to) return res.json({ translation: text, source: 'same' });

  const phrase = db.prepare(`SELECT * FROM phrases WHERE LOWER(${from}) = LOWER(?) LIMIT 1`).get(text);
  if (phrase) return res.json({ translation: phrase[to], source: 'phrasebook' });

  // 1) Gemini: understands Uzbek (Latin and Cyrillic) far better than crowd-sourced memories
  const cacheKey = `${from}|${to}|${text.toLowerCase()}`;
  if (translateCache.has(cacheKey)) return res.json({ translation: translateCache.get(cacheKey), source: 'gemini' });
  const g = await geminiTranslate(text, from, to).catch((err) => { console.warn('[translate] gemini:', err.message); return null; });
  if (g) {
    if (translateCache.size > 2000) translateCache.clear();
    translateCache.set(cacheKey, g);
    return res.json({ translation: g, source: 'gemini' });
  }

  // 2) Fallback: MyMemory (keyless)
  try {
    const langpair = `${from === 'uz' ? 'uz' : from}|${to === 'uz' ? 'uz' : to}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(langpair)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await r.json();
    const translation = data?.responseData?.translatedText;
    if (r.ok && translation && !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translation)) {
      return res.json({ translation, source: 'mymemory' });
    }
    return res.status(502).json({ error: 'Tarjima xizmati javob bermadi. Iboralar bo‘limidan foydalaning.' });
  } catch {
    return res.status(502).json({ error: 'Tarjima xizmatiga ulanib bo‘lmadi' });
  }
}));

// ---------------------------------------------------------------------------
// AI TRAVEL ASSISTANT (real LLM with local-data context + heuristic fallback)
// ---------------------------------------------------------------------------

const llmCache = { ollamaAt: 0, ollamaModel: null };

async function postChat(url, apiKey, payload) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const r = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000)
  });
  if (!r.ok) throw new Error(`LLM HTTP ${r.status}`);
  const data = await r.json();
  const text = data?.choices?.[0]?.message?.content;
  return text ? String(text).trim() : null;
}

async function ollamaChat(messages) {
  const base = process.env.OLLAMA_URL || 'http://localhost:11434';
  if (Date.now() - llmCache.ollamaAt > 60_000) {
    llmCache.ollamaAt = Date.now();
    llmCache.ollamaModel = null;
    try {
      const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) {
        const data = await r.json();
        llmCache.ollamaModel = process.env.OLLAMA_MODEL || data?.models?.[0]?.name || null;
      }
    } catch { /* Ollama not running */ }
  }
  if (!llmCache.ollamaModel) return null;
  const r = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: llmCache.ollamaModel, messages, stream: false }),
    signal: AbortSignal.timeout(60000)
  });
  if (!r.ok) return null;
  const data = await r.json();
  return data?.message?.content?.trim() || null;
}

// Provider chain: Google AI Studio (Gemini) → OpenAI-compatible → local Ollama → keyless Pollinations.
async function llmChat(messages) {
  // Google AI Studio key via Gemini's OpenAI-compatible endpoint
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
  if (geminiKey) {
    try {
      const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/$/, '');
      return await postChat(`${base}/chat/completions`, geminiKey, {
        model: process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-2.5-flash',
        messages, temperature: 0.6, max_tokens: 500
      });
    } catch (err) { console.warn('[ai] gemini:', err.message); }
  }

  const apiKey = process.env.OPENAI_API_KEY || process.env.AI_API_KEY || '';
  const baseUrl = process.env.AI_BASE_URL || (apiKey ? 'https://api.openai.com/v1' : '');
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  if (baseUrl && apiKey) {
    try {
      return await postChat(`${baseUrl.replace(/\/$/, '')}/chat/completions`, apiKey, { model, messages, temperature: 0.6, max_tokens: 500 });
    } catch (err) { console.warn('[ai] openai-compatible:', err.message); }
  }
  try {
    const local = await ollamaChat(messages);
    if (local) return local;
  } catch (err) { console.warn('[ai] ollama:', err.message); }
  try {
    return await postChat('https://text.pollinations.ai/openai', '', { model: 'openai', messages, temperature: 0.6, max_tokens: 500 });
  } catch (err) { console.warn('[ai] keyless:', err.message); }
  return null;
}

const AI_SYSTEM = {
  uz: `Siz "Life’s One True Choice" ilovasining O'rta Osiyo (O'zbekiston, Qozog'iston, Qirg'iziston, Tojikiston, Turkmaniston) bo'yicha aqlli sayohat yordamchisisiz. Qisqa, aniq va amaliy javob bering (120 so'zdan oshmasin). Berilgan mahalliy ma'lumotlardan foydalaning; yetarli bo'lmasa umumiy bilimingizdan foydalaning. Valyuta, ob-havo, xavfsizlik, joylar, marshrutlar va sayohat maslahatlari bo'yicha yordam bering. Har doim o'zbek tilida javob yozing.`,
  ru: `Вы умный помощник путешественника по Средней Азии (Узбекистан, Казахстан, Кыргызстан, Таджикистан, Туркменистан) в приложении "Life’s One True Choice". Отвечайте кратко и практично (не более 120 слов). Используйте локальные данные ниже, а при их нехватке — общие знания. Помогайте с валютой, погодой, безопасностью, местами, маршрутами и советами. Всегда отвечайте на русском языке.`,
  en: `You are the smart Central Asia travel assistant (Uzbekistan, Kazakhstan, Kyrgyzstan, Tajikistan, Turkmenistan) of the "Life’s One True Choice" app. Answer briefly and practically (max 120 words). Use the local data below when relevant, otherwise your general knowledge. Help with currency, weather, safety, places, routes and travel tips. Always answer in English.`
};

function assistantContext(message) {
  const lines = [];
  const city = findCity(message);
  if (city) {
    const places = db.prepare('SELECT name, type, rating, entrance_fee, hours FROM places WHERE city = ? COLLATE NOCASE ORDER BY featured DESC, rating DESC LIMIT 5').all(city.city);
    const services = db.prepare('SELECT name, category, address, phone, hours FROM services WHERE city = ? COLLATE NOCASE ORDER BY rating DESC LIMIT 6').all(city.city);
    lines.push(`Shahar: ${city.city} (lat ${city.lat}, lon ${city.lon})`);
    if (places.length) lines.push('Joylar: ' + places.map((p) => `${p.name} [${p.type}] ★${p.rating} kirish:${p.entrance_fee || '—'} ${p.hours || ''}`).join('; '));
    if (services.length) lines.push('Xizmatlar: ' + services.map((s) => `${s.name} [${s.category}] ${s.address || ''} ${s.phone || ''} ${s.hours || ''}`).join('; '));
  }
  const m = norm(message);
  const country = db.prepare('SELECT * FROM countries').all()
    .find((c) => m.includes(norm(c.name_uz)) || m.includes(norm(c.name_en)) || m.includes(norm(c.name_ru)));
  if (country) {
    lines.push(`Davlat: ${country.name_en} | poytaxt: ${country.capital_en} | valyuta: ${country.currency} | til: ${country.language} | vaqt zonasi: ${country.timezone}`);
    const safety = db.prepare('SELECT * FROM safety WHERE country_id = ?').get(country.id);
    if (safety) lines.push(`Favqulodda raqamlar: politsiya ${safety.police}, tez yordam ${safety.ambulance}, yong'in ${safety.fire}, yagona ${safety.general}`);
  }
  const cities = db.prepare('SELECT DISTINCT city FROM places WHERE city IS NOT NULL AND city <> \'\' ORDER BY city').all().map((r) => r.city);
  lines.push(`Ilovadagi shaharlar: ${cities.join(', ')}`);
  lines.push(`Ilova bo'limlari: Kashf etish, Xarita (audio-gid va video), 3D sayohat, Joylashuv (xizmatlar), Yordam (valyuta, tarjimon, iboralar, vaqt, masofa, AI), My Travel (sayohat rejalari), Ob-havo, Xavfsizlik, Hamjamiyat, Budjet.`);
  return lines.join('\n');
}

app.post('/api/assistant', wrap(async (req, res) => {
  const message = str(req.body.message, 400);
  if (!message) return res.status(400).json({ error: 'Xabar kiriting' });
  const lang = ['uz', 'ru', 'en'].includes(req.body.lang) ? req.body.lang : 'uz';
  const local = assistantAnswer(message, lang);

  const history = Array.isArray(req.body.history)
    ? req.body.history.slice(-6)
      .map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: str(h.text, 600) }))
      .filter((h) => h.content)
    : [];

  const messages = [
    { role: 'system', content: `${AI_SYSTEM[lang]}\n\nMahalliy ma'lumotlar:\n${assistantContext(message)}` },
    ...history,
    { role: 'user', content: message }
  ];

  const aiText = await llmChat(messages);
  res.json({ ...local, text: aiText || local.text, source: aiText ? 'ai' : 'local' });
}));

const CATEGORY_WORDS = [
  { cat: 'hotel', re: /mehmonxona|hotel|hostel|гостиниц|отел|qo(n|')?noq|tunash/i },
  { cat: 'restaurant', re: /ovqat|restoran|kafe|oshxona|taom|еда|ресторан|кафе|food|eat/i },
  { cat: 'shop', re: /do(k|')?on|supermarket|bozor|магазин|рынок|shop|market/i },
  { cat: 'gas', re: /zapravka|benzin|yoqilg|азс|бензин|fuel|gas station/i },
  { cat: 'pharmacy', re: /dorixona|apteka|аптек|pharmacy/i },
  { cat: 'hospital', re: /shifoxona|kasalxona|klinika|больниц|госпитал|hospital|clinic/i },
  { cat: 'bank', re: /bank|atm|банк|банкомат|valyuta ayirboshlash|exchange/i },
  { cat: 'airport', re: /aeroport|аэропорт|airport|flights?/i },
  { cat: 'station', re: /metro|avtobus|vokzal|bekat|метро|автобус|вокзал|train|bus|station/i },
  { cat: 'tour', re: /gid|ekskursiya|tur|гид|экскурси|tour|guide/i }
];

function findCity(message) {
  const m = norm(message);
  const cities = db.prepare(`
    SELECT city, ROUND(AVG(lat), 4) AS lat, ROUND(AVG(lon), 4) AS lon, COUNT(*) AS n FROM (
      SELECT city, lat, lon FROM places WHERE city IS NOT NULL AND city <> ''
      UNION ALL SELECT city, lat, lon FROM services WHERE city IS NOT NULL AND city <> ''
    ) GROUP BY city ORDER BY n DESC
  `).all();
  return cities.find((c) => m.includes(norm(c.city))) || null;
}

function assistantAnswer(message, lang) {
  const m = norm(message);
  const city = findCity(message);
  const place = db.prepare('SELECT * FROM places WHERE LOWER(name) = LOWER(?)').get(str(message, 80));
  const reply = { text: '', places: [], services: [], tips: [] };

  const dayMatch = message.match(/(\d+)\s*(kun|days?|дн)/i);
  const days = dayMatch ? clamp(Number(dayMatch[1]), 1, 10) : 0;

  if (/kurs|valyuta|dollar|euro|so'm|sum|конверт|currency|exchange rate/i.test(m)) {
    reply.text = lang === 'ru'
      ? 'Курсы валют обновляются каждый час. Откройте раздел «Помощь → Курс валют», чтобы конвертировать сумму.'
      : lang === 'en'
        ? 'Exchange rates update hourly. Open Help → Currency to convert any amount.'
        : 'Valyuta kurslari har soatda yangilanadi. “Yordam → Pul kursi” bo‘limida summani konvertatsiya qiling.';
    reply.tips = ['USD', 'EUR', 'UZS'];
    return reply;
  }

  if (/ob-havo|havo|weather|погод/i.test(m)) {
    reply.text = city
      ? (lang === 'en' ? `I can show the 7-day forecast for ${city.city}. Open the Weather section.`
        : `“${city.city}” uchun 7 kunlik prognozni Ob-havo bo‘limida ko‘rishingiz mumkin.`)
      : (lang === 'en' ? 'Open the Weather section to see current conditions and a 7-day forecast for any city.'
        : 'Ob-havo bo‘limida istalgan shahar uchun joriy holat va 7 kunlik prognozni ko‘rishingiz mumkin.');
    return reply;
  }

  for (const { cat, re } of CATEGORY_WORDS) {
    if (re.test(m)) {
      let rows;
      if (city) rows = db.prepare('SELECT * FROM services WHERE category = ? AND city = ? COLLATE NOCASE').all(cat, city.city);
      if (!rows || !rows.length) rows = db.prepare('SELECT * FROM services WHERE category = ? ORDER BY rating DESC LIMIT 6').all(cat);
      reply.services = rows.slice(0, 6);
      reply.text = city
        ? `“${city.city}” shahridagi ${cat} xizmatlari — ${rows.length} ta topildi.`
        : `Eng yuqori reytingli ${cat} xizmatlari:`;
      return reply;
    }
  }

  if (city) {
    let places = db.prepare('SELECT * FROM places WHERE city = ? COLLATE NOCASE ORDER BY featured DESC, rating DESC').all(city.city);
    if (!places.length) {
      const country = db.prepare('SELECT * FROM countries WHERE name_uz LIKE ? OR name_en LIKE ?').get(`%${city.city}%`, `%${city.city}%`);
      if (country) places = db.prepare('SELECT * FROM places WHERE country_id = ? ORDER BY rating DESC LIMIT 6').all(country.id);
    }
    const nDays = days || 2;
    reply.text = lang === 'en'
      ? `Here is a ${nDays}-day plan for ${city.city}. Prioritise the places with the highest ratings.`
      : `${city.city} uchun ${nDays} kunlik reja: eng yuqori reytingli joylardan boshlang.`;
    reply.places = places.slice(0, nDays * 3);
    reply.tips = [
      lang === 'en' ? 'Start early to avoid crowds' : 'Olomondan qochish uchun erta boshlang',
      lang === 'en' ? 'Save places to My Travel' : 'Joylami “My Travel”ga saqlang',
      lang === 'en' ? 'Check working hours before going' : 'Borishdan oldin ish vaqtini tekshiring'
    ];
    return reply;
  }

  if (place) {
    reply.places = [place];
    reply.text = `${place.name} — ${place.city}. ${place.description_uz}`;
    return reply;
  }

  reply.places = db.prepare('SELECT * FROM places WHERE featured = 1 ORDER BY rating DESC LIMIT 6').all();
  reply.text = lang === 'en'
    ? 'Tell me a city (for example “Samarkand 3 days”) and I will build a plan. You can also ask for hotels, food, transport or currency.'
    : 'Shahar nomini ayting (masalan, “Samarqandda 3 kun”) — men reja tuzaman. Mehmonxona, ovqat, transport yoki valyuta haqida ham so‘rashingiz mumkin.';
  reply.tips = ['Samarqand', 'Almati', 'Bishkek'];
  return reply;
}

// ---------------------------------------------------------------------------
// FALLBACK + ERRORS
// ---------------------------------------------------------------------------

registerCrafts(app); // "O'zingizni sinang" bo'limi

app.use('/api', (req, res) => res.status(404).json({ error: 'API endpoint topilmadi' }));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('[api error]', err.message);
  res.status(500).json({ error: 'Server xatosi', detail: process.env.NODE_ENV === 'development' ? err.message : undefined });
});

app.listen(PORT, () => {
  console.log(`\n🌍 Life’s One True Choice · O'rta Osiyo: http://localhost:${PORT}`);
  console.log(`   Demo login: demo@travel.uz / demo1234\n`);

  // On a fresh deploy (ephemeral disk) place photos are missing: fetch them
  // in the background when FETCH_IMAGES=1, without blocking requests.
  const missingImages = db.prepare("SELECT COUNT(*) AS n FROM places WHERE image_url IS NULL OR image_url = ''").get().n;
  if (process.env.FETCH_IMAGES !== '0' && missingImages > 0) {
    import('./fetch-images.js')
      .then((m) => m.enrichImages({ log: () => {} }))
      .then((r) => console.log(`🖼  Joy rasmlari: ${r.found} ta yuklandi, ${r.missing} ta topilmadi`))
      .catch((err) => console.warn('[images]', err.message));
  }

  // Altitude of each place for the 3D tour card (Open-Meteo, no key; 100 points per request).
  fillElevations().catch((err) => console.warn('[elevation]', err.message));
});

async function fillElevations() {
  const rows = db.prepare('SELECT id, lat, lon FROM places WHERE elevation IS NULL').all();
  if (!rows.length) return;
  const update = db.prepare('UPDATE places SET elevation = ? WHERE id = ?');
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${chunk.map((r) => r.lat).join(',')}&longitude=${chunk.map((r) => r.lon).join(',')}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { elevation = [] } = await res.json();
    chunk.forEach((r, k) => { if (Number.isFinite(elevation[k])) update.run(elevation[k], r.id); });
  }
  console.log(`⛰  Balandliklar: ${rows.length} ta joy uchun yozildi`);
}
