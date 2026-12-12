"""Измерва прелитането на камерата до обекти: накъсани кадри, скокове на камерата, нови шейдъри.

    python scripts/dev/flight.py                   # кликва, след като забележителностите са заредени
    python scripts/dev/flight.py --eager           # кликва веднага щом се появи въведението
    python scripts/dev/flight.py --dpr 2 --only boyana,zemen --out out/flight.json

Нужни са работещ `python scripts/serve.py`, Playwright и Chrome с истинска видеокарта
(не swiftshader: тук се мери скоростта). Пише таблица по сценарии и JSON с подробностите.
Кодът за изход е 1, ако сценарий е над бюджета (BUDGET); с --eager бюджетът не се проверява.

Какво се брои:
- кадър: интервалът между два requestAnimationFrame; над 50 мс се вижда като насичане;
- рязка смяна: камерата скача между два кадъра (мащаб, наклон, височина на центъра или
  център на екрана), докато в съседните кадри се движи плавно;
- намеса: jumpTo, setCenterElevation или setPadding след клика; всяка е видим скок;
- нови шейдъри: three.js сглобява програма, докато картата се движи (спира кадъра);
- височина в края: разликата между височината на центъра на камерата и релефа под него.
"""
import argparse
import json
import math
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROME = os.environ.get('CHROME', 'C:/Program Files/Google/Chrome/Application/chrome.exe')
BASE = os.environ.get('SITE', 'http://127.0.0.1:8765/')

# (име, текст за търсачката, ключ на картата в списъка); първият сценарий е картата от въведението
SCENARIOS = [
    ('nevski', None, 'Александър Невски'),
    ('ndk', 'НДК', 'arhitektura:19'),
    ('boyana', 'Боянска църква', 't:1311'),
    ('zemen', 'Земенски', 'manastiri:15'),
    ('theatre', 'Народен театър', 'teatri:1'),
    ('nevski2', 'Невски', 't:2276'),
    ('palace', 'Двореца', 'galerii:6'),
]

BUDGET = {
    'max_frame_ms': 50,          # най-дългият кадър
    'frames_over_34ms': 3,       # кадри над два опреснявания на 60 Hz
    'camera_jumps': 0,
    'interventions': 0,
    'programs_while_moving': 0,
    'end_elevation_error_m': 1.0,
}

INIT = r"""
(() => {
  const W = window;
  W.__rec = false; W.__frames = []; W.__calls = []; W.__programs = [];
  W.__long = []; W.__loaf = [];
  const round = (x) => typeof x === 'number' ? Math.round(x * 1000) / 1000 : x;
  const brief = (o) => { try { return JSON.parse(JSON.stringify(o ?? null, (k, x) => round(x))); } catch { return null; } };
  let ml;
  Object.defineProperty(W, 'maplibregl', {
    configurable: true, enumerable: true,
    get() { return ml; },
    set(v) {
      ml = v;
      const P = v.Map.prototype;
      for (const name of ['flyTo', 'easeTo', 'jumpTo', 'fitBounds', 'setCenterElevation', 'setPadding']) {
        const f = P[name];
        P[name] = function (...a) {
          if (W.__rec) W.__calls.push({ t: performance.now(), name, args: brief(a[0]), moving: this.isMoving() });
          return f.apply(this, a);
        };
      }
      const render = P._render;
      P._render = function (...a) { W.__map ??= this; return render.apply(this, a); };
    },
  });
  const loop = (t) => {
    const m = W.__map;
    if (W.__rec && m) {
      const c = m.getCenter();
      const r = m.getLayer('models-3d')?.implementation?.renderer;
      W.__frames.push([t, m.getZoom(), m.getPitch(), m.getBearing(), c.lng, c.lat,
        m.transform?.elevation ?? 0, r?.info.programs.length ?? 0, m.isMoving() ? 1 : 0]);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) W.__long.push([e.startTime, e.duration]); })
    .observe({ type: 'longtask', buffered: true });
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) W.__loaf.push({ t: e.startTime, d: e.duration,
        scripts: e.scripts.map((s) => [s.invoker, (s.sourceURL || '').split('/').pop(), Math.round(s.duration)]) });
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}
})();
"""

