// Началният екран и картата споделят каталога, без търсенето да изисква WebGL.
import { once, readJSON } from './data.js?v=0741d10f';
import { loadThemes } from './layers.js?v=0741d10f';
import { loadPlacePhotos } from './photos.js?v=0741d10f';

export const getThemes = once(loadThemes);
export const searchData = once(() => readJSON('data/search.json'));
export let wiki = {};
export let placePhotos = new Map();
export const getPhotos = once(async () => {
  wiki = await readJSON('data/hramove_wiki.json').catch(() => ({}));
  placePhotos = await loadPlacePhotos(wiki);
});
export const photoOf = (key) => placePhotos.get(key)?.[0] ?? (key.startsWith('t:') ? wiki[key.slice(2)]?.photo : undefined);
export const loadIndex = async () => (await Promise.all([searchData(), getPhotos()]))[0];
