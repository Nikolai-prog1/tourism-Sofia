"""Рендер на един подробен модел от web/js/buildings от няколко гледни точки.

    python scripts/dev/shot.py arhitektura:30 out/balkan 263,21,130 330,45,165

Всяка гледна точка е "az,el[,dist[,z]]": az е посоката, от която гледа камерата (градуси от
север), el е височината в градуси, dist е разстоянието в метри, z е височината на точката,
към която гледа (по подразбиране средата на модела). Пише out/sem-0.png и т.н.
Нужни са работещ `python scripts/serve.py`, Playwright и Chrome (пътят е в CHROME).
"""
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROME = os.environ.get('CHROME', 'C:/Program Files/Google/Chrome/Application/chrome.exe')
BASE = os.environ.get('SITE', 'http://127.0.0.1:8765')

sys.stdout.reconfigure(encoding='utf-8')
key, name = sys.argv[1], Path(sys.argv[2])
name.parent.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, headless=True,
        args=['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for i, v in enumerate(sys.argv[3:]):
        parts = v.split(',')
        url = f'{BASE}/dev/model.html?key={key}&az={parts[0]}&el={parts[1]}' + (f'&dist={parts[2]}' if len(parts) > 2 else '') + (f'&z={parts[3]}' if len(parts) > 3 else '')
        page = browser.new_page(viewport={'width': 1200, 'height': 720})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        page.goto(url)
        try:
            page.wait_for_function('() => window.ready', timeout=30000)
        except Exception:
            print('TIMEOUT', errors)
            continue
        print(page.inner_text('#info'), errors if errors else '')
        page.screenshot(path=f'{name}-{i}.png')
        page.close()
    browser.close()
