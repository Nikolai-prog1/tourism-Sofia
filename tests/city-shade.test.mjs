import test from 'node:test';
import assert from 'node:assert/strict';
import { cityShade } from '../web/js/city-shade.js';

// Следим размерите и кога се чете картата. Самите шейдъри се проверяват в браузър.
function setup(bits = 24) {
  const map = {
    zoom: 17, visibility: 'visible',
    getZoom() { return this.zoom; },
    getLayer: (id) => id === 'context',
    getLayoutProperty() { return this.visibility; },
    getPixelRatio: () => 2,
  };
  const sizes = [], copies = [];
  const gl = {
    drawingBufferWidth: 780, drawingBufferHeight: 1688,
    DEPTH_BITS: 1, STENCIL_BITS: 2, FRAMEBUFFER_COMPLETE: 3,
    getParameter(key) { return key === this.DEPTH_BITS ? bits : 8; },
    createProgram: () => ({}),
    getProgramParameter: () => true,
    checkFramebufferStatus() { return this.FRAMEBUFFER_COMPLETE; },
    texImage2D(_, level, format, w, h) { sizes.push([w, h]); },
    blitFramebuffer(x, y, w, h) { copies.push([w, h]); },
  };
  const context = new Proxy(gl, {
    get(target, key) { return target[key] ?? (key === key.toUpperCase() ? key : () => {}); },
  });
  const layer = cityShade(map, 14);
  layer.onAdd(map, context);
  const render = () => layer.render(context, { nearZ: 5, farZ: 5000, fov: 0.64 });
  return { map, gl, sizes, copies, render, layer };
}

test('засенчването пропуска изключения кадастър, далечния изглед и несъвместимата дълбочина', () => {
  const { map, copies, render } = setup();
  map.visibility = 'none';
  render();
  map.zoom = 13.99;
  map.visibility = 'visible';
  render();
  assert.equal(copies.length, 0);
  map.zoom = 14;
  render();
  assert.equal(copies.length, 1);
  const fallback = setup(16);
  fallback.render();
  assert.equal(fallback.copies.length, 0);
});

test('на телефон само маската е в CSS пиксели и се преоразмерява при завъртане', () => {
  const { gl, sizes, copies, render, layer } = setup();
  render();
  render();
  assert.deepEqual(sizes, [[780, 1688], [390, 844]]);
  [gl.drawingBufferWidth, gl.drawingBufferHeight] = [1688, 780];
  render();
  assert.deepEqual(sizes.slice(2), [[1688, 780], [844, 390]]);
  layer.onRemove();
  render();
  assert.deepEqual(copies, [[780, 1688], [780, 1688], [1688, 780]]);
});