START = r"""
() => {
  const W = window;
  W.__frames = []; W.__calls = []; W.__long.length = 0; W.__loaf.length = 0;
  W.__rec = true;
  return performance.now();
}
"""

STOP = r"""
() => {
  const W = window, m = W.__map;
  W.__rec = false;
  const ground = m.getTerrain() ? m.queryTerrainElevation(m.getCenter()) : 0;
  return { frames: W.__frames, calls: W.__calls, long: W.__long, loaf: W.__loaf,
    end: { zoom: m.getZoom(), pitch: m.getPitch(), bearing: m.getBearing(), elevation: m.transform.elevation, ground } };
}
"""


def settle(page, limit=15.0, quiet=1.5):
    """Чака картата да спре и да остане неподвижна `quiet` секунди."""
    start, still = time.time(), None
    while time.time() - start < limit:
        if page.evaluate('() => window.__map.isMoving()'):
            still = None
        else:
            still = still or time.time()
            if time.time() - still >= quiet:
                break
        time.sleep(0.1)
    return time.time() - start


def metres_per_pixel(zoom, lat):
    return 40075016.686 * math.cos(math.radians(lat)) / (512 * 2 ** zoom)


def jumps(frames, t0):
    """Рязка смяна: голяма промяна за един кадър, а скоростта в съседните кадри е много по-малка."""
    found = []
    def series(i):
        a, b = frames[i - 1], frames[i]
        dt = max(1.0, b[0] - a[0])
        mpp = metres_per_pixel(b[1], b[5])
        dx = (b[4] - a[4]) * 111320 * math.cos(math.radians(b[5])) / mpp
        dy = (b[5] - a[5]) * 110574 / mpp
        d = {'zoom': b[1] - a[1], 'pitch': b[2] - a[2], 'elevation': b[6] - a[6], 'pixels': math.hypot(dx, dy)}
        return d, {k: abs(v) / dt for k, v in d.items()}
    limits = {'zoom': 0.05, 'pitch': 1.5, 'elevation': 3.0, 'pixels': 40.0}
    for i in range(2, len(frames) - 1):
        d, rate = series(i)
        _, before = series(i - 1)
        _, after = series(i + 1)
        for key, limit in limits.items():
            if abs(d[key]) > limit and rate[key] > 4 * max(before[key], after[key], 1e-9):
                found.append({'t': round(frames[i][0] - t0), 'what': key, 'change': round(d[key], 3)})
    return found


