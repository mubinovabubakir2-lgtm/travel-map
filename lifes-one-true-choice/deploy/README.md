# Life’s One True Choice — Deploy qo'llanmasi

Talab: **Node.js ≥ 22.5** (ichida `node:sqlite` ishlatiladi).

## 1-usul: Docker (tavsiya etiladi)

```bash
# 1. Fayllarni serverga ko'chirish (rsync/scp)
rsync -av --exclude node_modules --exclude data ./ user@server:/opt/lifes-one-true-choice/

# 2. Serverda:
cd /opt/lifes-one-true-choice
cp .env.example .env        # GEMINI_API_KEY ni yozing
docker compose up -d --build

# 3. Birinchi ishga tushishda baza avtomatik seed bo'ladi.
#    Joy rasmlarini bir marta yuklash (ixtiyoriy):
docker compose exec lifes-one-true-choice node server/fetch-images.js
```

Sayt: `http://server-ip:4173`
Baza: `travel-data` Docker volume ichida saqlanadi.

## 2-usul: VPS (Docker'siz, systemd)

```bash
# 1. Ko'chirish
rsync -av --exclude node_modules --exclude data ./ user@server:/opt/lifes-one-true-choice/

# 2. Serverda:
cd /opt/lifes-one-true-choice
useradd -r -s /usr/sbin/nologin travel || true
chown -R travel:travel /opt/lifes-one-true-choice
npm install --omit=dev
cp .env.example .env        # kalitni yozing
node server/fetch-images.js # rasmlarni yuklash (ixtiyoriy)

# 3. systemd
cp deploy/lifes-one-true-choice.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now lifes-one-true-choice
```

Loglar: `journalctl -u lifes-one-true-choice -f`

## 3-usul: Render / Railway kabi platformalar

- **Build:** `npm install`
- **Start:** `npm start`
- **Env:** `GEMINI_API_KEY`, `GEMINI_MODEL`, `NODE_ENV=production`
- ⚠️ Muhim: SQLite fayl saqlanishi uchun **persistent disk** kerak → `data/` papkasini diskga ulang.
  Disksiz platformada baza har restartda yangilanadi (demo uchun yetarli, real ma'lumot uchun emas).
- Health check: `/api/health`

## Nginx reverse proxy (ixtiyoriy)

```nginx
server {
    listen 80;
    server_name travel.example.com;

    location / {
        proxy_pass http://127.0.0.1:4173;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Keyin HTTPS: `certbot --nginx -d travel.example.com`

## Muhim eslatmalar

- `.env` faylni **hech qachon** git yoki ochiq joyga qo'ymang.
- `data/travel.db` — foydalanuvchi ma'lumotlari (sessions, trips...). Zaxira nusxasini oling:
  `sqlite3 data/travel.db ".backup backup.db"` yoki `cp` (server to'xtatilganda).
- Port `PORT` env orqali o'zgartiriladi.
