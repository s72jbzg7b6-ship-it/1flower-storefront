'use strict'

// Storefront copy is plain text. The API only accepts image keys from this store.
let shopDesign
function shopContact(phone,label=phone){
 return phone?`<a class="phone-link" href="tel:${phone.replace(/[^+0-9]/g,'')}">${esc(label)}</a>`:''
}
function publicSeller(b){
 const name=[b.company,b.tax&&(english?'Tax ID ':'УНП ')+b.tax].filter(Boolean).join(' · ')
 const lines=[b.address,b.registry,b.bank].filter(Boolean).map(s=>'<span>'+esc(s)+'</span>').join('')
 const email=b.email?`<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>`:''
 return `<div class="seller custom-seller">${name?'<strong>'+esc(name)+'</strong>':''}${lines}${email}</div>`
}
const heroImage=document.querySelector('.hero .banner')
function renderIdentity(b,asset){
 if(!b)return
 const changed=k=>b.changed.includes(k)
 const setText=(selector,k)=>{if(changed(k)&&$(selector))$(selector).textContent=b[k]}
 if(b.logo){
   for(const link of document.querySelectorAll('.logo')){
     const img=document.createElement('img')
     img.alt=link.textContent.trim()||document.title;img.src=asset(b.logo)
     link.classList.add('custom-logo');link.replaceChildren(img)
   }
   for(const icon of document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')){
     icon.removeAttribute('type');icon.removeAttribute('sizes');icon.href=asset(b.logo)
   }
   if($('#instagram .insta-status img'))$('#instagram .insta-status img').src=asset(b.logo)
 }
 if(changed('headline')||changed('accent')){
   const hero=get('hero-heading')
   hero.replaceChildren(b.headline)
   if(b.accent){const em=document.createElement('em');em.textContent=b.accent;hero.append(document.createElement('br'),em)}
 }
 if(changed('caption')){
   const copy=$('.copy p');copy.replaceChildren()
   b.caption.split('\n').forEach((line,i)=>{if(i)copy.append(document.createElement('br'));copy.append(line)})
   copy.hidden=!b.caption
 }
 setText('.hero-actions .assist','finder')
 setText('.hours','hours')
 setText('#faq h2','faq')
 document.querySelectorAll('.benefits button span').forEach((el,i)=>{
   const a='benefit'+(i+1),n='note'+(i+1)
   if(changed(a)||changed(n)){
     const sub=document.createElement('small');sub.textContent=b[n]
     el.replaceChildren(b[a],sub);el.closest('button').hidden=(!b[a]&&!b[n])||(i===2&&!freePostcards)
   }
 })
 document.querySelectorAll('#faq details').forEach((el,i)=>{
   const q='question'+(i+1),a='answer'+(i+1)
   if(changed(q))el.querySelector('summary').textContent=b[q]
   if(changed(a))el.querySelector('p').textContent=b[a]
   el.hidden=!b[q]||!b[a]
 })
}

const $ = s=>document.querySelector(s)
const get = id=>document.getElementById(id)
// First-row controls can render before the external SVG sprite arrives.
const catalogIcons={
  'layout-grid':$('#bar [data-go=catalog] svg')?.outerHTML,
  heart:$('#bar [data-go=favorites] svg')?.outerHTML,
  'shopping-bag':$('#bar [data-go=cart] svg')?.outerHTML,
  plus:'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg>',
  leaf:'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10ZM2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>'
}
const icon = name=>catalogIcons[name]||`<svg class="ico" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`
const esc = s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const formatAmount=new Intl.NumberFormat(english?'en-GB':'ru-RU',{maximumFractionDigits:2}).format
const money=v=>formatAmount(Number(v))+' BYN'
const prices=storefrontPrices(english,shopAPI,()=>{
 priceStrip()
 const applied=get('applied').querySelector('[data-remove="price"]')
 if(applied)applied.firstChild.data=prices.summary(filters)+' '
 if(get('price-options'))syncFilters()
},'./assets/rates.json')
const productMoney=value=>money(value)+prices.product(value)
const forms=(v,one,two,many)=>v+' '+(v%100>10&&v%100<15?many:v%10===1?one:v%10>1&&v%10<5?two:many)
const items=n=>english?n+' item'+(n===1?'':'s'):forms(n,'товар','товара','товаров')
// Accept both the original seasonal SKU and its Latin display form in searches.
const latinSku=sku=>String(sku??'').replace(/[гзно]/g,c=>({г:'g',з:'z',н:'n',о:'o'})[c])
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,' ').trim()
const initialCanonical=document.querySelector('link[rel=canonical]').href
let metadataRequest
function productMetadata(p){
  if(english||p.dynamic||p.unavailable||p.edited)return
  if(!metadataRequest){
    metadataRequest=fetch('product-details.json?v=16',{referrerPolicy:'no-referrer'}).then(r=>{
      if(!r.ok)throw Error()
      return r.json()
    }).then(rows=>{
      for(const item of goods){
        const record=rows[item.id]
        if(!record||item.edited)continue
        for(const k of ['alt','seoTitle','seoDescription'])if(!item[k]&&record[k])item[k]=record[k]
      }
      if(current.startsWith('product-')){
        pageState()
        const open=byId.get(+current.slice(8)),img=panel.querySelector('.slide-image')
        if(img&&open?.alt)img.alt=open.alt
      }
    }).catch(()=>{metadataRequest=null})
  }
}
const seoData=JSON.parse(get('catalog-meta').textContent)
const categories=[[0,'Все цветы'],[88,'Букеты',1741],[120,'В коробке',1745],[96,'В корзине',1705],[95,'В сумочке',1666],[89,'Свадебные',1780],[132,'VIP',1634],[125,'Зимние',1790]]
// Stable keys keep previously shared selections valid. Legacy flower categories
// and named staff terms are both supported for future and restored products.
const flowers=[
 [74,'Розы','Роза|Кустовая роза|Розы пионовидные','Roses'],
 [401,'Кустовые розы','Кустовая роза','Spray roses'],
 [59,'Пионовидные розы','Розы пионовидные','Garden roses'],
 [70,'Пионы','Пион','Peonies'],[62,'Гортензии','Гортензия','Hydrangeas'],
 [67,'Герберы','Гербера','Gerberas'],[65,'Орхидеи','Орхидеи','Orchids'],
 [71,'Эустома','Эустома','Lisianthus'],[66,'Хризантемы','Хризантема','Chrysanthemums'],
 [72,'Гвоздики','Гвоздика','Carnations'],[68,'Альстромерия','Альстромерия','Alstroemeria'],
 [402,'Подсолнухи','Подсолнух','Sunflowers'],[61,'Ромашки','Ромашка','Daisies'],
 [403,'Ранункулюсы','Ранункулюс','Ranunculus'],[404,'Гипсофила','Гипсофила','Baby’s breath'],
 [405,'Фрезия','Фрезия','Freesia'],[406,'Маттиола','Маттиола','Stock'],
 [407,'Сирень','Сирень','Lilac blossoms'],[69,'Ирисы','Ирис','Irises'],
 [63,'Тюльпаны','Тюльпан','Tulips'],[64,'Лилии','Лилия','Lilies'],
 [408,'Каллы','Калла','Callas'],[409,'Антуриумы','Антуриум','Anthuriums'],
 [410,'Эвкалипт','Эвкалипт','Eucalyptus'],[411,'Хвоя','Пихта|Хвойные ветви','Fir & evergreens'],
 [412,'Хлопок','Хлопок','Cotton'],[413,'Амариллис','Амариллис|Гиппеаструм','Amaryllis'],
 [414,'Анемоны','Анемон','Anemones'],[415,'Гиацинты','Гиацинт','Hyacinths'],
 [416,'Мимоза','Мимоза','Mimosa'],[417,'Нарциссы','Нарцисс','Daffodils'],
 [418,'Твидия','Твидия','Tweedia'],[419,'Дельфиниум','Дельфиниум','Delphinium'],
 [420,'Озотамнус','Озотамнус','Rice flower'],[421,'Бруния','Бруния','Brunia'],
 [422,'Сухоцветы','Сухоцветы','Dried flowers'],[423,'Вибурнум','Вибурнум','Viburnum'],
 [424,'Протея','Протея','Protea'],[425,'Статица','Статица','Statice'],
 [426,'Георгины','Георгин','Dahlias'],[427,'Леукоспермум','Леукоспермум','Pincushion protea'],
 [428,'Хамелациум','Хамелациум','Waxflower'],[429,'Гиперикум','Гиперикум','Hypericum'],
 [430,'Илекс','Илекс','Winterberry'],[431,'Гентиана','Гентиана','Gentian'],
 [432,'Лимониум','Лимониум','Limonium'],[433,'Эрингиум','Эрингиум','Sea holly'],
 [434,'Ананас','Ананас','Pineapple'],
 [435,'Нерине','Нерине','Nerine'],
 [436,'Танацетум','Танацетум','Feverfew'],
 [437,'Львиный зев','Львиный зев','Snapdragon'],
 [438,'Амарант','Амарант','Amaranth'],
 [439,'Солидаго','Солидаго','Goldenrod'],
 [440,'Морозник','Морозник','Hellebore'],
 [441,'Целозия','Целозия','Celosia'],
 [442,'Сафлор','Сафлор','Safflower'],
 [443,'Леукадендрон','Леукадендрон','Leucadendron'],
 [444,'Бувардия','Бувардия','Bouvardia'],
 [445,'Скиммия','Скиммия','Skimmia'],
 [446,'Гениста','Гениста','Broom'],
 [447,'Тласпи','Тласпи','Pennycress'],
 [448,'Нигелла','Нигелла','Nigella'],
 [449,'Вашингтония','Вашингтония','Fan palm'],
 [450,'Гладиолус','Гладиолус','Gladiolus'],
 [451,'Брассика','Брассика','Ornamental cabbage'],
 [452,'Сенецио','Сенецио','Dusty miller'],
 [453,'Вероника','Вероника','Veronica'],
 [454,'Серрурия','Серрурия','Serruria'],
 [455,'Дуб','Дуб','Oak'],
 [456,'Эхеверия','Эхеверия','Echeveria'],
 [457,'Астильба','Астильба','Astilbe'],
 [458,'Питтоспорум','Питтоспорум','Pittosporum'],
 [459,'Мускари','Мускари','Grape hyacinth']
]
const events=[
 [701,'День рождения','День рождения','Birthday'],[702,'Годовщина','Годовщина','Anniversary'],
 [703,'Без повода','Без повода','Just because'],[704,'Благодарность','Благодарность','Thank you'],
 [705,'Рождение ребёнка','Рождение ребёнка','New baby'],[706,'Свадьба · для невесты','Свадьба','Bridal bouquet'],
 [707,'В подарок на свадьбу','В подарок на свадьбу','Wedding gift'],
 [128,'День матери','День матери','Mother’s Day'],[126,'14 февраля','14 февраля','Valentine’s Day'],
 [129,'8 Марта','8 Марта','Women’s Day'],[131,'1 сентября','1 сентября','First day of school'],
 [125,'Новый год','Новый год','New Year']
]
const collections=[
 [801,'Монобукеты','Монобукеты','Single-flower bouquets'],[802,'Коробки-коляски','Коробки-коляски','Pram boxes'],
 [130,'Весенние','','Spring'],[134,'Осенние','','Autumn'],
 [803,'Хвойные венки','Хвойные венки','Wreaths'],[804,'Новогодние ёлки','Новогодние ёлки','Christmas trees'],
 [805,'Настольные композиции','Настольные композиции','Table arrangements']
]
// The labels describe the rounded midpoint, not a guaranteed maximum.
const sizes=[
 [901,'S · до 30 см','','S · up to 30 cm',30],[902,'M · 31–40 см','','M · 31–40 cm',40],
 [903,'L · 41–50 см','','L · 41–50 cm',50],[904,'XL · 51–65 см','','XL · 51–65 cm',65],
 [905,'XXL · 66–80 см','','XXL · 66–80 cm',80],[906,'XXXL · от 81 см','','XXXL · 81 cm or more',Infinity]
]
const heights=[
 [911,'До 30 см','','Up to 30 cm',30],[912,'31–45 см','','31–45 cm',45],
 [913,'46–60 см','','46–60 cm',60],[914,'От 61 см','','61 cm or more',Infinity]
]
function dimension(exact,estimate,bands){
 const value=String(exact||estimate||'').replaceAll(',','.')
 if(!/^\d{1,4}(?:\.\d{1,2})?(?:–\d{1,4}(?:\.\d{1,2})?)?$/.test(value))return
 const [a,b=a]=value.split('–').map(Number)
 if(!(a>0&&b>=a))return
 const mid=(a+b)/2
 const [id,label]=bands.find(row=>Math.round(mid)<=row[4])
 return {id,mid,size:label.split(' ')[0],approx:!exact,text:(english?value:value.replaceAll('.',','))+tr(' см',' cm')}
}
const facetRows=[...flowers,...events,...collections,...sizes,...heights]
const facetKeys=['flowers','events','colors','collections','sizes','heights']
const descriptions=new Map(facetRows.map(([id,ru,,en])=>[id,english?en:ru]))
const keyMap=new Map()
for(const [id,,terms] of facetRows){
 for(const term of terms.split('|').filter(Boolean)){
   const key=norm(term)
   if(!keyMap.has(key))keyMap.set(key,[])
   keyMap.get(key).push(id)
 }
}

