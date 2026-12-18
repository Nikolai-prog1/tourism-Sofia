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
  'arhitektura:19': () => import('./ndk.js?v=64bef31e'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=64bef31e'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=64bef31e'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=64bef31e'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=64bef31e'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=64bef31e'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=64bef31e'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=64bef31e'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=64bef31e'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=64bef31e'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=64bef31e'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=64bef31e'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=64bef31e'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=64bef31e'),
  'arhitektura:18': () => import('./parliament.js?v=64bef31e'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=64bef31e'), // БАН
  'arhitektura:11': () => import('./library.js?v=64bef31e'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=64bef31e'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=64bef31e'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=64bef31e'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=64bef31e'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=64bef31e'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=64bef31e'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=64bef31e'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=64bef31e'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=64bef31e'), // Президентство
  'muzei:16': () => import('./nim.js?v=64bef31e'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=64bef31e'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=64bef31e'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=64bef31e'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=64bef31e'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=64bef31e'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=64bef31e'), // Статуята на Св. София
};
