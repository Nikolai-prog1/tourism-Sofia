// Докато картата стои, надписите не се подреждат отново (web/js/still.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOOKS, restLabels } from '../web/js/still.js';

const library = readFileSync(new URL('../web/vendor/maplibre/maplibre-gl.js', import.meta.url), 'utf8');

test('вградената библиотека е тази, за която са кукичките', () => {
  assert.match(library.slice(0, 400), /v5\.24\.1\b/,
    'новата версия на MapLibre трябва да се сравни с web/js/still.js: същите методи и същият смисъл');
  for (const name of HOOKS.placement) assert.match(library, new RegExp(`[;{}]${name}\\(`), name);
  assert.match(library, /this\.pauseablePlacement\.isDone\(\)\?this\.placement\.setStale\(\)/);
  for (const name of ['_sourcesDirty', '_styleDirty', 'lastPlacementChangeTime', 'commitTime', 'modelViewProjectionMatrix']) {
    assert.match(library, new RegExp(`\\b${name}\\b`), name);
  }
});

const FADE = 300;
let clock = 0;
/** Подреждане на надписите, както в библиотеката: _updatePlacement без самите надписи. */
class Placement {
  constructor(before) { Object.assign(this, { stale: false, commitTime: 0, before }); }
  commit(changed) {
    this.commitTime = clock;
    this.lastPlacementChangeTime = changed ? clock : this.before?.lastPlacementChangeTime ?? clock;
  }
  setStale() { this.stale = true; }
  stillRecent(now) { return this.commitTime + FADE > now; }
  hasTransitions(now) { return this.stale || now - this.lastPlacementChangeTime < FADE; }
}

function fakeMap() {
  const map = {
    transform: { modelViewProjectionMatrix: [1, 0, 0, 1] }, style: {}, passes: 0, wants: false, changes: true,
    _render() {
      this._sourcesDirty = this._styleDirty = false;
      const { style } = this;
      if (!style.placement?.stillRecent(clock)) {
        this.passes++;
        style.pauseablePlacement = { placement: new Placement(style.placement) };
        style.pauseablePlacement.placement.commit(this.changes);
        style.placement = style.pauseablePlacement.placement;
        this.changes = false;
      } else {
        style.placement.setStale();
      }
      this.wants = style.placement.hasTransitions(clock);
    },
  };
  /** Рисува, докато картата иска кадри, и отгоре кадър на всеки 33 мс, както при минаващ автобус. */
  map.run = (ms) => {
    let frames = 0;
    for (const end = clock + ms; clock < end; clock += 16.5) {
      if (!map.wants && Math.round(clock / 16.5) % 2) continue;
      map._render();
      frames++;
    }
    return frames;
  };
  restLabels(map);
  map.run(1500);
  return map;
}

test('Минаващ автобус не пуска подреждане и излишни кадри, докато нищо не се е сменило', () => {
  const map = fakeMap(), { passes } = map;
  assert.equal(map.run(3300), 100, 'само кадрите на автобуса');
  assert.equal(map.passes, passes);
});

test('Нова камера, нова плочка и нов стил подреждат надписите отново', () => {
  const map = fakeMap();
  for (const change of [
    () => { map.transform.modelViewProjectionMatrix = [1, 0, 0.5, 1]; },
    () => { map._sourcesDirty = true; },
    () => { map._styleDirty = true; },
  ]) {
    const { passes } = map;
    change();
    map.run(1000);
    assert.ok(map.passes > passes, String(change));
    const { passes: after } = map;
    map.run(1000);
    assert.equal(map.passes, after, 'после пак почива');
  }
});

test('Подреждане, което е сменило надпис, се повтаря, както в библиотеката', () => {
  const map = fakeMap();
  map.changes = map._sourcesDirty = true;
  const { passes } = map;
  map.run(1500);
  assert.equal(map.passes, passes + 2);
});
