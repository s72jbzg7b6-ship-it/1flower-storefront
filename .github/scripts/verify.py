"""Run with Python 3.9+ and beautifulsoup4 after catalog.py to verify the Pages export."""
from pathlib import Path
from bs4 import BeautifulSoup
import json,xml.etree.ElementTree as ET
from urllib.parse import urlparse,urljoin
site=Path(__file__).resolve().parents[2]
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
assert len(allhtml)==len(sitemap)+3+len(redirects)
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
 assert s.select_one('link[rel=canonical]')['href']==url
 assert s.select_one('meta[property="og:url"]')['content']==url
 assert s.select_one('meta[property="og:title"]')['content']==title
 assert s.select_one('.admin-link')['href']=='./admin/'
 ld=json.loads(s.select_one('script[type="application/ld+json"]').string)['@graph']
 assert json.loads(s.select_one('#catalog-meta').string)['categories']
 if '/products/' in url:
  pid=int(url.split('/')[-2]);p=products[pid];data=ld[1]
  assert data['@type']=='Product' and data['name']==s.h1.text and float(data['offers']['price'])==p['price'] and data['offers']['priceCurrency']=='BYN'
  assert data['url']==url and s.select_one('#preview-product img')['src']=='photos/'+str(pid)+'.webp'
  detail=metadata[str(pid)]
  assert title==detail['seoTitle'] and desc==detail['seoDescription'],pid
  assert data['sku']==(p.get('sku') or p['name'].split('№')[-1])
  assert s.select_one('#preview-product img')['alt']==detail['alt']
  assert ('Курьер по Минску — '+('бесплатно' if p['price']>=150 else '15 BYN')) in s.select_one('#preview-product').text
  assert 'availability' not in data['offers']
  assert 'aggregateRating' not in data
 elif '/catalog/' in url:
  for item in ld[1]['itemListElement']:reached.add(item['url'])
 for a in s.select('[src],link[href],a[href]'):
  u=urljoin(root,a.get('src') or a.get('href'))
  if u.startswith(base):links.add(urlparse(u).path[len(urlparse(base).path):])
assert reached=={base+'products/'+str(k)+'/' for k in products}
for path in links:
 f=site/path
 assert f.exists(),f
 if f.is_dir():assert (f/'index.html').is_file(),f
for folder in ['photos','thumbs']:
 assert {int(f.stem) for f in (site/folder).glob('*.webp')}==set(products)|set(map(int,redirects))
assert not any('products/'+k+'/' in links for k in redirects)
assert len({metadata[k]['seoDescription'].casefold() for k in metadata})==len(products)
print('OK',len(titles),'unique titles and descriptions, H1, noindex;',len(links),'unique site paths;',len(sitemap),'canonicals & JSON-LD including',len(reached),'linked products')