const slugs={88:'bukety',120:'v-korobke',96:'v-korzine',95:'v-sumochke',89:'svadebnye',132:'vip',125:'zimnie'}
const baseURL=new URL('./',document.baseURI)
$('base').href=baseURL.href
const hrefForCategory=k=>new URL(k?'catalog/'+slugs[k]+'/':'./',baseURL).href
const hrefForProduct=id=>new URL(byId.get(+id)?.dynamic?'#product-'+id:'products/'+id+'/',baseURL).href
const panelURL=key=>key.startsWith('product-')?hrefForProduct(key.slice(8)):hrefForCategory(category)+'#'+key
function tagHeading(element,name){
  if(element.tagName===name.toUpperCase())return
  const tag=document.createElement(name)
  tag.id=element.id
  tag.append(...element.childNodes)
  element.replaceWith(tag)
}
function pageState(){
  const p=current.startsWith('product-')?byId.get(+current.slice(8)):null
  const c=category&&seoData.categories[category]
  const target=p?hrefForProduct(p.id):hrefForCategory(category)
  const data=$('script[type="application/ld+json"]')
  if(!data.dataset.initial)data.dataset.initial=data.textContent
  const onOriginal=target===initialCanonical&&!p?.dynamic
  if(p){
    productMetadata(p)
    const place=categories.find(([k])=>k&&p.tags.includes(k))?.[0]
    const path=[['Главная',baseURL.href],...(place?[[seoData.categories[place].heading,hrefForCategory(place)]]:[]),[p.title,target]]
    const graph=[{'@type':'BreadcrumbList',itemListElement:path.map(([name,item],i)=>({'@type':'ListItem',name,item,position:i+1}))},
      {'@type':'Product',name:p.title+' №'+p.number,sku:p.sku||p.number,url:target,image:photoList(p).map(src=>new URL(src,baseURL).href),description:p.seoDescription||p.about||p.title}]
    if(!p.unavailable){
      const metric=m=>m?(m.approx?'≈ ':'')+m.text:''
      const props=[[tr('Состав','Flowers'),composition(p)],[widthLabel(p),metric(p.widthInfo)],[tr('Высота','Height'),metric(p.heightInfo)]]
      graph[1].additionalProperty=props.filter(([,v])=>v).map(([name,value])=>({'@type':'PropertyValue',name,value}))
      if(p.widthInfo)graph[1].size=p.widthInfo.size
      graph[1].offers={'@type':'Offer',price:p.price.toFixed(2),priceCurrency:'BYN',url:target,seller:{'@type':'Organization',name:shopDesign?.company??'ООО «Цикас»'}}
    }
    data.textContent=JSON.stringify({'@context':'https://schema.org','@graph':graph})
  }else if(onOriginal)data.textContent=data.dataset.initial
  else data.textContent=JSON.stringify({'@context':'https://schema.org','@type':c?'CollectionPage':'WebSite',name:c?.heading||'1flower.by',url:target})
  tagHeading(get('hero-heading'),p||category?'div':'h1')
  tagHeading(get('heading'),category&&!p?'h1':'h2')
  const title=p?(p.seoTitle||p.title+' №'+p.number+' в Минске | 1flower.by'):c?.title||seoData.title
  const description=english?(p?p.title+' · ':'')+'Flower delivery in Minsk and in-store pickup at 1flower.by.':p?(p.seoDescription||p.title+' №'+p.number+' за '+money(p.price).replace(/\s/g,' ') +'. Фото, доставка по Минску или самовывоз из магазинов 1flower.by.'):c?.description||seoData.description.replace('из трёх салонов','из салонов')
  document.title=english?(p?p.title+' · 1flower.by':'Flowers in Minsk, Belarus · 1flower.by'):title
  $('link[rel=canonical]').href=target
  $('meta[name=description]').content=description
  for(const [name,value] of Object.entries({title:document.title,description,url:target,type:p?'product':'website',image:new URL(p?photoList(p)[0]:c?.image||heroImage?.getAttribute('src')||'assets/hero-1200.webp',baseURL).href}))$('meta[property="og:'+name+'"]').content=value
  if(!current&&!/^#product-\d+$/.test(location.hash)&&location.href!==selectionURL()&&!['#instagram','#catalog'].includes(location.hash))history.replaceState(null,'',selectionURL())
}
function updateCatalogTitle(){
  const c=category&&seoData.categories[category]
  const title=english&&category?translate(categories.find(v=>v[0]===category)?.[1]):c?.heading||'Каталог цветов'
  get('heading').textContent=!category&&shopDesign?.changed.includes('catalog')?shopDesign.catalog:title
  $('.hero').hidden=!!category
  const intro=get('category-text')
  if(!category&&shopDesign?.changed.includes('intro')){
    intro.hidden=!shopDesign.intro;intro.textContent=shopDesign.intro;return
  }
  intro.hidden=!(c?.text||(!category&&seoData.text))
  intro.textContent=english?'Order flowers for delivery in Minsk or pick up your arrangement at any of our three stores.':c?.text||(!category&&seoData.text)||''
}
const labels=new Map([...categories,...flowers,...events])
const sorts=['Рекомендуем','Сначала дешевле','Сначала дороже','Сначала новые']
let shops=[]
function mapLink(shop){
  if(!shop?.map)return ''
  return `<a class="map-link" href="${esc(shop.map)}" target="_blank" rel="noopener noreferrer" aria-label="Яндекс Карты — ${esc(shop.address)}">Яндекс Карты ${icon('external-link')}</a>`
}
function pickupInfo(shop){
  return `<small>${esc(shop.hours)}${shop.note?' · '+esc(shop.note):''}</small> ${mapLink(shop)}`
}
function setPoints(points){
  // The storefront may also read a static backup. Enforce the same map
  // destinations as the editor before using URLs or IDs in links and selectors.
  shops=points.map(point=>{
    let map=''
    try{
      const url=new URL(point.map)
      if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
         /^(www\.)?yandex\.(by|ru|com|kz)$/.test(url.hostname)&&url.pathname.startsWith('/maps/'))map=url.href
    }catch{}
    const org=typeof point.org==='string'&&/^\d{1,20}$/.test(point.org)?point.org:''
    return {...point,map,org}
  })
  const hours=shops.length&&shops.every(p=>p.hours===shops[0].hours)?shops[0].hours:''
  const note=$('.contact-note')
  if(note)note.textContent=shops.length?tr('Адреса и часы работы','Addresses and opening hours'):''
  if($('.hours'))$('.hours').textContent=hours||tr('Часы работы в разделе магазинов','See store hours')
  for(const p of document.querySelectorAll('details p'))if(p.textContent.includes('Салоны работают с 9:00 до 21:00.'))
    p.textContent=p.textContent.replace('Салоны работают с 9:00 до 21:00.','Часы работы указаны у каждого магазина.')
  const hero=$('.copy p')
  if(hero)hero.lastChild.textContent=shops.length?tr('Самовывоз из салонов.','Pickup in store.'):''
  const schema=$('script[type="application/ld+json"]')
  const data=JSON.parse(schema.textContent)
  if(data['@graph']?.some(n=>n['@type']==='Florist')){
    data['@graph']=data['@graph'].filter(n=>n['@type']!=='Florist').concat(shops.map(p=>({
      '@type':'Florist',name:p.name,telephone:p.phone,hasMap:p.map||undefined,
      address:{'@type':'PostalAddress',addressCountry:'BY',addressLocality:'Минск',streetAddress:p.address}
    })))
    schema.textContent=JSON.stringify(data)
  }
  loadRatings()
}
let instagramActive=false
const ratings={}
const dateOfCheck=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Minsk'})
function badge(id,address){
  if(!id)return ''
  const entry=ratings[id]
  const href='https://yandex.ru/maps/org/'+id+'/reviews/'
  if(!entry)return `<a class="map-link" data-review="${id}" href="${href}" target="_blank" rel="noopener noreferrer">${tr('Отзывы','Reviews')}</a>`
  const stars=Array.from({length:5},(_,i)=>`<path transform="translate(${i*16})" d="M8 1 10.1 5.5 15 6.1 11.4 9.6 12.3 14.5 8 12.1 3.7 14.5 4.6 9.6 1 6.1 5.9 5.5Z"/>`).join('')
  const score=entry.rating.replace(',','.')
  const caption=tr('Оценка в Яндексе '+entry.rating+' из 5','Yandex rating '+score+' out of 5')+' · '+entry.date
  const label=tr('Открыть отзывы — '+address,'Read reviews for '+translate(address))+' · '+caption
  return `<a class="shop-rating" href="${href}?utm_source=badge&amp;utm_medium=rating&amp;utm_campaign=v1" target="_blank" rel="noopener noreferrer" title="${caption}" aria-label="${esc(label)}">
    <strong>${tr(entry.rating,score)}</strong>
    <svg class="rating-stars" aria-hidden="true" width="80" height="16" viewBox="0 0 80 16">
      <g opacity=".25">${stars}</g>
      <svg width="${Math.round(Number(score)*20)}%" height="16" overflow="hidden">${stars}</svg>
    </svg>
    <span class="rating-source">${tr('Рейтинг в Яндексе','Yandex rating')}</span>
  </a>`
}
function loadRatings(){return fetch('assets/ratings.json',{cache:'no-cache'}).then(r=>r.json()).then(data=>{
  for(const {address,org:id} of shops){
    const row=data[id]
    if(!row||!/^([1-4],\d|5,0)$/.test(row.rating)||!/^[a-f0-9]{16}$/.test(row.version)||!Number.isFinite(Date.parse(row.checked)))continue
    ratings[id]={rating:row.rating,date:dateOfCheck.format(new Date(row.checked))}
    for(const link of document.querySelectorAll(`[data-review="${id}"]`))link.outerHTML=badge(id,address)
  }
  get('branches').innerHTML=branchCards()
}).catch(()=>{})}
function branchCards(){
  if(!shops.length)return '<p>'+tr('Самовывоз временно недоступен.','Pickup is temporarily unavailable.')+'</p>'
  const cards=shops.map(shop=>{
    const {address,metro,phone:tel,org:id,name,hours,note,map}=shop
    return `<article class="branch">
      <div class="branch-address">
        <h3>${map?`<a href="${esc(map)}" target="_blank" rel="noopener noreferrer">${esc(address)}</a>`:esc(address)}</h3>
        <small>${esc(name)}${metro?' · м. '+esc(metro):''}</small>
        <small>${esc(hours)}</small>${note?'<small>'+esc(note)+'</small>':''}
        <a class="phone-link" href="tel:${tel.replace(/[^+0-9]/g,'')}">${icon('phone')}${esc(tel)}</a>
      </div>
      <div class="branch-links">
        ${badge(id,address)}
        ${mapLink(shop)}
      </div>
    </article>`
  }).join('')
  return `<div class="branches">${cards}</div>`
}
let profileTimer
function setInstagram(active){
  const feed=get('feed')
  instagramActive=active
  clearTimeout(profileTimer)
  feed.replaceChildren()
  feed.hidden=!active
  $('.insta-status').hidden=active
  $('.widget-off').hidden=!active
  if(!active)return
  feed.innerHTML=`<span role="status">Загружаем публикации…</span><iframe id="profile" title="Публикации @${esc(shopDesign?.instagram??'1flowerby')} в Instagram" referrerpolicy="no-referrer" height="490" width="520" src="https://www.instagram.com/${esc(shopDesign?.instagram??'1flowerby')}/embed/"></iframe>`
  profileTimer=setTimeout(()=>{
    feed.innerHTML=`<a class="map-link" target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/${esc(shopDesign?.instagram??'1flowerby')}/">Открыть публикации в Instagram ${icon('external-link')}</a>`
  },12000)
}
function social(){
  get('branches').innerHTML=branchCards()
  // Only process sizing information sent by the active Instagram frame.
  window.addEventListener('message',e=>{
    const profile=get('profile')
    if(!profile||e.origin!=='https://www.instagram.com'||e.source!==profile.contentWindow)return
    let msg=e.data
    if(typeof msg==='string'){try{msg=JSON.parse(msg)}catch{return}}
    const h=msg?.details?.height
    if(msg?.type!=='MEASURE'||!Number.isFinite(h)||h<230||h>1100)return
    clearTimeout(profileTimer)
    profile.height=Math.ceil(h)
    $('#feed span')?.remove()
    profile.classList.add('ready')
  })
}
const blank=()=>({min:'',max:'',flowers:[],events:[],colors:[],collections:[],sizes:[],heights:[],allFlowers:false})
let goods=[],byId=new Map(),category=0,sort=0,query='',filters=blank(),draft,limit=20
let cartNotice=''
let cart={},favorites=[],current='',searchTerm='',order={},lastOrder=null,toastTimer,focusOrigin
const panel=get('panel')
function read(name,fallback){
  try{return JSON.parse(localStorage['1flower.'+name])??fallback}catch{return fallback}
}
function save(){
  try{localStorage['1flower.bag']=JSON.stringify(cart);localStorage['1flower.fav']=JSON.stringify(favorites)}catch{}
}
const entries=()=>Object.entries(cart).reverse().map(([id,q])=>[byId.get(+id),q])
const total=()=>entries().reduce((s,[p,q])=>s+Math.round(p.price*100)*q,0)/100
const qty=()=>Object.values(cart).reduce((s,q)=>s+q,0)
// Storefront rate from the active OpenCart xshipping1 configuration.
const courierFee=amount=>Math.round(amount*100)>=15000?0:15
const deliveryCost=()=>order.method==='pickup'?0:courierFee(total())
function updateCounts(changedFavorite){
  for(const el of document.querySelectorAll('[data-count]')){
    const num=el.dataset.count==='cart'?qty():el.dataset.count==='favorites'?favorites.length:0
    el.hidden=!num
    el.textContent=num>99?'99+':num
  }
  if(changedFavorite===undefined)return
  const yes=favorites.includes(changedFavorite)
  for(const el of document.querySelectorAll(`[data-fav="${changedFavorite}"]`)){
    el.classList.toggle('loved',yes)
    el.setAttribute('aria-pressed',String(yes))
    el.setAttribute('aria-label',yes?'Убрать из избранного':'В избранное')
  }
}
function categoryCover(id,preferred){
  if(byId.has(preferred))return 'assets/nav-'+preferred+'.webp'
  const other=goods.find(p=>p.tags.includes(id))
  return other?miniature(other):'assets/flower.svg'
}
function renderCategories(){
  get('categories').innerHTML=categories.map(([id,n,p])=>`<a class="chip" href="${hrefForCategory(id)}" data-cat="${id}">${p?`<img width="100" height="100" fetchpriority="low" src="${categoryCover(id,p)}" alt="">`:icon('layout-grid')}${n}</a>`).join('')
}
const tr=(ru,en)=>english?en:ru
const withCourier=price=>Math.round((price+courierFee(price))*100)/100
const palettes=[['Розовый','Pink'],['Белый','White'],['Кремовый','Cream'],['Красный','Red'],['Бордовый','Burgundy'],['Персиковый','Peach'],['Сиреневый','Lilac'],['Голубой','Sky blue'],['Оранжевый','Orange'],['Зелёный','Green'],['Фиолетовый','Violet'],['Малиновый','Raspberry'],['Синий','Blue'],['Коричневый','Brown'],['Микс','Mixed'],['Жёлтый','Yellow'],['Золотистый','Gold']]
const colorLabel=id=>palettes[id]?.[english?1:0]||''
const queryWords=q=>norm(q).replace(/(?:^| )(14 февраля|8 марта|1 сентября)(?= |$)/g,(_,label)=>' '+label.replace(' ','')).split(' ').filter(Boolean).map(k=>k.replace(/^роз(а|ы|у|е|ой|ам|ами|ах)$/,'роз').replace(/^(пион|гербер|хризантем|гортензи|эустом|орхиде|гвоздик|тюльпан|альстромери|ранункулюс|ромашк|ирис)(и|ы|а|ов|ей|я|ю|ами|у|е|й|ой)$/,'$1').replace(/^букет(ы|ов|а)?$/,'букет'))
let seen=[],finderCat=0
const aliases=new Map([['гербер','gerbera'],['гортензи','hydrangea'],['букет','bouquet'],['эустом','lisianthus'],['орхиде','orchid'],['хризантем','chrysanthemum'],['коробк','box'],['свадеб','bridal'],['ирис','iris'],['гвоздик','carnation'],['сумочк','bag'],['корзин','basket']])
// Only intentionally selected catalog options go in a shared link. Never copy free text or checkout data.
function selectionURL(){
 const url=new URL(hrefForCategory(category)),s=url.searchParams
 for(const k of ['min','max',...facetKeys])if(String(filters[k]))s.set(k,String(filters[k]))
 if(filters.allFlowers&&filters.flowers.length)s.set('allFlowers','1')
 if(sort)s.set('sort',String(sort))
 return url.href
}
function restoreSelection(s=new URL(location.href).searchParams){
 for(const k of ['min','max']){
   const raw=s.get(k)
   if(raw&&/^\d{1,6}(\.\d{1,2})?$/.test(raw))filters[k]=raw
 }
 for(const [k,allowed] of [['flowers',flowers],['events',events],['collections',collections],['sizes',sizes],['heights',heights],['colors',palettes.map((_,i)=>[i])]]){
   const requested=new Set((s.get(k)||'').split(',').filter(Boolean))
   filters[k]=allowed.filter(([n])=>requested.has(String(n))).map(([n])=>n)
 }
 if(/^[1-3]$/.test(s.get('sort')))sort=Number(s.get('sort'))
 filters.allFlowers=!!filters.flowers.length&&s.get('allFlowers')==='1'
}
function revealChoice(row){
 const item=row.querySelector('[aria-pressed=true]')
 if(!item||row.scrollWidth<=row.clientWidth)return
 const left=item.offsetLeft, width=item.offsetWidth
 if(left<row.scrollLeft+8||left+width>row.scrollLeft+row.clientWidth-8)
   row.scrollLeft=left-(row.clientWidth-width)/2
}
function priceStrip(){
 const budget=get('budget')
 if(!budget.querySelector('.budget-list'))budget.innerHTML=`<div class="budget-list"></div>`
 const list=budget.querySelector('.budget-list')
 prices.buttons(list,'budget',filters)
 budget.hidden=list.hidden
}
function featureRow(list){
 return list.map(p=>`<a href="${hrefForProduct(p.id)}" data-go="product-${p.id}"><img src="${miniature(p)}" loading="lazy" decoding="async" width="160" height="160" alt="${esc(p.title)}"><span>№${esc(p.number)}</span><b>${productMoney(p.price)}</b></a>`).join('')
}
function remember(p){
 seen=[p,...seen.filter(t=>t!==p)].slice(0,6)
 const el=get('seen')
 el.hidden=false
 el.innerHTML=`<div class="row"><h2>${tr('Вы смотрели','Recently viewed')}</h2><button data-go="forget">${tr('Очистить','Clear')}</button></div><div class="suggestions">${featureRow(seen)}</div>`
}
const partNames=new Map(flowers.flatMap(([,,terms,en])=>terms.split('|').map(t=>[t,en])))
for(const [name,en] of Object.entries({'Кустовая пионовидная роза':'Spray garden roses','Французская роза':'French roses','Пионовидная роза':'Garden roses','Пихта':'Fir','Хвойные ветви':'Evergreen sprigs'}))partNames.set(name,en)
function composition(p){
 const parts=(p.parts||[]).map(t=>english?partNames.get(t):t).filter(Boolean)
 if(!english&&p.decor)parts.push(p.decor)
 return parts.map((name,i)=>i?name.toLowerCase():name).join(', ')
}
function paletteDots(p){
 const colors=[...p.palette].filter(k=>k!==14||p.palette.size===1)
 const label=esc(colors.map(colorLabel).join(', '))
 return label?`<span class="palette-dots" role="img" aria-label="${label}" title="${label}">${colors.map(colorDot).join('')}</span>`:''
}
const measureIcon=vertical=>`<svg class="measure-icon${vertical?' vertical':''}" viewBox="0 0 20 16" aria-hidden="true"><path d="M1 3v10M19 3v10M4 8h12M7 5 4 8l3 3m6-6 3 3-3 3"/></svg>`
const widthLabel=p=>p.diameter?tr('Диаметр','Diameter'):tr('Ширина','Width')
function cardFacts(p){
 const w=p.widthInfo
 const width=w?`<span class="card-width" title="${widthLabel(p)}">${w.size} · <span class="sr">${widthLabel(p)} </span>${w.approx?'≈ ':''}${w.text}</span>`:''
 return `<small class="card-meta"><span>№${esc(p.number)}</span>${width}</small><h3>${esc(p.title)}</h3>
   <span class="card-parts">${esc(composition(p)||tr('Состав уточнит флорист','Ask our florist about the flowers'))}</span>`
}
function specifications(p){
 const w=p.widthInfo,h=p.heightInfo
 const measure=(m,title,vertical)=>m?`<div><dt>${measureIcon(vertical)}${title}</dt><dd>${m.approx?'≈ ':''}${m.text}</dd></div>`:''
 const note=w?.approx||h?.approx?tr('≈ Оценка по фото с учётом оформления.','≈ Estimated from the photo, including wrapping.'):''
 return `<section class="bouquet-specs"><div class="spec-title"><h2>${tr('Состав','Flowers')}</h2>${paletteDots(p)}</div>
   <div class="ingredients">${esc(composition(p)||tr('Состав уточнит флорист','Ask our florist about the flowers'))}</div>
   ${w||h?`<dl class="dimensions">${w?`<div class="size-letter"><dt>${tr('Размер','Size')}</dt><dd>${w.size}</dd></div>`:''}${measure(w,widthLabel(p),false)}${measure(h,tr('Высота','Height'),true)}</dl>`:''}
   ${note?`<small>${note}</small>`:''}</section>`
}
// Keep specialist arrangements in their own series. Ordinary bouquets, boxes,
// baskets and bags may substitute for each other, with a matching format preferred.
function series(p){
 return [802,803,804,805,89,125].find(id=>p.facets.has(id))||0
}
function profile(p){
 const weights=new Map()
 for(const name of p.parts||[]){
   const rose=/роз[аы]/i.test(name)
   const leaf=['Эвкалипт','Питтоспорум','Сенецио','Вашингтония'].includes(name)
   const evergreen=name==='Пихта'||name==='Хвойные ветви'
   weights.set(name,leaf ? .3 : rose ? .62 : evergreen ? .25 : 1)
   if(evergreen)weights.set('evergreen-family',.75)
   if(rose)weights.set('rose-family',.38)
 }
 return {weights,total:[...weights.values()].reduce((s,n)=>s+n,0),colors:[...p.palette].filter(id=>id!==14),series:series(p),format:[88,120,96,95].find(k=>p.tags.includes(k))}
}
function relatedProducts(p){
 const a=p.profile
 const ranked=[],reserve=[]
 for(const x of goods){
   const b=x.profile
   if(x.id===p.id||x.unavailable||a.series!==b.series)continue
   let shared=0
   for(const [name,weight] of a.weights)shared+=Math.min(weight,b.weights.get(name)||0)
   const parts=2*shared/(a.total+b.total||1)
   const tones=2*a.colors.filter(k=>x.palette.has(k)).length/(a.colors.length+b.colors.length||1)
   const ratio=Math.max(x.price/p.price,p.price/x.price)
   const sameForm=a.format&&a.format===b.format
   if(ratio>1.8&&(!(a.series||sameForm)||x.price>p.price*2||x.price<p.price/3||!(parts||tones)))continue
   const gap=p.widthInfo&&x.widthInfo?Math.abs(p.widthInfo.mid-x.widthInfo.mid):Infinity
   const mono=p.facets.has(801)&&x.facets.has(801)
   const price=26/ratio**3-52*Math.max(0,ratio-1.3)
   const score=40*parts+27*tones+(tones?8:0)+price+(sameForm?8:0)+(mono?4:0)+4/(1+gap/10)
   const pool=ratio<=1.8?ranked:reserve
   pool.push({x,score,ratio})
 }
const best=(a,b)=>b.score-a.score||a.ratio-b.ratio||a.x.id-b.x.id
 const picks=ranked.sort(best).slice(0,12)
 // Only widen the price range when there is too little to browse. Keep the
 // normal matches first and never borrow a different type of arrangement.
 if(picks.length<4)picks.push(...reserve.sort(best).slice(0,6-picks.length))
 return picks.map(row=>row.x)
}
function alternatives(p){
 const similar=relatedProducts(p)
 if(!similar.length)return ''
 const arrow=(direction,label)=>`<button type="button" data-related="${direction}" aria-label="${label}" aria-controls="related-list">${icon(direction<0?'chevron-left':'chevron-right')}</button>`
 return `<section class="alternatives" aria-labelledby="alternatives-heading" aria-roledescription="${tr('Карусель','Carousel')}">
 <div class="alternatives-label">
   <h3 id="alternatives-heading">${tr('Похожие','Similar')}<span>${tr(' варианты',' arrangements')}</span></h3>
   <output aria-live="polite" aria-atomic="true"></output>
   <div class="related-controls">${arrow(-1,tr('Предыдущие товары','Previous items'))}${arrow(1,tr('Следующие товары','Next items'))}</div>
 </div>
 <div class="suggestions" id="related-list" data-for="${p.id}">${similar.map((x,i)=>`<a href="${hrefForProduct(x.id)}" data-go="product-${x.id}" title="${esc(x.title)}" aria-label="${esc(x.title)} №${esc(x.number)}, ${money(x.price)}">
 <img data-later="${miniature(x)}" decoding="async" width="160" height="160" alt="">
 <div><span>№${esc(x.number)}${x.widthInfo?' · '+x.widthInfo.size:''}</span><span class="similar-name">${esc(x.title)}</span><b>${productMoney(x.price)}</b></div></a>`).join('')}</div></section>`
}
// Preserve the first visible match through quantity edits and a trip into a
// recommendation. Only the strip scrolls, independently of the product gallery.
const relatedPositions=new Map()
let relatedObserver
function bindRelated(){
 relatedObserver?.disconnect()
 const track=get('related-list')
 if(!track)return
 const box=track.closest('.alternatives'),items=[...track.children],id=track.dataset.for
 const [backward,forward]=box.querySelectorAll('[data-related]'),count=box.querySelector('output')
 let step=0,visible=0,last=0,position=-1,pending=null
 const clamp=n=>Math.max(0,Math.min(last,n))
 function sync(){
   if(pending!==null&&Math.abs(track.scrollLeft-pending*step)<1)pending=null
   const i=clamp(Math.round(track.scrollLeft/step))
   if(i===position)return
   position=i
   relatedPositions.set(id,i)
   count.textContent=`${i+1}–${i+visible} ${tr('из','of')} ${items.length}`
   backward.disabled=i===0
   forward.disabled=i===last
 }
 function layout(){
   const gap=parseFloat(getComputedStyle(track).columnGap)||0
   const width=items[0].getBoundingClientRect().width+gap
   if(!width||!track.clientWidth)return
   const slots=Math.min(items.length,Math.max(1,Math.round((track.clientWidth+gap)/width)))
   if(step===width&&visible===slots)return
   pending=null
   step=width
   visible=slots
   last=items.length-visible
   box.querySelector('.related-controls').hidden=count.hidden=!last
   position=-1
   track.scrollLeft=clamp(relatedPositions.get(id)||0)*step
   sync()
 }
 function move(delta){
   pending=clamp((pending??position)+delta)
   track.scrollTo({left:pending*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 backward.onclick=()=>move(-1)
 forward.onclick=()=>move(1)
 track.addEventListener('scroll',sync,{passive:true})
 for(const event of ['pointerdown','wheel'])track.addEventListener(event,()=>{pending=null},{passive:true})
 // Touch and trackpad use native scroll snapping. A mouse can also drag
 // photos without starting a browser link drag or selecting a product.
 let drag=null,dragged=false
 track.addEventListener('dragstart',e=>e.preventDefault())
 track.addEventListener('pointerdown',e=>{
   dragged=false
   if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,left:track.scrollLeft}
 })
 track.addEventListener('pointermove',e=>{
   if(!drag||!(e.buttons&1))return
   const distance=drag.x-e.clientX
   if(!dragged){
     if(Math.abs(distance)<6)return
     track.setPointerCapture(e.pointerId)
     track.classList.add('dragging')
     dragged=true
   }
   track.scrollLeft=drag.left+distance
 })
 function release(){
   drag=null
   if(track.classList.contains('dragging')){
     const to=clamp(Math.round(track.scrollLeft/step))
     track.classList.remove('dragging')
     track.scrollLeft=to*step
   }
 }
 track.addEventListener('pointerup',release)
 track.addEventListener('lostpointercapture',release)
 track.addEventListener('pointercancel',release)
 track.addEventListener('click',e=>{
   if(dragged&&e.detail){e.preventDefault();e.stopPropagation()}
 },true)
 box.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.stopPropagation()
   e.preventDefault()
   const delta=e.key==='ArrowRight'?1:-1
   const index=items.indexOf(e.target)
   if(index<0)return move(delta)
   const target=items[index+delta]
   if(!target)return
   target.focus({preventScroll:true})
   if(index+delta<position||index+delta>=position+visible)move(delta)
 })
 layout()
 relatedObserver=new ResizeObserver(layout)
 relatedObserver.observe(track)
}
function productInfo(p){
 const box=p.tags.some(t=>[120,96,95].includes(t))
 const woody=p.tags.includes(125)&&!p.tags.includes(88)
 const care=woody?tr('Держите хвою вдали от батарей, открытого огня и прямого солнца. Если в основе есть флористическая губка, поддерживайте её влажной.','Keep evergreens out of direct sun and away from heaters and flames. If the base contains floral foam, keep it moist.'):box?tr('Держите композицию вдали от батарей и солнца. Если внутри есть флористическая губка, понемногу добавляйте воду прямо на неё.','Keep away from heat and sun. If there is floral foam inside, gently add water directly to the foam.'):
 tr('Подрежьте стебли перед тем, как поставить букет в чистую вазу. Уберите листья ниже уровня воды. Меняйте воду ежедневно.','Trim stems before placing them in a clean vase. Remove submerged leaves and change the water daily.')
 const availability={today:tr('Сегодня','Today'),order:tr('Под заказ','By order'),check:tr('Уточнить','Check first'),pause:tr('Недоступно','Unavailable')}
 return `${p.minutes?`<p class="facts">${tr('Сборка','Preparation')} ${esc(p.minutes)} ${tr('мин','min')}</p>`:''}
 <details class="care"><summary>${tr('Наличие и замены','Availability and substitutions')}</summary>
   ${p.stock?shops.map(({address:s},i)=>`<div class="product-charges"><span>${esc(translate(s))}</span><b>${availability[p.stock[i]]||availability.check}</b></div>`).join(''):''}
   <p>Флорист уточнит наличие цветов и согласует с вами возможные замены. Оттенки могут немного отличаться от фото.</p>
   ${shopContact(storePhone(),tr('Уточнить наличие у администратора','Check availability with the administrator'))}
 </details>
 <details class="care"><summary>${tr('Самовывоз и подарки','Pickup and gifts')}</summary>
   <div class="details">
     ${linkRow('shops','store','Самовывоз')}
     ${freePostcards?linkRow('service','mail','Открытка и фото букета в подарок'):linkRow('service','camera','Фото перед отправкой')}
   </div>
 </details>
 <details class="care"><summary>${tr('Как ухаживать за цветами','Flower care')}</summary><p>${care}</p></details>
`
}
const colorIds=new Map(palettes.map(([name],i)=>[norm(name),i]))
colorIds.set('рыжий',8)
const colorWords=new Map()
for(const [i,[name,en]] of palettes.entries()){
 colorWords.set(norm(en),i)
 const root=norm(name).replace(/(ый|ий|ой)$/,'')
 for(const ending of ['ый','ой','ий','ая','ое','ые','ого','ую','ых','ыми','ому','ом','ым'])colorWords.set(root+ending,i)
}
colorWords.set('синие',12);colorWords.set('синяя',12)
function textIndex(p){
 if(p.tags.includes(135)&&!p.tags.includes(125))p.tags=[...p.tags,125]
 p.facets=new Set(p.tags)
 p.palette=new Set()
 for(const name of p.extra){
   const key=norm(name)
   if(colorIds.has(key))p.palette.add(colorIds.get(key))
   for(const id of keyMap.get(key)||[])p.facets.add(id)
 }
 p.widthInfo=dimension(p.diameter,p.approxWidth,sizes)
 p.heightInfo=dimension(p.height,p.approxHeight,heights)
 if(p.widthInfo)p.facets.add(p.widthInfo.id)
 if(p.heightInfo)p.facets.add(p.heightInfo.id)
 p.profile=profile(p)
 p.search=null
}
// Facets, numbers and colours work without building a full text index.
// Cache normalized text only when a free-text query actually needs it.
function searchText(p){
 const names=p.namesEn
 if(p.facets.has(59))p.facets.add(74)
 const tokens=facetRows.filter(([id])=>p.facets.has(id)).flatMap(([,ru,,en])=>[ru,en])
 return norm([p.title,p.name,p.about,p.sku,latinSku(p.sku),...(names||[]),...p.tags.flatMap(t=>[labels.get(t),translate(labels.get(t))]),...p.extra,composition(p),...tokens].join(' '))
}
const flowerWords=new Map([['роз',74],['rose',74],['roses',74],['пион',70],['peony',70],['peonies',70],['пионовидные',59],['пионовидная',59],['кустовые',401],['кустовая',401],['роза',74],['подсолнухи',402],['подсолнух',402],['орхиде',65],['гортензи',62],['эустом',71],['гербер',67],['тюльпан',63],['хризантем',66],['ромашк',61],['ранункулюс',403],['гвоздик',72],['ирис',69]])
function match(p,words){
 return words.every(k=>{
   if(/^\d+$/.test(k))return p.number.includes(k)
   if(k==='14февраля'||k==='8марта'||k==='1сентября')return p.facets.has({'14февраля':126,'8марта':129,'1сентября':131}[k])
   if(colorWords.has(k))return p.palette.has(colorWords.get(k))
   if(flowerWords.has(k))return p.facets.has(flowerWords.get(k))
   const text=p.search??=searchText(p)
   if(text.includes(k))return true
   for(const [ru,en] of aliases)if((k===en||k===en+'s'||k===en+'es')&&text.includes(ru))return true
   return false
 })
}
function groupMatch(p,f,key){
 const ids=f[key],lookup=key==='colors'?p.palette:p.facets
 return !ids.length||(key==='flowers'&&f.allFlowers?ids.every(id=>lookup.has(id)):ids.some(id=>lookup.has(id)))
}
const inBudget=(p,f)=>(!f.min||p.price>=+f.min)&&(!f.max||p.price<=+f.max)
function selected(f=filters,q=query,cat=category){
 const words=queryWords(q)
 const list=goods.filter(p=>!p.unavailable&&(!cat||p.tags.includes(cat))&&match(p,words)&&inBudget(p,f)&&facetKeys.every(key=>groupMatch(p,f,key)))
 if(sort)list.sort((a,b)=>sort===1?a.price-b.price:sort===2?b.price-a.price:b.id-a.id)
 else if(words.length===1&&/^\d+$/.test(words[0]))list.sort((a,b)=>Number(b.number===words[0])-Number(a.number===words[0]))
 return list
}
// Disjunctive counts ignore only the current group, so another colour remains
// selectable. In "all flowers" mode the existing species must still be present.
function optionCounts(f,q,cat){
 const groups=['format',...facetKeys],totals=Object.fromEntries(groups.map(k=>[k,new Map()]))
 const words=queryWords(q)
 let n=0
 for(const p of goods){
   if(p.unavailable||!inBudget(p,f)||!match(p,words))continue
   const missing=groups.filter(k=>k==='format'?cat&&!p.tags.includes(cat):!groupMatch(p,f,k))
   if(!missing.length)n++
   if(missing.length>1)continue
   for(const key of (missing.length?missing:groups)){
     if(key==='flowers'&&f.allFlowers&&missing.length)continue
     const counts=totals[key]
     const pool=key==='format'?[0,...p.tags]:key==='colors'?p.palette:p.facets
     for(const id of pool)counts.set(id,(counts.get(id)||0)+1)
   }
 }
 return {n,totals}
}

