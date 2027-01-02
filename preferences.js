'use strict'
const english=(()=>{try{return localStorage.getItem('1flower.lang')==='en'}catch{return false}})()
// Start both independent requests while the browser parses the storefront.
const shopAPI=location.hostname==='127.0.0.1'?location.origin:'https://oneflower-catalog-studio.daringlily3.chatgpt.site'
// The scheduled snapshot aligns preloads with the selected built-in photo.
// Both sets remain available if a store switches before the next refresh.
const bannerSet=name=>[960,1200,1500,2050].map(w=>`assets/${name}-${w}.webp ${w}w`).join(', ')
const bouquetSources=bannerSet('hero-1220'),originalSources=bannerSet('hero')
let releaseBanner
function watchBanner(banner){
 // currentSrc can still refer to the previous photo while the new one loads.
 const sources=banner.dataset.srcset||banner.srcset||banner.src
 const urls=sources.split(', ').map(item=>new URL(item.split(' ')[0],document.baseURI).href)
 const ready=()=>banner.complete&&banner.naturalWidth>0&&urls.includes(banner.currentSrc)
 async function reveal(){
   if(!ready())return
   // Loading may finish before the browser has pixels ready to paint.
   try{await banner.decode()}catch{}
   if(banner.onload!==reveal||!ready())return
   banner.classList.add('photo-ready')
   showHero()
 }
 banner.onload=reveal
 if(!ready())banner.classList.remove('photo-ready')
 else reveal() // The matching preload may have finished before the catalog.
}
function renderBanner(b){
 const banner=document.querySelector('.hero .banner')
 if(!banner)return
 releaseBanner?.()
 const asset=key=>shopAPI+'/api/design/'+key
 const mobile=matchMedia('(max-width:760px)')
 function select(src,sources,custom=false){
   banner.classList.toggle('custom-banner',custom)
   // Keep the backdrop deferred behind a full-screen product on mobile.
   const prefix=banner.dataset.src?'data-':''
   // A single-candidate srcset also avoids briefly fetching the previous
   // desktop src in WebKit when switching to an upload or the backup.
   for(const [name,value] of [['srcset',sources||src],['src',src]]){
     const attr=prefix+name
     if(banner.getAttribute(attr)!==value)banner.setAttribute(attr,value)
   }
   watchBanner(banner)
 }
 function original(){
   banner.onerror=()=>{
     banner.onerror=showHero
     select(mobile.matches?'assets/hero-1200.webp':'assets/hero-2050.webp')
     if(!banner.dataset.src&&banner.complete&&!banner.naturalWidth)showHero()
   }
   select('assets/hero-2050.webp',originalSources)
   if(!banner.dataset.src&&banner.complete&&!banner.naturalWidth)banner.onerror?.()
 }
 function choose(){
   const key=mobile.matches&&b?.mobileBanner||b?.banner
   if(!key)return original()
   if(key==='hero-1220-2050.webp'||key==='hero-1220-1200.webp'){
     // If a CDN edge is missing the new file, retry the same photo at its source.
     banner.onerror=()=>{
       banner.onerror=original
       select(asset(key))
     }
     select('assets/hero-1220-2050.webp',bouquetSources)
     if(!banner.dataset.src&&banner.complete&&!banner.naturalWidth)banner.onerror()
   }else{
     banner.onerror=original
     select(asset(key),null,true)
   }
 }
 choose()
 mobile.addEventListener('change',choose)
 releaseBanner=()=>mobile.removeEventListener('change',choose)
}
// Only use public image keys, never URLs or text from a header. With an
// older server or edited copy, app.js selects the hero from the full response.
function startBanner(headers){
 const hint=headers.get('X-Flower-Banner')
 if(!hint)return
 let keys
 try{keys=JSON.parse(hint)}catch{return}
 if(!Array.isArray(keys)||keys.length!==2||!keys.every(k=>k===null||
   typeof k==='string'&&/^(?:hero-1220-(?:1200|2050)\.webp|[0-9a-f]{64}\.(?:jpg|webp|png))$/.test(k)))return
 const [banner,mobileBanner]=keys
 function start(){
   if(!releaseBanner)renderBanner({banner,mobileBanner})
 }
 // HTML can arrive in chunks. Wait for the end of the hero, not the
 // deferred scripts or the rest of the document.
 if(document.getElementById('catalog'))return start()
 const observer=new MutationObserver(()=>{
   if(!document.getElementById('catalog'))return
   observer.disconnect()
   start()
 })
 observer.observe(document.documentElement,{childList:true,subtree:true})
}

