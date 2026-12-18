// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     Ако сградата е извън кадастъра, rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта.
//
// Повечето сгради са build = building(AXIS, palette, draw) от kit.js, а моделите по снимки са photoModel.
// tests/buildings.test.mjs строи всеки модел и проверява, че стои върху контура си.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js?v=86d2c6b6'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=86d2c6b6'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=86d2c6b6'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=86d2c6b6'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=86d2c6b6'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=86d2c6b6'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=86d2c6b6'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=86d2c6b6'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=86d2c6b6'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=86d2c6b6'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=86d2c6b6'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=86d2c6b6'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=86d2c6b6'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=86d2c6b6'),
  'arhitektura:18': () => import('./parliament.js?v=86d2c6b6'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=86d2c6b6'), // БАН
  'arhitektura:11': () => import('./library.js?v=86d2c6b6'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=86d2c6b6'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=86d2c6b6'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=86d2c6b6'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=86d2c6b6'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=86d2c6b6'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=86d2c6b6'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=86d2c6b6'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=86d2c6b6'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=86d2c6b6'), // Президентство
  'muzei:16': () => import('./nim.js?v=86d2c6b6'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=86d2c6b6'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=86d2c6b6'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=86d2c6b6'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=86d2c6b6'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=86d2c6b6'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=86d2c6b6'), // Статуята на Св. София
};
