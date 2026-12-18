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
  'arhitektura:19': () => import('./ndk.js?v=a2d7bf8f'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=a2d7bf8f'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=a2d7bf8f'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=a2d7bf8f'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=a2d7bf8f'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=a2d7bf8f'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=a2d7bf8f'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=a2d7bf8f'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=a2d7bf8f'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=a2d7bf8f'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=a2d7bf8f'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=a2d7bf8f'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=a2d7bf8f'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=a2d7bf8f'),
  'arhitektura:18': () => import('./parliament.js?v=a2d7bf8f'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=a2d7bf8f'), // БАН
  'arhitektura:11': () => import('./library.js?v=a2d7bf8f'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=a2d7bf8f'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=a2d7bf8f'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=a2d7bf8f'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=a2d7bf8f'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=a2d7bf8f'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=a2d7bf8f'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=a2d7bf8f'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=a2d7bf8f'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=a2d7bf8f'), // Президентство
  'muzei:16': () => import('./nim.js?v=a2d7bf8f'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=a2d7bf8f'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=a2d7bf8f'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=a2d7bf8f'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=a2d7bf8f'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=a2d7bf8f'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=a2d7bf8f'), // Статуята на Св. София
};