// Keep timeouts active through body consumption. A stalled static file
// should not block fallback to the full catalog or the retry action.
async function readJSON(url,options={},controller=new AbortController(),onHeaders,timeout=6000){
 const timer=setTimeout(()=>controller.abort(),timeout)
 try{
   const r=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',...options,signal:controller.signal})
   if(!r.ok)throw Error('HTTP '+r.status)
   onHeaders?.(r.headers)
   return await r.json()
 }finally{clearTimeout(timer)}
}
const stringList=value=>Array.isArray(value)&&value.every(v=>typeof v==='string')
function unpackShowcase(view){
 const record=o=>o&&typeof o==='object'&&!Array.isArray(o)
 if(!record(view)||!record(view.changes)||!record(view.albums)||!Array.isArray(view.removed)||
    !view.removed.every(Number.isSafeInteger)||!Array.isArray(view.points)||!view.points.every(record)||
    !Object.values(view.albums).every(a=>stringList(a)&&a.length>0&&a.length<=10&&a.every(k=>k==='cover'||/^[a-f0-9]{64}\.(jpg|webp|png)$/.test(k)))||
    view.branding&&!Array.isArray(view.branding.changed)||view.format!==undefined&&view.format!==1)
   throw Error('Invalid showcase')
 const removed=new Set(view.removed)
 for(const [id,p] of Object.entries(view.changes)){
   if(!record(p)||!/^\d+$/.test(id)||removed.has(+id))throw Error('Invalid product')
   if(view.format===1){
     if(Array.isArray(p.alt)){
       if(p.alt.length!==1||typeof p.alt[0]!=='string')throw Error('Invalid photo label')
       p.alt=p.title+p.alt[0]
     }
     if(p.seoTitle===1)p.seoTitle=p.alt+' | 1flower.by'
     if(p.seoDescription===1)p.seoDescription=p.about
   }
   if(!p.title||typeof p.title!=='string'||typeof p.about!=='string'||!stringList(p.extra)||
      !Array.isArray(p.tags)||!p.tags.every(Number.isInteger)||
      ['name','alt','seoTitle','seoDescription','decor'].some(k=>p[k]!==undefined&&typeof p[k]!=='string')||
      p.parts!==undefined&&!stringList(p.parts)||
      p.stock!==undefined&&!stringList(p.stock)||p.price!==undefined&&!(Number.isFinite(p.price)&&p.price>0))
     throw Error('Invalid product fields')
 }
 delete view.format
 return view
}
// Only the live endpoint negotiates the compact format. Old servers and
// the static fallback still return the same complete records as before.
async function readShowcase(url,controller,onHeaders){
 const live=url===shopAPI+'/api/showcase'
 const headers=live?{Accept:'application/vnd.1flower.catalog-v1+json, application/json'}:{}
 const view=unpackShowcase(await readJSON(url,{headers,cache:'no-cache',priority:live?'high':'low'},controller,onHeaders))
 const base=await baseCatalog
 const removed=new Set(view.removed)
 if(base.some(p=>!view.changes[p.id]&&!removed.has(p.id)))throw Error('Incomplete showcase')
 return view
}
async function loadShowcase(){
 // Give fast live responses priority. A slow API must not hold up browsing.
 let receiving=false
 const live=readShowcase(shopAPI+'/api/showcase',undefined,headers=>{
   receiving=true
   startBanner(headers)
 }).catch(error=>{
   console.warn('Live catalog unavailable',error)
   return null
 })
 // A stalled connection needs a fallback sooner than an active download.
 const wait=ms=>Promise.race([live,new Promise(resolve=>setTimeout(resolve,ms))])
 let first=await wait(700)
 if(first===undefined&&receiving)first=await wait(900)
 if(first)return {view:first}
 const spare=new AbortController()
 const snapshot=readShowcase('./assets/showcase.json',spare).catch(()=>null)
 // If one source fails, keep waiting for the other.
 const primary=live.then(view=>view?{view}:snapshot.then(view=>({view,live})))
 const fallback=snapshot.then(view=>view?{view,live}:primary)
 const result=await Promise.race([primary,fallback])
 if(!result.live)spare.abort()
 if(!result.view)throw Error('Catalog unavailable')
 return result
}

