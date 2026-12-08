// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     При манастирите извън кадастъра rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js?v=1'), // Национален дворец на културата (и 'koncertni_zali:5')
  't:1311': () => import('./boyana.js?v=1'), // Боянска църква
  'manastiri:0': () => import('./monastery-bistritsa.js?v=1'),
  'manastiri:1': () => import('./monastery-buhovo.js?v=1'),
  'manastiri:2': () => import('./monastery-divotino.js?v=1'),
  'manastiri:3': () => import('./monastery-dragalevtsi.js?v=1'),
  'manastiri:4': () => import('./monastery-german.js?v=1'),
  'manastiri:5': () => import('./monastery-gorna-banya.js?v=1'),
  'manastiri:6': () => import('./monastery-gorni-bogrov.js?v=1'),
  'manastiri:7': () => import('./monastery-kladnitsa.js?v=1'),
  'manastiri:8': () => import('./monastery-kokalyane.js?v=1'),
  'manastiri:9': () => import('./monastery-kremikovtsi.js?v=1'),
  'manastiri:10': () => import('./monastery-kurilo.js?v=1'),
  'manastiri:11': () => import('./monastery-lozen.js?v=1'),
  'manastiri:12': () => import('./monastery-obradovtsi.js?v=1'),
  'manastiri:13': () => import('./monastery-podgumer.js?v=1'),
  'manastiri:14': () => import('./monastery-seslavtsi.js?v=1'),
  'manastiri:15': () => import('./monastery-zemen.js?v=1'),
  'arhitektura:14': () => import('./architects-house.js?v=3'),
  'arhitektura:27': () => import('./synod-palace.js?v=3'),
  'arhitektura:18': () => import('./parliament.js?v=1'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=1'), // БАН
  'arhitektura:11': () => import('./library.js?v=1'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=1'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=1'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=1'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=1'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=1'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=1'), // Партиен дом
  'arhitektura:17': () => import('./theology.js?v=1'), // Богословски факултет
  'arhitektura:29': () => import('./seminary.js?v=1'), // Духовна семинария
  'arhitektura:23': () => import('./drawing-school.js?v=2'), // Държавно рисувално училище
  'muzei:16': () => import('./nim.js?v=1'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=1'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=1'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=1'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=1'), // Софийска опера и балет
  'arhitektura:1': () => import('./hotel-bulgaria.js?v=1'), // Хотел и зала „България“ (и 'koncertni_zali:2')
  'arhitektura:5': () => import('./slavyanska-beseda.js?v=1'), // „Славянска беседа“
  'arhitektura:2': () => import('./buyuk-mosque.js?v=1'), // Буюк джамия, НАИМ (и 'muzei:14')
  'arhitektura:26': () => import('./universiada.js?v=1'), // Зала „Универсиада“ (и 'koncertni_zali:6')
  'arhitektura:3': () => import('./festivalna.js?v=1'), // Зала „Фестивална“
  'arhitektura:25': () => import('./tv-tower.js?v=1'), // Телевизионна кула
};
