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
  'arhitektura:19': () => import('./ndk.js?v=12f02bcc'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=12f02bcc'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=12f02bcc'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=12f02bcc'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=12f02bcc'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=12f02bcc'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=12f02bcc'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=12f02bcc'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=12f02bcc'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=12f02bcc'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=12f02bcc'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=12f02bcc'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=12f02bcc'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=12f02bcc'),
  'arhitektura:18': () => import('./parliament.js?v=12f02bcc'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=12f02bcc'), // БАН
  'arhitektura:11': () => import('./library.js?v=12f02bcc'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=12f02bcc'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=12f02bcc'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=12f02bcc'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=12f02bcc'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=12f02bcc'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=12f02bcc'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=12f02bcc'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=12f02bcc'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=12f02bcc'), // Президентство
  'muzei:16': () => import('./nim.js?v=12f02bcc'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=12f02bcc'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=12f02bcc'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=12f02bcc'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=12f02bcc'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=12f02bcc'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=12f02bcc'), // Статуята на Св. София
};