function validCatalog(rows){
 if(!Array.isArray(rows)||!rows.length||!rows.every(p=>Number.isSafeInteger(p?.id)&&p.id>0&&typeof p.name==='string'&&
    Number.isFinite(p.price)&&p.price>0&&Array.isArray(p.tags)&&p.tags.every(Number.isInteger))||new Set(rows.map(p=>p.id)).size!==rows.length)
   throw Error('Invalid base catalog')
 return rows
}
const catalogPage=document.currentScript?.hasAttribute('data-catalog')
const baseCatalog=catalogPage?readJSON('./assets/catalog-core.json?v=50',{},undefined,undefined,4000)
 .then(validCatalog).catch(()=>readJSON('./catalog.json?v=19').then(validCatalog)):null
async function storefrontData(){
 const names=english?readJSON('./assets/catalog-en.json?v=16',{},undefined,undefined,4000)
   .then(rows=>Object.fromEntries(Object.entries(rows).filter(([,v])=>stringList(v)&&v.length>=2))).catch(()=>({})):{}
 return Promise.all([baseCatalog,names,loadShowcase()])
}
// Warm the static photo in parallel with live visibility and price checks.
// Keep the shared product shell free of per-item content.
function warmProductPhoto(){
 const id=location.pathname.match(/\/products\/(\d+)\/$/)?.[1]
 if(id&&!location.hash&&!navigator.connection?.saveData){
   const hint=document.createElement('link')
   hint.rel='preload'
   hint.as='image'
   hint.fetchPriority='high'
   hint.href='photos/'+id+'.webp'
   document.head.append(hint)
 }
}
const initialStore=catalogPage?storefrontData():null
// Mobile waits for the application script before competing for bandwidth.
if(initialStore&&matchMedia('(min-width:761px)').matches)warmProductPhoto()
initialStore?.catch(()=>{}) // app.js renders a retry action on failure

