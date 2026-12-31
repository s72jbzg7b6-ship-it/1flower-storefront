'use strict'
const $ = s=>document.querySelector(s)
const get = id=>document.getElementById(id)
const icon = name=>`<svg class="ico" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`
const esc = s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const money = v=>Number(v).toLocaleString('ru-RU',{maximumFractionDigits:2})+' BYN'
const forms=(v,one,two,many)=>v+' '+(v%100>10&&v%100<15?many:v%10===1?one:v%10>1&&v%10<5?two:many)
const items=n=>english?n+' item'+(n===1?'':'s'):forms(n,'товар','товара','товаров')
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,' ').trim()
const initialCanonical=document.querySelector('link[rel=canonical]').href
const originalMetadata={seoTitle:document.title,seoDescription:$('meta[name=description]').content,alt:$('#preview-product img')?.alt}
let metadataRequest
function productMetadata(p){
  if(english||p.dynamic||p.unavailable||p.edited)return
  if(hrefForProduct(p.id)===initialCanonical){
    for(const k of Object.keys(originalMetadata))if(!p[k]&&originalMetadata[k])p[k]=originalMetadata[k]
  }else if(!metadataRequest){
    metadataRequest=fetch('product-details.json?v=14',{referrerPolicy:'no-referrer'}).then(r=>{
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
const flowers=[[74,'Розы'],[59,'Пионовидные розы'],[70,'Пионы'],[62,'Гортензия'],[67,'Герберы'],[65,'Орхидеи'],[71,'Эустома'],[66,'Хризантемы'],[72,'Гвоздики'],[68,'Альстромерия'],[61,'Ромашки'],[69,'Ирисы']]
const events=[[128,'День матери'],[126,'14 февраля'],[129,'8 Марта'],[131,'1 сентября'],[125,'Новый год']]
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
    if(!p.unavailable)graph[1].offers={'@type':'Offer',price:p.price.toFixed(2),priceCurrency:'BYN',url:target,seller:{'@type':'Organization',name:'ООО «Цикас»'}}
    data.textContent=JSON.stringify({'@context':'https://schema.org','@graph':graph})
  }else if(onOriginal)data.textContent=data.dataset.initial
  else data.textContent=JSON.stringify({'@context':'https://schema.org','@type':c?'CollectionPage':'WebSite',name:c?.heading||'1flower.by',url:target})
  tagHeading(get('hero-heading'),p||category?'div':'h1')
  tagHeading(get('heading'),category&&!p?'h1':'h2')
  const title=p?(p.seoTitle||p.title+' №'+p.number+' в Минске | 1flower.by'):c?.title||seoData.title
  const description=p?(p.seoDescription||p.title+' №'+p.number+' за '+money(p.price).replace(/\s/g,' ') +'. Фото, доставка по Минску или самовывоз из трёх магазинов 1flower.by.'):c?.description||seoData.description
  document.title=english?(p?p.title+' · 1flower.by':'Flowers in Minsk · 1flower.by'):title
  $('link[rel=canonical]').href=target
  $('meta[name=description]').content=description
  for(const [name,value] of Object.entries({title,description,url:target,type:p?'product':'website',image:new URL(p?photoList(p)[0]:c?.image||'assets/hero-1200.webp',baseURL).href}))$('meta[property="og:'+name+'"]').content=value
  if(!current&&!/^#product-\d+$/.test(location.hash)&&location.href!==selectionURL()&&!['#instagram','#catalog'].includes(location.hash))history.replaceState(null,'',selectionURL())
}
function updateCatalogTitle(){
  const c=category&&seoData.categories[category]
  const title=english&&category?translate(categories.find(v=>v[0]===category)?.[1]):c?.heading||'Каталог цветов'
  get('heading').textContent=title
  $('.hero').hidden=!!category
  const intro=get('category-text')
  intro.hidden=!(c?.text||(!category&&seoData.text))
  intro.textContent=english?'Order flowers for delivery in Minsk or pick up your arrangement at any of our three stores.':c?.text||(!category&&seoData.text)||''
}
const labels=new Map([...categories,...flowers,...events])
const sorts=['Рекомендуем','Сначала дешевле','Сначала дороже','Сначала новые']
const shops=[
  ['ул. Чкалова, 9, корп. 2','Институт культуры','+375 29 165-41-50','tsvety','1111387328','Цветы'],
  ['пр-т Дзержинского, 127','Малиновка','+375 29 165-00-55','alisiya_tsvety','176924697549','Алисия Цветы'],
  ['ул. Петра Мстиславца, 18','Восток','+375 29 365-00-55','alisiya_tsvety','121428741301','Алисия Цветы']
]
const maps=shop=>`https://yandex.by/maps/org/${shop[3]}/${shop[4]}/`
function mapLink(shop){
  return `<a class="map-link" href="${maps(shop)}" target="_blank" rel="noopener noreferrer" aria-label="Яндекс Карты — ${shop[0]}">Яндекс Карты ${icon('external-link')}</a>`
}
let instagramActive=false
const ratings={}
const dateOfCheck=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Minsk'})
function ratingCaption(id){
  const entry=ratings[id]
  return entry?'Оценка в Яндексе '+entry.rating+' из 5 · '+entry.date:'Рейтинг в Яндексе'
}
function ratingAlt(id,address){
  return 'Открыть отзывы — '+address+' · '+ratingCaption(id)
}
function badge(id,address){
  const caption=ratingCaption(id)
  const version=ratings[id]?.version
  return `<a class="shop-rating" data-shop="${id}" href="https://yandex.ru/maps/org/${id}/reviews?utm_source=badge&amp;utm_medium=rating&amp;utm_campaign=v1" target="_blank" rel="noopener noreferrer" title="${caption}">
    <img width="150" height="50" src="assets/rating-${id}.svg${version?'?v='+version:''}" alt="${ratingAlt(id,address)}">
  </a>`
}
function checkedLabel(){
  const dates=shops.map(shop=>ratings[shop[4]]?.date)
  return dates[0]&&dates.every(d=>d===dates[0])?'Рейтинги Яндекса проверены '+dates[0]:''
}
// Metadata is optional. The badges still display if the index cannot be loaded.
fetch('assets/ratings.json',{cache:'no-cache'}).then(r=>r.json()).then(data=>{
  for(const [address,,,,id] of shops){
    const row=data[id]
    if(!row||!/^([1-4],\d|5,0)$/.test(row.rating)||!/^[a-f0-9]{16}$/.test(row.version)||!Number.isFinite(Date.parse(row.checked)))continue
    ratings[id]={rating:row.rating,date:dateOfCheck.format(new Date(row.checked)),version:row.version}
    for(const a of document.querySelectorAll(`.shop-rating[data-shop="${id}"]`)){
      a.title=ratingCaption(id)
      const img=a.querySelector('img')
      img.alt=ratingAlt(id,address)
      if(!img.src.endsWith('?v='+row.version))img.src='assets/rating-'+id+'.svg?v='+row.version
    }
  }
  for(const line of document.querySelectorAll('.ratings-checked'))line.textContent=checkedLabel()
}).catch(()=>{})
function branchCards(){
  const cards=shops.map(shop=>{
    const [address,metro,tel,,id,name]=shop
    return `<article class="branch">
      <div class="branch-address">
        <h3><a href="${maps(shop)}" target="_blank" rel="noopener noreferrer">${address}</a></h3>
        <small>${name} · м. ${metro}</small>
        <a class="phone-link" href="tel:${tel.replace(/[ -]/g,'')}">${icon('phone')}${tel}</a>
      </div>
      <div class="branch-links">
        ${badge(id,address)}
        ${mapLink(shop)}
      </div>
    </article>`
  }).join('')
  return `<div class="branches">${cards}</div><small class="ratings-checked">${checkedLabel()}</small>`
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
  feed.innerHTML=`<span role="status">Загружаем публикации…</span><iframe id="profile" title="Публикации @1flowerby в Instagram" referrerpolicy="no-referrer" height="490" width="520" src="https://www.instagram.com/1flowerby/embed/"></iframe>`
  profileTimer=setTimeout(()=>{
    feed.innerHTML=`<a class="map-link" target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/1flowerby/">Открыть публикации в Instagram ${icon('external-link')}</a>`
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
const blank=()=>({min:'',max:'',flowers:[],events:[],colors:[],delivered:false})
let goods=[],byId=new Map(),category=0,sort=0,query='',filters=blank(),draft,limit=20
let cartNotice=''
let pendingBag={},pendingFav=[],cart={},favorites=[],current='',searchTerm='',order={},lastOrder=null,toastTimer,focusOrigin
const panel=get('panel')
function read(name,fallback){
  try{return JSON.parse(localStorage['1flower.'+name])??fallback}catch{return fallback}
}
function save(){
  try{localStorage['1flower.bag']=JSON.stringify({...pendingBag,...cart});localStorage['1flower.fav']=JSON.stringify([...new Set([...pendingFav,...favorites])])}catch{}
}
const entries=()=>Object.entries(cart).reverse().map(([id,q])=>[byId.get(+id),q])
const total=()=>entries().reduce((s,[p,q])=>s+Math.round(p.price*100)*q,0)/100
const qty=()=>Object.values(cart).reduce((s,q)=>s+q,0)
// Storefront rate from the active OpenCart xshipping1 configuration.
const courierFee=amount=>Math.round(amount*100)>=15000?0:15
const deliveryCost=()=>order.method==='pickup'?0:courierFee(total())
function updateCounts(){
  for(const el of document.querySelectorAll('[data-count]')){
    const num=el.dataset.count==='cart'?qty():el.dataset.count==='favorites'?favorites.length:0
    el.hidden=!num
    el.textContent=num>99?'99+':num
  }
  for(const el of document.querySelectorAll('[data-fav]')){
    const yes=favorites.includes(+el.dataset.fav)
    el.classList.toggle('loved',yes)
    el.setAttribute('aria-pressed',String(yes))
    el.setAttribute('aria-label',yes?'Убрать из избранного':'В избранное')
  }
}
function navigation(){
  const nav=(go,ic,text)=>`<button data-go="${go}"><span>${icon(ic)}<i data-count="${go}" hidden></i></span>${text}</button>`
  const actions=nav('favorites','heart','Избранное')+nav('cart','shopping-bag','Корзина')
  get('actions').innerHTML=actions
  get('bar').innerHTML=nav('home','house','Главная')+nav('catalog','layout-grid','Каталог')+actions
  get('categories').innerHTML=categories.map(([id,n,p])=>`<a class="chip" href="${hrefForCategory(id)}" data-cat="${id}">${p?`<img width="100" height="100" src="assets/nav-${p}.webp" alt="">`:icon('layout-grid')}${n}</a>`).join('')
}
const tr=(ru,en)=>english?en:ru
const withCourier=price=>Math.round((price+courierFee(price))*100)/100
const quote=(p,f=filters)=>f.delivered?withCourier(p.price):p.price
const palettes=[['Розовый','Pink'],['Белый','White'],['Кремовый','Cream'],['Красный','Red'],['Бордовый','Burgundy'],['Персиковый','Peach'],['Сиреневый','Lilac'],['Голубой','Sky blue'],['Оранжевый','Orange'],['Зеленый','Green'],['Фиолетовый','Violet'],['Малиновый','Raspberry'],['Синий','Blue'],['Коричневый','Brown'],['Микс','Mixed']]
const colorLabel=id=>palettes[id]?.[english?1:0]||''
const ranges=[[0,100],[100,150],[150,250],[250,0]]
const rangeLabel=([lo,hi])=>!lo?tr('До ','Up to ')+hi:!hi?tr('От ','From ')+lo:lo+' – '+hi
const queryWords=q=>norm(q).split(' ').filter(Boolean).map(k=>k.replace(/^роз(а|ы|у|е|ой|ам|ами|ах)$/,'роз').replace(/^(пион|гербер|хризантем|гортензи|эустом|орхиде|гвоздик|тюльпан|альстромери|ранункулюс|ромашк|ирис)(и|ы|а|ов|ей|я|ю|ами|у|е|й|ой)$/,'$1').replace(/^букет(ы|ов|а)?$/,'букет'))
let seen=[],finderCat=0
const aliases=new Map([['гербер','gerbera'],['гортензи','hydrangea'],['букет','bouquet'],['эустом','lisianthus'],['орхиде','orchid'],['хризантем','chrysanthemum'],['коробк','box'],['свадеб','bridal'],['ирис','iris'],['гвоздик','carnation'],['сумочк','bag'],['корзин','basket']])
// Only intentionally selected catalog options go in a shared link. Never copy free text or checkout data.
function selectionURL(){
 const url=new URL(hrefForCategory(category)),s=url.searchParams
 for(const k of ['min','max','flowers','events','colors'])if(String(filters[k]))s.set(k,String(filters[k]))
 if(sort)s.set('sort',String(sort))
 if(filters.delivered)s.set('courier','1')
 return url.href
}
function restoreSelection(){
 const s=new URL(location.href).searchParams
 for(const k of ['min','max']){
   const raw=s.get(k)
   if(raw&&/^\d{1,6}(\.\d{1,2})?$/.test(raw))filters[k]=raw
 }
 for(const [k,allowed] of [['flowers',flowers],['events',events],['colors',palettes.map((_,i)=>[i])]]){
   const requested=new Set((s.get(k)||'').split(',').filter(Boolean))
   filters[k]=allowed.filter(([n])=>requested.has(String(n))).map(([n])=>n)
 }
 if(/^[1-3]$/.test(s.get('sort')))sort=Number(s.get('sort'))
 filters.delivered=s.get('courier')==='1'
}
function priceStrip(){
 const selected=([l,h])=>+filters.min===l&&+filters.max===h
 get('budget').innerHTML=`<div class="budget-list"><span>BYN</span>${ranges.map(r=>`<button data-budget="${r}" aria-pressed="${selected(r)}">${rangeLabel(r)}</button>`).join('')}</div>
 <button class="delivery-toggle" data-go="quote" role="switch" aria-checked="${filters.delivered}"><i></i>${tr('С доставкой','Include delivery')}</button>`
}
function featureRow(list){
 return list.map(p=>`<a href="${hrefForProduct(p.id)}" data-go="product-${p.id}"><img src="${cover(p)}" loading="lazy" decoding="async" width="160" height="160" alt="${esc(p.title)}"><span>№${esc(p.number)}</span><b>${money(p.price)}</b></a>`).join('')
}
function remember(p){
 seen=[p,...seen.filter(t=>t!==p)].slice(0,6)
 const el=get('seen')
 el.hidden=false
 el.innerHTML=`<div class="row"><h2>${tr('Вы смотрели','Recently viewed')}</h2><button data-go="forget">${tr('Очистить','Clear')}</button></div><div class="suggestions">${featureRow(seen)}</div>`
}
function productInfo(p){
 const attrs=[[p.diameter,tr('Диаметр','Diameter'),tr('см','cm')],[p.height,tr('Высота','Height'),tr('см','cm')],[p.minutes,tr('Сборка','Preparation'),tr('мин','min')]].filter(v=>v[0])
 const box=p.tags.some(t=>[120,96,95].includes(t))
 const care=box?tr('Держите композицию вдали от батарей и солнца. Если внутри есть флористическая губка, понемногу добавляйте воду прямо на неё.','Keep away from heat and sun. If there is floral foam inside, gently add water directly to the foam.'):
 tr('Подрежьте стебли перед тем, как поставить букет в чистую вазу. Уберите листья ниже уровня воды. Меняйте воду ежедневно.','Trim stems before placing them in a clean vase. Remove submerged leaves and change the water daily.')
 const availability={today:tr('Сегодня','Today'),order:tr('Под заказ','By order'),check:tr('Уточнить','Check first'),pause:tr('Недоступно','Unavailable')}
 const score=x=>p.tags.filter(k=>x.tags.includes(k)).length*12-Math.abs(x.price-p.price)/10
 const similar=goods.filter(x=>x.id!==p.id&&!x.unavailable&&x.tags.some(k=>p.tags.includes(k))).sort((a,b)=>score(b)-score(a)).slice(0,3)
 return `<div class="product-charges"><span>${tr('С доставкой по Минску','With Minsk delivery')}</span><b>${money(withCourier(p.price))}</b></div>
 ${attrs.length?`<p class="facts">${attrs.map(([v,k,u])=>k+' '+esc(v)+' '+u).join(' · ')}</p>`:''}
 ${p.stock?`<details class="care"><summary>${tr('Наличие в салонах','Store availability')}</summary>${shops.map(([s],i)=>`<div class="product-charges"><span>${esc(translate(s))}</span><b>${availability[p.stock[i]]}</b></div>`).join('')}</details>`:''}
 <details class="care"><summary>${tr('Как ухаживать за цветами','Flower care')}</summary><p>${care}</p></details>
 ${similar.length?`<section class="alternatives"><h3>${tr('Похожие варианты','You may also like')}</h3><div class="suggestions">${featureRow(similar)}</div></section>`:''}`
}
function textIndex(p,names){
 // Both legacy winter categories feed the single seasonal shelf on the storefront.
 if(p.tags.includes(135)&&!p.tags.includes(125))p.tags=[...p.tags,125]
 p.search=norm([p.title,p.name,p.about,p.sku,...(names||[]),...p.tags.flatMap(t=>[labels.get(t),translate(labels.get(t))]),...p.extra].join(' '))
}
function match(p,words){
 return words.every(k=>{
   if(/^\d+$/.test(k))return p.number.includes(k)
   if(['роз','rose','roses'].includes(k))return p.tags.some(t=>t===74||t===59)||/(^| )(роз(а|ы|у|е|ой|ам|ами|ах)?|roses?)( |$)/.test(p.search)
   if(['пион','peony','peonies'].includes(k))return p.tags.includes(70)||/(^| )(пион(а|ы|ов|у|е|ами|ах)?|peony|peonies)( |$)/.test(p.search)
   return p.search.includes(k)||[...aliases].some(([ru,en])=>(k===en||k===en+'s'||k===en+'es')&&p.search.includes(ru))
 })
}
function selected(f=filters,q=query,cat=category){
 const words=queryWords(q)
 const list=goods.filter(p=>!p.unavailable&&(!cat||p.tags.includes(cat))&&match(p,words)&&
    (!f.min||quote(p,f)>=+f.min)&&(!f.max||quote(p,f)<=+f.max)&&
    (!f.colors.length||f.colors.some(k=>p.extra.includes(palettes[k][0])))&&
    [f.flowers,f.events].every(group=>!group.length||group.some(k=>p.tags.includes(k))))
 if(sort)list.sort((a,b)=>sort===1?quote(a,f)-quote(b,f):sort===2?quote(b,f)-quote(a,f):b.id-a.id)
 else if(words.length===1&&/^\d+$/.test(words[0]))list.sort((a,b)=>Number(b.number===words[0])-Number(a.number===words[0]))
 return list
}
function fav(p){return `<button type="button" class="round fav" data-fav="${p.id}" aria-label="В избранное">${icon('heart')}</button>`}
function control(p){
  if(p.unavailable)return '<span class="unavailable">'+tr('Недоступно','Unavailable')+'</span>'
  const q=cart[p.id]||0
  return q?`<div class="step"><button data-change="-1" data-id="${p.id}" aria-label="${q===1?'Удалить из корзины':'Уменьшить количество'}">${icon(q===1?'trash-2':'minus')}</button><b>${q}</b><button data-change="1" data-id="${p.id}" aria-label="Увеличить количество" ${q>=99?'disabled':''}>${icon('plus')}</button></div>`:
    `<button class="add" data-add="${p.id}" aria-label="Добавить ${esc(p.name)} в корзину">${icon('plus')}<span>В корзину</span></button>`
}
function cardControl(p){
  return control(p)+(cart[p.id]?`<button class="in-bag" data-go="cart" aria-label="В корзине ${cart[p.id]}">${icon('shopping-bag')}<i>${cart[p.id]}</i></button>`:'')
}
function card(p,i){
  const first=i<(innerWidth>760?4:2)
  const amount=quote(p)
  const stockLabel=p.unavailable?tr('Недоступно','Unavailable'):p.stock?.includes('today')?tr('Сегодня','Today'):p.stock?.every(v=>v==='order')?tr('Под заказ','By order'):''
  return `<article class="card" role="listitem">
    <a class="open" href="${hrefForProduct(p.id)}" data-go="product-${p.id}">
      <div class="image"><img width="560" height="560" ${first||current==='favorites'?'src':'data-src'}="${cover(p)}" alt="${esc(p.alt||p.title+' №'+p.number)}" loading="${first?'eager':'lazy'}" decoding="async">${stockLabel||p.regular?`<span class="flag">${stockLabel||'−'+Math.round(100*(1-p.price/p.regular))+'%'}</span>`:''}</div>
      <small>№${esc(p.number)}</small><h3>${esc(p.title)}</h3>
    </a>
    ${fav(p)}
    <div class="buy row"><div class="price-unit"><strong>${money(amount)}</strong>${filters.delivered?`<span>${tr('С доставкой','With delivery')}</span>`:p.regular?`<s>${money(p.regular)}</s>`:''}</div><div data-control="${p.id}">${cardControl(p)}</div></div>
  </article>`
}
function empty(ico,title,note,cta,go){
  return `<div class="empty">${icon(ico)}<h3>${title}</h3><p>${note}</p><button class="primary" data-go="${go}">${cta}</button></div>`
}
const lazyObserver=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    const img=entry.target
    img.src=img.dataset.src;lazyObserver.unobserve(img)
  }
},{rootMargin:'380px 0px'})
function lazyGrid(){
  if(!lazyObserver){
    for(const img of document.querySelectorAll('#products img[data-src]'))img.src=img.dataset.src
    return
  }
  lazyObserver.disconnect()
  for(const img of document.querySelectorAll('#products img[data-src]'))lazyObserver.observe(img)
}
function render(reset=true){
  if(reset)limit=20
  updateCatalogTitle()
  pageState()
  const list=selected()
  get('count').textContent=list.length
  get('sortName').textContent=sorts[sort]
  priceStrip()
  const n=filters.flowers.length+filters.events.length+filters.colors.length+Number(!!(filters.min||filters.max))
  $('#filter i').hidden=!n
  $('#filter i').textContent=n
  get('filter').classList.toggle('active',!!n)
  for(const el of document.querySelectorAll('[data-cat]'))el.setAttribute('aria-pressed',String(+el.dataset.cat===category))
  const tag=(k,t)=>`<button data-remove="${k}">${esc(t)} ${icon('x')}</button>`
  const price=[filters.min?'от '+filters.min:'',filters.max?'до '+filters.max:''].join(' ').trim()
  get('applied').innerHTML=(query?tag('search','«'+query+'»'):'')+(price?tag('price',price+' BYN'):'')+
    [...filters.flowers,...filters.events].map(k=>tag(k,labels.get(k))).join('')+filters.colors.map(k=>tag('color-'+k,colorLabel(k))).join('')+
    (n||query?'<button class="clear" data-go="reset">Сбросить всё</button>':'')+
    (!query&&(n||filters.delivered||sort)?`<button class="share-set" data-go="share-set">${icon('share-2')}${tr('Ссылка на подборку','Copy selection link')}</button>`:'')
  get('products').innerHTML=list.length?list.slice(0,limit).map(card).join(''):empty('search','Ничего не нашли','Попробуйте другой запрос или измените фильтры.','Сбросить всё','reset')
  lazyGrid()
  get('more').innerHTML=list.length>limit?`<button class="outlined" data-go="more">Показать ещё ${Math.min(list.length-limit,20)} ${icon('chevron-down')}</button><small>Показано ${limit} из ${list.length}</small>`:''
  updateCounts()
}
function toast(text,link=false){
  const t=get('toast')
  clearTimeout(toastTimer)
  t.innerHTML=icon('check')+text+(link?'<button data-go="cart">В корзину</button>':'')
  t.classList.add('visible')
  toastTimer=setTimeout(()=>t.classList.remove('visible'),2700)
}
const shopAPI=location.hostname==='127.0.0.1'?location.origin:'https://oneflower-catalog-studio.daringlily3.chatgpt.site'
const analyticsKey='1flower.stats.v1'
let optedIn=false,startedMetrics=false
function metric(event,item=0,amount=1){
  if(!optedIn)return
  const send=(event,item,amount)=>fetch(shopAPI+'/api/metric',{
    method:'POST',headers:{'Content-Type':'text/plain'},credentials:'omit',keepalive:true,referrerPolicy:'no-referrer',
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
async function loadAlbums(){
 if(location.hostname==='127.0.0.1'&&!location.pathname.startsWith('/shop/'))return
 const warn=get('availability-note')
 try{
   const r=await fetch(shopAPI+'/api/showcase',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)})
   if(!r.ok)throw Error()
   const {albums,changes,removed}=await r.json()
   if(!Array.isArray(removed)||!changes||!albums)throw Error()
   let changed=false,bagChanged=false
   for(const id of removed){
     const p=byId.get(id)
     if(!p)continue
     p.unavailable=true
     if(cart[id]){delete cart[id];bagChanged=true}
     changed=true
   }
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
     for(const k of ['name','title','about','price','regular','alt','seoTitle','seoDescription','stock','diameter','height','minutes','extra','tags']){
       if(fields[k]!==undefined&&!(english&&!p.dynamic&&['name','title','about'].includes(k)))p[k]=fields[k]
     }
     if(!p.dynamic&&fields.tags&&!p.tags.some(k=>slugs[k]))p.tags.push(...p.baseTags.filter(k=>slugs[k]))
     if(!p.dynamic&&fields.name&&!english)p.number=String(fields.name.split('№')[1]||p.number)
     textIndex(p,p.namesEn)
     changed=true
   }
   for(const [id,keys] of Object.entries(albums)){
     const p=byId.get(+id)
     if(!p||!Array.isArray(keys)||!keys.length||keys.length>10||!keys.every(k=>k==='cover'||/^[a-f0-9]{64}\.(jpg|webp|png)$/.test(k)))continue
     p.gallery=keys.map(k=>k==='cover'?'photos/'+p.id+'.webp':shopAPI+'/api/shop-photo/'+k)
     changed=true
   }
   for(const [id,count] of Object.entries(pendingBag)){
     const p=byId.get(+id)
     if(p&&!p.unavailable)cart[id]=count
     bagChanged=true
   }
   for(const id of pendingFav)if(byId.has(id)&&!favorites.includes(id))favorites.push(id)
   pendingBag={};pendingFav=[]
   if(changed||bagChanged){
     if(bagChanged){
       save();warn.hidden=false
       cartNotice=tr('Корзина обновлена. Проверьте состав и сумму заказа.','Cart updated. Review the items and total.')
       warn.textContent=cartNotice
     }
     render(false)
     if(current==='checkout'&&bagChanged){history.replaceState(history.state,'',panelURL('cart'));readURL()}
     else if(['cart','favorites','product','zoom','filter','finder','search'].includes(current.split('-')[0]))draw(true)
     else if(!current&&/^#product-\d+$/.test(location.hash))readURL()
   }
 }catch{
   warn.hidden=false;warn.textContent=tr('Не удалось обновить наличие. Открыта сохранённая версия.','Availability update failed. Showing the saved catalog.')
   const retry=document.createElement('button');retry.dataset.go='retry';retry.textContent=tr('Повторить','Retry');warn.append(' ',retry)
 }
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
  const selected=$('#categories [aria-pressed=true]')
  if(selected){
    const row=get('categories')
    if(selected.offsetLeft<row.scrollLeft||selected.offsetLeft+selected.offsetWidth>row.scrollLeft+row.clientWidth)
      row.scrollLeft=selected.offsetLeft-(row.clientWidth-selected.offsetWidth)/2
  }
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
const cover=p=>p.gallery?.length||p.photos?.length?photoList(p)[0]:'thumbs/'+p.id+'.webp'
const photoIndex=new Map()
function galleryView(p,zoom=false){
  const photos=photoList(p),index=Math.min(photoIndex.get(p.id)||0,photos.length-1)
  const image=`<img class="slide-image" src="${photos[index]}" draggable="false" alt="${esc(p.alt||p.title+' №'+p.number)}">`
  const controls=photos.length>1?`<div class="slide-controls">
    <button class="round" data-slide="-1" aria-label="Предыдущее фото">${icon('chevron-left')}</button>
    <output aria-live="polite">${index+1} / ${photos.length}</output>
    <button class="round" data-slide="1" aria-label="Следующее фото">${icon('chevron-right')}</button></div>`:''
  return `<div class="${zoom?'zoom-gallery':'full-photo'}" data-gallery="${p.id}">
    ${zoom?image:`<button class="enlarge" data-go="zoom-${p.id}" aria-label="Увеличить фотографию">${image}<span class="round">${icon('zoom-in')}</span></button>`}
    ${controls}</div>`
}
function slide(delta){
  const box=panel.querySelector('[data-gallery]')
  if(!box)return
  const id=Number(box.dataset.gallery),photos=photoList(byId.get(id))
  if(photos.length<2)return
  const index=((photoIndex.get(id)||0)+delta+photos.length)%photos.length
  photoIndex.set(id,index)
  box.querySelector('.slide-image').src=photos[index]
  box.querySelector('output').textContent=(index+1)+' / '+photos.length
}
function bindSwipes(){
  let touch
  const reset=()=>{
    touch=null
    panel.style.transform=''
  }
  panel.addEventListener('touchstart',e=>{
    reset()
    if(e.touches.length!==1)return
    const finger=e.touches[0],photo=e.target.closest('[data-gallery]')
    const dismiss=(current.startsWith('product-')||['cart','favorites'].includes(current))&&matchMedia('(max-width:760px)').matches&&
      (photo||e.target.closest('.p-head')||(panel.querySelector('.p-scroll')?.scrollTop||0)<=1)
    if(dismiss||photo)touch={x:finger.clientX,y:finger.clientY,photo,dismiss,key:current}
  },{passive:true})
  panel.addEventListener('touchmove',e=>{
    if(!touch)return
    if(e.touches.length!==1||touch.key!==current||!e.cancelable)return reset()
    const dx=e.touches[0].clientX-touch.x,dy=e.touches[0].clientY-touch.y
    if(!touch.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<6)return
      if(touch.dismiss&&dy>Math.abs(dx)*1.15)touch.axis='down'
      else if(touch.photo&&Math.abs(dx)>Math.abs(dy)*1.15)touch.axis='slide'
      else return reset()
    }
    e.preventDefault()
    if(touch.axis==='down')panel.style.transform='translateY('+Math.max(0,dy)+'px)'
  },{passive:false})
  panel.addEventListener('touchend',e=>{
    if(!touch?.axis||touch.key!==current)return reset()
    if(e.cancelable)e.preventDefault()
    const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y
    const dismiss=touch.axis==='down'&&dy>Math.min(90,innerHeight*.12)
    if(touch.axis==='slide'&&Math.abs(dx)>40)slide(dx>0?-1:1)
    reset()
    if(dismiss)back()
  },{passive:false})
  panel.addEventListener('touchcancel',reset)
  panel.addEventListener('close',reset)
  panel.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')slide(e.key==='ArrowRight'?1:-1)
  })
}
function product(p){
  if(p.unavailable)return head(p.name?esc(p.name):'1flower.by')+empty('flower-2',tr('Сейчас недоступно','Currently unavailable'),tr('Посмотрите другие варианты.','Explore other arrangements.'),tr('Вернуться в каталог','Browse catalog'),'catalog')
  const n=cart[p.id]||0
  return `<div class="product">
    <div class="over row">${round('back','arrow-left','Назад')}<div class="row">${round('copy','share-2','Скопировать ссылку')+fav(p)+round('close','x','Закрыть')}</div></div>
    <div class="p-scroll">
      ${galleryView(p)}
      <div class="product-text">
        <button class="to-family" data-family="${p.tags.find(k=>slugs[k])||0}">${icon('chevron-left')}${esc(translate(categories.find(([k])=>k&&p.tags.includes(k))?.[1]||'Все цветы'))}</button>
        <small>${esc(p.name)}${p.sku&&p.sku!==p.number?' · '+tr('Артикул','SKU')+' '+esc(p.sku):''}</small>
        <h1 id="dialogTitle">${esc(p.title)}</h1>
        <strong class="bigprice">${money(p.price)}</strong>${p.regular?` <s>${money(p.regular)}</s>`:''}
        ${p.about?`<p>${esc(p.about)}</p>`:''}
        <p>Флорист уточнит наличие цветов и согласует с вами возможные замены. Оттенки могут немного отличаться от фото.</p>
        <div class="details">
          ${linkRow('delivery','truck',shipping(p.price))}
          ${linkRow('shops','store','Самовывоз из трёх магазинов')}
          ${linkRow('service','mail','Открытка и фото букета в подарок')}
        </div>
        <a class="phone-link florist-link" href="tel:+375291650055">${icon('phone')}${tr('Уточнить наличие у флориста','Check with our florist')}</a>
        ${productInfo(p)}
      </div>
    </div>
    ${foot(n?control(p)+next('cart','Корзина · '+money(total())):`<button class="primary wide" data-add="${p.id}">${icon('shopping-bag')} Добавить · ${money(p.price)}</button>`)}
  </div>`
}
const compact=p=>`<a href="${hrefForProduct(p.id)}" data-go="product-${p.id}" class="mini"><img src="${cover(p)}" alt=""><span><small>${esc(p.name)}</small>${esc(p.title)}<strong>${money(p.price)}</strong></span></a>`
function bag(){
  if(!qty())return head('Корзина')+empty('shopping-bag','Корзина пуста',cartNotice||'Добавьте цветы из каталога, чтобы собрать заказ.','Перейти в каталог','catalog')
  const rows=entries().map(([p,q])=>`<article class="bag-item">${compact(p)}${q>1?`<button data-delete="${p.id}" aria-label="Удалить все экземпляры">${icon('trash-2')}</button>`:''}<div class="row">${control(p)}<b>${money(p.price*q)}</b></div></article>`).join('')
  return head('Корзина')+`<div class="p-scroll pad">
    ${cartNotice?'<div role="status" class="notice">'+esc(cartNotice)+'</div>':''}
    <div class="notice row">${icon('truck')}${courierFee(total())?`До бесплатной доставки ещё ${money(150-total())}`:shipping(total())}</div>
    ${rows}
    <div class="bag-estimate"><div><span>${tr('С курьером по Минску','Minsk delivery')}</span><b>${money(withCourier(total()))}</b></div><div><span>${tr('Самовывоз','Pickup')}</span><b>${money(total())}</b></div></div>
    <button class="morelink"  data-go="catalog">${icon('plus')} Добавить цветы</button>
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
const filterCount=()=>selected(draft,current==='finder'?'':query,current==='finder'?finderCat:category).length
function filtersPanel(){
  const opt=(arr,group)=>arr.map(([k,t])=>`<button data-group="${group}" data-k="${k}" aria-pressed="${draft[group].includes(k)}">${t}</button>`).join('')
  const finder=current==='finder'
  const colors=palettes.map((v,i)=>[i,colorLabel(i)]).filter(([i])=>goods.some(p=>p.extra.includes(palettes[i][0])))
  return head(finder?tr('Подобрать букет','Find a bouquet'):'Фильтры')+`<div class="p-scroll pad">
    ${finder?`<h3>${tr('Формат','Arrangement')}</h3><div class="tags options">${categories.map(([id,n])=>`<button data-format="${id}" aria-pressed="${finderCat===id}">${n}</button>`).join('')}</div>`:''}
    <h3>Цена, BYN</h3>
    <label class="check quote-check"><input type="checkbox" id="include-cost" ${draft.delivered?'checked':''}>${tr('Включить доставку по Минску','Include Minsk delivery')}</label>
    <div class="range row"><label>От<input type="number" min="0" step="any" inputmode="decimal" id="min" value="${draft.min}" placeholder="60"></label><span>—</span><label>До<input type="number" min="0" step="any" inputmode="decimal" id="max" value="${draft.max}" placeholder="4 000"></label></div>
    <div class="tags options">${[[0,100],[100,150],[150,250],[250,0]].map(([l,h])=>`<button data-range="${l},${h}">${!l?'До '+h:!h?'От '+l:l+' – '+h}</button>`).join('')}</div>
    <p id="rangeError" role="alert"></p>
    <h3>Цветы</h3><div class="tags options">${opt(flowers,'flowers')}</div>
    ${colors.length?`<h3>${tr('Палитра','Palette')}</h3><div class="tags options">${opt(colors,'colors')}</div><small>${tr('Только товары с отмеченным цветом.','Only items with a color label.')}</small>`:''}
    <h3>Повод</h3><div class="tags options">${opt(events,'events')}</div>
    </div>`+foot('<button class="clear" data-go="clear-filter">Сбросить</button><button class="primary" data-go="apply" id="apply"></button>')
}
function syncFilters(){
  const invalid=['min','max'].some(k=>get(k).validity.badInput||+draft[k]<0)||!!(draft.min&&draft.max&&+draft.min>+draft.max)
  const n=invalid?0:filterCount()
  get('rangeError').textContent=invalid?'Проверьте границы цены':!n?'Нет совпадений. Попробуйте выбрать другие параметры.':''
  get('apply').disabled=!n
  get('apply').textContent=n?'Показать '+items(n):'Нет совпадений'
  for(const el of document.querySelectorAll('[data-range]'))el.setAttribute('aria-pressed',el.dataset.range===[+draft.min,+draft.max].join(','))
}
const payMethods={
  webpay:'Картой онлайн через WEBPAY',
  erip:'ЕРИП «Расчёт»',
  cash:'Наличными при получении',
  terminal:'Картой при получении',
  halva:'Картой «Халва»',
  transfer:'Безналичный расчёт'
}
const payLogos='<img class="pay-logos" src="assets/payments.png" width="1050" height="63" alt="WEBPAY, Mastercard, Mastercard SecureCode, Visa, Verified by Visa, БЕЛКАРТ, БЕЛКАРТ ИнтернетПароль">'
const offerLink='<a class="privacy-link" href="./offer.html" target="_blank" rel="noopener">Проект публичной оферты</a>'
const sellerInfo=`<div class="seller"><strong>ООО «Цикас» · УНП 190237218</strong>
  <span>Минск, ул. Чкалова, 9, корп. 2</span>
  <span>Торговый реестр № 414207 от 03.05.2018</span>
  <a href="mailto:1flowerby@gmail.com">1flowerby@gmail.com</a>${offerLink}</div>`
function about(key){
  if(key==='menu')return head('1flower.by')+`<div class="p-scroll pad">${linkRow('catalog','layout-grid','Каталог цветов')+linkRow('delivery','truck','Доставка и оплата')+linkRow('shops','store','Магазины в Минске')+linkRow('service','gift','Открытка и фото')}<p>Ежедневно с 9:00 до 21:00</p><a class="phone-link" href="tel:+375291650055">${icon('phone')}+375 29 165-00-55</a><p class="hint">Тестовые заказы без оплаты и доставки.</p><a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener">Политика обработки персональных данных</a>${sellerInfo}</div>`
  if(key==='shops')return head('Магазины в Минске')+`<div class="p-scroll pad"><div class="notice row">${icon('clock')} Ежедневно с 9:00 до 21:00</div>
    ${branchCards()}${sellerInfo}</div>`
  if(key==='delivery')return head('Доставка и оплата')+`<div class="p-scroll pad info">
    <h3>Курьером по Минску</h3><small>Предварительный расчёт. Точную стоимость подтвердит флорист.</small><p>От 150 BYN доставим бесплатно. Для заказов на меньшую сумму доставка стоит 15 BYN.</p>
    <p>Если адрес неизвестен, до оплаты уточните у флориста возможность и стоимость доставки по телефону получателя.</p>
    <p>${tr('Оставить заявку можно круглосуточно. Салоны работают с 9:00 до 21:00. Назовите флористу номер букета, адрес и желаемое время. Подтвердите наличие и стоимость до оплаты.','Requests are accepted 24 hours a day. Stores open from 9 am to 9 pm. Give the florist the bouquet number, address and preferred time. Confirm availability and cost before paying.')}</p>
    <h3>${tr('Вручение в праздники','Holiday delivery')}</h3>
    <p>${tr('14 февраля, 7 и 8 марта, 30 и 31 декабря доставляем в течение дня до 22:00 по Минску. Укажите телефон получателя. Обязательно позвоним перед вручением, сохраним имя отправителя и подарок в тайне. Точное время не назначается.','On 14 February, 7–8 March and 30–31 December we deliver by 10 pm Minsk time without an exact time slot. Provide the recipient’s phone number. We call first and keep the gift and sender a surprise.')}</p>
    <h3>Самовывоз</h3><p>Бесплатно из любого из трёх магазинов. Выберите удобный адрес при оформлении.</p>
    ${linkRow('shops','map-pin','Адреса и телефоны')}
    <h3>Способы оплаты</h3><div class="notice">Тестовый заказ нельзя оплатить. Не переводите по нему деньги.</div>
    <p>При получении можно проверить выбор наличных или терминала. В форме также доступны «Халва» и безналичный расчёт.</p>
    ${payLogos}
    <p>Для онлайн-оплаты через WEBPAY предусмотрены карты Visa, Mastercard и БЕЛКАРТ. Банк может запросить подтверждение через Verified by Visa, Mastercard SecureCode или БЕЛКАРТ ИнтернетПароль.</p>
    <p>В ЕРИП магазин ищут по коду услуги 4665391. Для оплаты нужен номер подтверждённого заказа.</p>
    <p><a class="privacy-link" href="./offer.html#payment" target="_blank" rel="noopener">Порядок оплаты, отмены и возврата</a></p>
    <a class="phone-link" href="tel:+375291650055">${icon('phone')} +375 29 165-00-55</a></div>`
  return head('К вашему букету')+`<div class="p-scroll pad info"><h3>Бесплатная открытка</h3><p>При оформлении добавьте текст поздравления. Флорист подпишет открытку и вложит её в букет.</p><h3>Фото перед отправкой</h3><p>${tr('Перед отправкой пришлём фото готового букета. Скажите флористу, в какой мессенджер его отправить.','We send a photo before dispatch. Tell the florist which messenger to use.')}</p></div>`
}
const minsk=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Minsk'}))
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function slots(date,now,pick=false){
  if(!pick&&['02-14','03-07','03-08','12-30','12-31'].includes(date.slice(5)))return ['По согласованию']
  return [9,12,15,18].filter(h=>date!==iso(now)||h>now.getHours()).map(h=>h+':00 – '+(h+3)+':00')
}
function checkout(){
  const now=minsk(), first=new Date(now)
  if(now.getHours()>=18)first.setDate(now.getDate()+1)
  if(!order.date||order.date<iso(first))order.date=iso(first)
  const pick=order.method==='pickup',other=order.method==='surprise'
  const times=slots(order.date,now,pick)
  if(!times.includes(order.time))order.time=times[0]
  const check=(name,label)=>`<label class="check"><input type="checkbox" name="${name}" ${order[name]?'checked':''}>${label}</label>`
  const field=(k,label,ph='',type='text')=>`<label>${label}<input required type="${type}" name="${k}" placeholder="${ph}" value="${esc(order[k])}" maxlength="${type==='tel'?24:100}" minlength="2" autocomplete="off"></label>`
  const select=(k,label,options)=>`<label>${label}<select name="${k}">${options.map(v=>`<option value="${esc(v)}" ${order[k]===v?'selected':''}>${v}</option>`).join('')}</select></label>`
  const cost=deliveryCost()
  const blocked=i=>entries().some(([p])=>p.stock?.[i]==='pause')
  const shopOptions=shops.map(([s],i)=>`<option value="${esc(s)}" ${blocked(i)?'disabled':''} ${!blocked(i)&&s===order.shop?'selected':''}>${esc(translate(s))}${blocked(i)?tr(' · нет в наличии',' · unavailable'):''}</option>`).join('')
  const defaultShop=shops.find((s,i)=>s[0]===order.shop&&!blocked(i))||shops.find((_,i)=>!blocked(i))
  const noPickup=pick&&!defaultShop
  return head('Оформление')+`<form id="form" class="p-scroll pad" autocomplete="off" method="dialog">
    <div class="notice"><b>${tr('Тест без оплаты и доставки.','Test only. No charges or delivery.')}</b> Введите вымышленные данные. Сервер получит состав и параметры заказа, администратор — уведомление в Telegram. Контакты и адрес останутся в браузере. <a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener">О персональных данных</a><button type="button" class="morelink" data-go="sample">Заполнить пример</button></div>
    <h3>Как получить цветы</h3>
    <div class="switch row recipient-mode" role="group" aria-label="Как получить цветы"><button type="button" data-method="courier" aria-pressed="${!pick&&!other}">Мне</button><button type="button" data-method="surprise" aria-pressed="${other}">Другому человеку</button><button type="button" data-method="pickup" aria-pressed="${pick}">Самовывоз</button></div>
    ${other?'<small>Для теста придумайте имя и телефон получателя.</small>':''}
    ${pick?`<label>Магазин в Минске<select name="shop" required>${shopOptions}</select></label><div id="pickup-map">${defaultShop?mapLink(defaultShop):tr('Нет общего пункта выдачи. Выберите курьера.','No shared pickup location. Choose delivery.')}</div>`:(other?check('ask','Уточнить адрес у получателя'):'')+(other&&order.ask?'':field('address','Адрес в Минске','Улица, дом, квартира'))}
    ${other&&order.ask?`<p class="hint">${tr('До оплаты позвоните флористу. Согласуйте, что сказать получателю, и уточните стоимость после подтверждения адреса.','Call before payment to discuss what to tell the recipient and confirm the fee after checking the address.')} <a class="phone-link" href="tel:+375291650055">+375 29 165-00-55</a></p>`:''}
    <div class="when">
      <label>Дата<input type="date" name="date" required min="${iso(first)}" value="${esc(order.date)}"></label>
      ${select('time','Время',times)}
    </div>
    <small>${times[0]==='По согласованию'?tr('Вручение до 22:00 по Минску без точного времени. Обязательно позвоним получателю, не раскрывая отправителя и подарок.','Holiday delivery by 10 pm Minsk time without an exact time slot. We call the recipient first and keep the gift and sender a surprise.'):pick?tr('Самовывоз в часы работы салона, с 9:00 до 21:00.','Store pickup is available from 9 am to 9 pm.'):tr('Время минское. Интервал подтвердит флорист.','Minsk time. The florist will confirm your time slot.')}</small>
    <h3>Контакты</h3>
    ${field('name','Ваше имя','Имя')+field('phone','Ваш телефон','+375 00 000-00-00','tel')}
    ${other?field('recipient','Имя получателя')+field('recipientPhone','Телефон получателя','+375 00 000-00-00','tel'):''}
    <h3>К букету</h3>
    <label>Текст бесплатной открытки<textarea rows="2" name="card" maxlength="250" placeholder="По желанию">${esc(order.card)}</textarea></label>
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
function draw(keep=false){
  const scroll=keep?$('.p-scroll')?.scrollTop||0:0
  panel.className='panel '+current.split('-')[0]+'-panel'
  panel.innerHTML=renderPanel()
  if(!panel.open)panel.showModal()
  if(current==='search'){searchResults();get('find').focus({preventScroll:true})}
  else if(['filter','finder'].includes(current))syncFilters()
  if($('.p-scroll'))$('.p-scroll').scrollTop=scroll
  updateCounts()
}
let afterBack
function readURL(){
  const itemPath=location.pathname.match(/\/products\/(\d+)\/$/)
  let key=location.hash.slice(1)||(itemPath?'product-'+itemPath[1]:'')
  const isProduct=/^(product|zoom)-\d+$/.test(key)&&byId.has(+key.split('-')[1])
  if(!isProduct&&!['favorites','cart','search','filter','finder','sort','delivery','service','shops','checkout','menu','done'].includes(key))key=''
  if(key==='done'&&!lastOrder)key=''
  if(key==='checkout'&&!qty())key='cart'
  // A shared product URL needs a catalog entry underneath it for Back and checkout.
  if(key&&!history.state?.depth){
    history.replaceState(null,'',hrefForCategory(category))
    history.pushState({depth:1},'',panelURL(key))
  }
  if(key==='filter')draft=structuredClone(filters)
  if(key==='finder'){draft=blank();draft.delivered=filters.delivered;finderCat=0}
  if(key==='search'&&!current)searchTerm=query
  if(!key){
    if(panel.open){panel.close();panel.replaceChildren()}
    if(focusOrigin?.isConnected)focusOrigin.focus({preventScroll:true})
    focusOrigin=null
    if(current)order={}
    current=''
    pageState()
    if(afterBack){const fn=afterBack;afterBack=null;requestAnimationFrame(fn)}
    if(location.hash==='#catalog')goCatalog()
    if(location.hash==='#instagram'&&get('branches').childElementCount){
      get('instagram').scrollIntoView({block:'start'})
      history.replaceState(null,'',hrefForCategory(category))
    }
    return
  }
  if(!current)focusOrigin=document.activeElement
  current=key
  if(isProduct&&current.startsWith('product-')){visit();remember(byId.get(+current.slice(8)))}
  pageState()
  get('toast').classList.remove('visible')
  draw()
}
function openPanel(key){
  if(key===current)return
  history.pushState({depth:(history.state?.depth||0)+1},'',panelURL(key))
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
    case 'more':{
      const y=window.scrollY,first=limit
      limit+=20;render(false);window.scrollTo(0,y)
      get('products').children[first]?.querySelector('a')?.focus({preventScroll:true});break
    }
    case 'forget':seen=[];get('seen').replaceChildren();get('seen').hidden=true;break
    case 'refresh-cart':
      history.replaceState(null,'',baseURL.href+'#cart')
      location.reload();break
    case 'retry':get('availability-note').hidden=true;loadAlbums();break
    case 'quote':filters.delivered=!filters.delivered;render();break
    case 'clear-filter':draft=blank();finderCat=0;draw();break
    case 'apply':if(current==='finder'){resetList();category=finderCat}filters=draft;applyList();break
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
    case 'copy':
      if(!navigator.clipboard){prompt('Ссылка на товар',location.href);break}
      navigator.clipboard.writeText(location.href).then(()=>{el.innerHTML=icon('check');el.setAttribute('aria-label','Ссылка скопирована');setTimeout(()=>el.innerHTML=icon('share-2'),1800)}).catch(()=>prompt('Ссылка на товар',location.href));break
    default:openPanel(go)
  }
}
function click(e){
  const el=e.target.closest('button,a[data-go],a[data-cat]')
  if(!el||el.disabled||(el.type==='submit'&&el.form)||e.ctrlKey||e.metaKey||e.shiftKey)return
  e.preventDefault()
  const d=el.dataset
  if(d.slide)slide(Number(d.slide))
  else if(d.widget==='instagram')setInstagram(!instagramActive)
  else if(d.go)dispatch(d.go,el)
  else if('family'in d){resetList();category=+d.family;applyList()}
  else if('cat'in d){category=+d.cat;metric('category',category);applyList()}
  else if(d.fav){
    const id=+d.fav
    favorites=favorites.includes(id)?favorites.filter(k=>k!==id):[id,...favorites]
    save();updateCounts()
    if(current==='favorites')draw(true)
  }else if(d.change)change(+d.id,+d.change)
  else if(d.add)change(+d.add,1)
  else if(d.delete)change(+d.delete,-99)
  else if(d.sort){sort=+d.sort;applyList()}
  else if(d.remove){
    if(d.remove==='search')query=''
    else if(d.remove.startsWith('color-'))filters.colors=filters.colors.filter(k=>k!==Number(d.remove.slice(6)))
    else if(d.remove==='price')filters.min=filters.max=''
    else for(const k of ['flowers','events'])filters[k]=filters[k].filter(id=>id!==+d.remove)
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
  if(el.id==='include-cost'){draft.delivered=el.checked;syncFilters()}
  if(el.id==='find'){searchTerm=el.value;searchResults()}
  if(el.id==='min'||el.id==='max'){draft[el.id]=el.value;syncFilters()}
  if(el.form?.id==='form'&&el.name){
    const k=el.name
    order[k]=el.type==='checkbox'?el.checked:el.value
    if(k==='privacy'){
      get('privacy-error').hidden=true
      el.removeAttribute('aria-invalid')
    }
    if(k==='shop')get('pickup-map').innerHTML=mapLink(shops[el.selectedIndex])
    el.setCustomValidity('')
    if(k==='ask')draw(true)
  }
}
let attempt=null,submitting=false
async function finish(e){
  e.preventDefault()
  if(!e.target.elements.privacy?.checked){e.target.reportValidity();return}
  for(const el of e.target.querySelectorAll('input[required]')){
    if(!el.value.trim()||el.type==='tel'&&!/^\+?[\d ()-]+$/.test(el.value)||el.type==='tel'&&![10,11,12,13,9].includes(el.value.replace(/\D/g,'').length)){
      el.setCustomValidity(el.type==='tel'?(english?'Enter a valid phone number':'Введите номер телефона с кодом оператора'):(english?'Fill in this field':'Заполните поле'))
      el.reportValidity();return
    }
  }
  if(submitting)return
  const form=e.target,fields=form.elements
  const method=order.method||'courier'
  const snapshot={test:true,consent:true,method,lines:entries().map(([p,q])=>[p.id,q]),total:Math.round((total()+deliveryCost())*100),
    shop:fields.shop?.selectedIndex,date:fields.date.value,time:fields.time.value==='By arrangement'||fields.time.value==='By agreement'?'По согласованию':fields.time.value,payment:fields.payment.value,
    ask:!!fields.ask?.checked,photo:method!=='pickup'||!!fields.photo?.checked,card:!!fields.card.value.trim(),note:!!fields.message.value.trim()}
  const signature=JSON.stringify(snapshot)
  if(signature!==attempt?.signature)attempt={key:crypto.randomUUID(),signature}
  const submit=panel.querySelector('button[form=form]'),warn=get('order-error')
  submitting=true;submit.disabled=true;warn.hidden=true
  submit.textContent=english?'Sending…':'Отправляем…'
  const summary={sum:snapshot.total/100,count:items(qty()),payment:payMethods[snapshot.payment],recipient:method==='pickup'?'Самовывоз':method==='surprise'?'Сюрприз для получателя':'Доставка мне'}
  try{
    const response=await fetch(shopAPI+'/api/test-orders',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain'},body:JSON.stringify({...snapshot,key:attempt.key}),signal:AbortSignal.timeout(15000)})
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
    const message=err.message==='409'?(english?'Check product availability and prices.':'Проверьте наличие и цену товаров.'):
      err.message==='429'?(english?'Too many tests. Try again later.':'Слишком много тестов. Повторите позже.'):
      err.message==='422'?(english?'Check the date and cart (up to 30 items).':'Проверьте дату и корзину (до 30 позиций).'):
      (english?'No confirmation. Retry with this cart.':'Нет подтверждения. Повторите с этой корзиной.')
    if(warn.isConnected){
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
function start(data,names={}){
  document.addEventListener('error',e=>{
    const img=e.target
    if(img instanceof HTMLImageElement&&img.closest('.image,.mini,.suggestions,[data-gallery]')&&!img.dataset.fallback){
      const cover=img.getAttribute('src')?.match(/^(photos|thumbs)\/(\d+)\.webp$/)
      if(cover&&!img.dataset.retried){
        img.dataset.retried='1'
        img.src=(cover[1]==='photos'?'thumbs/':'photos/')+cover[2]+'.webp'
        return
      }
      img.dataset.fallback='true';img.src='assets/flower.svg';img.classList.add('no-photo')
    }
  },true)
  goods=data
  for(const p of goods){
    p.baseTags=p.tags; p.number=p.name.split('№').pop()
    const namesEn=names[p.id]
    p.namesEn=namesEn
    textIndex(p,namesEn)
    if(english&&namesEn){
      p.name=namesEn[0]+' №'+p.number
      p.title=namesEn[1]
      p.alt=p.title
      p.about=''
    }
    byId.set(p.id,p)
  }
  for(const [id,q] of Object.entries(read('bag',{}))){
    if(!/^[1-9]\d*$/.test(id)||!Number.isInteger(q)||q<1||q>99)continue
    if(byId.has(+id))cart[id]=q
    else pendingBag[id]=q
  }
  const liked=read('fav',[])
  if(Array.isArray(liked)){
    favorites=liked.filter(id=>byId.has(id))
    pendingFav=liked.filter(id=>Number.isSafeInteger(id)&&!byId.has(id))
  }
  const route=location.pathname.match(/\/catalog\/([a-z-]+)\/$/)
  if(route)category=+Object.keys(slugs).find(k=>slugs[k]===route[1])||0
  restoreSelection()
  navigation()
  bindSwipes()
  $('footer .legal-line').insertAdjacentHTML('beforeend','<button class="privacy-link" id="privacy-settings">Настройки статистики</button>')
  $('footer .legal-line').insertAdjacentHTML('beforebegin',`<section class="analytics-choice" id="analytics-choice" aria-label="Статистика" hidden>
    <p>Разрешить подсчёт просмотров, кликов и действий с корзиной? Сервер за рубежом может получить ваш IP. Витрина работает и без статистики. <a href="./privacy.html#stats" target="_blank" rel="noopener">Подробнее</a></p>
    <div><button data-stats="no">Отказаться</button><button data-stats="yes">Разрешить</button></div></section>`)
  $('footer .legal-line').insertAdjacentHTML('beforebegin','<section class="shop-info">'+sellerInfo+'<div><a class="privacy-link" href="./offer.html#payment">Способы оплаты и возврат</a>'+payLogos+'</div></section>')
  document.getElementById('preview-product')?.remove()
  if(location.hash||/\/products\/\d+\/$/.test(location.pathname))readURL()
  render();social();analytics();loadAlbums()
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
    el.focus({preventScroll:true})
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
Promise.all([fetch('./catalog.json?v=14').then(r=>r.json()),english?fetch('./assets/catalog-en.json?v=14').then(r=>r.json()).catch(()=>({})):{}]).then(args=>start(...args)).catch(err=>{
  console.error(err)
  get('products').innerHTML='<div class="empty"><p>Не удалось загрузить каталог.</p><a class="phone-link" href="tel:+375291650055">+375 29 165-00-55</a><p><a href="">Повторить загрузку</a></p></div>'
})
