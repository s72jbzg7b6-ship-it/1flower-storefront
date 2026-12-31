from pathlib import Path
import json,re
from html import escape
site=Path(__file__).resolve().parents[2]
base='https://s72jbzg7b6-ship-it.github.io/1flower-storefront/'
source=(site/'index.html').read_text()
goods=json.loads((site/'catalog.json').read_text())
details=json.loads((site/'product-details.json').read_text())
for product in goods:
 product.update(details.get(str(product['id']),{}))
collection={88:('bukety','Букеты',1741),120:('v-korobke','Цветы в коробке',1745),96:('v-korzine','Цветы в корзине',1705),95:('v-sumochke','Цветы в сумочке',1666),89:('svadebnye','Свадебные букеты',1780),132:('vip','VIP-букеты',1634),125:('zimnie','Зимние композиции',1790)}
def js(s):
 return json.dumps(s,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def num(p):return p['name'].split('№')[-1]
def page(p):return 'products/'+str(p['id'])+'/'
def cat(k):return 'catalog/'+collection[k][0]+'/'
def photo(p):return 'photos/'+str(p['id'])+'.webp'
def price(p):return ('%g'%p['price']).replace('.',',')+' BYN'
def link(path,label):return f'<a href="{path}">{escape(label)}</a>'
def setting(path,title,description,heading,image):
 return dict(title=title,description=description,heading=heading,image=image,text='')
home=setting('./','Доставка цветов в Минске — букеты и композиции | 1flower.by','Букеты, цветы в коробках, сумочках и корзинах с доставкой по Минску. Выберите цветы по бюджету, посмотрите фото и сравните цены с самовывозом из трёх салонов.','Цветы с доставкой в Минске','assets/hero-1200.webp')
copy={
88:'Выберите букет по любимым цветам или бюджету. Розы и эустомы можно найти через фильтры. Для вручения на работе или в ресторане заранее уточните, будет ли на месте ваза.',
120:'Цветы в коробке удобно вручать в офисе или на празднике. Перед выбором уточните у флориста размеры композиции и как поливать её дома.',
96:'Корзину удобно поставить на стол или передать в подарок от всей команды. Для большого мероприятия уточните ширину композиции, время сборки и условия перевозки.',
95:'Композиция с ручками подойдёт для личного вручения после встречи или концерта. Для долгой дороги спросите флориста, как лучше перевозить выбранные цветы.',
89:'Для свадебного букета согласуйте со специалистом палитру, размер и время получения. Приложите к обсуждению фотографию платья и выберите запасной вариант сезонных цветов.',
132:'Здесь собраны крупные букеты и подарочные композиции. Сравните формат и цену, попросите флориста подтвердить число стеблей, габариты и возможность доставки к событию.',
125:'Для зимнего подарка выберите букет или настольную композицию. Наличие хвойных веток и сезонных цветов уточните перед заказом. На 30 и 31 декабря предусмотрена доставка по согласованию.'}
meta={}
for k,(slug,name,pic) in collection.items():
 low=min(p['price'] for p in goods if k in p['tags'])
 meta[k]=setting(cat(k),name+f' в Минске от {low:g} BYN | 1flower.by',f'{name} от {low:g} BYN. '+copy[k].split('. ')[0]+'. Фото, цены, доставка по Минску и самовывоз.',name,f'photos/{pic}.webp')
 meta[k]['text']=copy[k]
areas={'title':home['title'],'description':home['description'],'categories':meta,'text':home['text']}
places=[('Цветы','ул. Чкалова, 9, корп. 2','+375291654150','tsvety/1111387328'),('Алисия Цветы','пр-т Дзержинского, 127','+375291650055','alisiya_tsvety/176924697549'),('Алисия Цветы','ул. Петра Мстиславца, 18','+375293650055','alisiya_tsvety/121428741301')]
org={'@type':'Organization','@id':base+'#company','name':'1flower.by','legalName':'ООО «Цикас»','url':base,'logo':base+'assets/flower.svg','telephone':'+375291650055','sameAs':['https://www.instagram.com/1flowerby/']}
local=[{'@type':'Florist','@id':base+'#shop-'+url.split('/')[1],'name':name,'telephone':phone,'address':{'@type':'PostalAddress','addressCountry':'BY','addressLocality':'Минск','streetAddress':street},'image':base+'assets/flower-180.png','openingHours':'Mo-Su 09:00-21:00','hasMap':'https://yandex.by/maps/org/'+url+'/','parentOrganization':{'@id':base+'#company'}} for name,street,phone,url in places]
def crumbs(seq):
 return {'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i,'item':base+path,'name':name} for i,(path,name) in enumerate([('','Главная')]+seq,1)]}
def productName(p):return p['title']+' №'+num(p)
def itemList(lst):
 return {'@type':'ItemList','itemListElement':[{'@type':'ListItem','position':i,'url':base+page(p),'name':productName(p)} for i,p in enumerate(lst,1)]}
urls=[]

def make(path,seo,ld,links='',prod=None,key=None):
 url=base+path
 title,desc,heading,img=map(escape,[seo['title'],seo['description'],seo['heading'],seo['image']])
 html=source
 html=re.sub(r'  <!-- seo:start -->.*?  <!-- seo:end -->\n','',html,flags=re.S)
 html=re.sub(r'  <meta name="description".*?\n  <title>.*?</title>',f'  <meta name="description" content="{desc}">\n  <title>{title}</title>',html)
 st=f'''  <!-- seo:start -->
  <link rel="canonical" href="{url}">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:site_name" content="1flower.by">
  <meta property="og:type" content="{'product' if prod else 'website'}">
  <meta property="og:locale" content="ru_BY">
  <meta property="og:image" content="{base+img}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">{js({"@context":"https://schema.org","@graph":ld})}</script>
  <script id="catalog-meta" type="application/json">{js(areas)}</script>
  <!-- seo:end -->
'''
 html=html.replace('  <link rel="icon" href="./assets/flower-32.png"',st+'  <link rel="icon" href="./assets/flower-32.png"')
 html=re.sub(r'<noscript>.*?</noscript>','<noscript>'+links+'</noscript>',html,flags=re.S)
 if path:
  html=html.replace('<base href="./">','<base href="../../">').replace('class="hero"','class="hero" hidden').replace('h1 id="hero-heading"','div id="hero-heading"').replace('</em></h1>','</em></div>').replace('fetchpriority="high"', 'loading="lazy"')
 if key:
  html=html.replace('<h2 id="heading">Каталог цветов</h2>',f'<h1 id="heading">{heading}</h1>').replace('<p class="category-text" id="category-text" hidden></p>',f'<p class="category-text" id="category-text">{escape(seo["text"])}</p>')
 if prod:
  category=next(k for k in collection if k in prod['tags'])
  related=sorted([p for p in goods if p['id']!=prod['id'] and category in p['tags']],key=lambda p:abs(p['price']-prod['price']))[:3]
  cross=' · '.join(link(page(p),productName(p)) for p in related)
  content=f'''<section id="preview-product"><p>{link('./','Каталог')} / {link(cat(category),collection[category][1])}</p>
    <h1>{heading}</h1><p><strong>{price(prod)}</strong></p><img src="{img}" alt="{escape(prod.get('alt') or seo['heading'])}" fetchpriority="high">
    <p>{escape(seo['text'])}</p><p>Курьер по Минску — {'бесплатно' if prod['price']>=150 else '15 BYN'}. Самовывоз бесплатный. До оплаты уточните наличие и условия у флориста по телефону <a href="tel:+375291650055">+375 29 165-00-55</a>.</p><p>Похожие варианты · {cross}</p></section>'''
  html=html.replace('<!-- product-preview -->',content)
 target=site/path/'index.html'
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_text(html)
 urls.append(url)

menu=' · '.join(link(cat(k),v[1]) for k,v in collection.items())
make('',home,[org,*local,{'@type':'WebSite','url':base,'name':'1flower.by','inLanguage':'ru-BY','publisher':{'@id':base+'#company'}}],menu)
for k,c in meta.items():
 lst=[p for p in goods if k in p['tags']]
 links='<ul>'+''.join('<li>'+link(page(p),productName(p))+' · '+price(p)+'</li>' for p in lst)+'</ul>'
 make(cat(k),c,[crumbs([(cat(k),c['heading'])]),itemList(lst)],links,key=k)
for p in goods:
 name=productName(p)
 k=next(k for k in collection if k in p['tags'])
 title=p.get('seoTitle') or name+' в Минске | 1flower.by'
 desc=p.get('seoDescription') or name+' за '+price(p)+'. Фото, доставка по Минску или самовывоз из трёх магазинов 1flower.by.'
 c=setting(page(p),title,desc,name,photo(p))
 c['text']=desc
 schema={'@type':'Product','name':name,'sku':p.get('sku') or num(p),'url':base+page(p),'image':[base+photo(p)],'category':meta[k]['heading'],'description':c['text'],'offers':{'@type':'Offer','seller':{'@type':'Organization','name':'ООО «Цикас»'},'price':f"{p['price']:.2f}",'priceCurrency':'BYN','url':base+page(p)}}
 make(page(p),c,[crumbs([(cat(k),meta[k]['heading']),(page(p),name)]),schema],menu,prod=p)
(site/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+u+'</loc></url>\n' for u in urls)+'</urlset>\n')
print('SEO pages',len(urls))
# Keep inbound bookmarks working while removing the duplicate from structured data.
redirects=json.loads((site/'product-redirects.json').read_text())
for source_id,target_id in redirects.items():
 target=next(p for p in goods if p['id']==target_id)
 assert not any(str(p['id'])==source_id for p in goods)
 dest=base+page(target)
 link_label=escape(productName(target))
 url='../'+str(target_id)+'/'
 page_dir=site/'products'/source_id
 page_dir.mkdir(parents=True,exist_ok=True)
 (page_dir/'index.html').write_text(f'''<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{link_label} | 1flower.by</title><meta name="robots" content="noindex,follow">
<link rel="canonical" href="{dest}"><meta http-equiv="refresh" content="0;url={url}">
</head><body><p>Карточка переехала. <a href="{url}">{link_label}</a></p></body></html>
''')
