# Life’s One True Choice v2 · O'rta Osiyo

O'zbekiston, Qozog'iston, Qirg'iziston, Tojikiston va Turkmanistondagi 50 ta manzil uchun sayohat ilovasi. Unda audio-gid, video tur, 3D parvoz va fasllarga moslashadigan dizayn bor.

## Ishga tushirish

```bash
cd lifes-one-true-choice
npm install
npm start            # http://localhost:4173
# yoki boshqa port:  PORT=4180 npm start
```

Node.js **22.5+** kerak, chunki ilova ichki `node:sqlite` modulidan foydalanadi. Demo kirish: `demo@travel.uz` / `demo1234`.

Birinchi ishga tushirishda joy rasmlari Wikipedia/Wikimedia'dan avtomatik yuklanadi. Buni o'chirish uchun `FETCH_IMAGES=0` qo'ying.

## Asosiy imkoniyatlar

| Bo'lim | Nima qiladi |
| --- | --- |
| **Kashf etish** (bosh sahifa) | Fasl rasmlari bilan Ken Burns animatsiyali hero, davlatlar uchun 3D-tilt kartochkalar, "bu faslda borish uchun" tavsiyalari, audio va 3D teaserlar |
| **Xarita** | Faqat O'rta Osiyo (MapLibre + OpenFreeMap). Popup'da "Tinglash / Video / 3D" tugmalari bor |
| **Joy oynasi** | Ma'lumot · **Audio-gid** · **Video** · **Foto** · **3D sayohat** tablari |
| **Audio-gid** | Boblar: tanishuv, Wikipedia'dan tarix, amaliy ma'lumot, maslahat. Gap-gap ajratib ko'rsatiladi, sur'atni tanlash mumkin, mini-pleer boshqa sahifalarda ham ishlayveradi |
| **Video** | YouTube (kalit bo'lsa) va Commons videolari. Har bir joy uchun Commons fotolaridan va hikoyadan avtomatik yig'iladigan "kinematik video tur" ham bor. Street View va Google Earth havolalari |
| **3D sayohat** | Haqiqiy relyef (AWS Terrain) ustida sun'iy yo'ldosh tasviri. Uch rejim: aylanish, parvoz va avto-tur (50 bekat). Ovozli hikoya, relyef balandligini sozlash. Ixtiyoriy fotorealistik 3D (Cesium + Google 3D Tiles) |
| **Jonli osmon (3D)** | Quyosh joyning haqiqiy vaqtiga qarab joylashadi: kunduz, oltin soat, quyosh chiqishi va botishi, shom, tun. Tog' soyalari haqiqiy quyosh tomonga tushadi. Hozirgi ob-havo ham ko'rsatiladi (yomg'ir, qor, momaqaldiroq, tuman, bulut — Open-Meteo, kalitsiz). Shaharlarda kamera past dron parvozida uchadi. Boshqa vaqtni ko'rish uchun manzilga `?at=2026-06-21T15:00:00Z` qo'shing |
| **O'zingizni sinang** | 12 ta kasbdan birini (kulol, novvoy, zargar, o'tov ustasi va b.) tanlab, usta yonida 1 kunga yozilish. Kun tartibi, bo'sh joylar, bekor qilish. Kasblar `server/crafts.js` da, ma'lumotlar **demo** |
| **Fasllar** | Fasl almashganda dizayn aylana shaklida ochilib o'zgaradi. Har faslning o'z shrifti, ranglari, shakllari, zarrachalari (gulbarg, nur, barg, qor), xarita tusi va 3D osmoni bor |

## API kalitlar (hammasi IXTIYORIY)

Ilova **hech qanday kalitsiz to'liq ishlaydi**. Kalitlar faqat sifatni oshiradi. Ularni `.env` fayliga yozing.

| O'zgaruvchi | Nima beradi | Qayerdan olinadi |
| --- | --- | --- |
| `GEMINI_TTS_KEY` (+ `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`) | **Audio-gid uchun tabiiy ovoz (Gemini TTS)**. Hozir shu yoqilgan. Har bir bob bir marta yaratiladi va `data/tts/` da saqlanadi, keyingi bob oldindan tayyorlanadi | [aistudio.google.com/apikey](https://aistudio.google.com/apikey). Bepul kvota bor |
| `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | Tabiiy o'zbekcha ovoz (uz-UZ-MadinaNeural). Kalitsiz holatda brauzer ovozi ishlatiladi | [portal.azure.com](https://portal.azure.com) → "Speech service" resursini yarating → Keys and Endpoint. Bepul F0 tarifi oyiga 500 ming belgi beradi, karta talab qilinadi |
| `YOUTUBE_API_KEY` | Ilova ichida YouTube videolarini qidirish | [console.cloud.google.com](https://console.cloud.google.com) → "YouTube Data API v3" ni yoqing → Credentials → API key. Kunlik bepul kvota bor |
| `CESIUM_ION_TOKEN` | Binolar va shaharlar fotorealistik 3D'da ko'rinadi (Google Photorealistic 3D Tiles). Hozir shu yoqilgan. Token brauzerga ham uzatiladi, shuning uchun ion panelida uni o'z domeningiz bilan cheklang | [ion.cesium.com/signup](https://ion.cesium.com/signup) → Access Tokens. Bepul hisob yetarli |

Server `GET /api/config` orqali qaysi kalitlar faol ekanini frontendga xabar qiladi.

## Ma'lumot manbalari

- Xarita: © OpenStreetMap hissadorlari, OpenFreeMap. Sun'iy yo'ldosh tasviri: Esri World Imagery. Relyef: AWS Terrain Tiles.
- Matn va rasmlar: Wikipedia / Wikimedia Commons. Muallif va litsenziya har bir rasm ostida ko'rsatiladi.
- Xizmatlar (mehmonxona, taksi va h.k.), izohlar va postlar **demo** ma'lumotlardir.

## Fasl rasmlari (Wikimedia Commons)

Fayllar `public/img/seasons/` papkasida, to'liq atributsiya esa `public/js/season-photos.js` faylida.

- Bahor: "Дикий миндаль" (26D, CC BY-SA 4.0), "Field of wild papavers" (Никита Михайловский, CC BY-SA 4.0), "Fargʻona viloyati… Chashma bulogʻi" (Wikitolog, CC0)
- Yoz: "Song-Kul, Kyrgyzstan" (Ninara, CC BY 2.0), "Iskanderkul and Fann Mountains" (Adam Harangozó, CC BY-SA 4.0), "Big Almaty Lake" (Nessi Gileva, CC0)
- Kuz: "Autumn in Ala Archa National Park" (Vilya Shoni, CC BY-SA 4.0), "Okzhetpes, Burabay" (Евгений Емельянов, CC BY-SA 4.0)
- Qish: "Registan, Samarkand" ×2 (Aleksandr Zykov, CC BY-SA 2.0), "Big Almaty Lake" (Francisco Anzola, CC BY 2.0), "Малая Алматинка у Медео зимой" (Nikolai Bulykin, CC BY-SA 4.0)

## Tuzilma

```
server/    index.js (API), seed.js (50 joy), media.js (gid, media, TTS), fetch-images.js
public/    index.html, css/app.css + css/design.css (yangi dizayn qatlami)
           js/app.js, media.js (pleerlar), season-fx.js (zarrachalar), season-photos.js
           js/views/explore.js, map.js, tour3d.js ...
```
