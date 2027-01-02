"""Refresh the static storefront fallback using only the public catalog."""
import json
from pathlib import Path
import re
from urllib.request import urlopen


SITE = Path(__file__).resolve().parents[2]
PUBLIC = 'https://oneflower-catalog-studio.daringlily3.chatgpt.site/api/showcase'
SNAPSHOT = SITE / 'assets/showcase.json'
CORE = SITE / 'assets/catalog-core.json'
PRODUCT_FIELDS = set('name title number about price regular alt seoTitle seoDescription stock diameter height parts decor approxWidth approxHeight minutes extra tags'.split())
POINT_FIELDS = set('key name address metro phone hours note map org'.split())
KEY = re.compile(r'cover|[0-9a-f]{64}\.(?:webp|jpg|png)')


def validate(view, previous, products):
    if set(view) - {'revision', 'changes', 'removed', 'albums', 'points', 'branding'}:
        raise ValueError('Unknown projection fields')
    if type(view['revision']) is not int or view['revision'] < previous['revision']:
        raise ValueError('Catalog revision moved backwards')
    if not isinstance(view['points'], list) or any(
        not point.get('key') or set(point) - POINT_FIELDS for point in view['points']
    ):
        raise ValueError('Invalid shop list')
    changes, albums, removed = view['changes'], view['albums'], view['removed']
    if not isinstance(changes, dict) or not changes or not isinstance(albums, dict):
        raise ValueError('Missing catalog')
    if not isinstance(removed, list) or not all(type(pid) is int and pid > 0 for pid in removed):
        raise ValueError('Invalid visibility data')
    hidden = set(map(str, removed))
    if hidden.intersection(changes) or products.difference(changes, hidden) or set(albums).difference(changes):
        raise ValueError('Incomplete or inconsistent catalog')
    for pid, row in changes.items():
        if not pid.isdecimal() or set(row) - PRODUCT_FIELDS or not row.get('title'):
            raise ValueError('Invalid product')
        if not isinstance(row['about'], str) or not isinstance(row['extra'], list) or not isinstance(row['tags'], list):
            raise ValueError('Invalid product details')
        if 'price' in row and not (type(row['price']) in (int, float) and row['price'] > 0):
            raise ValueError('Invalid sale price')
        if pid not in products and not (row.get('price') and row.get('name') and pid in albums):
            raise ValueError('Incomplete new product')
    for album in albums.values():
        if not isinstance(album, list) or not 1 <= len(album) <= 10 or not all(KEY.fullmatch(k) for k in album):
            raise ValueError('Invalid public photo list')
    if 'branding' in view and not isinstance(view['branding'].get('changed'), list):
        raise ValueError('Invalid storefront settings')


def align_banner(view):
    """Update built-in photo references only. Never insert remote text in HTML."""
    branding = view.get('branding') or {}
    banner = branding.get('banner')
    if banner and banner != 'hero-1220-2050.webp':
        return
    prefix = 'assets/hero-1220-' if banner else 'assets/hero-'
    pattern = re.compile(r'assets/hero-(?:1220-)?(?=(?:960|1200|1500|2050)\.webp)')
    for page in [SITE/'index.html', *(SITE/'products').glob('*/index.html'), *(SITE/'catalog').glob('*/index.html')]:
        html = page.read_text(encoding='utf-8')
        changed = pattern.sub(prefix, html)
        if changed != html:
            page.write_text(changed, encoding='utf-8')


def main():
    previous = json.loads(SNAPSHOT.read_bytes())
    products = {str(row['id']) for row in json.loads(CORE.read_bytes())}
    with urlopen(PUBLIC, timeout=30) as response:
        if response.url != PUBLIC or response.headers.get_content_type() != 'application/json':
            raise ValueError('Unexpected public catalog response')
        raw = response.read(8 * 1024 * 1024 + 1)
    if len(raw) > 8 * 1024 * 1024:
        raise ValueError('Catalog too large')
    view = json.loads(raw)
    validate(view, previous, products)
    # Promotions can change at midnight without a new admin revision.
    if view != previous:
        SNAPSHOT.write_text(json.dumps(view, ensure_ascii=False, allow_nan=False, separators=(',', ':')), encoding='utf-8')
    align_banner(view)
    print('Checked public revision', view['revision'], 'with', len(view['changes']), 'products')


if __name__ == '__main__':
    main()
