"""Проверка на началната страница и картата с Chrome и Playwright.

При работещ scripts/serve.py пусни python scripts/dev/interface.py.
Изгледите за визуална проверка се записват в out/interface/.
"""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

SITE = os.environ.get('SITE', 'http://127.0.0.1:8765/')
CHROME = Path(os.environ.get('CHROME', 'C:/Program Files/Google/Chrome/Application/chrome.exe'))
OUT = Path('out/interface')


def swipe_sheet(page, distance):
    """Плъзгане с пръст от дръжката, включително извън заглавния ред."""
    head = page.locator('#layers .panel__head').bounding_box()
    session = page.context.new_cdp_session(page)
    try:
        for step in range(7):
            point = dict(x=head['x'] + head['width'] / 2, y=head['y'] + 8 + distance * step / 6)
            session.send('Input.dispatchTouchEvent', dict(type='touchMove' if step else 'touchStart', touchPoints=[point]))
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    finally:
        session.detach()


def check(browser, width, height, mobile):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=mobile,
                            has_touch=mobile, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(r.url) if r.url.startswith(SITE) and r.status >= 400 else None)
    page.set_default_timeout(20000)
    find = page.locator
    click = page.tap if mobile else page.click

    def snapshot(name):
        page.evaluate('document.fonts.ready')
        overflow = page.evaluate("""() => [...document.querySelectorAll('html,.nav,.intro__themes,.panel:not([hidden])')]
            .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.tagName)""")
        assert not overflow, (name, overflow)
        assert page.evaluate("""() => {
            const nav = document.querySelector('.nav');
            const items = [...nav.querySelectorAll('.wordmark,button,.lang')].filter(el => el.offsetWidth);
            return items.every((el,i) => !i || el.getBoundingClientRect().left >= items[i-1].getBoundingClientRect().right);
        }"""), (name, 'Застъпени бутони в навигацията')
        page.screenshot(path=OUT / f'{width}-{name}.png')

    page.goto(SITE, wait_until='domcontentloaded')
    expect(find('.intro__card')).to_have_count(4)
    page.wait_for_function("() => [...document.querySelectorAll('.intro__card img')].every(img => img.naturalWidth)")
    snapshot('home')
    page.keyboard.press('/')
    expect(find('.intro__search input')).to_be_focused()
    click('.footer .panel__credits')
    expect(find('#sources')).to_be_visible()
    page.keyboard.press('Escape')
    for button in find('.intro__themes button').all()[1:]:
        button.click()
        page.wait_for_selector('.intro__list .objcard')
    find('.intro__themes button').first.click()
    find('.intro__search input').fill('Невски')
    page.wait_for_selector('#intro-results [data-key="t:2276"]')
    assert not page.evaluate(r"""performance.getEntriesByType('resource')
        .some(r => /\/(three\.module|maplibre-gl)\.js/.test(r.name))""")
    click('#intro-results [data-key="t:2276"]')
    page.wait_for_selector('#detail')
    expect(find('#d-name')).to_contain_text('Невски')
    page.wait_for_selector('.map:not(.is-loading) canvas')
    snapshot('detail')
    if mobile:
        click('#detail .expand')
        expect(find('#detail .expand')).to_have_attribute('aria-expanded', 'true')
        click('#detail .expand')
        page.set_viewport_size(dict(width=844, height=390))
        snapshot('landscape')
        page.set_viewport_size(dict(width=width, height=height))
    click('#d-close')
    if mobile:
        click('#overview button')
    page.wait_for_selector('#overview-map[aria-busy=false] canvas')
    snapshot('overview')
    if mobile:
        click('#overview-map', position={'x': 72, 'y': 66})
    else:
        click('#overview button')
    expect(find('#overview-map')).to_be_hidden()
    if mobile:
        click('#show-layers')
    snapshot('layers')
    if mobile:
        fold = find('#layers .sheet-toggle')
        expect(fold).to_have_attribute('aria-expanded', 'true')
        click('#show-layers')
        expect(fold).to_have_attribute('aria-expanded', 'false')
        click('#exit-explore')
        expect(find('#layers')).to_be_hidden()
        click('#show-layers')
        expect(fold).to_have_attribute('aria-expanded', 'true')
    else:
        expect(find('#layers .sheet-toggle')).to_be_hidden()
    click('.group--view summary')
    for mode in ('snow', 'plain', 'tile'):
        click(f'.city-look label:has([value="{mode}"])')
        expect(find(f'.city-look [value="{mode}"]')).to_be_checked()
    click('.group--view summary')
    # Без достъп до системния клипборд ползваме ръчно копиране.
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined, configurable: true})")
    click('#copy-view')
    expect(find('#view-url')).to_be_visible()
    shared = find('#view-url').input_value()
    assert '#view=' in shared
    page.keyboard.press('Escape')
    if find('#layers').is_hidden():
        click('#show-layers')
    click('#grp-transport summary')
    click('#grp-transport .switch:has([data-transit="tram"])')
    page.wait_for_selector('#transit-load[hidden]', state='attached')
    snapshot('transport')
    if mobile:
        scroll = find('#layers').evaluate('el => el.scrollTop')
        swipe_sheet(page, 115)
        expect(fold).to_have_attribute('aria-expanded', 'false')
        expect(find('#overview .iconbtn')).to_be_visible()
        expect(find('#q')).to_be_hidden()
        assert 50 < height - fold.bounding_box()['y'] < 90
        snapshot('lowered')
        page.set_viewport_size(dict(width=844, height=390))
        snapshot('lowered-landscape')
        swipe_sheet(page, -110)
        expect(fold).to_have_attribute('aria-expanded', 'true')
        page.set_viewport_size(dict(width=width, height=height))
        expect(find('#grp-transport [data-transit="tram"]')).to_be_checked()
        assert abs(find('#layers').evaluate('el => el.scrollTop') - scroll) <= 1
    click('#grp-transport summary')
    click('#theme-layers summary')
    click('#theme-layers .switch:has([data-theme="muzei"])')
    page.wait_for_selector('#theme-layers .group__count:not([hidden])')
    click('#theme-layers .lrow:has([data-theme="muzei"]) .lrow__more')
    page.wait_for_selector('#theme-layers .objcard')
    snapshot('museums')
    click('#map-search')
    find('#q').fill('Народен театър')
    page.wait_for_selector('#finder-list [data-key="teatri:1"]')
    snapshot('search')
    if mobile:
        page.set_viewport_size(dict(width=width, height=310))
        snapshot('keyboard')
        assert find('#layers').bounding_box()['width'] == width
        expect(find('#finder-list [data-key="teatri:1"]')).to_be_in_viewport()
        page.set_viewport_size(dict(width=width, height=height))
        click('#layers .sheet-toggle')
        expect(fold).to_have_attribute('aria-expanded', 'false')
        click('#map-search')
        expect(find('#q')).to_be_focused()
        expect(find('#q')).to_have_value('Народен театър')
    click('#finder-list [data-key="teatri:1"]')
    page.wait_for_selector('#poi')
    expect(find('#p-name')).to_contain_text('Иван Вазов')
    click('.wordmark')
    click('.intro__card:has-text("Борисова градина")')
    page.wait_for_selector('.park-popup')
    click('.park-popup .maplibregl-popup-close-button')
    page.go_back()
    expect(find('#intro')).to_be_visible()
    page.goto(shared)
    page.wait_for_selector('.map:not(.is-loading) canvas')
    page.keyboard.press('/')
    expect(find('#q')).to_be_focused()
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=str(CHROME) if CHROME.is_file() else None,
                                     headless=True, args=['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
        for size in [(320, 568, True), (390, 844, True), (1440, 900, False)]:
            check(browser, *size)
            print('OK', size)
        browser.close()
