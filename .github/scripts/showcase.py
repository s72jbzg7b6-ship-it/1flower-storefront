"""Refresh the static storefront fallback using only the public catalog."""
from datetime import datetime, timedelta, timezone
from math import isfinite
import json
from pathlib import Path
import re
from urllib.request import HTTPRedirectHandler, build_opener


SITE = Path(__file__).resolve().parents[2]
PUBLIC = 'https://oneflower-catalog-studio.daringlily3.chatgpt.site/api/showcase'
SNAPSHOT = SITE / 'assets/showcase.json'
RATES = SITE / 'assets/rates.json'
CORE = SITE / 'assets/catalog-core.json'
PRODUCT_FIELDS = set('name title number about price regular alt seoTitle seoDescription stock diameter height parts decor approxWidth approxHeight minutes extra tags'.split())
POINT_FIELDS = set('key name address metro phone hours note map org'.split())
KEY = re.compile(r'cover|[0-9a-f]{64}\.(?:webp|jpg|png)')
MAP = re.compile(r'https://(?:www\.)?yandex\.(?:by|ru|com|kz)/maps/[^\s]*')
TEXT = set('headline accent caption cta finder catalog intro faq phone email hours instagram company tax address registry bank glossary'.split())
TEXT.update(f'{key}{n}' for key in ('note', 'benefit') for n in range(1, 4))
TEXT.update(f'{key}{n}' for key in ('question', 'answer') for n in range(1, 5))
DESIGN_IMAGES = {'logo', 'banner', 'mobileBanner'}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


urlopen = build_opener(NoRedirect).open


def public_settings(brand):
    """Only fields rendered on the public store may enter the Pages archive."""
    if not isinstance(brand, dict) or set(brand) - TEXT - DESIGN_IMAGES - {'changed', 'en', 'pricing', 'freePostcards'}:
        return False
    en, changed = brand.get('en', {}), brand.get('changed')
    if not isinstance(en, dict) or set(en) - TEXT or not isinstance(changed, list):
        return False
    if not all(isinstance(k, str) and k.removeprefix('en_') in TEXT for k in changed):
        return False
    if any(not isinstance(obj[k], str) for obj in (brand, en) for k in TEXT.intersection(obj)):
        return False
    if not isinstance(brand.get('freePostcards', True), bool):
        return False
    for k in DESIGN_IMAGES.intersection(brand):
        value = brand[k]
        if not isinstance(value, str) or not re.fullmatch(r'[a-f0-9]{64}\.(?:jpg|png|webp)|hero-1220-(?:1200|2050)\.webp', value):
            return False
    pricing = brand.get('pricing')
    if 'pricing' not in brand:
        return True
    if not isinstance(pricing, dict) or set(pricing) != {'bounds', 'currency'} or pricing['currency'] not in ('EUR', 'USD', 'BYN'):
        return False
    bounds = pricing['bounds']
    return isinstance(bounds, list) and len(bounds) <= 12 and all(
        type(v) in (float, int) and 0 < v <= 999999.99 and (i == 0 or v > bounds[i-1])
        for i, v in enumerate(bounds)
    )


def validate(view, previous, products):
    if set(view) - {'revision', 'changes', 'removed', 'albums', 'points', 'branding'}:
        raise ValueError('Unknown projection fields')
    if type(view['revision']) is not int or view['revision'] < previous['revision']:
        raise ValueError('Catalog revision moved backwards')
    if not isinstance(view['points'], list) or any(
        not isinstance(point, dict) or not point.get('key') or set(point) - POINT_FIELDS
        or not all(isinstance(v, str) for v in point.values())
        or (point.get('map') and not MAP.fullmatch(point['map']))
        or (point.get('org') and not re.fullmatch('[0-9]{1,20}', point['org']))
        for point in view['points']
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
        for key, value in row.items():
            if key in ('price', 'regular'):
                if type(value) not in (int, float) or not isfinite(value) or value <= 0:
                    raise ValueError('Invalid sale price')
            elif key in ('extra', 'parts', 'stock', 'tags'):
                expected = int if key == 'tags' else str
                if not isinstance(value, list) or not all(type(v) is expected for v in value):
                    raise ValueError('Invalid public product list')
            elif not isinstance(value, str):
                raise ValueError('Invalid public text field')
        if pid not in products and not (row.get('price') and row.get('name') and pid in albums):
            raise ValueError('Incomplete new product')
    for album in albums.values():
        if not isinstance(album, list) or not 1 <= len(album) <= 10 or not all(KEY.fullmatch(k) for k in album):
            raise ValueError('Invalid public photo list')
    if 'branding' in view and not public_settings(view['branding']):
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


def refresh_rates():
    """Keep today's public NBRB quotes on the same origin as the Pages catalog."""
    today = datetime.now(timezone(timedelta(hours=3))).date().isoformat()
    rates = json.loads(RATES.read_bytes()) if RATES.exists() else {}
    if rates.get('date') != today:
        rates = {'date': today}
    for currency, field in [('eur', 'bynPerEur'), ('usd', 'bynPerUsd')]:
        if field in rates:
            continue
        url = PUBLIC.removesuffix('showcase') + currency
        try:
            with urlopen(url, timeout=10) as response:
                if response.url != url or response.headers.get_content_type() != 'application/json':
                    raise ValueError('Unexpected response')
                quote = json.loads(response.read(1024))
            value = quote[field]
            if quote['date'] != today or type(value) not in (int, float) or not isfinite(value) or value <= 0:
                raise ValueError('Invalid rate or date')
            rates[field] = value
        except (OSError, ValueError, KeyError, TypeError) as error:
            # Retry a missing currency on the next run without delaying catalog updates.
            print(f'::warning::Could not refresh {currency.upper()} rate: {error}')
    if len(rates) > 1:
        RATES.write_text(json.dumps(rates, allow_nan=False, sort_keys=True) + '\n', encoding='utf-8')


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
    refresh_rates()
    print('Checked public revision', view['revision'], 'with', len(view['changes']), 'products')


if __name__ == '__main__':
    main()
