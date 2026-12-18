// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     При манастирите извън кадастъра rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта.
//
// Повечето сгради са build = building(AXIS, palette, draw) от kit.js; манастирите са
// buildMonastery(footprint, spec) от monastery-kit.js, а моделите по снимки са photoModel.
// tests/buildings.test.mjs строи всеки модел и проверява, че стои върху контура си.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js?v=8611d0f'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=8611d0f'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=8611d0f'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=8611d0f'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=8611d0f'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=8611d0f'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=8611d0f'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=8611d0f'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=8611d0f'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=8611d0f'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=8611d0f'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=8611d0f'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=8611d0f'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'manastiri:0': () => import('./monastery-bistritsa.js?v=8611d0f'),
  'manastiri:1': () => import('./monastery-buhovo.js?v=8611d0f'),
  'manastiri:2': () => import('./monastery-divotino.js?v=8611d0f'),
  'manastiri:3': () => import('./monastery-dragalevtsi.js?v=8611d0f'),
  'manastiri:4': () => import('./monastery-german.js?v=8611d0f'),
  'manastiri:5': () => import('./monastery-gorna-banya.js?v=8611d0f'),
  'manastiri:6': () => import('./monastery-gorni-bogrov.js?v=8611d0f'),
  'manastiri:7': () => import('./monastery-kladnitsa.js?v=8611d0f'),
  'manastiri:8': () => import('./monastery-kokalyane.js?v=8611d0f'),
  'manastiri:9': () => import('./monastery-kremikovtsi.js?v=8611d0f'),
  'manastiri:10': () => import('./monastery-kurilo.js?v=8611d0f'),
  'manastiri:11': () => import('./monastery-lozen.js?v=8611d0f'),
  'manastiri:12': () => import('./monastery-obradovtsi.js?v=8611d0f'),
  'manastiri:13': () => import('./monastery-podgumer.js?v=8611d0f'),
  'manastiri:14': () => import('./monastery-seslavtsi.js?v=8611d0f'),
  'manastiri:15': () => import('./monastery-zemen.js?v=8611d0f'),
  'arhitektura:27': () => import('./synod-palace.js?v=8611d0f'),
  'arhitektura:18': () => import('./parliament.js?v=8611d0f'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=8611d0f'), // БАН
  'arhitektura:11': () => import('./library.js?v=8611d0f'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=8611d0f'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=8611d0f'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=8611d0f'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=8611d0f'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=8611d0f'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=8611d0f'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=8611d0f'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=8611d0f'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=8611d0f'), // Президентство
  'arhitektura:23': () => import('./drawing-school.js?v=8611d0f'), // Държавно рисувално училище
  'muzei:16': () => import('./nim.js?v=8611d0f'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=8611d0f'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=8611d0f'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=8611d0f'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=8611d0f'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=8611d0f'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=8611d0f'), // Статуята на Св. София
};
