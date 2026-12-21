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
  'arhitektura:19': () => import('./ndk.js?v=57413ae8'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=57413ae8'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=57413ae8'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=57413ae8'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=57413ae8'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=57413ae8'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=57413ae8'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=57413ae8'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=57413ae8'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=57413ae8'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=57413ae8'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=57413ae8'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=57413ae8'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=57413ae8'),
  'arhitektura:18': () => import('./parliament.js?v=57413ae8'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=57413ae8'), // БАН
  'arhitektura:11': () => import('./library.js?v=57413ae8'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=57413ae8'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=57413ae8'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=57413ae8'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=57413ae8'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=57413ae8'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=57413ae8'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=57413ae8'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=57413ae8'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=57413ae8'), // Президентство
  'muzei:16': () => import('./nim.js?v=57413ae8'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=57413ae8'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=57413ae8'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=57413ae8'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=57413ae8'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=57413ae8'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=57413ae8'), // Статуята на Св. София
};