function fav(p){
 const yes=favorites.includes(p.id)
 return `<button type="button" class="round fav${yes?' loved':''}" data-fav="${p.id}" aria-pressed="${yes}" aria-label="${yes?'Убрать из избранного':'В избранное'}">${icon('heart')}</button>`
}
function control(p){
  if(p.unavailable)return '<span class="unavailable">'+tr('Недоступно','Unavailable')+'</span>'
  const q=cart[p.id]||0
  return q?`<div class="step"><button data-change="-1" data-id="${p.id}" aria-label="${q===1?'Удалить из корзины':'Уменьшить количество'}">${icon(q===1?'trash-2':'minus')}</button><b>${q}</b><button data-change="1" data-id="${p.id}" aria-label="Увеличить количество" ${q>=99?'disabled':''}>${icon('plus')}</button></div>`:
    `<button class="add" data-add="${p.id}" aria-label="Добавить ${esc(p.name)} в корзину">${icon('plus')}<span>В корзину</span></button>`
}
function cardControl(p){
  return control(p)+(cart[p.id]?`<button class="in-bag" data-go="cart" aria-label="В корзине ${cart[p.id]}">${icon('shopping-bag')}<i>${cart[p.id]}</i></button>`:'')
}
const stockIcons={
  today:icon('leaf'),
  check:'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M21 11a9 9 0 0 1-13 8l-5 2 1-6a9 9 0 1 1 17-4M8 11h.1M12 11h.1M16 11h.1"/></svg>',
  order:icon('clock'),
  pause:icon('info')
}
function stockBadge(p){
  const stock=p.stock?.filter(value=>value!=='pause')
  if(p.unavailable||(p.stock?.length&&!stock.length))return {state:'pause',label:tr('Недоступно','Unavailable')}
  if(stock?.includes('today'))return {state:'today',label:tr('В наличии','In stock')}
  if(stock?.length&&stock.every(value=>value==='order'))return {state:'order',label:tr('Под заказ','By order')}
  return {state:'check',label:tr('Уточнить наличие','Check availability')}
}
// Keep this identical to the category preload in catalog.py.
const cardSizes='(max-width: 760px) calc(50vw - 22px), (max-width: 990px) 29vw, min(22vw, 320px)'
function card(p,i){
  const badge=stockBadge(p)
  const first=!deferBackdrop()&&i<(innerWidth>760?4:2)
  const src=cover(p),prefix=first||current==='favorites'?'':'data-'
  const responsive=src==='thumbs/'+p.id+'.webp'
    ?`sizes="${cardSizes}" ${prefix}srcset="previews/${p.id}-360.webp 360w, ${src} 480w" `:''

  return `<article class="card" role="listitem">
    <a class="open" href="${hrefForProduct(p.id)}" data-go="product-${p.id}">
      <div class="image"><img width="560" height="560" ${responsive}${prefix}src="${src}" alt="${esc(p.alt||p.title+' №'+p.number)}" loading="${!first&&current==='favorites'?'lazy':'eager'}" fetchpriority="${first?'high':'low'}" decoding="async">
        <span class="flag" data-stock="${badge.state}">${stockIcons[badge.state]}${badge.label}</span>
        ${p.regular?`<span class="flag discount">−${Math.round(100*(1-p.price/p.regular))}%</span>`:''}
      </div>
      ${cardFacts(p)}
    </a>
    ${fav(p)}
    <div class="buy row"><div class="price-unit"><strong>${productMoney(p.price)}</strong>${p.regular?`<s>${money(p.regular)}</s>`:''}</div><div data-control="${p.id}">${cardControl(p)}</div></div>
  </article>`
}
function empty(ico,title,note,cta,go){
  return `<div class="empty">${icon(ico)}<h3>${title}</h3><p>${note}</p><button class="primary" data-go="${go}">${cta}</button></div>`
}
function loadCardImage(img){
  if(!img.dataset.src)return
  if(img.dataset.srcset){
    img.srcset=img.dataset.srcset
    delete img.dataset.srcset
  }
  img.src=img.dataset.src
  delete img.dataset.src
}
const lazyObserver=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    lazyObserver.unobserve(entry.target)
    if(entry.target.isConnected)loadCardImage(entry.target)
  }
},{rootMargin:navigator.connection?.saveData?'0px':'150px 0px'})
function deferBackdrop(){
 return current.startsWith('product-')&&matchMedia('(max-width:760px)').matches
}
function lazyGrid(first=0,revealing=false){
  if(!first)lazyObserver?.disconnect()
  if(!revealing&&deferBackdrop())return
  const cards=get('products').children
  for(let i=first;i<cards.length;i++){
    const img=cards[i].querySelector('img[data-src]')
    if(!img)continue
    if(lazyObserver)lazyObserver.observe(img)
    else loadCardImage(img)
  }
}
// Append only the next page. Keep decoded images, focus and scroll position
// of the previous pages instead of reconstructing the whole grid.
let renderedList=[]
function moreButton(){
  const list=renderedList
  get('more').innerHTML=list.length>limit?`<button class="outlined" data-go="more">Показать ещё ${Math.min(list.length-limit,20)} ${icon('chevron-down')}</button><small>Показано ${limit} из ${list.length}</small>`:''
}
function appendCards(){
  const grid=get('products'),first=grid.childElementCount
  if(first>=renderedList.length)return
  limit=first+20
  grid.insertAdjacentHTML('beforeend',renderedList.slice(first,limit).map((p,i)=>card(p,first+i)).join(''))
  lazyGrid(first)
  moreButton()
  grid.children[first]?.querySelector('a')?.focus({preventScroll:true})
}
function render(reset=true){
  if(reset)limit=20
  updateCatalogTitle()
  pageState()
  const list=selected()
  get('count').textContent=list.length
  get('sortName').textContent=sorts[sort]
  priceStrip()
  const n=facetKeys.reduce((n,k)=>n+filters[k].length,0)+Number(!!(filters.min||filters.max))
  $('#filter i').hidden=!n
  $('#filter i').textContent=n
  get('filter').classList.toggle('active',!!n)
  for(const el of document.querySelectorAll('[data-cat]'))el.setAttribute('aria-pressed',String(+el.dataset.cat===category))
  revealChoice(get('categories'))
  const tag=(k,t)=>`<button data-remove="${k}">${esc(t)} ${icon('x')}</button>`
  const price=prices.summary(filters)
  get('applied').innerHTML=(query?tag('search','«'+query+'»'):'')+(price?tag('price',price):'')+
    (filters.allFlowers&&filters.flowers.length>1?tag('allFlowers',tr('Все цветы вместе','All flowers together')):'')+[...filters.flowers,...filters.events,...filters.collections,...filters.sizes,...filters.heights].map(k=>tag(k,(filters.heights.includes(k)?tr('Высота · ','Height · '):'')+descriptions.get(k))).join('')+filters.colors.map(k=>tag('color-'+k,colorLabel(k))).join('')+
    (n||query?'<button class="clear" data-go="reset">Сбросить всё</button>':'')+
    (!query&&(n||sort)?`<button class="share-set" data-go="share-set">${icon('share-2')}${tr('Ссылка на подборку','Copy selection link')}</button>`:'')
  get('products').innerHTML=list.length?list.slice(0,limit).map(card).join(''):empty('search','Ничего не нашли','Попробуйте другой запрос или измените фильтры.','Сбросить всё','reset')
  renderedList=list
  lazyGrid()
  moreButton()
  updateCounts()
}
function toast(text,link=false){
  const t=get('toast')
  clearTimeout(toastTimer)
  t.innerHTML=icon('check')+text+(link?'<button data-go="cart">В корзину</button>':'')
  t.classList.add('visible')
  toastTimer=setTimeout(()=>t.classList.remove('visible'),2700)
}