const messages=new Map(`Не удалось загрузить каталог.|Unable to load the catalog.
Повторить загрузку|Retry
Управление|Administration
Наш магазин|Our store
Букеты наших флористов|Bouquets by our florists
Загружаем публикации…|Loading posts…
Открыть публикации в Instagram|View posts on Instagram
Отключить Instagram|Disable Instagram
При включении Instagram получит ваш IP-адрес и сведения о браузере. Возможны cookies и обработка за рубежом.|If enabled, Instagram receives your IP address and browser information. Cookies and processing abroad may apply.
Здесь будут ваши цветы|Your favourite flowers will appear here
ООО «Цикас»|Cycas LLC
Публичная оферта|Terms of sale
Политика обработки персональных данных|Privacy policy
Ежедневно с 9:00 до 21:00|Daily from 9 am to 9 pm
WEBPAY, Mastercard, Mastercard SecureCode, Visa, Verified by Visa, БЕЛКАРТ, БЕЛКАРТ ИнтернетПароль|WEBPAY, Mastercard, Mastercard SecureCode, Visa, Verified by Visa, BELKART, BELKART Internet Password
Заявку можно оставить круглосуточно. Часы работы указаны у каждого магазина. На 14 февраля, 7 и 8 марта, 30 и 31 декабря точное время не назначается. Курьер вручит букет в течение дня до 22:00 по Минску после звонка получателю.|Requests are welcome 24 hours a day. Check each store for opening hours. On 14 February, 7–8 March and 30–31 December we call the recipient first and deliver by 10 pm Minsk time, without an exact time slot.
Заявку можно оставить круглосуточно. Часы работы указаны у каждого магазина. На 14 февраля, 7 и 8 марта, 30 и 31 декабря точное время не назначается. Курьер вручит букет в течение дня до 22:00 после звонка получателю.|Requests are welcome 24 hours a day. Check each store for opening hours. On 14 February, 7–8 March and 30–31 December we call the recipient first and deliver by 10 pm Minsk time, without an exact time slot.
Перейти к товарам|Skip to products
Минск|Minsk
Доставка и оплата|Delivery and payment
Наши магазины|Our stores
Тестовая витрина|Preview
· заказы не отправляются|· no real orders
1flower.by — на главную|1flower.by — home
Наш Instagram|Our Instagram
Позвонить в 1flower|Call 1flower
Меню|Menu
Категории|Categories
Навигация|Navigation
Каталог|Catalog
Поиск по каталогу|Search catalog
Найти букет, цветок или номер|Search bouquets, flowers or item numbers
Ежедневно с 9:00 до 21:00|Daily, 9 am – 9 pm
Цветы|Flowers
с доставкой|delivered
в Минске|in Minsk
Бесплатная доставка от 150 BYN|Free delivery from BYN 150
Выбрать букет|Shop bouquets
Каталог цветов|Flower catalog
Фильтры|Filters
Сортировка|Sort by
Рекомендуем|Recommended
Сначала дешевле|Price: low to high
Сначала дороже|Price: high to low
Сначала новые|Newest first
Все цветы|All flowers
Букеты|Bouquets
В коробке|In boxes
В корзине|In baskets
В сумочке|In bags
Свадебные|Bridal
Зимние|Winter
В корзину|Add to cart
Выбрать|Choose
Доставка по Минску|Minsk delivery
Бесплатно от 150 BYN|Free from BYN 150
Фото перед отправкой|Photo before dispatch
Покажем готовый букет|See your finished bouquet
Открытка в подарок|Free greeting card
Добавьте свои пожелания|Add your message
Магазины в Минске|Our Minsk stores
ул. Чкалова, 9, корп. 2|9/2 Chkalova Street
пр-т Дзержинского, 127|127 Dzerzhinskogo Avenue
ул. Петра Мстиславца, 18|18 Petra Mstislavtsa Street
Цветы · м. Институт культуры|Tsvety · Institut Kultury station
Алисия Цветы · м. Малиновка|Alisia Flowers · Malinovka station
Алисия Цветы МАЯК · м. Восток|Alisia Flowers MAYAK · Vostok station
Алисия Цветы · м. Восток|Alisia Flowers · Vostok station
Яндекс Карты|Yandex Maps
Рейтинг в Яндексе|Yandex rating
Мы в Instagram|On Instagram
Букеты наших флористов|Our florists’ bouquets
Посмотрите новые работы из профиля @1flowerby прямо здесь.|Explore new arrangements from @1flowerby here.
Показать публикации|Show posts
При включении Instagram получит ваш IP-адрес и сведения о браузере. Возможны cookies и обработка за рубежом.|If enabled, Instagram receives your IP address and browser details. Cookies and processing abroad may apply.
Отключить Instagram|Disable Instagram
Загружаем публикации…|Loading posts…
Открыть публикации в Instagram|View posts on Instagram
Подробнее|Learn more
Наверх|Back to top
1flower.by · Минск · Тестовая версия магазина. Заказы и оплата отключены.|1flower.by · Minsk · Store preview. Orders and payments are disabled.
Политика обработки персональных данных|Privacy policy
Вход|Sign in
Главная|Home
Корзина|Cart
Избранное|Favorites
Добавить в избранное|Add to favorites
В избранное|Save to favorites
Убрать из избранного|Remove from favorites
Удалить из корзины|Remove from cart
Уменьшить количество|Decrease quantity
Увеличить количество|Increase quantity
Удалить все экземпляры|Remove all units
Добавлено в корзину|Added to cart
Закрыть|Close
Назад|Back
Увеличить фотографию|Enlarge image
Предыдущее фото|Previous photo
Следующее фото|Next photo
Закрыть фото|Close photo
Скопировать ссылку|Copy link
Ссылка скопирована|Link copied
Флорист уточнит наличие цветов и согласует с вами возможные замены. Оттенки могут немного отличаться от фото.|Your florist will confirm availability and discuss any substitutions with you. Shades may vary slightly from the photo.
Бесплатная доставка по Минску|Free delivery in Minsk
Доставка по Минску · 15 BYN|Minsk delivery · BYN 15
Самовывоз из трёх магазинов|Pickup from three stores
Открытка и фото букета в подарок|Free greeting card and bouquet photo
Открытка и фото|Card and photo
Тестовые заказы без оплаты и доставки.|Test orders only. No payment or delivery.
Корзина пуста|Your cart is empty
Добавьте цветы из каталога, чтобы собрать заказ.|Choose flowers from the catalog to get started.
Вернуться в каталог|Back to catalog
Перейти в каталог|Browse flowers
Продолжить покупку|Continue shopping
Состав тестового заказа увидит администратор. Оплаты и доставки нет.|The administrator will see the test order items. No payment or delivery.
Перейти к оформлению|Checkout
Здесь пока нет цветов|No favorites yet
Нажмите на сердечко, чтобы отложить понравившиеся букеты.|Tap a heart to save a bouquet here.
Выбрать цветы|Choose flowers
Поиск|Search
Название, цветок или номер|Name, flower or item number
Очистить поиск|Clear search
Ничего не нашли|No results
Попробуйте другое название или номер товара.|Try another name or item number.
Попробуйте другой запрос или измените фильтры.|Try another search or change your filters.
Розы|Roses
Пионовидные розы|Garden roses
Пионы|Peonies
Гортензия|Hydrangeas
Орхидеи|Orchids
Герберы|Gerberas
Эустома|Lisianthus
Хризантемы|Chrysanthemums
Гвоздики|Carnations
Альстромерия|Alstroemeria
Ромашки|Daisies
Ирисы|Irises
Цена, BYN|Price, BYN
От|From
До|To
Повод|Occasion
День матери|Mother’s Day
14 февраля|Valentine’s Day
8 Марта|Women’s Day
1 сентября|Back to school
Новый год|New Year
Сбросить|Clear
Сбросить всё|Clear all
Проверьте границы цены|Check your price range
Нет совпадений. Попробуйте выбрать другие параметры.|No matches. Try different filters.
Нет совпадений|No matches
ООО «Цикас» · УНП 190237218|Cycas LLC · Tax ID 190237218
Минск, ул. Чкалова, 9, корп. 2|9/2 Chkalova Street, Minsk
Торговый реестр № 414207 от 03.05.2018|Trade Register No. 414207 · 3 May 2018
Проект публичной оферты|Draft terms of sale
Способы оплаты и возврат|Payment and refunds
Курьером по Минску|Courier delivery in Minsk
От 150 BYN доставим бесплатно. Для заказов на меньшую сумму доставка стоит 15 BYN.|Free delivery for orders of BYN 150 or more. For smaller orders delivery costs BYN 15.
Если адрес неизвестен, до оплаты уточните у флориста возможность и стоимость доставки по телефону получателя.|If the address is unknown, call the florist before payment to check availability and cost.
Самовывоз|Pickup
Бесплатно из любого из трёх магазинов. Выберите удобный адрес при оформлении.|Free at all three stores. Choose a location at checkout.
Адреса и телефоны|Addresses and phone numbers
Способы оплаты|Payment methods
Тестовый заказ нельзя оплатить. Не переводите по нему деньги.|Test orders cannot be paid for. Do not send money.
При получении можно проверить выбор наличных или терминала. В форме также доступны «Халва» и безналичный расчёт.|Try cash or card on delivery, Halva or bank transfer at checkout.
Для онлайн-оплаты через WEBPAY предусмотрены карты Visa, Mastercard и БЕЛКАРТ. Банк может запросить подтверждение через Verified by Visa, Mastercard SecureCode или БЕЛКАРТ ИнтернетПароль.|WEBPAY supports Visa, Mastercard and BELKART. Your bank may request Verified by Visa, Mastercard SecureCode or BELKART Internet Password verification.
В ЕРИП магазин ищут по коду услуги 4665391. Для оплаты нужен номер подтверждённого заказа.|Search for service 4665391 in ERIP. A confirmed order number is required.
Порядок оплаты, отмены и возврата|Payment, cancellation and refunds
К вашему букету|With your bouquet
Бесплатная открытка|Free greeting card
При оформлении добавьте текст поздравления. Флорист подпишет открытку и вложит её в букет.|Enter your message at checkout. The florist will write it on a card and include it with your bouquet.
Отметьте при оформлении, если хотите увидеть готовую композицию перед вручением.|Tick the box at checkout to see the finished arrangement before delivery.
Оформление|Checkout
Введите вымышленные данные. Сервер получит состав и параметры заказа, администратор — уведомление в Telegram. Контакты и адрес останутся в браузере.|Use fictional details. Order items and options go to the server. An admin gets a Telegram alert. Contacts and addresses stay in the browser.
О персональных данных|Privacy
Заполнить пример|Fill example
Пример заполнен ✓|Example filled ✓
Как получить цветы|How would you like to receive your flowers?
Мне|For me
Другому человеку|Someone else
Для теста придумайте имя и телефон получателя.|Use a fictional recipient name and phone number.
Магазин в Минске|Pickup store
Уточнить адрес у получателя|Ask the recipient for the address
Адрес в Минске|Minsk address
Улица, дом, квартира|Street, building and apartment
Дата|Date
Время|Time
По согласованию|By arrangement
Время минское. Интервалы в тестовой версии примерные.|Minsk time. Delivery slots in the preview are approximate.
Контакты|Contact details
Ваше имя|Your name
Имя|Name
Ваш телефон|Your phone
Имя получателя|Recipient’s name
Телефон получателя|Recipient’s phone
К букету|Extras
Текст бесплатной открытки|Free greeting card message
По желанию|Optional
Прислать фото перед отправкой|Send me a photo before dispatch
Комментарий к заказу|Order notes
Пожелания флористу|Message for the florist
Оплата|Payment
Способ оплаты|Payment method
Картой онлайн через WEBPAY|Online card payment via WEBPAY
ЕРИП «Расчёт»|ERIP payment
Наличными при получении|Cash on delivery
Картой при получении|Card on delivery
Картой «Халва»|Halva card
Безналичный расчёт|Bank transfer
Тестовый заказ. Деньги не списываются, реквизиты карты не нужны.|Test order. No charges or card details required.
Доставка|Delivery
Бесплатно|Free
Итого|Total
Согласен на передачу тестового заказа согласно|I agree to submit this test order under the
политике магазина|store privacy policy
Для оформления заказа отметьте согласие.|Please check the consent box to continue.
Оформить тестовый заказ|Place test order
Готово|Done
Тестовый заказ оформлен|Test order complete
Сюрприз для получателя|Surprise delivery
Доставка мне|Delivery to me
Заказ сохранён на тестовом сервере. Оплаты и доставки нет.|Saved on the test server. No payment or delivery.
Вернуться в магазин|Return to store
Настройки статистики|Analytics settings
Статистика|Analytics
Разрешить подсчёт просмотров, кликов и действий с корзиной? Сервер за рубежом может получить ваш IP. Витрина работает и без статистики.|Allow us to count views, clicks and cart activity? A server abroad may receive your IP address. Declining does not limit the store.
Разрешить|Allow
Отказаться|Decline
Подобрать букет|Find a bouquet
Доставка от 150 BYN бесплатно.|Free delivery from BYN 150.
Самовывоз из салонов.|Pickup in store.
Самовывоз из трёх салонов.|Pick up at any of our three stores.
Вход для сотрудников|Staff sign in
Предварительный расчёт. Точную стоимость подтвердит флорист.|Estimated total. Your florist will confirm the final price.
О заказе и доставке|Ordering and delivery
© 1flower.by · Минск|© 1flower.by · Minsk
Показать публикации|Show posts
Открытка в подарок|Free greeting card
Добавьте свои пожелания|Write a personal message
Цветы в коробке|Flowers in a box
Цветы в корзине|Flowers in a basket
Цветы в сумочке|Flowers in a bag
Зимние композиции|Winter arrangements
Как узнать полную стоимость букета?|How much will my bouquet cost?
По Минску курьер стоит 15 BYN за весь заказ, от 150 BYN — бесплатно. Самовывоз из любого салона бесплатный. До оплаты назовите флористу номер букета, адрес и желаемое время, уточните наличие и итоговую стоимость.|Minsk delivery is BYN 15 per order and free from BYN 150. Store pickup is free. Before payment, tell the florist the bouquet number, address and preferred time to confirm availability and the total.
Можно ли сделать сюрприз без адреса?|Can I send a surprise without the address?
Выберите «Другому человеку» и «Уточнить адрес у получателя». До оплаты позвоните по номеру +375 29 165-00-55. Флорист уточнит, можно ли связаться с получателем, согласует время и стоимость после уточнения адреса.|Select “Someone else” and ask us to confirm the address with the recipient. Call +375 29 165-00-55 before paying. We will check if we can contact the recipient, then agree on the time and fee once we know the address.
Увижу ли я букет перед отправкой?|Can I see the bouquet before delivery?
Да, перед отправкой флорист пришлёт фото готового букета. Договоритесь, в какой мессенджер его отправить. Если нужных цветов нет, флорист согласует с вами замену и итоговую стоимость.|Yes. Tell your florist which messenger to use for the photo before dispatch. If any flowers are unavailable, the florist will agree on substitutions and the final price with you.
Как выбрать время вручения?|Can I select a delivery time?
Заявку можно оставить круглосуточно. Салоны работают с 9:00 до 21:00. На 14 февраля, 7 и 8 марта, 30 и 31 декабря точное время не назначается. Курьер вручит букет в течение дня до 22:00 по Минску после звонка получателю.|Requests are accepted 24 hours a day. Stores open from 9 am to 9 pm. On 14 February, 7–8 March and 30–31 December we call the recipient first and deliver by 10 pm Minsk time, without an exact time slot.`.split('\n').map(line=>line.split('|')))
function localDesign(b){
  if(!english||!b?.en)return b
  if(b.glossary){
    for(const row of b.glossary.split('\n')){
      const [source,target]=row.split('|').map(s=>s.trim())
      if(source&&target)messages.set(source,target)
    }
    localize(document.body)
  }
  return {...b,...b.en,changed:[...b.changed,...Object.keys(b.en).filter(k=>b.changed.includes('en_'+k))]}
}
function translate(value){
  if(!english||!value||!/[а-яё]/i.test(value))return value
  const key=value.trim().replace(/\s+/g,' ')
  const out=messages.get(key)||key
    .replace(/^Посмотрите новые работы из профиля (@[\w.]+) прямо здесь\.$/,'Explore new arrangements from $1 here.')
    .replace(/^© (.+)$/,(_,name)=>'© '+(messages.get(name)||name))
    .replace(/^Публикации (@[\w.]+) в Instagram$/,'Instagram posts by $1')
    .replace(/(Яндекс Карты|Открыть отзывы) — ([^·]+?)(?= ·|$)/,(_,label,address)=>label+' — '+(messages.get(address)||address))
    .replace(/УНП /g,'Tax ID ')
    .replace(/^Показано (\d+) из (\d+)/,'Showing $1 of $2').replace('Показать ещё','Show more')
    .replace('Показать ','Show ').replace('Найдено · ','Found · ').replace(/(\d+) товар(?:а|ов)?/g,(_,n)=>n+' item'+(n==='1'?'':'s'))
    .replace('До бесплатной доставки ещё','Free delivery in another').replace('Доставка по Минску','Minsk delivery')
    .replace('Добавить ','Add ').replace(' в корзину',' to cart').replace('Добавить ·','Add ·')
    .replace('В корзине','In cart').replace('Корзина ·','Cart ·').replace('Яндекс Карты','Yandex Maps')
    .replace('Открыть отзывы','Open reviews')
    .replace('Оценка в Яндексе','Yandex rating').replace(' из 5',' out of 5')
    .replace(/\b(\d+) (января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря) (\d+) г\./,(_,d,m,y)=>d+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']['января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ').indexOf(m)]+' '+y)
    .replace(/(?:^| )[Дд]о (\d)/,' up to $1').replace(/^[Оо]т (\d)/,'From $1')
  return value.replace(value.trim(),out)
}
function localize(root){
  if(root.nodeType===3){
    if(root.parentElement?.closest('style,script,textarea,[data-original]'))return
    const text=translate(root.data)
    if(text!==root.data)root.data=text
    return
  }
  if(root.nodeType!==1||root.matches('script,style,[data-original]'))return
  for(const key of ['aria-label','placeholder','alt','title']){
    const old=root.getAttribute(key)
    if(old&&translate(old)!==old)root.setAttribute(key,translate(old))
  }
  for(const node of root.childNodes)localize(node)
}
const html=document.documentElement
if(english)html.lang='en'
function setTheme(dark){
  html.dataset.theme=dark?'dark':'light'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',dark?'#211a20':'#ffffff')
  for(const el of document.querySelectorAll('[data-theme-switch]')){
    el.setAttribute('aria-pressed',String(dark))
    el.setAttribute('aria-label',english?'Dark theme':'Тёмная тема')
    el.innerHTML=dark?'<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></svg>':'<svg class="ico" viewBox="0 0 24 24"><path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/></svg>'
  }
}
try{setTheme(localStorage.getItem('1flower.theme')==='dark')}catch{setTheme(false)}
function mountPreferences(header){
  header.insertAdjacentHTML('beforeend','<div class="preferences"><button type="button" data-language aria-label="'+(english?'Switch to Russian':'Switch to English')+'"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M2.5 12h19"/></svg>'+(english?'RU':'EN')+'</button><button type="button" data-theme-switch></button></div>')
  setTheme(html.dataset.theme==='dark')
  header.querySelector('[data-theme-switch]').onclick=()=>{
    setTheme(html.dataset.theme!=='dark')
    try{localStorage.setItem('1flower.theme',html.dataset.theme)}catch{}
  }
  header.querySelector('[data-language]').onclick=()=>{
    try{localStorage.setItem('1flower.lang',english?'ru':'en');location.reload()}catch{}
  }
}

function translatePage(){
  localize(document.body)
  new MutationObserver(changes=>{
    for(const c of changes){
      if(c.type==='childList')c.addedNodes.forEach(localize)
      else if(c.type==='characterData')localize(c.target)
      else{
        const s=c.target.getAttribute(c.attributeName)
        if(s&&translate(s)!==s)c.target.setAttribute(c.attributeName,translate(s))
      }
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','placeholder','alt','title']})
}

let heroTimeout
function showHero(){
  clearTimeout(heroTimeout)
  html.classList.remove('wait-for-hero')
}

// A fast banner may be interactive before the data for the finder arrives.
function queueFinder(event){
  event.target.closest('.hero [data-go="finder"]')?.setAttribute('aria-busy','true')
}

// Some browsers paint a partial WebP as it arrives. Observe load before
// parsing any images, including ones already in the preload cache.
if(initialStore){
  document.addEventListener('load',event=>{
    const img=event.target
    // The preloaded banner may belong to a previous design. renderBanner
    // reveals it only after confirming the store's selection.
    if(img instanceof HTMLImageElement && img.matches('#products .image img,#categories img')){
      img.classList.add('photo-ready')
    }
  },true)
  html.classList.add('wait-for-photos','wait-for-hero')
  document.addEventListener('click',queueFinder)
  // Keep the text and finder accessible even if the image host stalls.
  heroTimeout=setTimeout(showHero,8000)
}

// A slow response can paint the header well before the footer or catalog.
// The hours are the last item in the top row. Attach controls and translate
// the incoming markup as soon as the row exists, before the next paint.
if(initialStore){
  const headerObserver=new MutationObserver(()=>{
    const row=document.querySelector('.top .hours')?.parentElement
    if(!row)return
    headerObserver.disconnect()
    mountPreferences(row)
    if(english)translatePage()
  })
  headerObserver.observe(html,{childList:true,subtree:true})
}

document.addEventListener('DOMContentLoaded',()=>{
  if(initialStore)return
  mountPreferences(document.querySelector('.top .row')||document.querySelector('header .row'))
  const revoke=document.querySelector('article[lang="'+(english?'en':'ru')+'"] [data-revoke]')
  if(revoke){
    const state=revoke.nextElementSibling
    const key='1flower.stats.v1'
    function showStats(){
      try{
        const active=localStorage.getItem(key)==='yes'
        state.textContent=english?(active?'Analytics is on.':'Analytics is off.'):(active?'Статистика включена.':'Статистика отключена.')
        revoke.hidden=!active
      }catch{
        state.textContent=english?'Storage unavailable. Close the store tabs.':'Хранилище недоступно. Закройте вкладки магазина.'
      }
    }
    revoke.onclick=()=>{
      try{localStorage.setItem(key,'no')}
      catch{state.textContent=english?'Use the store footer to decline.':'Откажитесь от статистики внизу витрины.';return}
      showStats()
    }
    window.addEventListener('storage',showStats)
    window.addEventListener('pageshow',showStats)
    showStats()
  }
  if(!english)return
  translatePage()
  if(document.body.classList.contains('policy')){
    document.title=document.querySelector('article[lang=en] h1').textContent+' | 1flower.by'
    const anchor=document.getElementById(location.hash.slice(1)+'-en')
    if(anchor)requestAnimationFrame(()=>anchor.scrollIntoView())
  }
})
