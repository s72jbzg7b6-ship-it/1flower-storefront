"""Run with Python 3.9+ and beautifulsoup4 after catalog.py to verify the Pages export."""
from pathlib import Path
from bs4 import BeautifulSoup
import json,xml.etree.ElementTree as ET
from urllib.parse import urlparse,urljoin
site=Path(__file__).resolve().parents[2]
hero='assets/hero-1220-' if 'assets/hero-1220-2050.webp' in (site/'index.html').read_text() else 'assets/hero-'
base='https://s72jbzg7b6-ship-it.github.io/1flower-storefront/'
sitemap=[v.text for v in ET.parse(site/'sitemap.xml').getroot().findall('.//{*}loc')]
assert len(set(sitemap))==len(sitemap)
products={p['id']:p for p in json.loads((site/'catalog.json').read_text())}
metadata=json.loads((site/'product-details.json').read_text())
assert set(metadata)==set(map(str,products))
links=set()
titles=set()
descs=set()
reached=set()
allhtml=list(site.rglob('*.html'))
redirects=json.loads((site/'product-redirects.json').read_text())
assert len(allhtml)==len(sitemap)+len(products)+3+len(redirects)
for key,to in redirects.items():
 assert key.isdigit() and int(key) not in products and to in products
 assert base+'products/'+key+'/' not in sitemap
 path=site/'products'/key/'index.html'
 doc=BeautifulSoup(path.read_text(),'html.parser')
 assert doc.select_one('link[rel=canonical]')['href']==base+'products/'+str(to)+'/'
 assert doc.select_one('meta[http-equiv=refresh]')['content']=='0;url=../'+str(to)+'/'
 assert doc.a['href']=='../'+str(to)+'/' and 'noindex' in doc.select_one('meta[name=robots]')['content']
 assert not doc.select('script[type="application/ld+json"]')
 allhtml.remove(path)
assert 'noindex' in (site/'admin/index.html').read_text()
for file in allhtml:
 if file.parent.name=="admin":continue
 src=file.read_text()
 if file.parent.parent==site/'products':
  pid=int(file.parent.name)
  assert pid in products and base+'products/'+str(pid)+'/' not in sitemap
  assert src==(site/'index.html').read_text().replace('<base href="./">','<base href="../../">').replace('as="image" imagesrcset=', 'as="image" media="(min-width:761px)" imagesrcset=').replace('class="banner" src=', 'class="banner" data-src=').replace(' srcset="assets/hero-', ' data-srcset="assets/hero-')
  assert all(metadata[str(pid)][k] for k in ['alt','seoTitle','seoDescription'])
  reached.add(pid)
  continue
 assert 'assets/logo.jpg' not in src
 s=BeautifulSoup(src,'html.parser')
 assert 'noindex' in s.select_one('meta[name=robots]')['content']
 assert len(s.select('h1'))==(2 if file.name in ('privacy.html','offer.html') else 1),file
 assert len(s.select('title'))==len(s.select('meta[name=description]'))==1
 assert all(j.has_attr('alt') for j in s.select('img'))
 title=s.title.string
 desc=s.select_one('meta[name=description]')['content']
 assert title not in titles and desc not in descs
 titles.add(title);descs.add(desc)
 if file.name in ('privacy.html','offer.html'): continue
 url=base+str(file.relative_to(site)).removesuffix('index.html')
 root=urljoin(url,s.base['href'])
 assert root==base and url in sitemap
 # The first render must not depend on the catalog response or a logo font.
 logo=s.select_one('header .logo')
 assert logo['aria-label'].startswith('1flower.by') and logo.select_one('.wordmark svg path')
 assert logo.select_one('.wordmark .sr').get_text()=='1flower.by'
 assert s.select_one('head script[src*="assets/typography.js"]:not([defer]):not([async])')
 for row in ['#actions','#bar']:
  assert all(s.select_one(f'{row} [data-go="{key}"] svg path') for key in ['favorites','cart'])
 banner=s.select_one('.hero .banner')
 preload=s.select_one('link[rel=preload][as=image][imagesrcset^="assets/hero-"]')
 if url==base:
  assert preload['imagesrcset']==banner['srcset'] and preload['imagesizes']==banner['sizes']
  assert s.select_one('meta[property="og:image"]')['content']==base+hero+'1200.webp'
 else:
  assert not preload and banner.get('loading')=='lazy'
 for variant in banner['srcset'].split(','):
  file,width=variant.split()
  assert file==hero+width.removesuffix('w')+'.webp' and (site/file).is_file()
 assert s.select_one('link[rel=canonical]')['href']==url
 assert s.select_one('meta[property="og:url"]')['content']==url
 assert s.select_one('meta[property="og:title"]')['content']==title
 assert s.select_one('.admin-link')['href']=='./admin/'
 ld=json.loads(s.select_one('script[type="application/ld+json"]').string)['@graph']
 assert json.loads(s.select_one('#catalog-meta').string)['categories']
 assert not any(x["@type"] in ("Product","ItemList") for x in ld)
 assert "products/" not in src
 for a in s.select('[src],link[href],a[href]'):
  u=urljoin(root,a.get('src') or a.get('href'))
  if u.startswith(base):links.add(urlparse(u).path[len(urlparse(base).path):])
assert reached==set(products)
for path in links:
 f=site/path
 assert f.exists(),f
 if f.is_dir():assert (f/'index.html').is_file(),f
ids=set(products)|set(map(int,redirects))
for folder in ['photos','thumbs']:
 expected={f'{folder}/{pid}.webp' for pid in ids}
 if folder=='photos':
  for pid,product in products.items():
   for path in product.get('photos',[]):
    assert path.startswith(f'photos/{pid}') and (site/path).is_file(),path
    expected.add(path)
 assert {f.relative_to(site).as_posix() for f in (site/folder).glob('*.webp')}==expected
assert not any('products/'+k+'/' in links for k in redirects)
assert len({metadata[k]['seoDescription'].casefold() for k in metadata})==len(products)
print('OK',len(sitemap),'catalog pages,',len(reached),'product shells,',len(links),'site paths')

assert json.loads((site/'assets/catalog-core.json').read_text())==[{k:v for k,v in p.items() if k not in ('title','about','extra')} for p in products.values()]
for script in BeautifulSoup((site/'admin/index.html').read_text(),'html.parser').select('script[src]'):
 assert (site/'admin'/urlparse(script['src']).path).is_file()

# Responsive previews must never point to a missing file on Pages.
for pid in products:
 for width in (192,360):
  assert (site/f'previews/{pid}-{width}.webp').is_file(),pid
for category in (site/'catalog').glob('*/index.html'):
 for hint in BeautifulSoup(category.read_text(),'html.parser').select('link[imagesrcset]'):
  assert hint['imagesizes'] in (site/'app.js').read_text()
  assert all((site/candidate.split()[0]).is_file() for candidate in hint['imagesrcset'].split(','))

for row in products.values():
 for src in row.get('photos',[])[1:]:
  assert (site/'previews'/Path(src).name).is_file(),src