const analyticsKey='1flower.stats.v1'
let optedIn=false,startedMetrics=false
function metric(event,item=0,amount=1){
  if(!optedIn)return
  const send=(event,item,amount)=>fetch(shopAPI+'/api/metric',{
    method:'POST',headers:{'Content-Type':'text/plain'},credentials:'omit',redirect:'error',keepalive:true,referrerPolicy:'no-referrer',
    body:JSON.stringify({event,item,amount})
  }).catch(()=>{})
  let first=!startedMetrics
  try{
    first=Date.now()-Number(sessionStorage.getItem(analyticsKey))>1800000
    sessionStorage.setItem(analyticsKey,String(Date.now()))
  }catch{}
  startedMetrics=true
  if(first)send('visit',0,1)
  if(event)send(event,item,amount)
}
function visit(){
  if(current.startsWith('product-'))metric('product',+current.slice(8))
  else metric('category',category)
}
function analytics(){
  const choice=get('analytics-choice')
  let previous
  try{previous=localStorage.getItem(analyticsKey)}catch{}
  optedIn=previous==='yes'
  choice.hidden=!!previous
  function syncChoice(value){
    optedIn=value==='yes'
    choice.hidden=value==='yes'||value==='no'
    if(!optedIn){
      startedMetrics=false
      try{sessionStorage.removeItem(analyticsKey)}catch{}
    }
  }
  window.addEventListener('storage',e=>{
    if(e.storageArea===localStorage&&(e.key===analyticsKey||e.key===null))syncChoice(localStorage.getItem(analyticsKey))
  })
  window.addEventListener('pageshow',e=>{
    if(e.persisted)try{syncChoice(localStorage.getItem(analyticsKey))}catch{syncChoice(null)}
  })
  get('privacy-settings').onclick=()=>{choice.hidden=false;choice.scrollIntoView({block:'center'});choice.querySelector('button').focus()}
  choice.onclick=e=>{
    const action=e.target.closest('[data-stats]')?.dataset.stats
    if(!action)return
    const old=optedIn
    optedIn=action==='yes'
    choice.hidden=true
    try{localStorage.setItem(analyticsKey,action);if(!optedIn)sessionStorage.removeItem(analyticsKey)}catch{}
    if(!old&&optedIn)visit()
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('a')
    if(a?.protocol==='tel:')metric('phone')
    if(a?.hostname==='www.instagram.com')metric('instagram')
  },true)
  visit()
}
let backupCatalog=false, catalogCheck
function applyShowcase({changes,albums,points}){
 setPoints(points||[])
 let bagChanged=false
 for(const [key,fields] of Object.entries(changes)){
   const id=Number(key)
   if(!Number.isSafeInteger(id)||id<1)continue
   let p=byId.get(id)
   if(!p){
     if(!albums[key]?.length||!fields.title||!fields.name||!(fields.price>0))continue
     p={id,tags:[],extra:[],number:String(fields.number||id),dynamic:true}
     byId.set(id,p);goods.unshift(p)
   }
   if(fields.name||fields.title||fields.about){
     p.edited=true
     for(const k of ['about','seoTitle','seoDescription','alt'])if(!fields[k])delete p[k]
   }
   if(cart[id]&&fields.price&&fields.price!==p.price)bagChanged=true
   for(const k of ['name','title','about','price','regular','alt','seoTitle','seoDescription','stock','diameter','height','parts','decor','approxWidth','approxHeight','minutes','extra','tags']){
     if(fields[k]!==undefined&&!(english&&!p.dynamic&&['name','title','about'].includes(k)))p[k]=fields[k]
   }
   if(!p.dynamic&&fields.tags&&!p.tags.some(k=>slugs[k]))p.tags.push(...p.baseTags.filter(k=>slugs[k]))
   if(!p.dynamic&&fields.name&&!english)p.number=String(fields.name.split('№')[1]||p.number)
   if(english&&!p.dynamic)p.alt=p.title+' №'+p.number
   textIndex(p)
 }
 for(const [id,keys] of Object.entries(albums)){
   const p=byId.get(+id)
   if(!p||!Array.isArray(keys)||!keys.length||keys.length>10||!keys.every(k=>k==='cover'||/^[a-f0-9]{64}\.(jpg|webp|png)$/.test(k)))continue
   p.gallery=keys.map(k=>k==='cover'?'photos/'+p.id+'.webp':shopAPI+'/api/shop-photo/'+k)
 }
 return bagChanged
}
function change(id,by){
  if(!byId.has(id)||byId.get(id).unavailable&&by>0)return
  const count=Math.max(0,Math.min(99,(cart[id]||0)+by))
  const delta=count-(cart[id]||0)
  if(delta)metric(delta>0?'add':'remove',id,Math.abs(delta))
  if(count)cart[id]=count
  else delete cart[id]
  if(!qty())order={}
  save()
  for(const el of document.querySelectorAll(`[data-control="${id}"]`))el.innerHTML=cardControl(byId.get(id))
  if(current==='cart'||current==='favorites')draw(true)
  else if(current==='product-'+id)draw(true)
  else if(!current&&by>0&&count===1)toast('Добавлено в корзину',true)
  updateCounts()
}
function resetList(){
  query='';category=0;filters=blank();sort=0
}
function goCatalog(){
  document.getElementById('catalog').scrollIntoView({block:'start'})
  revealChoice(get('categories'))
}
const round=(go,ic,label)=>`<button type="button" class="round" data-go="${go}" aria-label="${label}">${icon(ic)}</button>`
const head=title=>`<div class="p-head row">${history.state?.depth>1?round('back','arrow-left','Назад'):''}<h2 id="dialogTitle">${title}</h2>${round('close','x','Закрыть')}</div>`
const foot=html=>`<div class="p-foot">${html}</div>`
const next=(go,title,ic='arrow-right')=>`<button type="button" class="primary wide" data-go="${go}">${title} ${icon(ic)}</button>`
const linkRow=(go,ic,title)=>`<button class="linkrow" data-go="${go}">${icon(ic)}<span>${title}</span>${icon('chevron-right')}</button>`
const shipping=price=>!courierFee(price)?'Бесплатная доставка по Минску':'Доставка по Минску · 15 BYN'
// Static exports use the original WebP unless a gallery was published.
function photoList(p){
  if(p.gallery)return p.gallery
  const files=Array.isArray(p.photos)?p.photos.filter(v=>typeof v==='string'&&/^photos\/[\w.-]+\.(?:webp|jpg|png)$/i.test(v)).slice(0,10):[]
  return files.length?files:['photos/'+p.id+'.webp']
}
function miniature(p){
 const src=cover(p)
 return src==='thumbs/'+p.id+'.webp'?'previews/'+p.id+'-192.webp':src
}
function cover(p){
 const first=photoList(p)[0]
 return first==='photos/'+p.id+'.webp'?'thumbs/'+p.id+'.webp':first
}
const photoIndex=new Map(),photoStrips=new WeakMap()
// Keep the catalog selection in this tab without exposing search terms in shared links.
function panelState(depth){
  return {depth,selection:{category,params:new URL(selectionURL()).search,query,limit}}
}
function galleryView(p,zoom=false){
  const photos=photoList(p),index=Math.min(photoIndex.get(p.id)||0,photos.length-1)
  const image=src=>`<img class="slide-image" ${src===photos[index]?'fetchpriority="high" src':'data-later'}="${src}" draggable="false" alt="${esc(p.alt||p.title+' №'+p.number)}">`
  const enlarge=(src,i)=>`<button class="enlarge" data-photo="${(i+photos.length)%photos.length}" aria-current="${i===index}" tabindex="${i===index?0:-1}" aria-label="${esc(photoAction(i,index))}">
    <span class="photo-card">${image(src)}<span class="round">${icon('zoom-in')}</span></span></button>`
  let content
  if(zoom){
    content=image(photos[index])
    if(photos.length>1){
      const neighbor=step=>`<img src="${photos[(index+step+photos.length)%photos.length]}" alt="" draggable="false" fetchpriority="low">`
      content=`<div class="zoom-track">${neighbor(-1)}${content}${neighbor(1)}</div>`
    }
  }else{
    if(photos.length>1){
      const loop=[...photos.slice(-2),...photos,...photos.slice(0,2)]
      content=`<div class="photo-strip">${loop.map((src,i)=>enlarge(src,i-2)).join('')}</div>`
    }else content=enlarge(photos[0],0)
  }
  const controls=photos.length>1?`<div class="slide-controls">
    <button class="round" data-slide="-1" aria-label="Предыдущее фото">${icon('chevron-left')}</button>
    <output aria-live="polite">${index+1} / ${photos.length}</output>
    <button class="round" data-slide="1" aria-label="Следующее фото">${icon('chevron-right')}</button></div>`:''
  const hint=zoom?`<span class="zoom-hint">${icon('arrow-down')}${tr('Смахните вниз, чтобы закрыть','Swipe down to close')}</span>`:''
  return `<div class="${zoom?'zoom-gallery':'full-photo'}" data-gallery="${p.id}">
    ${content}${hint}${controls}</div>`
}
// Native lazy loading may request every horizontal slide immediately.
let detailImages
function revealImage(img){
 if(!img?.dataset.later)return
 if(img.matches('.slide-image'))img.fetchPriority='high'
 const src=img.dataset.later
 delete img.dataset.later
 detailImages?.unobserve(img)
 if(!img.naturalWidth){img.src=src;return}
 // Keep the decoded preview in place while the original is in flight.
 const full=new Image()
 full.fetchPriority='high'
 full.src=src
 img.dataset.upgrading='true'
 full.decode().then(()=>{
   if(img.isConnected)img.src=src
 },()=>{/* Keep the preview if the original is unavailable. */}).finally(()=>{
   delete img.dataset.upgrading
   img.dispatchEvent(new Event('photo-ready'))
 })
}
// A partially visible neighbouring slide only needs its preview. Keep the
// original URL on the element until the slide becomes the selected frame.
function previewDetail(img){
 if(img.hasAttribute('src'))return
 const file=img.dataset.later?.match(/^photos\/(\d+-(?:side|top|detail)\.webp)$/)
 if(!file)return revealImage(img)
 detailImages?.unobserve(img)
 img.fetchPriority='low'
 img.src='previews/'+file[1]
}
// Keep the already visible catalog photo over the original until the entire
// WebP is decoded. Never substitute the cover for a different gallery angle.
function prepareDetailPhotos(cover){
  const first=panel.querySelector('.full-photo [data-photo="0"][aria-current="true"] img')
  for(const img of panel.querySelectorAll('.full-photo img,.suggestions img')){
    if(img.complete&&img.naturalWidth)continue
    let preview
    if(img===first&&cover&&cover!==img.src){
      preview=new Image()
      preview.className='product-preview'
      preview.alt=''
      preview.draggable=false
      preview.src=cover
      img.after(preview)
    }
    img.classList.add('photo-pending')
    img.addEventListener('load',async()=>{
      if(preview)try{await img.decode()}catch{}
      if(!img.isConnected)return
      img.classList.remove('photo-pending')
      img.dispatchEvent(new Event('photo-ready'))
      if(!preview)return
      preview.remove()
      if(!motionAllowed()||!img.naturalWidth||!img.clientWidth||!img.clientHeight)return
      // The catalog uses a centred square crop. Match its scale at the
      // handoff, then uncover any extra edges without blending two crops.
      const fit=getComputedStyle(img).objectFit==='contain'?Math.min:Math.max
      const {clientWidth:w,clientHeight:h,naturalWidth:pw,naturalHeight:ph}=img
      const crop=fit(w/pw,h/ph)*Math.min(pw,ph)
      const scale=fit(w,h)/crop
      if(scale>1.01)img.animate([{scale},{scale:1}],{id:'photo-cover',duration:220,easing:'ease-out'})
    },{once:true})
  }
}
function watchDetails(){
 detailImages?.disconnect()
 const waiting=panel.querySelectorAll('img[data-later]')
 if(!waiting.length)return
 if(!('IntersectionObserver' in window)){waiting.forEach(revealImage);return}
 const observer=detailImages=new IntersectionObserver(entries=>{
   for(const e of entries){
     if(!e.isIntersecting||!e.target.dataset.later)continue
     // A turn across the seam switches to a duplicate halfway through.
     // Give every copy the same preview before that first frame.
     const src=e.target.dataset.later
     for(const img of waiting)if(img.dataset.later===src)previewDetail(img)
   }
 },{rootMargin:'140px 0px'})
 const watch=()=>{
   if(detailImages!==observer||!panel.open)return
   for(const img of waiting)if(img.isConnected&&img.dataset.later)observer.observe(img)
 }
 const primary=panel.querySelector('.slide-image[src]')
 if(!primary||primary.complete||panel.querySelector('.product-preview'))watch()
 else{
   primary.addEventListener('load',watch,{once:true})
   primary.addEventListener('error',watch,{once:true})
 }
}
function photoAction(i,index){
  return translate(i===index?'Увеличить фотографию':i<index?'Предыдущее фото':'Следующее фото')
}
// Two extra cards at each end let the first and last photos pass each other
// with both neighbours in view. Only the real photo number reaches the counter.
function markPhoto(strip,slot){
  const items=strip.children,focused=strip.contains(document.activeElement)
  for(let i=0;i<items.length;i++){
    const item=items[i]
    item.setAttribute('aria-current',String(i===slot))
    item.setAttribute('aria-label',photoAction(i,slot))
    item.tabIndex=i===slot?0:-1
    item.inert=Math.abs(i-slot)>1
    item.dataset.step=i-slot
  }
  if(focused)items[slot].focus({preventScroll:true})
}
function showPhoto(box,index){
  const id=Number(box.dataset.gallery),count=photoList(byId.get(id)).length
  photoIndex.set(id,index)
  for(const view of panel.querySelectorAll('[data-gallery]')){
    const strip=view.querySelector('.photo-strip')
    if(strip&&view!==box)photoStrips.get(strip)?.select(index+2)
    view.querySelector('output').textContent=(index+1)+' / '+count
  }
}
// The enlarged viewer owns one three-image strip. Keep the current frame
// on screen while a neighbour decodes, including across the album boundary.
const viewers=new WeakMap()
function bindViewer(zoom){
  const track=zoom.querySelector('.zoom-track')
  if(!track)return
  const box=track.parentElement,id=+box.dataset.gallery,photos=photoList(byId.get(id))
  const ready=new WeakSet()
  let motion,queued=0,dragging=false
  const neighbour=step=>track.children[1+step]
  const offset=()=>track.getBoundingClientRect().left-box.getBoundingClientRect().left-track.offsetLeft
  // On wide screens, slide between the fitted photos instead of moving
  // two entire screens of letterboxing through the centre of the viewer.
  const fitPair=step=>{
    const width=img=>box.clientHeight*img.naturalWidth/img.naturalHeight
    const pair=Math.max(220,width(neighbour(0)),width(neighbour(step)))
    const inset=Math.floor((box.clientWidth-pair)/2)
    if(inset>0)box.style.setProperty('--photo-inset',inset+'px')
  }
  const resetWidth=()=>box.style.removeProperty('--photo-inset')
  const busy=()=>zoom.getAnimations().some(a=>a.id==='photo-zoom')
  const animate=(from,duration)=>{
    track.style.transform=''
    if(!from||!motionAllowed())return resetWidth()
    motion=track.animate([{transform:'translateX('+from+'px)'},{transform:'translateX(0)'}],
      {id:'photo-slide',duration,easing:'cubic-bezier(.22,.72,.24,1)'})
    motion.onfinish=()=>{
      motion=null
      resetWidth()
      if(!zoom.isConnected)return
      if(current==='product-'+id)photoTransition()
      else pump()
    }
  }
  function pump(){
    if(motion||dragging||!zoom.isConnected||current!=='zoom-'+id||busy())return
    const step=Math.sign(queued)
    if(step&&neighbour(step).dataset.fallback)queued=0
    if(!queued||!ready.has(neighbour(step))){
      if(track.style.transform)animate(offset(),170)
      return
    }
    if(!track.style.transform&&motionAllowed())fitPair(step)
    const from=offset()+step*track.offsetWidth
    const index=((photoIndex.get(id)||0)+step+photos.length)%photos.length
    const active=neighbour(0),incoming=neighbour(step),spare=neighbour(-step)
    queued-=step
    incoming.className='slide-image'
    incoming.alt=active.alt
    active.className=''
    active.alt=''
    if(step>0)track.append(spare)
    else track.prepend(spare)
    const src=photos[(index+step+photos.length)%photos.length]
    if(spare.getAttribute('src')!==src){
      ready.delete(spare)
      delete spare.dataset.fallback
      delete spare.dataset.retried
      spare.className=''
      spare.src=src
    }
    showPhoto(box,index)
    animate(from,queued?165:255)
    if(!motion&&queued)pump()
  }
  const decode=async img=>{
    const src=img.src
    try{await img.decode()}catch{if(!img.complete||!img.naturalWidth)return}
    if(!zoom.isConnected||img.src!==src)return
    if(img.dataset.fallback)return
    ready.add(img)
    pump()
  }
  track.addEventListener('load',event=>decode(event.target),true)
  for(const img of track.children)if(img.complete&&img.naturalWidth)decode(img)
  viewers.set(zoom,{
    pump,
    move(delta){
      if(current!=='zoom-'+id)return
      dragging=false
      queued=(queued+delta)%photos.length
      if(motion&&queued)motion.updatePlaybackRate(1.7)
      pump()
    },
    start(){
      dragging=!motion&&!busy()
    },
    drag(dx){
      if(!dragging)return
      const limit=ready.has(neighbour(-Math.sign(dx)))?track.offsetWidth:0
      track.style.transform='translateX('+Math.max(-limit,Math.min(limit,dx))+'px)'
    },
    close(){
      queued=0
      dragging=false
      if(!motion&&track.style.transform)animate(offset(),140)
      if(motion)motion.updatePlaybackRate(2)
      return !!motion
    }
  })
}
function slide(delta){
  const viewer=viewers.get(panel.querySelector('.zoom'))
  if(viewer)return viewer.move(delta)
  const box=panel.querySelector('[data-gallery]')
  if(!box)return
  const id=Number(box.dataset.gallery),photos=photoList(byId.get(id)),count=photos.length
  if(count<2)return
  const strip=box.querySelector('.photo-strip')
  if(strip)return photoStrips.get(strip)?.move(delta)
}
function bindPhotoStrip(box){
  const strip=box.querySelector('.photo-strip')
  if(!strip)return
  const id=Number(box.dataset.gallery),items=strip.children,count=items.length-4
  let slot,progress,target,frame,timer
  for(let i=0;i<items.length;i++)items[i].style.setProperty('--slot',i)
  const paint=(position,travel=position)=>{
    progress=travel
    const next=Math.round(position)
    strip.style.setProperty('--position',position)
    strip.classList.toggle('sliding',Math.abs(next-position)>.025)
    if(next===slot)return
    slot=next
    markPhoto(strip,slot)
    revealImage(items[slot].querySelector('img'))
    const index=Number(items[slot].dataset.photo)
    if(index!==photoIndex.get(id))showPhoto(box,index)
  }
  const width=()=>(strip.scrollWidth-strip.clientWidth)/(items.length-1)
  // Keep the nearest whole slot in the original album, even mid-animation.
  const wrap=x=>x-count*Math.floor((x-1.5)/count)
  const stop=()=>{
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    frame=null
    strip.style.scrollSnapType=''
  }
  const select=i=>{
    stop()
    // WebKit can stop at an intermediate snap point on a long jump.
    strip.style.scrollSnapType='none'
    strip.scrollLeft=items[i].offsetLeft
    paint(i)
    strip.style.scrollSnapType=''
  }
  const move=delta=>{
    // Retarget from the current frame, so quick presses also count across the seam.
    const from=progress
    target=(frame?target:slot)+delta
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return select(wrap(target))
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    strip.style.scrollSnapType='none'
    const step=width(),start=performance.now()
    const turn=now=>{
      if(!strip.isConnected)return
      const t=Math.max(0,Math.min(1,(now-start)/420))
      if(t===1)return select(wrap(target))
      const x=from+(target-from)*t*t*(3-2*t)
      const visible=wrap(x)
      strip.scrollLeft=visible*step
      paint(visible,x)
      frame=requestAnimationFrame(turn)
    }
    frame=requestAnimationFrame(turn)
  }
  photoStrips.set(strip,{select,move})
  for(const event of ['pointerdown','wheel'])strip.addEventListener(event,()=>{
    if(frame)stop()
  },{passive:true})
  strip.addEventListener('scroll',()=>{
    if(frame||slot===undefined||!strip.isConnected)return
    const step=width()
    if(!step)return
    paint(Math.max(0,Math.min(items.length-1,strip.scrollLeft/step)))
    clearTimeout(timer)
    if(wrap(slot)!==slot&&Math.abs(slot-progress)<.01){
      timer=setTimeout(()=>{if(strip.isConnected)select(wrap(slot))},80)
    }
  },{passive:true})
  // With deferred styles WebKit can render the dialog before the strip has a width.
  const initial=Math.min(photoIndex.get(id)||0,count-1)+2
  if(items[1].offsetLeft!==items[0].offsetLeft)select(initial)
  else{
    const observer=new ResizeObserver(()=>{
      if(strip.isConnected&&items[1].offsetLeft===items[0].offsetLeft)return
      observer.disconnect()
      if(strip.isConnected)select(initial)
    })
    observer.observe(strip)
  }
}
const mobileSheet=()=>!current.startsWith('zoom-')&&matchMedia('(max-width:760px)').matches
const motionAllowed=()=>matchMedia('(prefers-reduced-motion:no-preference)').matches
let sheetMotion
function stopSheet(){
  sheetMotion?.cancel()
  sheetMotion=null
  panel.style.transform=''
  panel.removeAttribute('data-leaving')
  panel.inert=false
}
function moveSheet(from,to,duration,easing,finish,fade=false){
  const opacity=fade&&(finish||sheetMotion)?Number(getComputedStyle(panel).opacity):0
  stopSheet()
  if(!motionAllowed()||from===to){finish?.();return}
  if(finish){
    panel.inert=true
    panel.setAttribute('data-leaving','')
  }
  const frames=[from,to].map(y=>({transform:'translateY('+y+'px)'}))
  if(fade){
    frames[0].opacity=opacity
    frames[1].opacity=finish?0:1
  }
  sheetMotion=panel.animate(frames,
    {duration,easing,fill:'forwards'})
  sheetMotion.onfinish=({target})=>{
    if(target!==sheetMotion)return
    stopSheet()
    finish?.()
  }
}
function sheetOffset(){
  const transform=getComputedStyle(panel).transform
  return transform==='none'?0:new DOMMatrixReadOnly(transform).m42
}
function bindSwipes(){
  let touch
  const reset=(leaving=false)=>{
    if(touch?.viewer)touch.viewer.move(0)
    if(touch?.zoom&&!leaving){
      touch.zoom.classList.remove('dragging')
      touch.zoom.style.translate=''
    }
    if(panel.style.transform&&!leaving){
      if(mobileSheet())moveSheet(sheetOffset(),0,220,'cubic-bezier(.2,.8,.25,1)')
      else panel.style.transform=''
    }
    touch=null
  }
  panel.addEventListener('touchstart',e=>{
    reset()
    if(panel.inert||e.touches.length!==1||e.target.closest('.alternatives,[data-slide]'))return
    const finger=e.touches[0],photo=e.target.closest('[data-gallery]')
    const zoom=photo?.closest('.zoom')?.querySelector('.slide-image')
    if(zoom&&!current.startsWith('zoom-'))return
    if(!zoom){
      if(!mobileSheet()||e.target.closest('input,textarea,select,[contenteditable]'))return
      // Only take over a downward pull if every enclosing scroller is at the top.
      if(!e.target.closest('.p-head')){
        for(let el=e.target;el;el=el.parentElement){
          if(el.scrollTop>1)return
          if(el===panel)break
        }
      }
    }
    touch={x:finger.clientX,y:finger.clientY,zoom,key:current}
  },{passive:true})
  panel.addEventListener('touchmove',e=>{
    if(!touch)return
    if(e.touches.length!==1||touch.key!==current||!e.cancelable)return reset()
    const dx=e.touches[0].clientX-touch.x,dy=e.touches[0].clientY-touch.y
    if(!touch.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<6)return
      if(dy>Math.abs(dx)*1.15){
        touch.axis='down'
        touch.offset=sheetMotion?sheetOffset():0
        if(sheetMotion)stopSheet()
      }
      else if(touch.zoom&&Math.abs(dx)>Math.abs(dy)*1.25){
        touch.axis='slide'
        touch.viewer=viewers.get(touch.zoom.closest('.zoom'))
        touch.viewer?.start()
      }
      else return reset()
    }
    e.preventDefault()
    if(touch.axis==='slide')touch.viewer?.drag(dx)
    else if(touch.axis==='down'){
      if(touch.zoom){
        touch.zoom.classList.add('dragging')
        touch.zoom.style.translate='0 '+Math.max(0,dy)*.55+'px'
      }else panel.style.transform='translateY('+Math.max(0,dy+touch.offset)+'px)'
    }
  },{passive:false})
  panel.addEventListener('touchend',e=>{
    if(!touch?.axis||touch.key!==current)return reset()
    if(e.cancelable)e.preventDefault()
    const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y
    const dismiss=touch.axis==='down'&&dy>Math.min(90,innerHeight*.12)
    if(touch.viewer&&Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.15){
      touch.viewer.move(dx>0?-1:1)
      touch.viewer=null
    }
    reset(dismiss)
    if(dismiss)back()
  },{passive:false})
  panel.addEventListener('touchcancel',()=>reset())
  panel.addEventListener('close',()=>reset())
  panel.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
    const delta=e.key==='ArrowRight'?1:-1
    if((current.startsWith('zoom-')||current.startsWith('product-'))&&!e.target.closest('.alternatives')&&panel.querySelector('[data-slide]')){
      e.preventDefault()
      slide(delta)
    }
  })
}
function product(p){
  if(p.unavailable)return head(p.name?esc(p.name):'1flower.by')+empty('flower-2',tr('Сейчас недоступно','Currently unavailable'),tr('Посмотрите другие варианты.','Explore other arrangements.'),tr('Вернуться в каталог','Browse catalog'),'catalog')
  const n=cart[p.id]||0
  return `<div class="product">
    <div class="product-main">
      <div class="over row"><div class="row">${fav(p)+round('close','x','Закрыть')}</div></div>
      <div class="p-scroll">
        ${galleryView(p)}
        <div class="product-text">
          <div class="product-line"><button class="to-family" data-family="${p.tags.find(k=>slugs[k])||0}">${icon('chevron-left')}${esc(translate(categories.find(([k])=>k&&p.tags.includes(k))?.[1]||'Все цветы'))}</button>
          <small title="${esc(p.name)}">№${esc(p.number)}${p.sku&&p.sku!==p.number?' · '+tr('Артикул','SKU')+' '+esc(english?latinSku(p.sku):p.sku):''}</small></div>
          <h1 id="dialogTitle" tabindex="-1">${esc(p.title)}</h1>
          <div class="product-price"><div><strong class="bigprice">${productMoney(p.price)}</strong>${p.regular?` <s>${money(p.regular)}</s>`:''}</div>
            ${linkRow('delivery','truck',shipping(p.price))}
          </div>
          ${specifications(p)}
          ${p.about?`<p>${esc(p.about)}</p>`:''}
          ${productInfo(p)}
          ${foot(n?control(p)+next('cart','Корзина · '+money(total())):`<button class="primary wide" data-add="${p.id}">${icon('shopping-bag')} Добавить · ${money(p.price)}</button>`)}
          ${alternatives(p)}
        </div>
      </div>
    </div>
  </div>`
}
const compact=p=>`<a href="${hrefForProduct(p.id)}" data-go="product-${p.id}" class="mini"><img src="${miniature(p)}" alt=""><span><small>${esc(p.name)}</small>${esc(p.title)}<strong>${productMoney(p.price)}</strong></span></a>`
function bag(){
  if(!qty())return head('Корзина')+empty('shopping-bag','Корзина пуста',cartNotice||'Добавьте цветы из каталога, чтобы собрать заказ.','Перейти в каталог','catalog')
  const rows=entries().map(([p,q])=>`<article class="bag-item">${compact(p)}${q>1?`<button data-delete="${p.id}" aria-label="Удалить все экземпляры">${icon('trash-2')}</button>`:''}<div class="row">${control(p)}<b>${productMoney(p.price*q)}</b></div></article>`).join('')
  return head('Корзина')+`<div class="p-scroll pad">
    ${cartNotice?'<div role="status" class="notice">'+esc(cartNotice)+'</div>':''}
    <div class="notice row">${icon('truck')}${courierFee(total())?`До бесплатной доставки ещё ${money(150-total())}`:shipping(total())}</div>
    ${rows}
    <div class="bag-estimate"><div><span>${tr('С курьером по Минску','Minsk delivery')}</span><b>${money(withCourier(total()))}</b></div><div><span>${tr('Самовывоз','Pickup')}</span><b>${money(total())}</b></div></div>
    <button class="morelink"  data-go="catalog">${icon('plus')} Продолжить покупку</button>
    <p class="hint">Состав тестового заказа увидит администратор. Оплаты и доставки нет.</p>
    </div>`+foot(`<div class="summary"><span>${items(qty())}</span><b>${money(total())}</b></div>`+next('checkout','Перейти к оформлению'))
}
function searchPanel(){
  return head('Поиск')+`<div class="search-input row">${icon('search')}<input id="find" type="search" maxlength="80" autocomplete="off" placeholder="Название, цветок или номер" aria-label="Поиск" enterkeyhint="search" value="${esc(searchTerm)}"></div><div class="p-scroll pad" id="matches"></div><div id="allFound"></div>`
}
function searchResults(){
  const q=searchTerm.trim(), results=selected(blank(),q,0)
  get('matches').innerHTML=(q?`<p class="hint" aria-live="polite">Найдено · ${items(results.length)}</p>`:`<div class="tags">${['Розы','Пионы','Гортензия','Орхидеи','Герберы'].map(n=>`<button data-suggest="${n}">${n}</button>`).join('')}</div><h3>Рекомендуем</h3>`)+
    (results.length?results.slice(0,8).map(compact).join(''):empty('search','Ничего не нашли','Попробуйте другое название или номер товара.','Очистить поиск','erase'))
  get('matches').scrollTop=0
  get('allFound').innerHTML=results.length?foot(next('results','Показать '+items(results.length))):''
}
const filterGroup=(id,title,html,open=false)=>`<details class="facet" data-section="${id}" ${open?'open':''}>
 <summary><span>${title}</span><small id="chosen-${id}"></small>${icon('chevron-down')}</summary>${html}</details>`
