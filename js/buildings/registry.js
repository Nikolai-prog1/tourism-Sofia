// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     Ако сградата е извън кадастъра, rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта;
//     без контур (паметниците) мащабът е zoom.
//   prepare(options) → Promise (по избор): скулптурата се моделира в отделна нишка преди build (casting.js,
//     формата е в clay/). Моделът се строи, щом тя е готова.
//
// Моделите се строят в отделна нишка (model-worker.js) и влизат в сцената с по-малко части (model-pack.js).
// Затова файловете тук внасят three от '../../vendor/three/three.module.js', а не като 'three', и ползват
// MeshStandardMaterial, MeshBasicMaterial или LineBasicMaterial. Функциите не се пренасят: данни за страницата
// отиват в userData. Тестовете проверяват и двете.
//
// Повечето сгради са build = building(AXIS, palette, draw) от kit.js, а моделите по снимки са photoModel.
// tests/buildings.test.mjs строи всеки модел и проверява, че стои върху контура си.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js?v=a8babfa5'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=a8babfa5'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=a8babfa5'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=a8babfa5'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=a8babfa5'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=a8babfa5'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=a8babfa5'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=a8babfa5'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=a8babfa5'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=a8babfa5'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=a8babfa5'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=a8babfa5'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=a8babfa5'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=a8babfa5'),
  'arhitektura:18': () => import('./parliament.js?v=a8babfa5'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=a8babfa5'), // БАН
  'arhitektura:11': () => import('./library.js?v=a8babfa5'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=a8babfa5'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=a8babfa5'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=a8babfa5'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=a8babfa5'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=a8babfa5'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=a8babfa5'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=a8babfa5'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=a8babfa5'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=a8babfa5'), // Президентство
  'muzei:16': () => import('./nim.js?v=a8babfa5'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=a8babfa5'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=a8babfa5'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=a8babfa5'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=a8babfa5'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=a8babfa5'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:0': () => import('./battenberg.js?v=a8babfa5'), // Гробницата на Батенберг
  'pametnici:1': () => import('./evlogi.js?v=a8babfa5'), // Евлоги и Христо Георгиеви
  'pametnici:3': () => import('./slaveykovi.js?v=a8babfa5'), // Петко и Пенчо Славейкови
  'pametnici:4': () => import('./doctors.js?v=a8babfa5'), // Докторският паметник
  'pametnici:5': () => import('./evtimiy.js?v=a8babfa5'), // Патриарх Евтимий
  'pametnici:6': () => import('./kliment.js?v=a8babfa5'), // Св. Климент Охридски
  'pametnici:7': () => import('./kiril.js?v=a8babfa5'), // Св. св. Кирил и Методий
  'pametnici:8': () => import('./letets.js?v=a8babfa5'), // На българския летец
  'pametnici:9': () => import('./opalchenets.js?v=a8babfa5'), // Паметник на българския опълченец
  'pametnici:10': () => import('./tsar.js?v=a8babfa5'), // Цар Освободител
  'pametnici:11': () => import('./soldier.js?v=a8babfa5'), // Незнайният воин и лъвът
  'pametnici:12': () => import('./levski.js?v=a8babfa5'), // Васил Левски
  'pametnici:14': () => import('./sofia-statue.js?v=a8babfa5'), // Статуята на Св. София
  'pametnici:16': () => import('./atanasov.js?v=a8babfa5'), // Джон Атанасов
  'pametnici:17': () => import('./vazov.js?v=a8babfa5'), // Иван Вазов
};
