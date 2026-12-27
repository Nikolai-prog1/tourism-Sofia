// Как се строи всеки подробен модел. Общо за отделната нишка (model-worker.js) и за страницата, ако нишка няма.
//
//   jobOf(място, точка)              → задачата за подробния модел на мястото (sites.js) или null
//   templeJob(храм)                  → задачата за модела на храм от hramove.json
//   await recipeFor(задача)          → { view, prepare, build }
//
// Задачата е от прости данни: { kind, key, … }; key е записът, чийто е моделът. view е погледът към сградата,
// prepare({ urgent }) чака отливките на паметник (buildings/casting.js), build() връща група от three.js.
import { ringsAround } from './frame.js?v=1337b760';
import { makeProjector, ORIGIN } from './geom.js?v=1337b760';
import { detailed } from './buildings/registry.js?v=1337b760';

export function jobOf({ model, footprint }, at) {
  if (model?.kind === 'national-theatre' && footprint) return { kind: 'theatre', key: model.key, footprint };
  if (model?.kind === 'detailed') return { kind: 'detailed', key: model.key, footprint: footprint ?? { at, rings: null } };
  return null;
}
export const templeJob = (temple) => ({ kind: 'temple', key: `t:${temple.id}`, temple });

const project = makeProjector(...ORIGIN);
const recipes = {
  async detailed({ key, footprint }) {
    const module = await detailed[key]();
    return { view: module.view, prepare: module.prepare, build: () => module.build(footprint, project) };
  },
  async temple({ key, temple }) {
    const [{ buildTemple }, module] = await Promise.all([import('./temple.js?v=1337b760'), detailed[key]?.()]);
    const { centroid, rings } = temple.building;
    return { view: module?.view, build: () => buildTemple(ringsAround([rings[0]], centroid, project)[0], temple) };
  },
  async theatre({ footprint }) {
    const { buildNationalTheatre, THEATRE_VIEW } = await import('./theatre.js?v=1337b760');
    return { view: THEATRE_VIEW, build: () => buildNationalTheatre(footprint, project) };
  },
};
export const recipeFor = (job) => recipes[job.kind](job);