def analyse(name, data, t0):
    frames = data['frames']
    if len(frames) < 3:
        return {'name': name, 'error': 'няма кадри'}
    gaps = [b[0] - a[0] for a, b in zip(frames, frames[1:])]
    ordered = sorted(gaps)
    programs = [f[7] for f in frames]
    while_moving = sum(1 for a, b in zip(frames, frames[1:]) if b[7] > a[7] and (a[8] or b[8]))
    end = data['end']
    calls = [{**c, 't': round(c['t'] - t0)} for c in data['calls']]
    return {
        'name': name,
        'frames': len(frames),
        'duration_ms': round(frames[-1][0] - frames[0][0]),
        'p50_ms': round(ordered[len(ordered) // 2], 1),
        'max_frame_ms': round(ordered[-1], 1),
        'frames_over_34ms': sum(1 for g in gaps if g > 34),
        'frames_over_50ms': sum(1 for g in gaps if g > 50),
        'long_frames': [(round(frames[i][0] - t0), round(g)) for i, g in enumerate(gaps) if g > 50][:20],
        'camera_jumps': jumps(frames, t0),
        'interventions': [c for c in calls if c['name'] in ('jumpTo', 'setCenterElevation', 'setPadding')],
        'camera_calls': calls,
        'programs': [programs[0], programs[-1]],
        'programs_while_moving': while_moving,
        'end': {k: round(v, 3) if isinstance(v, (int, float)) else v for k, v in end.items()},
        'end_elevation_error_m': round(abs(end['elevation'] - end['ground']), 2) if end['ground'] is not None else None,
        'longtasks': [(round(t - t0), round(d)) for t, d in data['long']][:20],
        'loaf_top': [{'t': round(l['t'] - t0), 'd': round(l['d']), 'scripts': l['scripts'][:5]}
                     for l in sorted(data['loaf'], key=lambda l: -l['d'])[:6]],
    }


def over_budget(result):
    bad = []
    for key, limit in BUDGET.items():
        value = result.get(key)
        if isinstance(value, list):
            value = len(value)
        if value is not None and value > limit:
            bad.append(f'{key}={value}>{limit}')
    return bad


def pick(page, text, key):
    page.fill('#q', '')
    page.fill('#q', text)
    selector = f'#finder-list .objcard[data-key="{key}"]'
    page.wait_for_selector(selector, timeout=8000)
    page.click(selector)


def main():
    sys.stdout.reconfigure(encoding='utf-8')  # конзолата на Windows иначе не печата кирилица при пренасочване
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--eager', action='store_true', help='кликва веднага, без да чака забележителностите')
    parser.add_argument('--dpr', type=float, default=1.0)
    parser.add_argument('--only', help='сценарии през запетая')
    parser.add_argument('--out', default='out/flight.json')
    args = parser.parse_args()
    chosen = [s for s in SCENARIOS if not args.only or s[0] in args.only.split(',')]

    results, errors = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None,
                                     headless=True, args=['--ignore-gpu-blocklist'])
        page = browser.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=args.dpr).new_page()
        page.add_init_script(INIT)
        page.on('pageerror', lambda e: errors.append((e.stack or str(e))[:600]))
        page.on('console', lambda m: m.type in ('error', 'warning') and errors.append(f'{m.type}: {m.text}'))
        loaded = time.time()
        page.goto(BASE)
        page.wait_for_function("() => window.__map && window.__map.getLayer('models-3d')", timeout=60000)
        page.wait_for_selector('.intro__card', timeout=60000)
        gpu = page.evaluate("""() => { const gl = document.createElement('canvas').getContext('webgl2');
            const ext = gl?.getExtension('WEBGL_debug_renderer_info');
            return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '?'; }""")
        if not args.eager:
            page.wait_for_function("() => window.__map.getLayer('landmark-hit')", timeout=90000)
            settle(page, limit=30, quiet=2.0)
        print(f'видеокарта: {gpu}\nготово за {time.time() - loaded:.1f} с ({"веднага" if args.eager else "след забележителностите"})')

        for name, text, key in chosen:
            t0 = page.evaluate(START)
            try:
                if text is None and page.locator('.intro__card').count():
                    page.click(f'.intro__card:has-text("{key}")')
                elif text is None:
                    pick(page, 'Невски', 't:2276')
                else:
                    pick(page, text, key)
            except Exception as error:
                print(f'{name}: действието не успя: {error}')
                page.evaluate('() => { window.__rec = false; }')
                continue
            settle(page)
            time.sleep(0.5)
            result = analyse(name, page.evaluate(STOP), t0)
            result['over_budget'] = [] if args.eager else over_budget(result)
            results.append(result)
            print(f"{name:8s} макс. кадър {result.get('max_frame_ms', '-'):>6} мс  >50 мс: {result.get('frames_over_50ms', '-'):>2}  "
                  f"скокове: {len(result.get('camera_jumps', [])):>2}  намеси: {len(result.get('interventions', [])):>2}  "
                  f"шейдъри в движение: {result.get('programs_while_moving', '-')}  "
                  f"височина в края: {result.get('end_elevation_error_m', '-')} м  "
                  f"{'ИЗВЪН БЮДЖЕТА: ' + ', '.join(result['over_budget']) if result.get('over_budget') else ''}")
        browser.close()

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    report = {'mode': 'eager' if args.eager else 'warm', 'dpr': args.dpr, 'gpu': gpu, 'budget': BUDGET,
              'results': results, 'errors': errors[:40]}
    out.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'подробно: {out}')
    if errors:
        print('грешки и предупреждения в конзолата:', *errors[:8], sep='\n  ')
    sys.exit(1 if any(r.get('over_budget') for r in results) else 0)


if __name__ == '__main__':
    main()