const colorDot=k=>`<i class="swatch tone-${k}" aria-hidden="true"></i>`
function filtersPanel(){
 const finder=current==='finder'
 const opt=(arr,key)=>arr.map(([k,t])=>{
   const displayed=key==='format'?translate(t):key==='colors'?colorLabel(k):descriptions.get(k)
   if(key!=='format'&&!draft[key].includes(k)&&!goods.some(p=>!p.unavailable&&(key==='colors'?p.palette:p.facets).has(k)))return ''
   const attrs=key==='format'?`data-format="${k}"`:`data-group="${key}" data-k="${k}"`
   return `<button type="button" ${attrs} aria-pressed="${key==='format'?finderCat===k:draft[key].includes(k)}">${key==='colors'?colorDot(k):''}<span>${esc(displayed)}</span><small></small></button>`
 }).join('')
 const group=(arr,key)=>`<div class="facet-grid" data-options="${key}">${opt(arr,key)}</div>`
 const format=filterGroup('format',tr('Формат','Arrangement'),group(categories,'format'),finder)
 const occasions=filterGroup('events',tr('Повод','Occasion'),group(events,'events'),finder)
 const colors=filterGroup('colors',tr('Палитра','Palette'),group(palettes.map((_,i)=>[i]),'colors'),!finder)
 const varieties=filterGroup('flowers',tr('Состав','Flowers'),`
    <label class="check"><input id="all-flowers" type="checkbox" ${draft.allFlowers?'checked':''}>${tr('Все выбранные цветы в одном букете','Include all selected flowers')}</label>
    <label class="species-search row">${icon('search')}<input type="search" id="species" autocomplete="off" placeholder="${tr('Найти цветок','Find a flower')}" aria-label="${tr('Найти цветок','Find a flower')}"></label>
    ${group(flowers,'flowers')}<button class="more-species" id="more-species" data-go="more-species" aria-expanded="false"></button><small id="species-empty"  hidden>${tr('Нет такого цветка среди доступных товаров','No matching flowers in stock')}</small>`)
 const hint=`<small class="measure-hint">${tr('Для диапазона учитываем его середину. Например, 35–45 см считаем за 40 см.','We use the midpoint of each range. For example, 35–45 cm counts as 40 cm.')}</small>`
 const widthOptions=filterGroup('sizes',tr('Размер по ширине','Size by width'),hint+group(sizes,'sizes'))
 const heightOptions=filterGroup('heights',tr('Высота','Height'),hint+group(heights,'heights'))
 const price=filterGroup('price',tr('Цена, BYN','Price, BYN'),`
    <div class="range row"><label>${tr('От','From')}<input type="number" min="0" max="999999.99" step="0.01" inputmode="decimal" id="min" value="${draft.min}" placeholder="0"></label><span>—</span><label>${tr('До','To')}<input type="number" min="0" max="999999.99" step="0.01" inputmode="decimal" id="max" value="${draft.max}" placeholder="4 000"></label></div>
    <small class="measure-hint" hidden></small><div class="tags options" id="price-options"></div>`)
 return head(finder?tr('Подобрать букет','Find a bouquet'):tr('Фильтры','Filters'))+`<div class="p-scroll facet-body">
   ${format}${occasions}${price}${widthOptions}${heightOptions}${colors}${varieties}
   ${filterGroup('collections',tr('Подборки','Collections'),group(collections,'collections'))}
   <small class="facet-hint">${tr('Внутри раздела можно выбрать несколько вариантов. Разные разделы учитываются вместе.','Select one or more options in each group. All groups are applied together.')}</small></div>
   <div id="rangeError" role="alert"></div>`+
   foot(`<button class="clear" data-go="clear-filter">${tr('Сбросить','Reset')}</button><button class="primary" data-go="apply" id="apply" aria-live="polite"></button>`)
}
function findFlower(){
 const q=norm(get('species').value)
 const toggle=get('more-species'),expanded=toggle.getAttribute('aria-expanded')==='true'
 let n=0,more=0
 for(const el of panel.querySelectorAll('[data-group="flowers"]')){
   const row=flowers.find(([id])=>id===+el.dataset.k)
   const folded=!q&&n>=12&&!draft.flowers.includes(row[0])
   if(folded)more++
   el.hidden=folded&&!expanded||!norm([row[1],row[3]].join(' ')).includes(q)
   if(!el.hidden)n++
 }
 toggle.hidden=!more
 toggle.textContent=expanded?tr('Свернуть список','Show fewer'):tr('Показать ещё ','More flowers · ')+more
 get('species-empty').hidden=!!n
}
function syncFilters(){
 const invalid=['min','max'].some(k=>!get(k).validity.valid)||!!(draft.min&&draft.max&&+draft.min>+draft.max)
 const {n,totals}=optionCounts(draft,current==='finder'?'':query,finderCat)
 const valid=!invalid&&!!n
 get('rangeError').textContent=invalid?tr('Проверьте границы цены','Check your price range'):!n?tr('Нет совпадений. Снимите одно из условий или сбросьте фильтры.','No matches. Remove an option or reset the filters.'):''
 get('apply').disabled=!valid
 get('apply').textContent=valid?tr('Показать ','Show ')+items(n):tr('Нет совпадений','No matches')
 prices.buttons(get('price-options'),'range',draft)
 for(const el of panel.querySelectorAll('[data-group],[data-format]')){
   const key=el.dataset.group||'format',id=Number(el.dataset.k??el.dataset.format)
   const count=totals[key].get(id)||0
   const chosen=key==='format'?id===finderCat:draft[key].includes(id)
   el.disabled=!invalid&&!chosen&&!count&&!(key==='format'&&!id)
   el.setAttribute('aria-pressed',String(chosen))
   el.querySelector('small').textContent=invalid?'—':count
 }
 get('chosen-format').textContent=translate(categories.find(([k])=>k===finderCat)?.[1]||'')
 for(const key of facetKeys){
   const names=draft[key].map(id=>key==='colors'?colorLabel(id):descriptions.get(id))
   get('chosen-'+key).textContent=names.slice(0,2).join(', ')+(names.length>2?' +'+(names.length-2):'')
 }
 get('chosen-price').textContent=prices.summary(draft,true)
}

const payMethods={
  webpay:'Картой онлайн через WEBPAY',
  erip:'ЕРИП «Расчёт»',
  cash:'Наличными при получении',
  terminal:'Картой при получении',
  halva:'Картой «Халва»',
  transfer:'Безналичный расчёт'
}
const payLogos='<img class="pay-logos" loading="lazy" fetchpriority="low" src="assets/payments.png" width="1050" height="63" alt="WEBPAY, Mastercard, Mastercard SecureCode, Visa, Verified by Visa, БЕЛКАРТ, БЕЛКАРТ ИнтернетПароль">'
const storePhone=()=>shopDesign?.phone??'+375 29 165-00-55'
const offerLink='<a class="privacy-link" href="./offer.html" target="_blank" rel="noopener">Проект публичной оферты</a>'
let sellerInfo=`<div class="seller"><strong>ООО «Цикас» · УНП 190237218</strong>
  <span>Минск, ул. Чкалова, 9, корп. 2</span>
  <span>Торговый реестр № 414207 от 03.05.2018</span>
  <a href="mailto:1flowerby@gmail.com">1flowerby@gmail.com</a>${offerLink}</div>`
