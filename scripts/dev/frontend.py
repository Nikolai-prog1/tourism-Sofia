"""Проверка на входа, навигацията и отказите при работещ scripts/serve.py."""
from time import monotonic

from playwright.sync_api import expect, sync_playwright
from interface import CHROME, SITE


def check(browser):
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.set_default_timeout(15000)
    find = page.locator
    calls = []

    def packet(route):
        calls.append(monotonic())
        route.fulfill(body=b"", content_type="application/octet-stream",
                      headers={"Access-Control-Allow-Origin": "*"})

    page.route("**/vehicle-positions", packet)
    page.goto(SITE)
    page.click(".intro__open")
    page.wait_for_selector(".map:not(.is-loading) canvas")
    page.click("#map-search")
    find("#q").fill("Невски")
    page.click('#finder-list [data-key="t:2276"]')
    expect(find("#d-name")).to_be_focused()
    page.go_back()
    expect(find("#detail")).to_be_hidden()
    page.go_forward()
    expect(find("#d-name")).to_be_focused()
    page.click("#d-close")
    expect(find("#detail")).to_be_hidden()
    page.click("#map-search")
    find("#q").fill("")
    page.click("#grp-transport summary")
    page.click('#grp-transport .switch:has([data-transit="tram"])')
    expect(find('[data-transit="tram"]')).to_be_checked()
    for _ in range(60):
        if len(calls) >= 2:
            break
        page.wait_for_timeout(200)
    assert len(calls) >= 2 and calls[1] - calls[0] >= 3.7, calls
    page.click(".wordmark")
    count = len(calls)
    page.wait_for_timeout(4500)
    assert len(calls) == count
    assert not errors, errors
    page.close()

    page = browser.new_page(reduced_motion="reduce")
    page.goto(SITE + "#view=23.326,42.696,16.5,90,52")
    page.wait_for_selector(".map:not(.is-loading) canvas")
    page.locator('[data-theme="muzei"]').evaluate("el => el.click()")
    page.click(".lang")
    page.wait_for_url("**/en.html#view=*")
    page.wait_for_selector(".map:not(.is-loading) canvas")
    expect(page.locator('[data-theme="muzei"]')).to_be_checked()
    assert ",16.500,90.0,52.0" in page.url, page.url
    page.close()

    page = browser.new_page()
    page.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
    page.goto(SITE + "#obekt-teatri-1")
    expect(page.locator("#offline-card h2")).to_contain_text("Иван Вазов", timeout=15000)
    expect(page.locator("#offline-card")).to_contain_text("Дякон Игнатий")
    page.close()

    # Повреден слой не трябва да спира останалите модели или опита при връщане на мрежата.
    page = browser.new_page()
    pattern = "**/galerii.geojson*"
    page.route(pattern, lambda route: route.abort())
    page.goto(SITE + "#stage")
    expect(page.locator("#map-status button")).to_be_visible(timeout=60000)
    page.unroute(pattern)
    page.evaluate("window.dispatchEvent(new Event('online'))")
    page.wait_for_function("performance.getEntriesByName('landmarks-ready').length", timeout=60000)
    expect(page.locator("#map-status button")).to_have_count(0)
    page.close()

    # При бавна връзка бутонът се вижда преди скрипта на страницата: натиснат тогава, не се губи.
    page = browser.new_page()
    held = []
    page.route("**/js/intro.js*", lambda route: held.append(route))
    page.goto(SITE, wait_until="commit")
    page.click(".hero .intro__open")
    expect(page.locator(".map-wait")).to_be_visible()
    held[0].continue_()
    page.wait_for_selector(".map:not(.is-loading) canvas")
    page.close()

    # Недотеглените снимки на началната страница не бавят картата и идват пак при връщане.
    page = browser.new_page()
    photo = page.locator('.intro__card img[data-src$="park.webp"]')
    page.route("**/images/park.webp", lambda route: None)
    page.goto(SITE, wait_until="commit")
    expect(photo).to_have_attribute("src", "images/park.webp")
    page.click(".hero .intro__open")
    expect(photo).not_to_have_attribute("src", "images/park.webp")
    page.unroute("**/images/park.webp")
    page.wait_for_selector(".map:not(.is-loading) canvas")
    page.click(".wordmark")
    expect(photo).to_have_attribute("src", "images/park.webp")
    page.close()

    for path in ["js/photos.js", "data/start.json", "style/osm-liberty.json", "vendor/maplibre/maplibre-gl.js"]:
        page = browser.new_page()
        pattern = "**/" + path + "*"
        page.route(pattern, lambda route: route.abort())
        page.goto(SITE + "#hram-2276")
        expect(page.locator(".start-error button")).to_be_visible(timeout=15000)
        page.unroute(pattern)
        page.click(".start-error button")
        expect(page.locator("#detail")).to_be_visible(timeout=20000)
        expect(page.locator(".start-error")).to_be_hidden()
        page.close()
        print("OK", path)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=str(CHROME) if CHROME.is_file() else None,
                                     args=["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
        check(browser)
        browser.close()
