"""Refresh the store's native Yandex badges. Keep a last known good copy per shop."""
from datetime import datetime, timezone
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import time
from urllib.parse import unquote_to_bytes, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ASSETS = Path(__file__).resolve().parents[2] / "assets"
INDEX = ASSETS / "ratings.json"
def current_shops():
    url = "https://oneflower-catalog-studio.daringlily3.chatgpt.site/api/showcase"
    with urlopen(url, timeout=16) as response:
        points = json.load(response)["points"]
    return {p["org"]: p["org"] for p in points if re.fullmatch(r"[0-9]{1,20}", p["org"])}


NS = "{http://www.w3.org/2000/svg}"
TAGS = {NS + tag for tag in "svg path rect defs linearGradient stop text g".split()}
ATTRS = set("width height viewBox rx ry x y d fill fill-rule clip-rule id x1 y1 x2 y2 gradientUnits stop-color offset font-family font-size font-weight".split())


class Badge(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'a' and 'RatingBadgeWidget' in values.get('class', '').split():
            self.entries.append(values)


def extract(html, org):
    page = Badge()
    page.feed(html)
    if len(page.entries) != 1:
        raise ValueError("нет единственного бейджа")
    element = page.entries[0]
    target = urlsplit(element.get("href", ""))
    if target.hostname != "yandex.ru" or target.path.rstrip("/") != f"/maps/org/{org}/reviews":
        raise ValueError("чужая карточка")
    match = re.search(r"""url\(['"]data:image/svg\+xml;utf8,([^'"]+)['"]\)""", element.get("style", ""))
    if not match:
        raise ValueError("изображение недоступно")
    raw = unquote_to_bytes(match[1])
    # Accept only self-contained, passive artwork. Reject unexpected markup or remote content.
    if not 2000 < len(raw) < 65000 or b"<!" in raw or b"<?" in raw or b"&" in raw:
        raise ValueError("неожиданный формат SVG")
    svg = ET.fromstring(raw)
    if svg.tag != NS+"svg" or svg.get("viewBox") != "0 0 150 50":
        raise ValueError("неожиданные размеры бейджа")
    for node in svg.iter():
        if node.tag not in TAGS or not set(node.attrib) <= ATTRS:
            raise ValueError("неизвестная разметка")
        for value in node.attrib.values():
            if not (re.fullmatch(r"url\(#[\w-]+\)", value) or re.fullmatch(r"[\w# ,.\-]+", value)):
                raise ValueError("неожиданный атрибут SVG")
    labels = list(svg.iter(NS+"text"))
    if len(labels) != 1 or not re.fullmatch(r"[1-4][,.]\d|5[,.]0", labels[0].text or ""):
        raise ValueError("отсутствует оценка")
    if len(list(svg.iter(NS+"path"))) < 9:
        raise ValueError("неполное изображение")
    return raw, labels[0].text.replace(".", ",")


def themed_badge(raw):
    # The embedding image inherits the storefront's selected color scheme.
    style = b"""<style>@media (prefers-color-scheme: dark) {
        rect[fill="#F6F6F6" i] { fill: black }
        text { fill: white }
        path[fill="#4D4D4D" i] { fill: #ccc }
    }</style>"""
    return raw.replace(b"</svg>", style + b"</svg>")


def download(org):
    url = f"https://yandex.ru/sprav/widget/rating-badge/{org}?type=rating"
    req = Request(url, headers={"Accept-Language": "ru", "Cache-Control": "no-cache"})
    with urlopen(req, timeout=16) as response:
        if response.geturl() != url or response.status != 200:
            raise ValueError("неожиданный ответ Яндекса")
        return extract(response.read(160000).decode("utf-8"), org)


def refresh():
    data = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    failed = []
    shops = current_shops()
    for org, store in shops.items():
        dest = ASSETS / f"rating-{org}.svg"
        for attempt in range(3):
            try:
                raw, score = download(org)
                raw = themed_badge(raw)
            except Exception as exc:
                print(f"{store} · {exc}", flush=True)
                if attempt < 2:
                    time.sleep(3 * (attempt + 1))
                continue
            changed = not dest.exists() or dest.read_bytes() != raw
            if changed:
                dest.write_bytes(raw)
            data[org] = {"rating": score, "checked": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                         "version": sha256(raw).hexdigest()[:16]}
            print(store, score, "обновлено" if changed else "совпадает", flush=True)
            break
        else:
            failed.append(store)
    if data:
        for org, record in data.items():
            raw = (ASSETS / f"rating-{org}.svg").read_bytes()
            if sha256(raw).hexdigest()[:16] != record["version"]:
                raise ValueError("изображение не совпадает с индексом")
        INDEX.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    if failed:
        print("Сохранены предыдущие оценки: " + ", ".join(failed), file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(refresh())
