"""Проверка с Chrome при работещ scripts/serve.py."""
import os
from playwright.sync_api import sync_playwright


def expose_map(route):
    # Само в теста, за да сравним реда на слоевете и renderer-а.
    response = route.fetch()
    source = response.text().replace("const map = new maplibregl.Map", "const map = window.testMap = new maplibregl.Map")
    route.fulfill(response=response, body=source)


def check(browser, mobile):
    page = browser.new_page(is_mobile=mobile, has_touch=mobile,
                            viewport=dict(width=390 if mobile else 1280, height=844))
    errors = []
    # three.js следи шейдърите с таймер, който след загубата вече няма какво да чете; чакащите ги освобождава scene.js.
    page.on("pageerror", lambda error: "checkMaterialsReady" in error.stack or errors.append(error.stack))
    page.route("**/js/main.js", expose_map)
    page.goto("http://127.0.0.1:8765/#hram-2276", wait_until="domcontentloaded")
    page.wait_for_selector("#detail")
    page.wait_for_function("() => window.testMap?.style && !!testMap.getLayer('context-shade')")
    page.evaluate("""() => {
        window.tileSize = testMap.painter.renderToTexture.pool._tileSize;
        window.meshSize = testMap.terrain.meshSize;
        window.order = testMap.getLayersOrder();
        window.renderer = testMap.getLayer('models-3d').implementation.renderer;
        window.gl = renderer.getContext();
        const ext = gl.getExtension('WEBGL_lose_context');
        testMap.once('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 500));
        ext.loseContext();
    }""")
    page.wait_for_function("""() => !gl.isContextLost() && testMap.style &&
        testMap.getLayer('models-3d')?.implementation.renderer === renderer &&
        renderer.info.render.frame > 2 && testMap.getLayer('context-shade')""")
    assert page.evaluate("""() => location.hash === '#hram-2276' && !!testMap.getTerrain() &&
        tileSize === testMap.painter.renderToTexture.pool._tileSize && meshSize === testMap.terrain.meshSize &&
        JSON.stringify(order) === JSON.stringify(testMap.getLayersOrder()) && gl.getError() === 0""")
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(executable_path=os.getenv("CHROME", "C:/Program Files/Google/Chrome/Application/chrome.exe"))
    for phone in (False, True):
        check(chrome, phone)
