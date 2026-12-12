import * as THREE from 'three';
import { once, readJSON } from './data.js';

export const FACADES_ZOOM = 17;

// За сравнение пред възложителя: с прозорци са само тези сгради до Градската градина, а другите
// градски сгради са сиви обеми от кадастъра. Всички фасади се виждат с ?facades=all (main.js).
export const SAMPLE_FACADES = new Set(['grand-hotel-sofia', 'telephone-palace', 'commerce-chamber']);

const intersects = ([west, south, east, north], bounds) =>
  west <= bounds.getEast() && east >= bounds.getWest()
  && south <= bounds.getNorth() && north >= bounds.getSouth();

/** only: множество от id на сградите, които се показват (null = всички от данните). */
export function createCityFacades(project, getLandmarks, only = null) {
  const path = 'data/city/facades/';
  const index = once(() => readJSON(path + 'index.json'));
  const active = new Map();
  const group = new THREE.Group();
  group.name = 'city-facades';
  group.visible = false;
  let version = 0;

  function remove(file) {
    const batch = active.get(file);
    group.remove(batch.model);
    batch.model.traverse((part) => {
      if (part.isInstancedMesh) part.dispose();
      else if (part.isMesh) part.geometry.dispose();
    });
    active.delete(file);
  }

  return {
    group,
    locations() {
      return [...active.values()].flatMap(({ locations }) => locations);
    },
    async update(bounds, tileDirectory) {
      const request = ++version;
      if (!bounds) {
        for (const file of active.keys()) remove(file);
        return;
      }
      const catalog = await index();
      if (request !== version) return;
      const wanted = new Set(catalog.directory === tileDirectory
        ? catalog.batches.filter((batch) => intersects(batch.bounds, bounds)).map(({ file }) => file)
        : []);
      const wantedFiles = [...wanted].filter((file) => !active.has(file));
      if (wantedFiles.length) {
        const [{ buildFacadeBuilding }, batches] = await Promise.all([
          getLandmarks(),
          Promise.all(wantedFiles.map((file) => readJSON(path + file))),
        ]);
        if (request !== version) return;
        batches.forEach((batch, i) => {
          if (batch.directory !== tileDirectory) return;
          const shown = batch.buildings.filter((building) => !only || only.has(building.id));
          const model = new THREE.Group();
          for (const building of shown) model.add(buildFacadeBuilding(building, project));
          group.add(model);
          active.set(wantedFiles[i], { model, locations: shown.flatMap((building) => building.locations) });
        });
      }
      for (const file of active.keys()) if (!wanted.has(file)) remove(file);
    },
  };
}