function about(key){
  if(key==='menu')return head('1flower.by')+`<div class="p-scroll pad">${linkRow('catalog','layout-grid','Каталог цветов')+linkRow('delivery','truck','Доставка и оплата')+linkRow('shops','store','Магазины в Минске')+linkRow('service',freePostcards?'gift':'camera',freePostcards?'Открытка и фото':'Фото перед отправкой')}<p>${esc(shopDesign?.hours??'Ежедневно с 9:00 до 21:00')}</p>${shopContact(storePhone())}<p class="hint">Тестовые заказы без оплаты и доставки.</p><a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener">Политика обработки персональных данных</a>${sellerInfo}</div>`
  if(key==='shops')return head('Магазины в Минске')+`<div class="p-scroll pad">
    ${branchCards()}${sellerInfo}</div>`
  if(key==='delivery')return head('Доставка и оплата')+`<div class="p-scroll pad info">
    <h3>Курьером по Минску</h3><small>Предварительный расчёт. Точную стоимость подтвердит флорист.</small><p>От 150 BYN доставим бесплатно. Для заказов на меньшую сумму доставка стоит 15 BYN.</p>
    <p>Если адрес неизвестен, до оплаты уточните у флориста возможность и стоимость доставки по телефону получателя.</p>
    <p>${tr('Оставить заявку можно круглосуточно. Назовите флористу номер букета, адрес и желаемое время. Подтвердите наличие и стоимость до оплаты.','Requests are accepted 24 hours a day. Give the florist the bouquet number, address and preferred time. Confirm availability and cost before paying.')}</p>
    <h3>${tr('Вручение в праздники','Holiday delivery')}</h3>
    <p>${tr('14 февраля, 7 и 8 марта, 30 и 31 декабря доставляем в течение дня до 22:00 по Минску. Укажите телефон получателя. Обязательно позвоним перед вручением, сохраним имя отправителя и подарок в тайне. Точное время не назначается.','On 14 February, 7–8 March and 30–31 December we deliver by 10 pm Minsk time without an exact time slot. Provide the recipient’s phone number. We call first and keep the gift and sender a surprise.')}</p>
    <h3>Самовывоз</h3><p>${shops.length?tr('Бесплатно. Выберите удобный адрес при оформлении.','Free. Choose a store at checkout.'):tr('Временно недоступен.','Temporarily unavailable.')}</p>
    ${linkRow('shops','map-pin','Адреса и телефоны')}
    <h3>Способы оплаты</h3><div class="notice">Тестовый заказ нельзя оплатить. Не переводите по нему деньги.</div>
    <p>При получении можно проверить выбор наличных или терминала. В форме также доступны «Халва» и безналичный расчёт.</p>
    ${payLogos}
    <p>Для онлайн-оплаты через WEBPAY предусмотрены карты Visa, Mastercard и БЕЛКАРТ. Банк может запросить подтверждение через Verified by Visa, Mastercard SecureCode или БЕЛКАРТ ИнтернетПароль.</p>
    <p>В ЕРИП магазин ищут по коду услуги 4665391. Для оплаты нужен номер подтверждённого заказа.</p>
    <p><a class="privacy-link" href="./offer.html#payment" target="_blank" rel="noopener">Порядок оплаты, отмены и возврата</a></p>
    ${shopContact(storePhone())}</div>`
  return head('К вашему букету')+`<div class="p-scroll pad info">${freePostcards?'<h3>Бесплатная открытка</h3><p>При оформлении добавьте текст поздравления. Флорист подпишет открытку и вложит её в букет.</p>':''}<h3>Фото перед отправкой</h3><p>${tr('Перед отправкой пришлём фото готового букета. Скажите флористу, в какой мессенджер его отправить.','We send a photo before dispatch. Tell the florist which messenger to use.')}</p></div>`
}
const minsk=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Minsk'}))
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function slots(date,now,pick=false){
  if(!pick&&['02-14','03-07','03-08','12-30','12-31'].includes(date.slice(5)))return ['По согласованию']
  return [9,12,15,18].filter(h=>date!==iso(now)||h>now.getHours()).map(h=>h+':00 – '+(h+3)+':00')
}
let freePostcards=true
function configurePostcards(enabled){
  freePostcards=enabled!==false
  const benefit=$('[data-free-postcards]')
  if(benefit)benefit.hidden=!freePostcards||!!(shopDesign&&!shopDesign.benefit3&&!shopDesign.note3)
  if(!freePostcards){delete order.postcard;delete order.card}
}
const postcardNotice=()=>tr('Бесплатные открытки сейчас недоступны. Можно продолжить без открытки.','Free cards are currently unavailable. You can continue without a card.')
function disablePostcards(){
  configurePostcards(false)
  panel.querySelector('.postcard-open')?.remove()
  panel.querySelector('[name=card]')?.closest('label')?.remove()
  const warn=get('order-error')
  if(warn){warn.textContent=postcardNotice();warn.hidden=false}
}
async function loadPostcards(){
  const response=await fetch(shopAPI+'/api/postcards',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error()
  return response.json()
}
// The shop may have changed the setting since this tab was opened.
async function refreshPostcards(form){
  try{
    const {enabled}=await loadPostcards()
    if(typeof enabled!=='boolean'||enabled===freePostcards||!form?.isConnected||submitting)return
    if(!enabled&&(order.postcard||order.card))return disablePostcards()
    configurePostcards(enabled)
    draw(true)
  }catch{} // Keep the catalog setting. The server verifies it when accepting orders.
}
const postcardURL=photo=>shopAPI+'/api/postcard-image/'+photo
function postcardButton(){
  const card=order.postcard
  return `<button type="button" class="postcard-open" aria-haspopup="dialog" data-go="postcards">
    ${card?`<img src="${esc(postcardURL(card.photo))}" alt=""><span>${esc(card.name)}<small>${tr('Изменить дизайн','Change design')}</small></span>`:icon('mail')+tr('Выбрать дизайн открытки','Choose a postcard design')}
    ${icon('chevron-right')}</button>`
}
async function choosePostcard(button,previewSelected=false){
  if(submitting||!freePostcards)return
  const picker=document.createElement('dialog')
  picker.className='postcard-picker'
  picker.setAttribute('aria-labelledby','postcard-title')
  picker.innerHTML=`<header><h2 id="postcard-title">${tr('Дизайн открытки','Postcard design')}</h2>
    <button class="postcard-scale" hidden>${icon('zoom-in')}${icon('minus')}</button>
    <button class="postcard-close" aria-label="${tr('Закрыть','Close')}">${icon('x')}</button></header>
    <div role="status">${tr('Загружаем открытки…','Loading postcards…')}</div>
    <button class="postcard-reset">${tr('Без выбора дизайна','No design preference')}</button>`
  document.body.append(picker)
  const status=picker.querySelector('[role=status]')
  const title=picker.querySelector('h2'),listTitle=title.textContent
  const reset=picker.querySelector('.postcard-reset'),scale=picker.querySelector('.postcard-scale')
  let returnToGrid
  const dismiss=()=>returnToGrid&&!previewSelected?returnToGrid():picker.close()
  picker.querySelector('.postcard-close').onclick=dismiss
  picker.oncancel=e=>{e.preventDefault();dismiss()}
  picker.onclose=()=>picker.remove()
  picker.onclick=e=>{
    if(e.target!==picker)return
    const box=picker.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismiss()
  }
  const select=card=>{
    picker.close()
    if(!button.isConnected)return
    if(get('order-error')?.dataset.postcard)get('order-error').hidden=true
    order.postcard=card
    button.outerHTML=postcardButton()
    panel.querySelector('.postcard-open').focus({preventScroll:true})
  }
  reset.onclick=()=>select(undefined)
  function preview(index,postcards,tiles){
    const scroll=status.scrollTop,count=postcards.length
    status.hidden=reset.hidden=true
    picker.classList.add('viewing')
    picker.insertAdjacentHTML('beforeend',`
      <div class="postcard-art"><img draggable="false" alt=""></div>
      ${count>1?`<div class="postcard-nav">
        <button class="postcard-prev" aria-label="${tr('Предыдущая открытка','Previous card')}">${icon('chevron-left')}</button>
        <output aria-live="polite" aria-atomic="true"></output>
        <button class="postcard-next" aria-label="${tr('Следующая открытка','Next card')}">${icon('chevron-right')}</button>
      </div>`:''}
      <div class="postcard-actions">
        <button class="outlined">${tr('Все дизайны','All designs')}</button>
        <button class="primary"></button>
      </div>`)
    const art=picker.querySelector('.postcard-art'),image=art.querySelector('img')
    const actions=picker.querySelector('.postcard-actions')
    const nav=picker.querySelector('.postcard-nav'),confirm=actions.querySelector('.primary')
    image.onload=()=>{art.style.aspectRatio=image.naturalWidth+' / '+image.naturalHeight}
    returnToGrid=()=>{
      returnToGrid=null
      previewSelected=false
      picker.onkeydown=null
      art.remove()
      nav?.remove()
      actions.remove()
      picker.classList.remove('viewing')
      title.textContent=listTitle
      scale.hidden=true
      scale.onclick=null
      status.hidden=reset.hidden=false
      status.scrollTop=scroll
      tiles[index].focus({preventScroll:true})
      tiles[index].scrollIntoView({block:'nearest'})
    }
    function zoom(large,e){
      // Keep the tapped point under the finger. The header control zooms around the centre.
      const box=art.getBoundingClientRect()
      art.classList.toggle('magnified',large)
      art.scrollLeft=large?(e?e.clientX-box.left:box.width/2):0
      art.scrollTop=large?(e?e.clientY-box.top:box.height/2):0
      art.tabIndex=large?0:-1
      scale.setAttribute('aria-pressed',String(large))
      scale.setAttribute('aria-label',large?tr('Уменьшить','Zoom out'):tr('Увеличить','Zoom in'))
    }
    const enlarged=()=>art.classList.contains('magnified')
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    const position=step=>(index+step+count)%count
    function show(step){
      index=position(step)
      const card=postcards[index]
      title.textContent=card.name
      image.alt=card.name
      image.src=postcardURL(card.photo)
      confirm.textContent=order.postcard?.photo===card.photo?tr('Готово','Done'):tr('Выбрать открытку','Choose this card')
      zoom(false)
      if(!nav)return
      nav.querySelector('output').textContent=(index+1)+tr(' из ',' of ')+count
      for(const delta of [-1,1])tiles[position(delta)].querySelector('img').loading='eager'
      if(step&&!reduced.matches){
        image.getAnimations().forEach(a=>a.cancel())
        image.animate([{transform:'translateX('+step*12+'%)',opacity:.45},{transform:'none',opacity:1}],{duration:180,easing:'ease-out'})
      }
    }
    scale.hidden=false
    show(0)
    scale.onclick=()=>zoom(!enlarged())
    if(nav){
      nav.querySelector('.postcard-prev').onclick=()=>show(-1)
      nav.querySelector('.postcard-next').onclick=()=>show(1)
      picker.onkeydown=e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault()
        show(e.key==='ArrowRight'?1:-1)
      }
      // A zoomed card pans normally. A new outward swipe at either edge can turn the page.
      let touch
      art.addEventListener('touchstart',e=>{
        touch=null
        if(e.touches.length!==1)return
        const {clientX:x,clientY:y}=e.touches[0]
        touch={x,y,index,left:art.scrollLeft<=1,right:art.scrollLeft+art.clientWidth>=art.scrollWidth-1}
      },{passive:true})
      art.addEventListener('touchcancel',()=>{touch=null})
      art.addEventListener('touchend',e=>{
        const start=touch
        touch=null
        if(!start||start.index!==index||e.touches.length)return
        const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y
        if(Math.abs(dx)<40||Math.abs(dx)<Math.abs(dy)*1.3)return
        if(enlarged()&&!(dx>0?start.left:start.right))return
        if(e.cancelable)e.preventDefault()
        show(dx>0?-1:1)
      },{passive:false})
    }
    // Touch uses native scrolling. On desktop the enlarged design can also be dragged.
    let moved=false
    image.onpointerdown=start=>{
      moved=false
      if(!enlarged()||start.pointerType!=='mouse'||start.button!==0)return
      const x=art.scrollLeft,y=art.scrollTop
      image.setPointerCapture(start.pointerId)
      image.onpointermove=e=>{
        const dx=e.clientX-start.clientX,dy=e.clientY-start.clientY
        if(!moved&&Math.hypot(dx,dy)<4)return
        moved=true
        art.scrollTo(x-dx,y-dy)
      }
      image.onlostpointercapture=()=>{image.onpointermove=null}
    }
    image.onclick=e=>{if(!moved)zoom(!enlarged(),e)}
    actions.querySelector('.outlined').onclick=returnToGrid
    confirm.onclick=()=>select(postcards[index])
    scale.focus({preventScroll:true})
  }
  picker.showModal()
  try{
    const {postcards,enabled}=await loadPostcards()
    if(!picker.open||!button.isConnected)return
    if(enabled===false){
      picker.close()
      disablePostcards()
      return
    }
    if(!postcards.length){
      status.textContent=tr('Сейчас нет доступных дизайнов. Можно оставить текст для флориста.','No designs available. You can still leave a message for the florist.')
      return
    }
    status.innerHTML=`<div class="postcard-grid">${postcards.map(card=>`<button aria-pressed="${order.postcard?.photo===card.photo}" aria-label="${tr('Рассмотреть','Preview')} ${esc(card.name)}">
      <img loading="lazy" src="${esc(postcardURL(card.photo))}" alt=""><span>${esc(card.name)}${icon('zoom-in')}</span></button>`).join('')}</div>`
    const tiles=status.querySelectorAll('button')
    tiles.forEach((el,i)=>el.onclick=()=>preview(i,postcards,tiles))
    if(previewSelected){
      const index=postcards.findIndex(card=>card.photo===order.postcard?.photo)
      if(index>=0)preview(index,postcards,tiles)
      else previewSelected=false
    }
  }catch{
    status.textContent=tr('Не удалось загрузить открытки. Попробуйте позже.','Could not load postcards. Please try again later.')
  }
}
function checkout(){
  const now=minsk(), first=new Date(now)
  if(now.getHours()>=18)first.setDate(now.getDate()+1)
  if(!order.date||order.date<iso(first))order.date=iso(first)
  order.method??=english?'surprise':'courier'
  order.ask??=english
  if(english)order.payment??='webpay'
  const pick=order.method==='pickup',other=order.method==='surprise'
  const times=slots(order.date,now,pick)
  if(!times.includes(order.time))order.time=times[0]
  const check=(name,label)=>`<label class="check"><input type="checkbox" name="${name}" ${order[name]?'checked':''}>${label}</label>`
  const field=(k,label,ph='',type='text')=>`<label>${label}<input required type="${type}" name="${k}" enterkeyhint="next" placeholder="${ph}" value="${esc(order[k])}" maxlength="${type==='tel'?24:100}" minlength="2" autocomplete="off"></label>`
  const select=(k,label,options)=>`<label>${label}<select name="${k}">${options.map(v=>`<option value="${esc(v)}" ${order[k]===v?'selected':''}>${v}</option>`).join('')}</select></label>`
  const cost=deliveryCost()
  const blocked=i=>entries().some(([p])=>p.stock?.[i]==='pause')
  const shopOptions=shops.map(({address:s},i)=>`<option value="${esc(s)}" ${blocked(i)?'disabled':''} ${!blocked(i)&&s===order.shop?'selected':''}>${esc(translate(s))}${blocked(i)?tr(' · нет в наличии',' · unavailable'):''}</option>`).join('')
  const defaultShop=shops.find((s,i)=>s.address===order.shop&&!blocked(i))||shops.find((_,i)=>!blocked(i))
  const noPickup=pick&&!defaultShop
  return head('Оформление')+`<form id="form" class="p-scroll pad" autocomplete="off" method="dialog">
    <div class="notice"><b>${tr('Тест без оплаты и доставки.','Test only. No charges or delivery.')}</b> Введите вымышленные данные. Сервер получит состав и параметры заказа, администратор — уведомление в Telegram. Контакты и адрес останутся в браузере. <a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener">О персональных данных</a><button type="button" class="morelink" data-go="sample">Заполнить пример</button></div>
    <h3>Как получить цветы</h3>
    <div class="switch row recipient-mode" role="group" aria-label="Как получить цветы"><button type="button" data-method="courier" aria-pressed="${!pick&&!other}">Мне</button><button type="button" data-method="surprise" aria-pressed="${other}">Другому человеку</button><button type="button" data-method="pickup" ${shops.length?"":"disabled"} aria-pressed="${pick}">Самовывоз</button></div>
    ${other?'<small>Для теста придумайте имя и телефон получателя.</small>':''}
    ${pick?`<label>Магазин в Минске<select name="shop" required>${shopOptions}</select></label><div id="pickup-map">${defaultShop?pickupInfo(defaultShop):tr('Нет общего пункта выдачи. Выберите курьера.','No shared pickup location. Choose delivery.')}</div>`:(other?check('ask','Уточнить адрес у получателя'):'')+(other&&order.ask?'':field('address','Адрес в Минске','Улица, дом, квартира'))}
    ${other&&order.ask?`<p class="hint">${tr('До оплаты позвоните флористу. Согласуйте, что сказать получателю, и уточните стоимость после подтверждения адреса.','Call before payment to discuss what to tell the recipient and confirm the fee after checking the address.')} ${shopContact(storePhone())}</p>`:''}
    <div class="when">
      <label>Дата<input type="date" name="date" required min="${iso(first)}" value="${esc(order.date)}"></label>
      ${select('time','Время',times)}
    </div>
    <small>${times[0]==='По согласованию'?tr('Вручение до 22:00 по Минску без точного времени. Обязательно позвоним получателю, не раскрывая отправителя и подарок.','Holiday delivery by 10 pm Minsk time without an exact time slot. We call the recipient first and keep the gift and sender a surprise.'):pick?tr('Самовывоз в часы работы салона, с 9:00 до 21:00.','Store pickup is available from 9 am to 9 pm.'):tr('Время минское. Интервал подтвердит флорист.','Minsk time. The florist will confirm your time slot.')}</small>
    <h3>Контакты</h3>
    ${field('name','Ваше имя','Имя')+field('phone','Ваш телефон','+375 00 000-00-00','tel')}
    ${other?field('recipient','Имя получателя')+field('recipientPhone','Телефон получателя','+375 00 000-00-00','tel'):''}
    <h3>К букету</h3>
    ${freePostcards?`${postcardButton()}
    <label>Текст бесплатной открытки<textarea rows="2" name="card" maxlength="250" placeholder="По желанию">${esc(order.card)}</textarea></label>`:''}
    ${pick?check('photo',tr('Прислать фото перед самовывозом','Send a photo before pickup')):`<p class="hint">${tr('Перед отправкой флорист пришлёт фото готового букета. Согласуйте мессенджер с флористом.','The florist will send a photo before dispatch. Agree on a messenger with your florist.')}</p>`}
    <label>Комментарий к заказу<textarea rows="2" name="message" maxlength="300" placeholder="Пожелания флористу">${esc(order.message)}</textarea></label>
    <h3>Оплата</h3>
    <label>Способ оплаты<select name="payment">${Object.entries(payMethods).map(([id,name])=>`<option value="${id}" ${order.payment===id?'selected':''}>${name}</option>`).join('')}</select></label>
    ${payLogos}<p class="hint">Тестовый заказ. Деньги не списываются, реквизиты карты не нужны.</p>
    ${offerLink}
    <div class="summary"><span>${items(qty())}</span>${money(total())}</div><div class="summary"><span>${pick?'Самовывоз':'Доставка'}</span>${cost?money(cost):'Бесплатно'}</div>
    </form>`+foot(`<div class="summary"><span>Итого</span><strong>${money(total()+cost)}</strong></div>
      <label class="check privacy-check">
        <input type="checkbox" required form="form" name="privacy" autocomplete="off" aria-describedby="privacy-error" ${order.privacy?'checked':''}>
        <span>Согласен на передачу тестового заказа согласно <a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener noreferrer">политике магазина</a></span>
      </label>
      <p class="privacy-error" id="privacy-error" role="alert" hidden>Для оформления заказа отметьте согласие.</p>
      <p class="privacy-error" id="order-error" role="alert" hidden></p><button type="submit" form="form" class="primary wide" ${noPickup?'disabled':''}>Оформить тестовый заказ</button>`)
}
function renderPanel(){
  const [key,id]=current.split('-'),p=byId.get(+id)
  switch(key){
    case 'product':return product(p)
    case 'zoom':return `<div class="zoom"><h2 class="sr" id="dialogTitle">${esc(p.name)}</h2>${round('back','x','Закрыть фото')}${galleryView(p,true)}</div>`
    case 'favorites':return head('Избранное')+(favorites.length?`<div class="p-scroll pad"><div class="grid" role="list">${favorites.map(id=>byId.get(id)).map(card).join('')}</div></div>`+foot(next('catalog','Вернуться в каталог')):empty('heart','Здесь будут ваши цветы','Нажмите на сердечко, чтобы отложить понравившиеся букеты.','Выбрать цветы','catalog'))
    case 'cart':return bag()
    case 'checkout':return checkout()
    case 'done':return head('Готово')+empty('circle-check','Тестовый заказ оформлен',`<strong>№T${lastOrder.id}</strong><br>${lastOrder.count} · ${money(lastOrder.sum)}<br>${lastOrder.recipient}<br>${lastOrder.payment}<br>Заказ сохранён на тестовом сервере. Оплаты и доставки нет.`,'Вернуться в магазин','home')
    case 'sort':return head('Сортировка')+`<div class="p-scroll pad">${sorts.map((s,i)=>`<button class="linkrow" data-sort="${i}" aria-pressed="${i===sort}"><span>${s}</span>${sort===i?icon('check'):''}</button>`).join('')}</div>`
    case 'finder':case 'filter':return filtersPanel()
    case 'search':return searchPanel()
    default:return about(key)
  }
}
// The visual viewport shrinks independently of dvh on mobile Safari.
function fitKeyboard(){
  const view=window.visualViewport
  if(!view||!panel.open)return
  const editing=panel.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select')
  const reduced=editing&&view.scale===1&&innerHeight-view.height>100
  panel.classList.toggle('typing',reduced)
  if(!reduced)return
  panel.style.setProperty('--visible-height',view.height+'px')
  panel.style.setProperty('--visible-top',view.offsetTop+'px')
  const field=document.activeElement,box=field.getBoundingClientRect()
  if(box.bottom>view.offsetTop+view.height||box.top<view.offsetTop)
    field.scrollIntoView({block:'center',behavior:'instant'})
}
window.visualViewport?.addEventListener('resize',fitKeyboard)
window.visualViewport?.addEventListener('scroll',fitKeyboard)
panel.addEventListener('focusin',()=>requestAnimationFrame(fitKeyboard))
panel.addEventListener('focusout',()=>requestAnimationFrame(fitKeyboard))
// Keep the product mounted so the return animation follows the same crop and scroll position.
function photoTransition(){
  const product=panel.querySelector('.product')
  const gallery=product?.querySelector('.full-photo')
  if(!gallery)return false
  let zoom=panel.querySelector('.zoom')
  const opening=current==='zoom-'+gallery.dataset.gallery
  if(!opening&&(!zoom||current!=='product-'+gallery.dataset.gallery))return false
  // Forward may restore a viewer that was still settling a horizontal turn.
  if(opening&&zoom&&!zoom.getAnimations().some(a=>a.id==='photo-zoom'))return true
  if(opening&&!zoom){
    // Enter or history navigation can interrupt a turn without pointerdown.
    // Stop the strip on the same logical photo the viewer is about to open.
    const strip=gallery.querySelector('.photo-strip')
    if(strip)photoStrips.get(strip)?.select((photoIndex.get(+gallery.dataset.gallery)||0)+2)
    panel.insertAdjacentHTML('afterbegin',renderPanel())
    zoom=panel.firstElementChild
    zoom.querySelector('h2').remove()
    zoom.classList.add('zoom-panel')
    bindViewer(zoom)
    product.inert=true
    zoom.querySelector('button').focus({preventScroll:true})
  }
  const viewer=viewers.get(zoom)
  if(!opening&&viewer?.close())return true
  const active=gallery.querySelector('.enlarge[aria-current=true]')
  const finish=()=>{
    for(const animation of zoom.getAnimations({subtree:true})){
      if(animation.id==='photo-zoom')animation.cancel()
    }
    if(!zoom.isConnected)return
    if(opening){viewer?.pump();return}
    zoom.remove()
    product.inert=false
    active.focus({preventScroll:true})
  }
  const running=zoom.getAnimations({subtree:true}).filter(animation=>animation.id==='photo-zoom')
  if(running.length){
    for(const animation of running)animation.reverse()
    running.find(animation=>animation.effect.target===zoom).onfinish=finish
    return true
  }
  const source=active.querySelector('img'),image=zoom.querySelector('.slide-image')
  if(!source.naturalWidth||matchMedia('(prefers-reduced-motion: reduce)').matches){
    finish()
    return true
  }
  // A downward dismissal starts where the finger released the image.
  const drag=parseFloat(image.style.translate.split(' ')[1])||0
  if(drag)image.style.translate=''
  const box=source.getBoundingClientRect(),screen=zoom.getBoundingClientRect()
  const fit=getComputedStyle(source).objectFit==='cover'?Math.max:Math.min
  const ratio=source.naturalWidth/source.naturalHeight
  const height=Math.min(screen.width/ratio,screen.height)
  const scale=fit(box.width/ratio,box.height)/height
  const dx=box.left+box.width/2-screen.width/2,dy=box.top+box.height/2-screen.height/2
  // Scale uniformly and uncover the cropped edges as the photo reaches the centre.
  const x=Math.max(0,(screen.width-box.width/scale)/2)
  const y=Math.max(0,(screen.height-box.height/scale)/2)
  // Keep the centre and scale on the same easing curve, including on reversal.
  const corners=getComputedStyle(source),bounds=panel.getBoundingClientRect()
  const radii=['TopLeft','TopRight','BottomRight','BottomLeft'].map(side=>{
    const edge=side.endsWith('Left')?'left':'right'
    const atTop=side.startsWith('Top')&&Math.abs(box.top-bounds.top)<1&&Math.abs(box[edge]-bounds[edge])<1
    const radius='border'+side+'Radius'
    return Math.max(parseFloat(corners[radius]),atTop?parseFloat(getComputedStyle(panel)[radius]):0)/scale+'px'
  }).join(' ')
  const options={id:'photo-zoom',duration:400,easing:'cubic-bezier(.4,0,.2,1)',direction:opening?'normal':'reverse',fill:'both'}
  const background=zoom.animate([{backgroundColor:'transparent'},{backgroundColor:getComputedStyle(zoom).backgroundColor}],options)
  image.animate([
    {transform:`translate(${dx}px,${dy}px) scale(${scale})`,clipPath:`inset(${y}px ${x}px round ${radii})`},
    {transform:'translate(0,'+drag+'px) scale(1)',clipPath:'inset(0px 0px round 0px)'}
  ],options)
  for(const control of zoom.querySelectorAll(':scope > button,.slide-controls,.zoom-hint'))
    control.animate([{opacity:0},{offset:.65,opacity:0},{opacity:1}],options)
  background.onfinish=finish
  return true
}
// A direct link has no preceding grid interaction. Keep the slide, but
// shorten its travel time only on the first mobile product render.
let openingLink=false
function draw(keep=false){
  const scroll=keep?$('.p-scroll')?.scrollTop||0:0
  const expanded=keep?[...panel.querySelectorAll('.product-text details')].map(el=>el.open):[]
  const detailsScroll=keep?$('.product-text')?.scrollTop||0:0
  panel.className='panel '+current.split('-')[0]+'-panel'
  document.querySelector('.postcard-picker[open]')?.close()
  const isProduct=current.startsWith('product-')
  const source=isProduct&&document.querySelector(`[data-go="${current}"] img`)
  panel.innerHTML=renderPanel()
  if(current.startsWith('zoom-'))bindViewer(panel.querySelector('.zoom'))
  if(isProduct)prepareDetailPhotos(source?.complete&&source.naturalWidth?source.currentSrc:'')
  if(!keep)panel.scrollTop=0
  if(!panel.open){
    panel.showModal()
    if(isProduct&&mobileSheet())moveSheet(panel.offsetHeight,0,openingLink?110:340,'cubic-bezier(.22,.75,.22,1)')
    else moveSheet(12,0,200,'ease-out',null,true)
  }
  panel.querySelectorAll('.product-text details').forEach((el,i)=>{if(expanded[i])el.open=true})
  bindRelated()
  watchDetails()
  const photo=panel.querySelector('.full-photo')
  if(photo){
    bindPhotoStrip(photo)
    const scroller=photo.closest('.p-scroll'),bar=panel.querySelector('.over')
    const shade=()=>bar.classList.toggle('solid',scroller.scrollTop>photo.offsetHeight-bar.offsetHeight)
    scroller.addEventListener('scroll',shade,{passive:true})
    requestAnimationFrame(shade)
  }
  if(current==='search'){searchResults();get('find').focus({preventScroll:true})}
  else if(['filter','finder'].includes(current)){syncFilters();findFlower()}
  if($('.p-scroll'))$('.p-scroll').scrollTop=scroll
  if(detailsScroll&&$('.product-text'))$('.product-text').scrollTop=detailsScroll
  updateCounts()
}
let afterBack
function readURL(){
  const itemPath=location.pathname.match(/\/products\/(\d+)\/$/)
  let key=location.hash.slice(1)||(itemPath?'product-'+itemPath[1]:'')
  const isProduct=/^(product|zoom)-\d+$/.test(key)&&byId.has(+key.split('-')[1])
  if(!isProduct&&!['favorites','cart','search','filter','finder','sort','delivery','service','shops','checkout','menu','done'].includes(key))key=''
  if(key==='done'&&!lastOrder)key=''
  if(key==='checkout'&&(backupCatalog||!qty()))key='cart'
  // A shared product URL needs a catalog entry underneath it for Back and checkout.
  if(key&&!history.state?.depth){
    history.replaceState(null,'',selectionURL())
    history.pushState(panelState(1),'',panelURL(key))
  }
  // Forward can interrupt Back while the same product is still on screen.
  // Resume from the rendered position and opacity without rebuilding the gallery.
  if(key===current&&key.startsWith('product-')&&panel.inert&&sheetMotion){
    afterBack=null
    moveSheet(sheetOffset(),0,200,'ease-out',null,!mobileSheet())
    return
  }
  // Keep the dialog mounted until its last frame, including on browser Back.
  if(panel.open&&mobileSheet()&&(panel.style.transform||(!key&&current.startsWith('product-')))){
    // Give the catalog behind a direct product link the closing animation
    // to start painting, without loading it on the way in.
    if(!key&&$('.hero .banner[data-src]')){
      restoreBanner()
      lazyGrid(0,true)
    }
    const from=sheetOffset()
    moveSheet(from,Math.max(from,panel.offsetHeight+8),280,'cubic-bezier(.32,0,.65,1)',()=>applyPanel(key))
    return
  }
  if(panel.open&&!key){
    const from=sheetOffset()
    moveSheet(from,from+12,160,'ease-in',()=>applyPanel(key),true)
    return
  }
  stopSheet()
  applyPanel(key)
}
function restoreBanner(){
 const banner=$('.hero .banner')
 if(!banner?.dataset.src)return
 if(banner.dataset.srcset)banner.srcset=banner.dataset.srcset
 banner.src=banner.dataset.src
 delete banner.dataset.src;delete banner.dataset.srcset
}
function applyPanel(key){
  if(key==='filter'){draft=structuredClone(filters);finderCat=category}
  if(key==='finder'){draft=blank();finderCat=0}
  if(key==='search'&&!current)searchTerm=query
  if(!key){
    const wasOpen=panel.open
    restoreBanner()
    document.querySelector('.postcard-picker[open]')?.close()
    if(panel.open){detailImages?.disconnect();relatedObserver?.disconnect();panel.close();panel.replaceChildren()}
    if(focusOrigin?.isConnected)focusOrigin.focus({preventScroll:true})
    focusOrigin=null
    if(current)order={}
    current=''
    if($('#products img[data-src]'))lazyGrid()
    pageState()
    if(afterBack){const fn=afterBack;afterBack=null;requestAnimationFrame(fn)}
    if(!wasOpen&&location.hash==='#catalog')goCatalog()
    if(location.hash==='#instagram'&&get('branches').childElementCount){
      get('instagram')?.scrollIntoView({block:'start'})
      history.replaceState(null,'',hrefForCategory(category))
    }
    return
  }
  if(!current)focusOrigin=document.activeElement
  current=key
  if(current.startsWith('product-')){
    const p=byId.get(+current.slice(8))
    visit();remember(p)
  }
  pageState()
  get('toast').classList.remove('visible')
  if(!photoTransition())draw()
  if(current==='checkout')refreshPostcards(get('form'))
}
function openPanel(key){
  if(key===current)return
  // A transformed dialog would contain the fixed viewer until the sheet settles.
  if(key.startsWith('zoom-')&&sheetMotion&&!panel.inert){
    sheetMotion.addEventListener('finish',()=>{
      if(current==='product-'+key.slice(5)&&!sheetMotion)openPanel(key)
    },{once:true})
    return
  }
  if(key.startsWith('zoom-')&&current==='product-'+key.slice(5)){
    const active=panel.querySelector('.full-photo [aria-current=true]')
    const img=active?.querySelector('.slide-image')
    // A cold tap can land on the square cover before its original arrives.
    // Keep that cover visible until we can measure the actual zoom crop.
    const pending=img?.classList.contains('photo-pending')||img?.dataset.upgrading
    if(pending||img?.getAnimations().some(a=>a.id==='photo-cover')){
      if(active.hasAttribute('aria-busy'))return
      active.setAttribute('aria-busy','true')
      const retry=()=>{
        active.removeAttribute('aria-busy')
        if(!panel.inert&&active.isConnected&&active.matches('[aria-current=true]')&&current==='product-'+key.slice(5))openPanel(key)
      }
      if(pending)img.addEventListener('photo-ready',()=>requestAnimationFrame(retry),{once:true})
      else Promise.allSettled(img.getAnimations().map(a=>a.finished)).then(retry)
      return
    }
  }
  history.pushState(panelState((history.state?.depth||0)+1),'',panelURL(key))
  readURL()
}
function closeAll(cb){
  if(!current){cb?.();return}
  afterBack=cb
  if(history.state?.depth)history.go(-history.state.depth)
  else{history.replaceState(null,'',hrefForCategory(category));readURL()}
}
function back(){
  if(history.state?.depth)history.back()
  else closeAll()
}
function applyList(){
  render()
  closeAll(goCatalog)
}
function dispatch(go,el){
  switch(go){
    case 'home':closeAll(()=>{resetList();render();window.scrollTo(0,0);get('categories').scrollLeft=0});break
    case 'catalog':closeAll(goCatalog);break
    case 'close':closeAll();break
    case 'back':back();break
    case 'reset':resetList();applyList();break
    case 'more':appendCards();break
    case 'forget':seen=[];get('seen').replaceChildren();get('seen').hidden=true;break
    case 'checkout':return beginCheckout(el)
    case 'refresh-cart':
      history.replaceState(null,'',baseURL.href+'#cart')
      location.reload();break
    case 'more-species':
      el.setAttribute('aria-expanded',String(el.getAttribute('aria-expanded')!=='true'))
      findFlower()
      if(el.getAttribute('aria-expanded')==='false')get('species').scrollIntoView({block:'center'})
      break
    case 'clear-filter':draft=blank();finderCat=0;draw();break
    case 'apply':
      if(current==='finder')resetList()
      category=finderCat;filters=draft
      if(!filters.flowers.length)filters.allFlowers=false
      applyList();break
    case 'erase':searchTerm=get('find').value='';get('find').focus();searchResults();break
    case 'results':resetList();query=searchTerm.trim();applyList();break
    case 'sample':
      Object.assign(order,english?{name:'Example Customer',phone:'+375 00 000-00-00',recipient:'Recipient',recipientPhone:'+375 00 000-00-01',address:'1 Example Street'}:{name:'Тестовый клиент',phone:'+375 00 000-00-00',recipient:'Получатель',recipientPhone:'+375 00 000-00-01',address:'Тестовая улица, д. 1'})
      draw(true);el=get('form');el.querySelector('[data-go=sample]').textContent='Пример заполнен ✓';break
    case 'share-set':{
      const url=selectionURL()
      if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>toast(tr('Ссылка скопирована','Link copied'))).catch(()=>prompt(tr('Ссылка на подборку','Selection link'),url))
      else prompt(tr('Ссылка на подборку','Selection link'),url)
      break
    }
    default:openPanel(go)
  }
}
function click(e){
  const el=e.target.closest('button,a[data-go],a[data-cat]')
  if(!el||el.disabled||(el.type==='submit'&&el.form)||e.ctrlKey||e.metaKey||e.shiftKey)return
  e.preventDefault()
  const d=el.dataset
  if('photo' in d){
    const box=el.closest('[data-gallery]')
    if(el.getAttribute('aria-current')==='true')openPanel('zoom-'+box.dataset.gallery)
    else slide(Number(d.step))
    return
  }
  if(d.slide)slide(Number(d.slide))
  else if(d.widget==='instagram')setInstagram(!instagramActive)
  else if(d.go==='postcards')choosePostcard(el,e.target.matches('img'))
  else if(d.go)dispatch(d.go,el)
  else if('family'in d){resetList();category=+d.family;applyList()}
  else if('cat'in d){category=+d.cat;metric('category',category);applyList()}
  else if(d.fav){
    const id=+d.fav
    favorites=favorites.includes(id)?favorites.filter(k=>k!==id):[id,...favorites]
    save();updateCounts(id)
    if(current==='favorites')draw(true)
  }else if(d.change)change(+d.id,+d.change)
  else if(d.add)change(+d.add,1)
  else if(d.delete)change(+d.delete,-99)
  else if(d.sort){sort=+d.sort;applyList()}
  else if(d.remove){
    if(d.remove==='search')query=''
    else if(d.remove.startsWith('color-'))filters.colors=filters.colors.filter(k=>k!==Number(d.remove.slice(6)))
    else if(d.remove==='price')filters.min=filters.max=''
    else if(d.remove==='allFlowers')filters.allFlowers=false
    else for(const k of ['flowers','events','collections','sizes','heights'])filters[k]=filters[k].filter(id=>id!==+d.remove)
    if(!filters.flowers.length)filters.allFlowers=false
    applyList()
  }else if(d.suggest){searchTerm=get('find').value=translate(d.suggest);searchResults()}
  else if(d.budget){
    const [a,b]=d.budget.split(',').map(Number),off=el.getAttribute('aria-pressed')==='true'
    filters.min=off?'':a||'';filters.max=off?'':b||''
    render()
  }else if('format' in d){
    finderCat=+d.format
    panel.querySelectorAll('[data-format]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.format===finderCat)))
    syncFilters()
  }else if(d.group){
    const a=draft[d.group],id=+d.k
    if(a.includes(id))a.splice(a.indexOf(id),1);else a.push(id)
    el.setAttribute('aria-pressed',String(a.includes(id)));syncFilters()
  }else if(d.range){
    const [lo,hi]=d.range.split(',').map(Number)
    const active=el.getAttribute('aria-pressed')==='true'
    draft.min=get('min').value=active?'':lo||''
    draft.max=get('max').value=active?'':hi||''
    syncFilters()
  }else if(d.method){order.method=d.method;draw(true)}
}
function edit(e){
  const el=e.target
  if(el.id==='all-flowers'){draft.allFlowers=el.checked;syncFilters()}
  if(el.id==='species')findFlower()
  if(el.id==='find'){searchTerm=el.value;searchResults()}
  if(el.id==='min'||el.id==='max'){draft[el.id]=el.value;syncFilters()}
  if(el.form?.id==='form'&&el.name){
    const k=el.name
    order[k]=el.type==='checkbox'?el.checked:el.value
    if(k==='privacy'){
      get('privacy-error').hidden=true
      el.removeAttribute('aria-invalid')
    }
    if(k==='shop')get('pickup-map').innerHTML=pickupInfo(shops[el.selectedIndex])
    el.setCustomValidity('')
    if(k==='ask')draw(true)
  }
}
let attempt=null,submitting=false
async function finish(e){
  e.preventDefault()
  if(backupCatalog)return
  if(!e.target.elements.privacy?.checked){e.target.reportValidity();return}
  for(const el of e.target.querySelectorAll('input[required]')){
    if(!el.value.trim()||el.type==='tel'&&!/^\+?[\d ()-]+$/.test(el.value)||el.type==='tel'&&![10,11,12,13,9].includes(el.value.replace(/\D/g,'').length)){
      el.setCustomValidity(el.type==='tel'?(english?'Enter a valid phone number':'Введите номер телефона с кодом оператора'):(english?'Fill in this field':'Заполните поле'))
      el.reportValidity();return
    }
  }
  if(submitting)return
  const form=e.target,fields=form.elements
  const method=order.method
  const snapshot={test:true,consent:true,method,lines:entries().map(([p,q])=>[p.id,q]),total:Math.round((total()+deliveryCost())*100),
    shop:shops[fields.shop?.selectedIndex]?.key,shopAddress:shops[fields.shop?.selectedIndex]?.address,date:fields.date.value,time:fields.time.value==='By arrangement'||fields.time.value==='By agreement'?'По согласованию':fields.time.value,payment:fields.payment.value,
    ask:!!fields.ask?.checked,photo:method!=='pickup'||!!fields.photo?.checked,postcard:freePostcards?order.postcard?.photo:undefined,card:freePostcards&&!!fields.card?.value.trim(),note:!!fields.message.value.trim()}
  const signature=JSON.stringify(snapshot)
  if(signature!==attempt?.signature)attempt={key:crypto.randomUUID(),signature}
  const submit=panel.querySelector('button[form=form]'),warn=get('order-error')
  submitting=true;submit.disabled=true;warn.hidden=true
  submit.textContent=english?'Sending…':'Отправляем…'
  const summary={sum:snapshot.total/100,count:items(qty()),payment:payMethods[snapshot.payment],recipient:method==='pickup'?'Самовывоз':method==='surprise'?'Сюрприз для получателя':'Доставка мне'}
  try{
    const response=await fetch(shopAPI+'/api/test-orders',{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain'},body:JSON.stringify({...snapshot,key:attempt.key}),signal:AbortSignal.timeout(15000)})
    if(response.status===412&&(await response.json().catch(()=>({}))).code==='postcards_disabled')throw Error('postcards_disabled')
    if(!response.ok)throw Error(String(response.status))
    const result=await response.json()
    if(!Number.isSafeInteger(result.id)||result.total!==snapshot.total)throw Error()
    lastOrder={...summary,id:result.id}
    attempt=null
    if(!form.isConnected||JSON.stringify(entries().map(([p,q])=>[p.id,q]))!==JSON.stringify(snapshot.lines)){
      toast((english?'Test order saved · ':'Тестовый заказ сохранён · ')+'№T'+result.id);return
    }
    if(cartNotice)get('availability-note').hidden=true
    cartNotice='';cart={};order={};save();render(false)
    closeAll(()=>openPanel('done'))
  }catch(err){
    if(err.message==='postcards_disabled'&&form.isConnected)return disablePostcards()
    if(err.message==='412'&&form.isConnected){
      delete order.postcard
      form.querySelector('.postcard-open').outerHTML=postcardButton()
    }
    const message=err.message==='postcards_disabled'?postcardNotice():
      err.message==='412'?tr('Этот дизайн открытки недоступен. Выберите другой или продолжите без выбора.','This postcard design is unavailable. Choose another design or continue without one.'):
      err.message==='409'?(english?'Check product availability and prices.':'Проверьте наличие и цену товаров.'):
      err.message==='429'?(english?'Too many tests. Try again later.':'Слишком много тестов. Повторите позже.'):
      err.message==='422'?(english?'Check the date and cart (up to 30 items).':'Проверьте дату и корзину (до 30 позиций).'):
      (english?'No confirmation. Retry with this cart.':'Нет подтверждения. Повторите с этой корзиной.')
    if(warn.isConnected){
      warn.dataset.postcard=err.message==='412'?'true':''
      warn.textContent=message;warn.hidden=false
      if(err.message==='409'){
        const refresh=document.createElement('button')
        refresh.type='button';refresh.dataset.go='refresh-cart';refresh.className='morelink'
        refresh.textContent=tr('Обновить корзину и заново заполнить форму','Refresh cart and restart checkout')
        warn.append(' ',refresh)
      }
    }else toast(message)
  }finally{
    submitting=false;submit.disabled=false;submit.textContent=english?'Place test order':'Оформить тестовый заказ'
  }

}
function installCatalog(data,names,view){
  configurePostcards(!backupCatalog&&view.branding?.freePostcards!==false)
  prices.configure(view.branding?.pricing)
  // Check visibility before indexing, restoring saved items or resolving deep links.
  byId.clear()
  const removed=new Set(view.removed)
  goods=data.filter(p=>!removed.has(p.id)).map(p=>({...p}))
  for(const p of goods){
    p.baseTags=p.tags; p.number=p.name.split('№').pop()
    const namesEn=names[p.id]
    p.namesEn=namesEn
    if(!view.changes[p.id])textIndex(p)
    if(english&&!namesEn){
      p.name=p.title=p.alt='Flowers №'+p.number
      p.about=''
    }
    if(english&&namesEn){
      p.name=namesEn[0]+' №'+p.number
      p.title=namesEn[1]
      p.alt=p.title
      p.about=''
    }
    byId.set(p.id,p)
  }
  const savedBag=read('bag',cart)||{}
  cart={}
  const pendingBag={}
  for(const [id,q] of Object.entries(savedBag)){
    if(!/^[1-9]\d*$/.test(id)||!Number.isInteger(q)||q<1||q>99)continue
    if(byId.has(+id))cart[id]=q
    else pendingBag[id]=q
  }
  let bagChanged=applyShowcase(view)
  if(backupCatalog)for(const p of goods)delete p.stock
  for(const [id,q] of Object.entries(pendingBag)){
    if(byId.has(+id))cart[id]=q
    else bagChanged=true
  }
  const liked=read('fav',favorites)
  if(Array.isArray(liked))favorites=liked.filter(id=>byId.has(id))
  if(!backupCatalog&&(bagChanged||favorites.length!==liked?.length))save()
  return bagChanged
}
// Share the background request with checkout. Retry on demand after a failed request.
function checkCatalog(request,fallback){
  catalogCheck=request.then(async view=>{
    if(!view){
      if(fallback&&!releaseBanner)renderBanner(fallback.branding)
      return
    }
    const [data,names]=await initialStore
    const checkout=panel.querySelector('[data-go="checkout"][aria-busy="true"]')
    refreshCatalog(data,names,view)
    if(checkout&&current==='cart'&&qty()&&!cartNotice)openPanel('checkout')
  }).catch(console.error).finally(()=>{catalogCheck=null})
}
async function beginCheckout(button){
  if(!backupCatalog)return openPanel('checkout')
  button.disabled=true
  button.setAttribute('aria-busy','true')
  if(!catalogCheck)checkCatalog(readShowcase(shopAPI+'/api/showcase'))
  await catalogCheck
  if(!button.isConnected)return
  button.disabled=false
  button.removeAttribute('aria-busy')
  if(backupCatalog){
    let error=get('checkout-error')
    if(!error){
      error=document.createElement('p')
      error.id='checkout-error'
      error.className='hint'
      error.setAttribute('role','alert')
      button.before(error)
    }
    error.textContent=tr('Нет связи с магазином. Попробуйте ещё раз.','Cannot reach the store. Please try again.')
  }
}
function refreshCatalog(data,names,view){
  renderBanner(view.branding)
  const before=total()
  backupCatalog=false
  let changed
  try{changed=installCatalog(data,names,view)}
  catch(e){backupCatalog=true;throw e}
  for(const [id,,preferred] of categories){
    const img=get('categories').querySelector('[data-cat="'+id+'"] img')
    if(img)img.setAttribute('src',categoryCover(id,preferred))
  }
  get('branches').innerHTML=branchCards()
  const warn=get('availability-note')
  if(changed||before!==total())cartNotice=tr('Корзина обновлена. Проверьте состав и сумму заказа.','Cart updated. Review the items and total.')
  warn.textContent=cartNotice
  warn.hidden=!cartNotice
  seen=seen.map(p=>byId.get(p.id)).filter(Boolean)
  if(seen.length)remember(seen[0])
  else get('seen').hidden=true
  const open=current.match(/^(?:product|zoom)-(\d+)$/)
  if(open&&!byId.has(+open[1])){
    history.replaceState(null,'',selectionURL())
    applyPanel('')
    warn.textContent=tr('Товар недоступен. Выберите другой букет.','Product unavailable. Please choose another bouquet.')
    warn.hidden=false
  }
  render(false)
  if(current==='search')searchResults()
  else if(panel.open&&['filter','finder'].includes(current))syncFilters()
  else if(panel.open)draw(true)
}
function start(data,names,view){
  shopDesign=localDesign(view.branding)
  if(shopDesign){
    const b=shopDesign
    sellerInfo=publicSeller(b)+offerLink
    if(b.changed.includes('phone')||b.changed.includes('hours')){
      for(const a of document.querySelectorAll('header .phone,footer a[href^="tel:"]')){
        if(!b.phone){a.remove();continue}
        a.href='tel:'+b.phone.replace(/[^+0-9]/g,'')
        const span=a.querySelector('span')
        if(span){const small=document.createElement('small');small.textContent=b.hours;span.replaceChildren(b.phone,small)}
        else a.textContent=b.phone
      }
      const faq=document.querySelectorAll('#faq details')[1]?.querySelector('p')
      if(faq)faq.textContent=faq.textContent.replace('+375 29 165-00-55',b.phone||'магазина')
    }
    if(b.changed.includes('instagram')){
      if(!b.instagram)get('instagram')?.remove()
      for(const a of document.querySelectorAll('a[href*="instagram.com/"]')){
        if(!b.instagram)a.remove()
        else a.href='https://www.instagram.com/'+b.instagram+'/'
      }
      for(const el of document.querySelectorAll('#instagram .contact-note,#instagram .insta-status p')){
        for(const node of el.childNodes)if(node.nodeType===3)node.textContent=node.textContent.replace('@1flowerby','@'+b.instagram)
      }
    }
  }
  document.addEventListener('error',e=>{
    const img=e.target
    if(img instanceof HTMLImageElement&&img.closest('.image,.mini,.suggestions,[data-gallery],#categories')&&!img.dataset.fallback){
      if(img.dataset.later)return revealImage(img)
      const angle=img.getAttribute('src')?.match(/^photos\/(\d+-(?:side|top|detail)\.webp)$/)
      if(angle&&!img.dataset.retried){
        img.dataset.retried='1'
        img.src='previews/'+angle[1]
        return
      }
      // A stale Pages edge can briefly lack a new preview. Remove srcset
      // before retrying or the browser would select the same failed URL.
      const small=img.currentSrc?.match(/\/previews\/(\d+)-(?:192|360)\.webp$/)||img.getAttribute('src')?.match(/^previews\/(\d+)-192\.webp$/)
      if(!img.dataset.original&&(small||img.hasAttribute('srcset'))){
        img.dataset.original='1'
        img.removeAttribute('srcset')
        if(small){img.src='thumbs/'+small[1]+'.webp';return}
      }
      const cover=img.getAttribute('src')?.match(/^(photos|thumbs)\/(\d+)\.webp$/)
      if(cover&&!img.dataset.retried){
        img.dataset.retried='1'
        img.src=(cover[1]==='photos'?'thumbs/':'photos/')+cover[2]+'.webp'
        return
      }
      img.dataset.fallback='true';img.src='assets/flower.svg';img.classList.add('no-photo')
    }
  },true)
  const url=new URL(location.href)
  if(url.searchParams.has('courier')){
    url.searchParams.delete('courier')
    history.replaceState(history.state,'',url.href)
  }
  const bagChanged=installCatalog(data,names,view)
  const requested=location.hash.match(/^#(?:product|zoom)-(\d+)$/)||location.pathname.match(/\/products\/(\d+)\/$/)
  const warn=get('availability-note')
  if(bagChanged)cartNotice=tr('Корзина обновлена. Проверьте состав и сумму заказа.','Cart updated. Review the items and total.')
  if(requested&&!byId.has(+requested[1])){
    const original=data.find(p=>p.id===Number(requested[1]))
    history.replaceState(null,'',hrefForCategory(original?.tags.find(k=>slugs[k]&&goods.some(p=>p.tags.includes(k)))||0))
    warn.textContent=tr('Товар недоступен. Выберите другой букет.','Product unavailable. Please choose another bouquet.')
    warn.hidden=false
  }else if(cartNotice){warn.textContent=cartNotice;warn.hidden=false}
  const route=location.pathname.match(/\/catalog\/([a-z-]+)\/$/)
  if(route)category=+Object.keys(slugs).find(k=>slugs[k]===route[1])||0
  const saved=history.state?.selection
  if(saved&&history.state.depth){
    category=saved.category||0
    query=String(saved.query||'')
    restoreSelection(new URLSearchParams(saved.params))
  }else restoreSelection()
  renderCategories()
  bindSwipes()
  $('footer .legal-line').insertAdjacentHTML('beforeend','<button class="privacy-link" id="privacy-settings">Настройки статистики</button>')
  $('footer .legal-line').insertAdjacentHTML('beforebegin',`<section class="analytics-choice" id="analytics-choice" aria-label="Статистика" hidden>
    <p>Разрешить подсчёт просмотров, кликов и действий с корзиной? Сервер за рубежом может получить ваш IP. Витрина работает и без статистики. <a href="./privacy.html#stats" target="_blank" rel="noopener">Подробнее</a></p>
    <div><button data-stats="no">Отказаться</button><button data-stats="yes">Разрешить</button></div></section>`)
  $('footer .legal-line').insertAdjacentHTML('beforebegin','<section class="shop-info">'+sellerInfo+'<div><a class="privacy-link" href="./offer.html#payment">Способы оплаты и возврат</a>'+payLogos+'</div></section>')
  if(location.hash||/\/products\/\d+\/$/.test(location.pathname)){
    openingLink=true
    try{readURL()}finally{openingLink=false}
  }
  if(!deferBackdrop())restoreBanner()
  else{
    const wide=matchMedia('(min-width:761px)')
    wide.addEventListener('change',()=>{restoreBanner();lazyGrid()},{once:true})
  }
  if(saved?.limit>20)limit=saved.limit
  render(false);social();analytics()
  renderIdentity(shopDesign,key=>shopAPI+'/api/design/'+key)
  document.addEventListener('click',click)
  document.addEventListener('input',edit)
  document.addEventListener('change',e=>{if(e.target.name==='date'&&e.target.value)draw(true)})
  document.addEventListener('submit',finish)
  panel.addEventListener('invalid',e=>{
    const el=e.target
    if(el.name!=='privacy')return
    e.preventDefault()
    if(el.form.querySelector(':invalid'))return
    el.setAttribute('aria-invalid','true')
    get('privacy-error').hidden=false
    el.focus()
    el.scrollIntoView({block:'nearest'})
  },true)
  document.addEventListener('keydown',e=>{if(e.target.id==='find'&&e.key==='Enter'&&get('allFound').textContent)dispatch('results')})
  panel.addEventListener('cancel',e=>{e.preventDefault();back()})
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)back()
  })
  window.addEventListener('popstate',readURL)
  get('categories').addEventListener('wheel',e=>{
    const row=e.currentTarget
    if(e.deltaX||row.scrollWidth<=row.clientWidth)return
    if(e.deltaY>0?row.scrollLeft+row.clientWidth<row.scrollWidth-1:row.scrollLeft>0){row.scrollLeft+=e.deltaY;e.preventDefault()}
  },{passive:false})
  if(typeof IntersectionObserver!=='undefined'){
  const observe=new IntersectionObserver(([entry])=>get('bar').classList.toggle('scrolled',!entry.isIntersecting||!!category),{rootMargin:'-70px 0px 0px 0px'})
  observe.observe($('.hero'))
  }else get('bar').classList.add('scrolled')
  if(location.hash==='#catalog'||location.hash==='#instagram')readURL()
}
// On wide screens the banner is visible behind the product dialog.
if(matchMedia("(min-width:761px)").matches)restoreBanner()

if(matchMedia('(max-width:760px)').matches&&typeof warmProductPhoto==='function')warmProductPhoto()
initialStore.then(([data,names,{view,live}])=>{
  backupCatalog=!!live
  // The snapshot can seed the grid while live settings are still in flight.
  // Only use its photo if the live request actually fails.
  if(!live&&!releaseBanner)renderBanner(view.branding)
  start(data,names,view)
  document.removeEventListener('click',queueFinder)
  const finder=$('.hero .assist[aria-busy]')
  if(finder){
    finder.removeAttribute('aria-busy')
    if(!panel.open&&!category)finder.click()
  }
  if(live){
    checkCatalog(live,view)
    window.addEventListener('online',()=>{
      if(backupCatalog&&!catalogCheck)checkCatalog(readShowcase(shopAPI+'/api/showcase'))
    })
  }
}).catch(err=>{
  console.error(err)
  document.removeEventListener('click',queueFinder)
  $('.hero .assist')?.removeAttribute('aria-busy')
  if(heroImage&&!releaseBanner)watchBanner(heroImage)
  get('products').innerHTML='<div class="empty"><p>Не удалось загрузить каталог.</p><p><a href="#" id="reload-catalog">Повторить загрузку</a></p></div>'
  get('reload-catalog').onclick=e=>{e.preventDefault();location.reload()}
})
