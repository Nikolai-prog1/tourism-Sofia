// Обзорната карта гледа на север. Докато основната камера се движи,
// променяме само червената рамка. При излизане от района местим и фона.
export function addOverview(map) {
  const box = document.querySelector('#overview');
  const toggle = box.querySelector('button');
  const host = box.querySelector('.overview__map');
  const frame = box.querySelector('.overview__frame');
  const small = matchMedia('(max-width: 1020px), (max-height: 560px)');
  const downtown = [23.3225, 42.6965];
  let overview;
  let raf;

  function draw() {
    raf = null;
    if (host.hidden || !overview || !box.offsetWidth) return;
    const center = overview.project(map.getCenter());
    const scale = 2 ** (overview.getZoom() - map.getZoom());
    const canvas = map.getCanvas();
    const width = Math.max(12, canvas.clientWidth * scale);
    const height = Math.max(9, canvas.clientHeight * scale);
    frame.style.width = width + 'px';
    frame.style.height = height + 'px';
    frame.style.transform = 'translate(' + center.x + 'px,' + center.y + 'px) translate(-50%,-50%) rotate(' + map.getBearing() + 'deg)';
  }
  function schedule() {
    if (!host.hidden && !raf) raf = requestAnimationFrame(draw);
  }
  function sync() {
    if (host.hidden || !overview || !box.offsetWidth) return;
    const zoom = Math.min(10.3, map.getZoom() - 3.8);
    const center = overview.project(map.getCenter());
    const outside = Math.abs(center.x - host.clientWidth / 2) > host.clientWidth * 0.39
      || Math.abs(center.y - host.clientHeight / 2) > host.clientHeight * 0.39;
    if (outside || zoom !== overview.getZoom()) overview.jumpTo({ center: map.getCenter(), zoom });
    schedule();
  }
  function expand(show) {
    toggle.setAttribute('aria-expanded', String(show));
    toggle.title = show ? 'Свий обзорната карта' : 'Покажи обзорната карта';
    toggle.setAttribute('aria-label', toggle.title);
    host.hidden = !show;
    frame.hidden = !show;
    if (!show) return;
    if (!overview) {
      // Само двуизмерните слоеве от подложката. Релефът, транспортът
      // и моделите остават в основната карта.
      const { sources, layers, sprite } = map.getStyle();
      const base = layers.filter((layer) => layer.type === 'background'
        || (layer.source === 'openmaptiles' && ['line', 'fill'].includes(layer.type)
          && !/^(building|boundary|tunnel|road_minor|road_path)/.test(layer.id)));
      try {
        overview = new window.maplibregl.Map({
          container: host, interactive: false, attributionControl: false, pixelRatio: 1,
          style: { version: 8, sources: { openmaptiles: sources.openmaptiles }, layers: base, sprite },
          center: downtown, zoom: 10.3,
        });
      } catch (error) {
        // Някои телефони нямат ресурс за второ WebGL платно.
        box.hidden = true;
        console.warn('Обзорната карта не е достъпна.', error);
        return;
      }
      host.setAttribute('aria-busy', 'true');
      overview.once('load', () => {
        host.setAttribute('aria-busy', 'false');
        sync();
      });
      host.addEventListener('click', (event) => {
        if (host.getAttribute('aria-busy') === 'true') return;
        const rect = host.getBoundingClientRect();
        const point = [event.clientX - rect.left - host.clientLeft, event.clientY - rect.top - host.clientTop];
        map.panTo(overview.unproject(point), { duration: 450 });
        if (small.matches) expand(false);
      });
    }
    overview.resize();
    sync();
  }
  toggle.addEventListener('click', () => expand(host.hidden));
  small.addEventListener('change', () => expand(!small.matches));
  map.on('move', schedule);
  map.on('moveend', sync);
  map.on('resize', sync);
  new ResizeObserver(() => { if (overview && !host.hidden && box.offsetWidth) { overview.resize(); sync(); } }).observe(host);
  box.hidden = false;
  expand(!small.matches);
}
