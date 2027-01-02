"""Exercise the first visible banner with Playwright and a delayed local catalog.

Run with Python and Chrome, or pass --webkit to test Playwright's WebKit.
"""
import json
import re
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[2]
SNAPSHOT = json.loads((SITE / 'assets/showcase.json').read_text())
UPLOAD = 'a' * 64 + '.webp'
PHOTO = {'original': {}, 'bouquet': {'banner': 'hero-1220-2050.webp', 'mobileBanner': 'hero-1220-1200.webp'},
         'upload': {'banner': UPLOAD}, 'phone': {'mobileBanner': UPLOAD}}
PROBE = """() => {
  window.framesSeen = []
  window.partialFrames = 0
  const visible = el => el && el.getClientRects().length &&
    getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).opacity !== '0'
  function sample() {
    const img = document.querySelector('.hero .banner')
    const photo = visible(img) && img.complete && img.naturalWidth > 0
    const title = visible(document.querySelector('#hero-heading'))
    const button = visible(document.querySelector('.hero-actions .assist'))
    if (visible(document.querySelector('.hero')) && !(photo && title && button)) partialFrames++
    if (photo) {
      if (!framesSeen.length) window.beforeGrid = !document.querySelector('#products .card')
      const file = img.currentSrc.split('/').pop()
      if (file !== framesSeen.at(-1)) framesSeen.push(file)
    }
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
}"""

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=SITE)

    def log_message(self, *args):
        pass

    def send_data(self, data, mime, hint=None):
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        if hint:
            self.send_header('X-Flower-Banner', json.dumps(hint))
        self.end_headers()
        if hint:
            self.wfile.write(data[:512])
            self.wfile.flush()
            time.sleep(self.server.body_delay)
            data = data[512:]
        self.wfile.write(data)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/':
            prefix = 'assets/hero-1220-' if self.server.initial == 'bouquet' else 'assets/hero-'
            html = re.sub(r'assets/hero-(?:1220-)?(?=\d+\.webp)', prefix, (SITE/'index.html').read_text())
            return self.send_data(html.encode(), 'text/html; charset=utf-8')
        if path in ('/api/showcase', '/assets/showcase.json'):
            live = path == '/api/showcase'
            mode = self.server.selected if live else self.server.initial
            if live:
                time.sleep(self.server.delay)
            if mode == 'offline':
                return self.send_error(503)
            data = dict(SNAPSHOT, branding=dict(changed=[], **PHOTO[mode]))
            hint = None
            if live and getattr(self.server, 'body_delay', 0):
                hint = [PHOTO[mode].get(k) for k in ('banner', 'mobileBanner')]
            return self.send_data(json.dumps(data, ensure_ascii=False).encode(), 'application/json', hint)
        if path == '/api/design/' + UPLOAD:
            time.sleep(.15)
            self.path = '/assets/hero-1220-1200.webp'
        super().do_GET()

def check(browser, server, initial, selected, width, delay, body_delay=0):
    server.initial, server.selected, server.delay = initial, selected, delay
    server.body_delay = body_delay
    page = browser.new_page(viewport=dict(width=width, height=850), is_mobile=width <= 760)
    page.set_default_timeout(6000)
    page.add_init_script('(' + PROBE + ')()')
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url) if '/assets/hero-' in r.url else None)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    if body_delay:
        page.locator('.hero .assist').click()
        page.wait_for_selector('#panel[open] .facet-body')
        assert not page.locator('.hero .assist').get_attribute('aria-busy')
    page.wait_for_selector('#products .card')
    choice = initial if selected == 'offline' else selected
    target = PHOTO[choice].get('mobileBanner') if width <= 760 else None
    target = target or PHOTO[choice].get('banner')
    prefix = 'hero-1220-' if target and target != UPLOAD else 'hero-'
    expected = UPLOAD if target == UPLOAD else prefix + ('960.webp' if width <= 760 else '1500.webp')
    page.wait_for_function('file => framesSeen.includes(file)', arg=expected)
    page.wait_for_timeout(120)
    seen, partial, early = page.evaluate('[framesSeen, partialFrames, beforeGrid]')
    page.context.close()
    assert not errors, errors
    print(width, initial, selected, delay, seen, 'partial', partial, 'before grid', early, flush=True)
    assert partial == 0, partial
    if body_delay:
        assert early, 'The banner waited for the catalog body'
    assert seen == [expected], seen
    if initial == selected:
        assert len(requests) == 1, requests

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.webkit.launch() if '--webkit' in sys.argv else pw.chromium.launch(channel='chrome')
        try:
            for w in (390, 1440):
                check(browser, server, 'bouquet', 'original', w, .4)
                check(browser, server, 'original', 'bouquet', w, 1.25)
                check(browser, server, 'original', 'upload', w, .35)
                check(browser, server, 'original', 'phone', w, .35)
                check(browser, server, 'original', 'offline', w, .3)
                check(browser, server, 'bouquet', 'bouquet', w, .05)
                check(browser, server, 'original', 'original', w, .05, .9)
                check(browser, server, 'original', 'bouquet', w, .05, .9)
                check(browser, server, 'original', 'upload', w, .05, .9)
        finally:
            browser.close()
            server.shutdown()
