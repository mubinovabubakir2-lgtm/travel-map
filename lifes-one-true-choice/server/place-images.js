// Joylarning tekshirilgan rasmlari (Wikimedia Commons), kalit: places.name_en.
// Manzillar kodda saqlanadi: Render'da har restartda Wikipedia API'dan qayta
// so'rash limitga tushib, rasmlarning bir qismi yetishmay qolardi.
import { db } from './db.js';

export const PLACE_IMAGES = {
  "Registan": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/RegistanSquare_Samarkand.jpg/1280px-RegistanSquare_Samarkand.jpg",
  "Shah-i-Zinda": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Shah-i-Zinda%2C_Samarkand_%28Shohi-Zinda_majmuasi%2C_Samarqand%2C_%D0%A8%D0%B0%D1%85%D0%B8_%D0%97%D0%B8%D0%BD%D0%B4%D0%B0%29.jpg/1280px-Shah-i-Zinda%2C_Samarkand_%28Shohi-Zinda_majmuasi%2C_Samarqand%2C_%D0%A8%D0%B0%D1%85%D0%B8_%D0%97%D0%B8%D0%BD%D0%B4%D0%B0%29.jpg",
  "Gur-e-Amir": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/ShrineofAmirTimur.jpg/1280px-ShrineofAmirTimur.jpg",
  "Bibi-Khanym Mosque": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/%D0%9C%D0%B5%D1%87%D0%B5%D1%82%D1%8C_%D0%91%D0%B8%D0%B1%D0%B8_%D0%A5%D0%B0%D0%BD%D1%83%D0%BC._%D0%A1%D0%B0%D0%BC%D0%B0%D1%80%D0%BA%D0%B0%D0%BD%D0%B4.jpg/1280px-%D0%9C%D0%B5%D1%87%D0%B5%D1%82%D1%8C_%D0%91%D0%B8%D0%B1%D0%B8_%D0%A5%D0%B0%D0%BD%D1%83%D0%BC._%D0%A1%D0%B0%D0%BC%D0%B0%D1%80%D0%BA%D0%B0%D0%BD%D0%B4.jpg",
  "Ulugh Beg Observatory": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Ulugh_Beg_Observatory_02.jpg/1280px-Ulugh_Beg_Observatory_02.jpg",
  "Ark of Bukhara": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Ark_of_Bukhara_2023.9.jpg/1280px-Ark_of_Bukhara_2023.9.jpg",
  "Po-i-Kalyan": "https://upload.wikimedia.org/wikipedia/commons/9/92/Poi_Kalon.jpg",
  "Lab-i Hauz": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Nadir_Divan-Beghi_Madrassah.JPG/1280px-Nadir_Divan-Beghi_Madrassah.JPG",
  "Itchan Kala": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Islam_Khodja_Madrasa_01.jpg/1280px-Islam_Khodja_Madrasa_01.jpg",
  "Hazrati Imam Complex": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Barakhan_Madrasah_Tashkent.jpg/1280px-Barakhan_Madrasah_Tashkent.jpg",
  "Chorsu Bazaar": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Chorsu_Market_general_view.jpg/1280px-Chorsu_Market_general_view.jpg",
  "Amir Timur Square": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Amir-Timur-Platz_vom_Hotel_Usbekistan_in_Richtung_Westen.jpg/1280px-Amir-Timur-Platz_vom_Hotel_Usbekistan_in_Richtung_Westen.jpg",
  "Chimgan Mountains": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Chimgan_ski.JPG/1280px-Chimgan_ski.JPG",
  "Lake Charvak": "https://upload.wikimedia.org/wikipedia/commons/b/b2/Lac_Tcharvak.jpg",
  "Moynaq Ship Cemetery": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Moynaq%2C_Aral_Sea_%286226807306%29.jpg/1280px-Moynaq%2C_Aral_Sea_%286226807306%29.jpg",
  "Ak-Saray Palace": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Ak_Serai_Palace%2C_Shakhrisabz_%28490496%29.jpg/1280px-Ak_Serai_Palace%2C_Shakhrisabz_%28490496%29.jpg",
  "Aydar Lake": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Aydar_Lake.jpg/1280px-Aydar_Lake.jpg",
  "Palace of Khudayar Khan": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Palace_of_Khudayar_Khan.jpg/1280px-Palace_of_Khudayar_Khan.jpg",
  "Charyn Canyon": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Charyn_Canyon%2C_Kazakhstan_03.jpg/1280px-Charyn_Canyon%2C_Kazakhstan_03.jpg",
  "Big Almaty Lake": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Big_Almaty_Lake_in_the_Trans-Ili_Alatau_Mountains%2C_Kazakhstan.jpg/1280px-Big_Almaty_Lake_in_the_Trans-Ili_Alatau_Mountains%2C_Kazakhstan.jpg",
  "Medeu": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/%D0%9C%D0%B5%D0%B4%D0%B5%D1%83%2C_%D0%90%D0%BB%D0%BC%D0%B0%D1%82%D1%8B%2C_2023_%D0%B6%D1%8B%D0%BB%D2%93%D1%8B_%D2%9B%D0%B0%D2%A3%D1%82%D0%B0%D1%80_%281%29.jpg/1280px-%D0%9C%D0%B5%D0%B4%D0%B5%D1%83%2C_%D0%90%D0%BB%D0%BC%D0%B0%D1%82%D1%8B%2C_2023_%D0%B6%D1%8B%D0%BB%D2%93%D1%8B_%D2%9B%D0%B0%D2%A3%D1%82%D0%B0%D1%80_%281%29.jpg",
  "Kok Tobe": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/%D0%92%D0%B8%D0%B4_%D0%BD%D0%B0_%D0%9A%D0%BE%D0%BA-%D0%A2%D0%BE%D0%B1%D0%B5_%D0%BD%D0%B0_%D0%AE%D0%B3_%D0%BD%D0%B0_%D0%B7%D0%B0%D0%BA%D0%B0%D1%82%D0%B5_%D1%81_%D0%B4%D1%80%D0%BE%D0%BD%D0%B0.jpg/1280px-%D0%92%D0%B8%D0%B4_%D0%BD%D0%B0_%D0%9A%D0%BE%D0%BA-%D0%A2%D0%BE%D0%B1%D0%B5_%D0%BD%D0%B0_%D0%AE%D0%B3_%D0%BD%D0%B0_%D0%B7%D0%B0%D0%BA%D0%B0%D1%82%D0%B5_%D1%81_%D0%B4%D1%80%D0%BE%D0%BD%D0%B0.jpg",
  "Bayterek Tower": "https://thumb.wikimedia.org/wikipedia/en/thumb/6/66/Central_Downtown_Astana_2.jpg/1280px-Central_Downtown_Astana_2.jpg",
  "Mausoleum of Khoja Ahmed Yasawi": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/%D0%9C%D0%B0%D1%83%D0%B7%D0%BE%D0%BB%D0%B5%D1%98_%D0%A5%D0%BE%D0%B4%D0%B6%D0%B5_%D0%90%D1%85%D0%BC%D0%B5%D0%B4%D0%B0_%D0%88%D0%B0%D1%81%D0%B0%D0%B2%D0%B8%D1%98%D0%B0_%28%D0%B3%D1%80%D0%B0%D0%B4_%D0%A2%D1%83%D1%80%D0%BA%D0%B5%D1%81%D1%82%D0%B0%D0%BD%2C_%D0%9A%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D1%82%D0%B0%D0%BD%29.jpg/1280px-%D0%9C%D0%B0%D1%83%D0%B7%D0%BE%D0%BB%D0%B5%D1%98_%D0%A5%D0%BE%D0%B4%D0%B6%D0%B5_%D0%90%D1%85%D0%BC%D0%B5%D0%B4%D0%B0_%D0%88%D0%B0%D1%81%D0%B0%D0%B2%D0%B8%D1%98%D0%B0_%28%D0%B3%D1%80%D0%B0%D0%B4_%D0%A2%D1%83%D1%80%D0%BA%D0%B5%D1%81%D1%82%D0%B0%D0%BD%2C_%D0%9A%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D1%82%D0%B0%D0%BD%29.jpg",
  "Kolsay Lakes": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Kolsay_Lake.jpeg/1280px-Kolsay_Lake.jpeg",
  "Burabay": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/%D0%9F%D0%B5%D1%80%D0%B5%D1%88%D0%B5%D0%B5%D0%BA_%D0%BC%D0%B5%D0%B6%D0%B4%D1%83_%D0%BE%D0%B7%D0%B5%D1%80%D0%BE%D0%BC_%D0%91%D0%BE%D1%80%D0%BE%D0%B2%D0%BE%D0%B5_%D0%B8_%D0%91%D0%BE%D0%BB%D1%8C%D1%88%D0%BE%D0%B5_%D0%A7%D0%B5%D0%B1%D0%B0%D1%87%D1%8C%D0%B5.JPG/1280px-%D0%9F%D0%B5%D1%80%D0%B5%D1%88%D0%B5%D0%B5%D0%BA_%D0%BC%D0%B5%D0%B6%D0%B4%D1%83_%D0%BE%D0%B7%D0%B5%D1%80%D0%BE%D0%BC_%D0%91%D0%BE%D1%80%D0%BE%D0%B2%D0%BE%D0%B5_%D0%B8_%D0%91%D0%BE%D0%BB%D1%8C%D1%88%D0%BE%D0%B5_%D0%A7%D0%B5%D0%B1%D0%B0%D1%87%D1%8C%D0%B5.JPG",
  "Khan Shatyr": "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c8/Khan_Shatyr%2C_Astana.jpg/1280px-Khan_Shatyr%2C_Astana.jpg",
  "Altyn-Emel National Park": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Altynemel_landscape.jpg/1280px-Altynemel_landscape.jpg",
  "Issyk-Kul": "https://upload.wikimedia.org/wikipedia/commons/7/79/Issykkul_plyag.jpg",
  "Ala-Archa National Park": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Ala_archa.JPG/1280px-Ala_archa.JPG",
  "Burana Tower": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Burana_Tower%2C_Kyrgyzstan.jpg/1280px-Burana_Tower%2C_Kyrgyzstan.jpg",
  "Song-Kol": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Song-K%C3%B6l.jpg/1280px-Song-K%C3%B6l.jpg",
  "Sulayman Mountain": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Osh_03-2016_img06_Sulayman_Mountain.jpg/1280px-Osh_03-2016_img06_Sulayman_Mountain.jpg",
  "Jeti-Oguz Rocks": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/The_Seven_Bulls.jpg/1280px-The_Seven_Bulls.jpg",
  "Tash Rabat": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Tash_Rabat_in_mountains.jpg/1280px-Tash_Rabat_in_mountains.jpg",
  "Ala-Too Square": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Bishkek_P9170507_014_%2840103613941%29.jpg/1280px-Bishkek_P9170507_014_%2840103613941%29.jpg",
  "Dungan Mosque": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Karakol_Dungan_Mosque.jpg/1280px-Karakol_Dungan_Mosque.jpg",
  "Iskanderkul": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Iskander-kul%2C_Tajikistan.JPG/1280px-Iskander-kul%2C_Tajikistan.JPG",
  "Hisor Fortress": "https://upload.wikimedia.org/wikipedia/commons/2/29/Hisor-Tajikistan1.jpg",
  "Pamir Highway": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Pamir_Highway_Truck_and_Panj.jpg/1280px-Pamir_Highway_Truck_and_Panj.jpg",
  "Seven Lakes": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Fan_Mountains_and_Seven_Lakes%2C_Tajikistan_%2851%29.jpg/1280px-Fan_Mountains_and_Seven_Lakes%2C_Tajikistan_%2851%29.jpg",
  "Ancient Penjikent": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Bunjikath%2C_Tajikistan_%28494266%29.jpg/1280px-Bunjikath%2C_Tajikistan_%28494266%29.jpg",
  "Rudaki Park, Dushanbe": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/-Rudaki_in_Park_Dushanbe_city.jpg/1280px--Rudaki_in_Park_Dushanbe_city.jpg",
  "Fann Mountains": "https://upload.wikimedia.org/wikipedia/commons/4/49/Fann_Mountains_vertical_2013.jpg",
  "Darvaza Gas Crater": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Darvasa_gas_crater_panorama.jpg/1280px-Darvasa_gas_crater_panorama.jpg",
  "Ancient Merv": "https://upload.wikimedia.org/wikipedia/commons/3/38/Turkmenistan_Merv_city.jpg",
  "Konye-Urgench": "https://upload.wikimedia.org/wikipedia/commons/0/01/Urgench.jpg",
  "Nisa Fortress": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Nisa-Entrance-2015.JPG/1280px-Nisa-Entrance-2015.JPG",
  "Independence Monument": "https://thumb.wikimedia.org/wikipedia/en/thumb/7/72/Independence_Monument_%2827506800337%29.jpg/1280px-Independence_Monument_%2827506800337%29.jpg",
  "Yangykala Canyon": "https://upload.wikimedia.org/wikipedia/commons/1/17/Turkmenistan_Nature.jpg"
};

export function applyPlaceImages() {
  const update = db.prepare('UPDATE places SET image_url = ? WHERE name_en = ?');
  for (const [name, url] of Object.entries(PLACE_IMAGES)) update.run(url, name);
}
