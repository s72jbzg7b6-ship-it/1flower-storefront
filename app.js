'use strict'
const $ = s=>document.querySelector(s)
const get = id=>document.getElementById(id)
const icon = name=>`<svg class="ico" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`
const esc = s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const money = v=>Number(v).toLocaleString('ru-RU',{maximumFractionDigits:2})+' BYN'
const forms=(v,one,two,many)=>v+' '+(v%100>10&&v%100<15?many:v%10===1?one:v%10>1&&v%10<5?two:many)
const items=n=>forms(n,'товар','товара','товаров')
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,' ').trim()
const seoData=JSON.parse(get('catalog-meta').textContent)
const categories=[[0,'Все цветы'],[88,'Букеты',1741],[120,'В коробке',1745],[96,'В корзине',1705],[95,'В сумочке',1666],[89,'Свадебные',1780],[132,'VIP',1634],[125,'Зимние',1790]]
const flowers=[[74,'Розы'],[59,'Пионовидные розы'],[70,'Пионы'],[62,'Гортензия'],[67,'Герберы'],[65,'Орхидеи'],[71,'Эустома'],[66,'Хризантемы'],[72,'Гвоздики'],[68,'Альстромерия'],[61,'Ромашки'],[69,'Ирисы']]
const events=[[128,'День матери'],[126,'14 февраля'],[129,'8 Марта'],[131,'1 сентября'],[125,'Новый год']]
const slugs={88:'bukety',120:'v-korobke',96:'v-korzine',95:'v-sumochke',89:'svadebnye',132:'vip',125:'zimnie'}
const baseURL=new URL('./',document.baseURI)
$('base').href=baseURL.href
const hrefForCategory=k=>new URL(k?'catalog/'+slugs[k]+'/':'./',baseURL).href
const hrefForProduct=id=>new URL('products/'+id+'/',baseURL).href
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
  tagHeading(get('hero-heading'),p||category?'div':'h1')
  tagHeading(get('heading'),category&&!p?'h1':'h2')
  const title=p?(p.seoTitle||p.title+' №'+p.number+' в Минске | 1flower.by'):c?.title||seoData.title
  const description=p?(p.seoDescription||p.title+' №'+p.number+' за '+money(p.price).replace(/\s/g,' ') +'. Фото, доставка по Минску или самовывоз из трёх магазинов 1flower.by.'):c?.description||seoData.description
  document.title=title
  $('link[rel=canonical]').href=target
  $('meta[name=description]').content=description
  for(const [name,value] of Object.entries({title,description,url:target,type:p?'product':'website',image:new URL(p?'photos/'+p.id+'.webp':c?.image||'assets/hero-1200.webp',baseURL).href}))$('meta[property="og:'+name+'"]').content=value
  if(!current&&location.href!==target&&!['#instagram','#catalog'].includes(location.hash))history.replaceState(null,'',target)
}
function updateCatalogTitle(){
  const c=category&&seoData.categories[category]
  const title=c?.heading||'Каталог цветов'
  get('heading').textContent=title
  $('.hero').hidden=!!category
  const intro=get('category-text')
  intro.hidden=!(c?.text||(!category&&seoData.text))
  intro.textContent=c?.text||(!category&&seoData.text)||''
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
const blank=()=>({min:'',max:'',flowers:[],events:[]})
let goods=[],byId=new Map(),category=0,sort=0,query='',filters=blank(),draft,limit=20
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
const deliveryCost=()=>order.method==='pickup'||total()>=150?0:15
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
  get('categories').innerHTML=categories.map(([id,n,p])=>`<a class="chip" href="${hrefForCategory(id)}" data-cat="${id}">${p?`<img src="thumbs/${p}.webp" alt="">`:icon('layout-grid')}${n}</a>`).join('')
}
function match(p,q){
  return norm(q).split(' ').every(k=>/^\d+$/.test(k)?p.number.includes(k):p.search.includes(k))
}
function selected(f=filters,q=query,cat=category){
  const list=goods.filter(p=>(!cat||p.tags.includes(cat))&&(!q||match(p,q))&&
    (!f.min||p.price>=+f.min)&&(!f.max||p.price<=+f.max)&&
    [f.flowers,f.events].every(group=>!group.length||group.some(k=>p.tags.includes(k))))
  if(sort)list.sort((a,b)=>sort===1?a.price-b.price:sort===2?b.price-a.price:b.id-a.id)
  return list
}
function fav(p){return `<button type="button" class="round fav" data-fav="${p.id}" aria-label="В избранное">${icon('heart')}</button>`}
function control(p){
  const q=cart[p.id]||0
  return q?`<div class="step"><button data-change="-1" data-id="${p.id}" aria-label="Уменьшить количество">${icon('minus')}</button><b>${q}</b><button data-change="1" data-id="${p.id}" aria-label="Увеличить количество" ${q>=99?'disabled':''}>${icon('plus')}</button></div>`:
    `<button class="add" data-add="${p.id}" aria-label="Добавить ${esc(p.name)} в корзину">${icon('plus')}<span>В корзину</span></button>`
}
function cardControl(p){
  return control(p)+(cart[p.id]?`<button class="in-bag" data-go="cart" aria-label="В корзине ${cart[p.id]}">${icon('shopping-bag')}<i>${cart[p.id]}</i></button>`:'')
}
function card(p,i){
  return `<article class="card" role="listitem">
    <a class="open" href="${hrefForProduct(p.id)}" data-go="product-${p.id}">
      <div class="image"><img width="560" height="560" src="thumbs/${p.id}.webp" alt="${esc(p.alt||p.title+' №'+p.number)}" loading="${i<4?'eager':'lazy'}" decoding="async"></div>
      <small>№${esc(p.number)}</small><h3>${esc(p.title)}</h3>
    </a>
    ${fav(p)}
    <div class="buy row"><strong>${money(p.price)}</strong><div data-control="${p.id}">${cardControl(p)}</div></div>
  </article>`
}
function empty(ico,title,note,cta,go){
  return `<div class="empty">${icon(ico)}<h3>${title}</h3><p>${note}</p><button class="primary" data-go="${go}">${cta}</button></div>`
}
function render(reset=true){
  if(reset)limit=20
  updateCatalogTitle()
  pageState()
  const list=selected()
  get('count').textContent=list.length
  get('sortName').textContent=sorts[sort]
  const n=filters.flowers.length+filters.events.length+Number(!!(filters.min||filters.max))
  $('#filter i').hidden=!n
  $('#filter i').textContent=n
  get('filter').classList.toggle('active',!!n)
  for(const el of document.querySelectorAll('[data-cat]'))el.setAttribute('aria-pressed',String(+el.dataset.cat===category))
  const tag=(k,t)=>`<button data-remove="${k}">${esc(t)} ${icon('x')}</button>`
  const price=[filters.min?'от '+filters.min:'',filters.max?'до '+filters.max:''].join(' ').trim()
  get('applied').innerHTML=(query?tag('search','«'+query+'»'):'')+(price?tag('price',price+' BYN'):'')+
    [...filters.flowers,...filters.events].map(k=>tag(k,labels.get(k))).join('')+
    (n||query?'<button class="clear" data-go="reset">Сбросить всё</button>':'')
  get('products').innerHTML=list.length?list.slice(0,limit).map(card).join(''):empty('search','Ничего не нашли','Попробуйте другой запрос или измените фильтры.','Сбросить всё','reset')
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
function change(id,by){
  if(!byId.has(id))return
  const count=Math.max(0,Math.min(99,(cart[id]||0)+by))
  if(count)cart[id]=count
  else delete cart[id]
  if(!qty())order={}
  save()
  for(const el of document.querySelectorAll(`[data-control="${id}"]`))el.innerHTML=cardControl(byId.get(id))
  if(current==='cart')draw(true)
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
const shipping=price=>price>=150?'Бесплатная доставка по Минску':'Доставка по Минску · 15 BYN'
function product(p){
  const n=cart[p.id]||0
  return `<div class="product">
    <div class="over row">${round('back','arrow-left','Назад')}<div class="row">${round('copy','share-2','Скопировать ссылку')+fav(p)+round('close','x','Закрыть')}</div></div>
    <div class="p-scroll">
      <button class="full-photo" data-go="zoom-${p.id}" aria-label="Увеличить фотографию">
        <img src="photos/${p.id}.webp" alt="${esc(p.alt||p.title+' №'+p.number)}"><span class="round">${icon('zoom-in')}</span>
      </button>
      <div class="product-text">
        <small>${esc(p.name)}</small>
        <h1 id="dialogTitle">${esc(p.title)}</h1>
        <strong class="bigprice">${money(p.price)}</strong>
        ${p.about?`<p>${esc(p.about)}</p>`:''}
        <p>Флорист уточнит наличие цветов и согласует с вами возможные замены. Оттенки могут немного отличаться от фото.</p>
        <div class="details">
          ${linkRow('delivery','truck',shipping(p.price))}
          ${linkRow('shops','store','Самовывоз из трёх магазинов')}
          ${linkRow('service','mail','Открытка и фото букета в подарок')}
        </div>
      </div>
    </div>
    ${foot(n?control(p)+next('cart','Корзина · '+money(total())):`<button class="primary wide" data-add="${p.id}">${icon('shopping-bag')} Добавить · ${money(p.price)}</button>`)}
  </div>`
}
const compact=p=>`<a href="${hrefForProduct(p.id)}" data-go="product-${p.id}" class="mini"><img src="thumbs/${p.id}.webp" alt=""><span><small>${esc(p.name)}</small>${esc(p.title)}<strong>${money(p.price)}</strong></span></a>`
function bag(){
  if(!qty())return head('Корзина')+empty('shopping-bag','Корзина пуста','Добавьте цветы из каталога, чтобы собрать заказ.','Перейти в каталог','catalog')
  const rows=entries().map(([p,q])=>`<article class="bag-item">${compact(p)}<button data-delete="${p.id}" aria-label="Удалить из корзины">${icon('trash-2')}</button><div class="row">${control(p)}<b>${money(p.price*q)}</b></div></article>`).join('')
  return head('Корзина')+`<div class="p-scroll pad">
    <div class="notice row">${icon('truck')}${total()<150?`До бесплатной доставки ещё ${money(150-total())}`:shipping(total())}</div>
    ${rows}
    <button class="morelink" data-go="catalog">${icon('plus')} Добавить цветы</button>
    <p class="hint">Тестовый заказ останется в этом браузере. Магазин его не получит.</p>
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
const filterCount=()=>selected(draft).length
function filtersPanel(){
  const opt=(arr,group)=>arr.map(([k,t])=>`<button data-group="${group}" data-k="${k}" aria-pressed="${draft[group].includes(k)}">${t}</button>`).join('')
  return head('Фильтры')+`<div class="p-scroll pad">
    <h3>Цена, BYN</h3>
    <div class="range row"><label>От<input type="number" min="0" step="any" inputmode="decimal" id="min" value="${draft.min}" placeholder="60"></label><span>—</span><label>До<input type="number" min="0" step="any" inputmode="decimal" id="max" value="${draft.max}" placeholder="4 000"></label></div>
    <div class="tags options">${[[0,100],[100,150],[150,250],[250,0]].map(([l,h])=>`<button data-range="${l},${h}">${!l?'До '+h:!h?'От '+l:l+' – '+h}</button>`).join('')}</div>
    <p id="rangeError" role="alert"></p>
    <h3>Цветы</h3><div class="tags options">${opt(flowers,'flowers')}</div>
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
function about(key){
  if(key==='menu')return head('1flower.by')+`<div class="p-scroll pad">${linkRow('catalog','layout-grid','Каталог цветов')+linkRow('delivery','truck','Доставка и оплата')+linkRow('shops','store','Магазины в Минске')+linkRow('service','gift','Открытка и фото')}<p>Ежедневно с 9:00 до 21:00</p><a class="phone-link" href="tel:+375291650055">${icon('phone')}+375 29 165-00-55</a><p class="hint">Тестовая версия. Заказы не отправляются.</p><a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener">Политика обработки персональных данных</a></div>`
  if(key==='shops')return head('Магазины в Минске')+`<div class="p-scroll pad"><div class="notice row">${icon('clock')} Ежедневно с 9:00 до 21:00</div>
    ${branchCards()}</div>`
  if(key==='delivery')return head('Доставка и оплата')+`<div class="p-scroll pad info">
    <h3>Курьером по Минску</h3><p>От 150 BYN доставим бесплатно. Для заказов на меньшую сумму доставка стоит 15 BYN.</p>
    <p>Если вы не знаете адрес получателя, укажите его телефон. Флорист согласует с ним место вручения.</p>
    <h3>Самовывоз</h3><p>Бесплатно из любого из трёх магазинов. Выберите удобный адрес при оформлении.</p>
    ${linkRow('shops','map-pin','Адреса и телефоны')}
    <h3>Оплата</h3><p>В тестовой версии оплата отключена. Наличие цветов, время доставки и способ оплаты реального заказа можно уточнить по телефону.</p>
    <a class="phone-link" href="tel:+375291650055">${icon('phone')} +375 29 165-00-55</a></div>`
  return head('К вашему букету')+`<div class="p-scroll pad info"><h3>Бесплатная открытка</h3><p>При оформлении добавьте текст поздравления. Флорист подпишет открытку и вложит её в букет.</p><h3>Фото перед отправкой</h3><p>Отметьте при оформлении, если хотите увидеть готовую композицию перед вручением.</p></div>`
}
const minsk=()=>new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Minsk'}))
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function slots(date,now){
  if(['02-14','03-07','03-08','12-30','12-31'].includes(date.slice(5)))return ['По согласованию']
  return [9,12,15,18].filter(h=>date!==iso(now)||h>now.getHours()).map(h=>h+':00 – '+(h+3)+':00')
}
function checkout(){
  const now=minsk(), first=new Date(now)
  if(now.getHours()>=18)first.setDate(now.getDate()+1)
  if(!order.date||order.date<iso(first))order.date=iso(first)
  const times=slots(order.date,now)
  const pick=order.method==='pickup'
  const check=(name,label)=>`<label class="check"><input type="checkbox" name="${name}" ${order[name]?'checked':''}>${label}</label>`
  const field=(k,label,ph='',type='text')=>`<label>${label}<input required type="${type}" name="${k}" placeholder="${ph}" value="${esc(order[k])}" maxlength="${type==='tel'?24:100}" minlength="2" autocomplete="off"></label>`
  const select=(k,label,options)=>`<label>${label}<select name="${k}">${options.map(v=>`<option ${order[k]===v?'selected':''}>${v}</option>`).join('')}</select></label>`
  const cost=deliveryCost()
  return head('Оформление')+`<form id="form" class="p-scroll pad" autocomplete="off" method="dialog">
    <div class="notice">Это тест. Используйте вымышленные данные. <a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener">О персональных данных</a><button type="button" class="morelink" data-go="sample">Заполнить пример</button></div>
    <h3>Как получить цветы</h3>
    <div class="switch row"><button type="button" data-method="courier" aria-pressed="${!pick}">Доставка</button><button type="button" data-method="pickup" aria-pressed="${pick}">Самовывоз</button></div>
    ${pick?select('shop','Магазин в Минске',shops.map(s=>s[0]))+`<div id="pickup-map">${mapLink(shops.find(s=>s[0]===order.shop)||shops[0])}</div>`:check('ask','Уточнить адрес у получателя')+(order.ask?'':field('address','Адрес в Минске','Улица, дом, квартира'))}
    <div class="when">
      <label>Дата<input type="date" name="date" required min="${iso(first)}" value="${esc(order.date)}"></label>
      ${select('time','Время',times)}
    </div>
    <small>Время минское. Интервалы в тестовой версии примерные.</small>
    <h3>Контакты</h3>
    ${field('name','Ваше имя','Имя')+field('phone','Ваш телефон','+375 00 000-00-00','tel')}
    ${pick?'':(order.ask?'':check('other','Цветы получит другой человек'))+(order.other||order.ask?field('recipient','Имя получателя')+field('recipientPhone','Телефон получателя','+375 00 000-00-00','tel'):'')}
    <h3>К букету</h3>
    <label>Текст бесплатной открытки<textarea rows="2" name="card" maxlength="250" placeholder="По желанию">${esc(order.card)}</textarea></label>
    ${check('photo','Прислать фото перед отправкой')}
    <label>Комментарий к заказу<textarea rows="2" name="message" maxlength="300" placeholder="Пожелания флористу">${esc(order.message)}</textarea></label>
    <div class="summary"><span>${items(qty())}</span>${money(total())}</div><div class="summary"><span>${pick?'Самовывоз':'Доставка'}</span>${cost?money(cost):'Бесплатно'}</div>
    </form>`+foot(`<div class="summary"><span>Итого</span><strong>${money(total()+cost)}</strong></div>
      <label class="check privacy-check">
        <input type="checkbox" required form="form" name="privacy" autocomplete="off" aria-describedby="privacy-error" ${order.privacy?'checked':''}>
        <span>Даю согласие на обработку персональных данных согласно <a class="privacy-link" href="./privacy.html" target="_blank" rel="noopener noreferrer">политике магазина</a></span>
      </label>
      <p class="privacy-error" id="privacy-error" role="alert" hidden>Для оформления заказа отметьте согласие.</p>
      <button type="submit" form="form" class="primary wide">Оформить тестовый заказ</button>`)
}
function renderPanel(){
  const [key,id]=current.split('-'),p=byId.get(+id)
  switch(key){
    case 'product':return product(p)
    case 'zoom':return `<div class="zoom"><h2 class="sr" id="dialogTitle">${esc(p.name)}</h2>${round('back','x','Закрыть фото')}<img src="photos/${p.id}.webp" alt="${esc(p.title)}"></div>`
    case 'favorites':return head('Избранное')+(favorites.length?`<div class="p-scroll pad"><div class="grid" role="list">${favorites.map(id=>byId.get(id)).map(card).join('')}</div></div>`+foot(next('catalog','Вернуться в каталог')):empty('heart','Здесь будут ваши цветы','Нажмите на сердечко, чтобы отложить понравившиеся букеты.','Выбрать цветы','catalog'))
    case 'cart':return bag()
    case 'checkout':return checkout()
    case 'done':return head('Готово')+empty('circle-check','Тестовый заказ оформлен',`${lastOrder.count} · ${money(lastOrder.sum)}<br>Заказ не отправлен в магазин. Деньги не списаны.`,'Вернуться в магазин','home')
    case 'sort':return head('Сортировка')+`<div class="p-scroll pad">${sorts.map((s,i)=>`<button class="linkrow" data-sort="${i}" aria-pressed="${i===sort}"><span>${s}</span>${sort===i?icon('check'):''}</button>`).join('')}</div>`
    case 'filter':return filtersPanel()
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
  else if(current==='filter')syncFilters()
  if($('.p-scroll'))$('.p-scroll').scrollTop=scroll
  updateCounts()
}
let afterBack
function readURL(){
  const itemPath=location.pathname.match(/\/products\/(\d+)\/$/)
  let key=location.hash.slice(1)||(itemPath?'product-'+itemPath[1]:'')
  const isProduct=/^(product|zoom)-\d+$/.test(key)&&byId.has(+key.split('-')[1])
  if(!isProduct&&!['favorites','cart','search','filter','sort','delivery','service','shops','checkout','menu','done'].includes(key))key=''
  if(key==='done'&&!lastOrder)key=''
  if(key==='checkout'&&!qty())key='cart'
  // A shared product URL needs a catalog entry underneath it for Back and checkout.
  if(key&&!history.state?.depth){
    history.replaceState(null,'',hrefForCategory(category))
    history.pushState({depth:1},'',panelURL(key))
  }
  if(key==='filter')draft=structuredClone(filters)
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
    case 'instagram':closeAll(()=>get('instagram').scrollIntoView({block:'start'}));break
    case 'catalog':closeAll(goCatalog);break
    case 'close':closeAll();break
    case 'back':back();break
    case 'reset':resetList();applyList();break
    case 'more':{const y=window.scrollY;limit+=20;render(false);window.scrollTo(0,y);break}
    case 'clear-filter':draft=blank();draw();break
    case 'apply':filters=draft;applyList();break
    case 'erase':searchTerm=get('find').value='';get('find').focus();searchResults();break
    case 'results':resetList();query=searchTerm.trim();applyList();break
    case 'sample':
      Object.assign(order,{name:'Тестовый клиент',phone:'+375 00 000-00-00',recipient:'Получатель',recipientPhone:'+375 00 000-00-01',address:'Тестовая улица, д. 1'})
      draw(true);el=get('form');el.querySelector('[data-go=sample]').textContent='Пример заполнен ✓';break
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
  if(d.widget==='instagram')setInstagram(!instagramActive)
  else if(d.go)dispatch(d.go,el)
  else if('cat'in d){category=+d.cat;applyList()}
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
    else if(d.remove==='price')filters.min=filters.max=''
    else for(const k of ['flowers','events'])filters[k]=filters[k].filter(id=>id!==+d.remove)
    applyList()
  }else if(d.suggest){searchTerm=get('find').value=d.suggest;searchResults()}
  else if(d.group){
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
    if(['ask','other'].includes(k))draw(true)
  }
}
function finish(e){
  e.preventDefault()
  if(!e.target.elements.privacy?.checked){e.target.reportValidity();return}
  for(const el of e.target.querySelectorAll('input[required]')){
    if(!el.value.trim()||el.type==='tel'&&!/^\+?[\d ()-]+$/.test(el.value)||el.type==='tel'&&![10,11,12,13,9].includes(el.value.replace(/\D/g,'').length)){
      el.setCustomValidity(el.type==='tel'?'Введите номер телефона с кодом оператора':'Заполните поле')
      el.reportValidity();return
    }
  }
  lastOrder={sum:total()+deliveryCost(),count:items(qty())}
  cart={};order={};save();render(false)
  closeAll(()=>openPanel('done'))
}
function start(data){
  goods=data
  for(const p of goods){
    p.number=p.name.split('№').pop()
    p.search=norm([p.title,p.name,...p.tags.map(t=>labels.get(t)),...p.extra].join(' '))
    byId.set(p.id,p)
  }
  cart=Object.fromEntries(Object.entries(read('bag',{})).filter(([id,q])=>byId.has(+id)&&Number.isInteger(q)&&q>=1&&q<=99))
  const liked=read('fav',[])
  if(Array.isArray(liked))favorites=liked.filter(id=>byId.has(id))
  const route=location.pathname.match(/\/catalog\/([a-z-]+)\/$/)
  if(route)category=+Object.keys(slugs).find(k=>slugs[k]===route[1])||0
  navigation()
  document.getElementById('preview-product')?.remove()
  if(location.hash||/\/products\/\d+\/$/.test(location.pathname))readURL()
  render();social()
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
  const observe=new IntersectionObserver(([entry])=>get('bar').classList.toggle('scrolled',!entry.isIntersecting||!!category),{rootMargin:'-70px 0px 0px 0px'})
  observe.observe($('.hero'))
  if(location.hash==='#catalog'||location.hash==='#instagram')readURL()
}
fetch('./catalog.json').then(r=>r.json()).then(start).catch(err=>{
  console.error(err)
  get('products').innerHTML='<p>Не удалось загрузить каталог. <a href="./">Обновить страницу</a></p>'
})
