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
  'arhitektura:19': () => import('./ndk.js?v=5b881977'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=5b881977'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=5b881977'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=5b881977'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=5b881977'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=5b881977'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=5b881977'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=5b881977'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=5b881977'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=5b881977'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=5b881977'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=5b881977'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=5b881977'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=5b881977'),
  'arhitektura:18': () => import('./parliament.js?v=5b881977'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=5b881977'), // БАН
  'arhitektura:11': () => import('./library.js?v=5b881977'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=5b881977'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=5b881977'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=5b881977'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=5b881977'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=5b881977'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=5b881977'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=5b881977'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=5b881977'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=5b881977'), // Президентство
  'muzei:16': () => import('./nim.js?v=5b881977'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=5b881977'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=5b881977'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=5b881977'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=5b881977'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=5b881977'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:0': () => import('./battenberg.js?v=5b881977'), // Гробницата на Батенберг
  'pametnici:1': () => import('./evlogi.js?v=5b881977'), // Евлоги и Христо Георгиеви
  'pametnici:3': () => import('./slaveykovi.js?v=5b881977'), // Петко и Пенчо Славейкови
  'pametnici:4': () => import('./doctors.js?v=5b881977'), // Докторският паметник
  'pametnici:5': () => import('./evtimiy.js?v=5b881977'), // Патриарх Евтимий
  'pametnici:6': () => import('./kliment.js?v=5b881977'), // Св. Климент Охридски
  'pametnici:7': () => import('./kiril.js?v=5b881977'), // Св. св. Кирил и Методий
  'pametnici:8': () => import('./letets.js?v=5b881977'), // На българския летец
  'pametnici:9': () => import('./opalchenets.js?v=5b881977'), // Паметник на българския опълченец
  'pametnici:10': () => import('./tsar.js?v=5b881977'), // Цар Освободител
  'pametnici:11': () => import('./soldier.js?v=5b881977'), // Незнайният воин и лъвът
  'pametnici:12': () => import('./levski.js?v=5b881977'), // Васил Левски
  'pametnici:14': () => import('./sofia-statue.js?v=5b881977'), // Статуята на Св. София
  'pametnici:16': () => import('./atanasov.js?v=5b881977'), // Джон Атанасов
  'pametnici:17': () => import('./vazov.js?v=5b881977'), // Иван Вазов
};
