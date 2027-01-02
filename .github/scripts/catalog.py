from pathlib import Path
import json,re
from html import escape
from showcase import align_banner
site=Path(__file__).resolve().parents[2]
base='https://s72jbzg7b6-ship-it.github.io/1flower-storefront/'
align_banner(json.loads((site/'assets/showcase.json').read_text()))
source=(site/'index.html').read_text()
goods=json.loads((site/'catalog.json').read_text())
collection={88:('bukety','Букеты',1741),120:('v-korobke','Цветы в коробке',1745),96:('v-korzine','Цветы в корзине',1705),95:('v-sumochke','Цветы в сумочке',1666),89:('svadebnye','Свадебные букеты',1780),132:('vip','VIP-букеты',1634),125:('zimnie','Зимние композиции',1790)}
def js(s):
 return json.dumps(s,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
# The live view supplies display copy and facets. Keep prices, ranking, original
# category tags and any local albums in the same order as the full fallback.
core=[{k:v for k,v in p.items() if k not in ('title','about','extra')} for p in goods]
(site/'assets/catalog-core.json').write_text(js(core))
def page(p):return 'products/'+str(p['id'])+'/'
def cat(k):return 'catalog/'+collection[k][0]+'/'
def link(path,label):return f'<a href="{path}">{escape(label)}</a>'
def setting(path,title,description,heading,image):
 return dict(title=title,description=description,heading=heading,image=image,text='')
home=setting('./','Доставка цветов в Минске — букеты и композиции | 1flower.by','Букеты, цветы в коробках, сумочках и корзинах с доставкой по Минску. Выберите цветы по бюджету, посмотрите фото и сравните цены с самовывозом из салонов.','Цветы с доставкой в Минске','assets/hero-1220-1200.webp' if 'assets/hero-1220-2050.webp' in source else 'assets/hero-1200.webp')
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
urls=[]

def make(path,seo,ld,links='',key=None):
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
  <meta property="og:type" content="website">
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
  html=html.replace('<base href="./">','<base href="../../">').replace('class="hero"','class="hero" hidden').replace('h1 id="hero-heading"','div id="hero-heading"').replace('</em></h1>','</em></div>').replace('alt="" fetchpriority="high"', 'alt="" loading="lazy"')
 if key:
  # Only warm the first row. Live data still controls which items can appear.
  snapshot=json.loads((site/'assets/showcase.json').read_text())
  first=[]
  for p in goods:
   pid=str(p['id'])
   tags=snapshot['changes'].get(pid,{}).get('tags') or p['tags']
   if p['id'] in snapshot['removed'] or key not in tags:continue
   if not snapshot['albums'].get(pid) and (site/f'thumbs/{pid}.webp').exists():
    media=' media="(min-width:761px)"' if first else ''
    sizes='(max-width: 760px) calc(50vw - 22px), (max-width: 990px) 29vw, min(22vw, 320px)'
    first.append(f'  <link rel="preload" as="image"{media} imagesrcset="previews/{pid}-360.webp 360w, thumbs/{pid}.webp 480w" imagesizes="{sizes}" fetchpriority="high">')
   if len(first)==2:break
  html=re.sub(r'  <link rel="preload" as="image" imagesrcset=.*?>\n', '', html)
  html=html.replace('  <link rel="preload" as="style"', '\n'.join(first)+'\n  <link rel="preload" as="style"')
  html=html.replace('<h2 id="heading">Каталог цветов</h2>',f'<h1 id="heading">{heading}</h1>').replace('<p class="category-text" id="category-text" hidden></p>',f'<p class="category-text" id="category-text">{escape(seo["text"])}</p>')
 target=site/path/'index.html'
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_text(html)
 urls.append(url)

menu=' · '.join(link(cat(k),v[1]) for k,v in collection.items())
make('',home,[org,*local,{'@type':'WebSite','url':base,'name':'1flower.by','inLanguage':'ru-BY','publisher':{'@id':base+'#company'}}],menu)
for k,c in meta.items():
 make(cat(k),c,[crumbs([(cat(k),c['heading'])])],'Для проверки наличия включите JavaScript.',key=k)
# A static product preview would bypass the live visibility check on a direct link.
shell=(site/'index.html').read_text().replace('<base href="./">','<base href="../../">')
shell=shell.replace('as="image" imagesrcset=', 'as="image" media="(min-width:761px)" imagesrcset=').replace('class="banner" src=', 'class="banner" data-src=').replace(' srcset="assets/hero-', ' data-srcset="assets/hero-')
for p in goods:
 target=site/page(p)/'index.html'
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_text(shell)
(site/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+u+'</loc></url>\n' for u in urls)+'</urlset>\n')
print('SEO pages',len(urls))
# Keep inbound bookmarks working while removing the duplicate from structured data.
redirects=json.loads((site/'product-redirects.json').read_text())
for source_id,target_id in redirects.items():
 target=next(p for p in goods if p['id']==target_id)
 assert not any(str(p['id'])==source_id for p in goods)
 dest=base+page(target)
 link_label=escape('Открыть товар')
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
