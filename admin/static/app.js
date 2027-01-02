'use strict';
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q));
const app=$('#app'),modal=$('#modal'),pop=$('#pop'),toast=$('#toast');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const ic=(n,small=false)=>`<svg class="i ${small?'small':''}" aria-hidden="true"><use href="./static/icons.svg#i-${n}"></use></svg>`;
const btn=(a,t,i='',cls='',extra='')=>`<button type="button" class="${cls}" data-act="${a}" ${extra}>${i?ic(i):''}${t}</button>`;
const icon=(a,t,i,cls='flat')=>btn(a,'',i,'icon '+cls,`aria-label="${esc(t)}" title="${esc(t)}"`);
function themeButton(){
  return btn('theme',`<svg class="i" aria-hidden="true" viewBox="0 0 24 24">
    <path class="moon" d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/>
    <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>
  </svg>`,'','icon flat',`aria-label="Тёмная тема" aria-pressed="${adminTheme.dark}" title="Тёмная тема"`)
}
const opts=(values,current)=>Object.entries(values).map(([v,n])=>`<option value="${esc(v)}" ${String(current)===v?'selected':''}>${esc(n)}</option>`).join('');
const field=(label,content,wide=false)=>`<label class="field ${wide?'wide':''}">${label}${content}</label>`;
const input=(name,value='',attr='')=>`<input name="${name}" value="${esc(value)}" ${attr}>`;
const select=(name,values,current)=>`<select name="${name}">${opts(values,current)}</select>`;
const area=(name,value='',attr='')=>`<textarea name="${name}" ${attr}>${esc(value)}</textarea>`;
const time=ts=>new Date(ts).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Minsk'});
const fmt=n=>Number(n).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
const norm=s=>String(s??'').toLowerCase().replaceAll('ё','е').trim();
const brand=`<div class="brand"><img src="./static/flower.svg" alt=""><div>1flower.by</div></div>`;
const kinds={category:'Категории',flower:'Цветы',color:'Цвета',size:'Длина',occasion:'Поводы'};
const statuses={active:'Активен',draft:'Черновик',archive:'В архиве'};
const states={check:'Уточнить',today:'Сегодня',order:'Под заказ',pause:'На паузе',mixed:'По точкам'};
const pages={receipts:'Приход товара',trash:'Корзина',deliveries:'Заказы',alerts:'Уведомления о заказах',profile:'Мой профиль',review:'Сверка фото',quality:'Качество каталога',stats:'Статистика',staff:'Сотрудники',points:'Объекты',items:'Товары',photos:'Фотографии',postcards:'Открытки',groups:'Категории',terms:'Характеристики',log:'История изменений',config:'Настройки'};
const inTab=(p,key)=>key==='all'||(key==='visible'?p.visible:p.status===key);
const tabs={all:'Все товары',visible:'Отображаемые товары',active:'Активные',draft:'Черновики',archive:'Архив'};
// The overview mixes formats from the store's 27 featured items. No merchandising fields are written.
const overview=[1741,1666,1724,1723,1737,1745,1578,1612,1781,1699,1705,1597,1634,1790,1774,1614,1482,1436,1444,1422,1345,1122,1498,1344,1390,1353,1683];
const sorts={'showcase:-1':'Обзор','id:-1':'Сначала новые','updated:-1':'По изменению','name:1':'Название А–Я','name:-1':'Название Я–А','price:1':'Сначала дешевле','price:-1':'Сначала дороже','status:1':'По статусу','status:-1':'По статусу ↓'};
const defaultRank=p=>!p.legacy?1e8+p.id:overview.includes(p.legacy)?1e7-overview.indexOf(p.legacy):p.id;
const emptyFilter=()=>({q:'',cat:'',min:'',max:'',flower:'',color:'',shop:'',stock:'',issue:'',occasion:'',size:''});
let db,byId,terms,here='items',tab='all',filters=emptyFilter(),order=localStorage.sortKey||'showcase',direction=Number(localStorage.sortDir)||-1,view=localStorage.flowerView||'tiles',page=1,limit=24;
let result=[],part=[],chosen=new Set(),timer,groupType='flower',historyOffset=0,historyProduct='',dirty=false,editor=null,busy=false;
function notify(msg,bad=false,undo=0){
  clearTimeout(timer);toast.hidden=false;toast.className=bad?'bad':'';
  toast.innerHTML=esc(msg)+(undo?btn('undo:'+undo,'Отменить','','link'):'');
  timer=setTimeout(()=>toast.hidden=true,undo?8000:4300)
}
function error(e){
  if(e.name==='AbortError')return;
  const msg=e.message||String(e);
  if(modal.open&&modal.querySelector(".err")) modal.querySelector('.err').textContent=msg;
  else if($('#loginError')) $('#loginError').textContent=msg;
  else notify(msg,true)
}
async function api(action,data){
  const {signal}=panelSession;
  const settings={headers:{},cache:'no-store'};
  if(data!==undefined){
    settings.method='POST';settings.headers['X-Flower-Request']='catalog';
    if(data instanceof FormData)settings.body=data;
    else{settings.body=JSON.stringify(data);settings.headers['Content-Type']='application/json'}
  }
  let r;
  try{r=await panelRequest('/api/'+action,settings)}catch{signal.throwIfAborted();throw Error('Нет соединения с тестовой панелью. Проверьте соединение.')}
  const obj=await r.json().catch(()=>({error:'Не удалось обработать запрос. Проверьте данные.'}));
  signal.throwIfAborted();
  if(r.status===401){signin();signal.throwIfAborted()}
  if(!r.ok)throw Error(obj.error);
  return obj
}
let expires,expiresAt=0
// Only the first-party version shares a cookie between tabs. The flag never
// contains credentials and prevents automatic re-entry after an offline logout.
const logoutKey='1flower.panel.logout'
if(!remotePanel)window.addEventListener('storage',e=>{
 if(e.key===logoutKey&&e.newValue)signin()
})
async function logout(){
 const request=panelRequest('/api/lock',{method:'POST',keepalive:true,signal:AbortSignal.timeout(10000),
   headers:{'X-Flower-Request':'catalog','Content-Type':'application/json'},body:'{}'})
 if(!remotePanel)try{localStorage.setItem(logoutKey,String(Date.now()))}catch{}
 signin()
 const form=$('#ownerForm'),button=form.querySelector('button')
 button.disabled=true
 try{
   const response=await request
   if(!response.ok||!(await response.json()).ok)throw Error()
   if(!remotePanel)try{localStorage.removeItem(logoutKey)}catch{}
   location.replace('./')
 }catch{
   if(!form.isConnected)return
   button.disabled=false
   const warning=$('#loginError')
   warning.textContent='Панель закрыта. Сервер не подтвердил выход.'
   if(remotePanel){
     warning.append(' Ключ удалён из вкладки. Серверный сеанс истечёт в течение часа.')
     return
   }
   const retry=document.createElement('button')
   retry.type='button';retry.textContent='Повторить выход'
   retry.onclick=()=>{if(!button.disabled)logout()}
   warning.append(retry)
   window.addEventListener('online',()=>{
     if(form.isConnected&&!button.disabled&&localStorage.getItem(logoutKey))logout()
   },{once:true,signal:panelSession.signal})
 }
}
function signin(){
 panelSession.abort();panelSession=new AbortController()
 tabSession='';team=null;selectedShop='';boardOrders=[];
 clearTimeout(expires);expiresAt=0
 clearTimeout(receiptPolling);shownReceipts.clear()
 document.title=projectId?'Вход в проект':'Вход в панель · 1flower.by'
 document.body.classList.remove('navopen')
 db=byId=terms=editor=null
 result=[];part=[];chosen.clear();dirty=false
 here='items';tab='all';page=1;filters=emptyFilter();historyProduct='';historyOffset=0
 toast.hidden=true;toast.replaceChildren()
 pop.replaceChildren()
 modal.replaceChildren()
 if(modal.open)modal.close()
 pop.hidden=true
 app.innerHTML=`<main class="auth"><form id="ownerForm" method="post">
   <img class="signin-logo" src="./static/flower.svg" alt="" width="58" height="58">
   <h1>Вход в панель</h1><p>Управление каталогом${projectId?' проекта':' 1flower.by'}</p>
   <label>Имя пользователя<input name="login" required autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="64"></label>
   <label>Пароль<input name="password" type="password" autocomplete="current-password" maxlength="160" required></label>
   <div role="alert" id="loginError"></div>
   <button type="submit" class="primary">Войти</button>
   ${remotePanel?'<p class="session-note">Сеанс длится один час. После перезагрузки вкладки войдите заново.</p>':''}
   ${projectId?'<a href="./">К основной панели</a>':`<a href="${location.hostname==='127.0.0.1'&&!remotePanel?'/shop/':'https://s72jbzg7b6-ship-it.github.io/1flower-storefront/'}" rel="noreferrer">Вернуться в магазин</a>`}
 </form></main>`
 const form=$('#ownerForm')
 form.onsubmit=async e=>{
   e.preventDefault()
   const submit=form.querySelector('button[type=submit]')
   if(submit.disabled)return
   submit.disabled=true
   $('#loginError').textContent=''
   try{
     const result=await api('confirm',Object.fromEntries(new FormData(form)))
     if(remotePanel){
       if(!result.session)throw Error('Не удалось открыть сеанс. Повторите вход.');
       tabSession=result.session
     }else try{localStorage.removeItem(logoutKey)}catch{}
     form.reset()
     await refresh()
   }catch(e){
     if(!form.isConnected)return
     if($('#loginError'))$('#loginError').textContent=e.message||'Не удалось сохранить вход. Проверьте, разрешены ли cookie для панели.'
     form.elements.password.value=''
     form.elements.password.focus()
   }finally{submit.disabled=false}
 }
}
async function refresh(){
  const started=Date.now();
  const snapshot=await api('state?compact=1');
  for(const p of snapshot.products){
    if(p.descriptionFromMeta){p.description=p.details.meta;delete p.descriptionFromMeta}
    if(p.draftFromCover){p.photoDraft.photo=p.photos[0];delete p.draftFromCover}
  }
  if(snapshot.project?.id!==projectId)throw Error('Обновите панель для работы с проектами.');
  db=snapshot;
  selectedShop=db.user.admin?(db.shops[selectedShop]?selectedShop:''):db.user.shop||'';
  if(!db.shops[filters.shop]||selectedShop)filters.shop='';
  clearTimeout(expires)
  expiresAt=started+db.ttl
  if(Date.now()>=expiresAt)return signin()
  expires=setTimeout(signin,expiresAt-Date.now())

  byId=new Map(db.products.map(p=>[p.id,p]));
  terms=new Map(db.terms.map(t=>[t.id,t]));
  for(let p of db.products){
    p.search=norm([p.name,p.code,p.summary,p.description,p.details.tags,p.details.recipe,p.photoDraft?.composition,p.photoDraft?.tone,p.ingredients?.length?recipeText(p.ingredients):"",...p.terms.map(id=>terms.get(id)?.name)].join(' '));
  }
  chosen.clear();
  const linked=location.hash.match(/^#photo\/([a-f0-9]{64}\.(?:jpg|png|webp))$/);
  if(linked||location.hash==='#photos')here='photos';
  if(location.hash==='#postcards'&&db.user.admin)here='postcards';
  const mapsHelp=location.hash==='#yandex-settings'&&db.user.admin;
  if(mapsHelp){here='config';history.replaceState(null,'',location.pathname+location.search)}
  const openMaps=location.hash==='#yandex-maps'&&db.user.admin;
  if(openMaps)history.replaceState(null,'',location.pathname+location.search);
  const openPrices=location.hash==='#pricing'&&db.user.admin&&db.project.template!=='basic';
  if(openPrices){here='config';history.replaceState(null,'',location.pathname+location.search)}
  if(location.hash==='#trash'&&db.user.admin)here='trash';
  if(location.hash==='#review')here='review';
  await render();
  if(mapsHelp)$('#yandex-settings')?.scrollIntoView({block:'center'});
  if(openMaps&&db)mapsExport();
  if(openPrices&&db)await pricingEditor();
  if(linked&&db&&can('catalog'))showOriginal(linked[1])
}
function nav(k,i){return btn('page:'+k,pages[k],i,here===k?'selected':'')}
let selectedShop='';
const shopQuery=()=>db.user.admin&&selectedShop?'?shop='+encodeURIComponent(selectedShop):'';
const shopLabel=key=>key?db.shops[key]||'Объект удалён':'Без объекта';
function scopeBar(){
  if(!['items','quality','receipts','deliveries','review','photos'].includes(here))return '';
  const content=db.user.admin?
    `<label class="flex" style="min-width:0">Объект <select id="shopScope" style="width:min(310px,60vw);min-width:0">${opts({'':'Все объекты',...db.shops},selectedShop)}</select></label>`:
    selectedShop?esc(shopLabel(selectedShop)):'Объект не назначен. Заказы и наличие недоступны. Обратитесь к администратору.';
  return `<div class="flex" style="padding:12px 4%;overflow-wrap:anywhere">${ic('store')}${content}</div>`
}
function visibleShops(){
  return selectedShop?{[selectedShop]:db.shops[selectedShop]}:db.shops
}
function switchShop(key){
  selectedShop=key;filters.shop='';page=1;chosen.clear();pop.hidden=true;
  return render()
}
async function render(){
  document.body.classList.remove('navopen');
  if(!db.user.admin&&!(here==='receipts'&&canReceive())){
    if(!can('catalog'))here=can('deliveries')?'deliveries':'profile';
    else if(!['items','quality','review','photos','groups','terms'].includes(here)&&!(here==='deliveries'&&can('deliveries')))here='items'
  }
  document.title=pages[here]+' · '+db.project.name;
  const menuScrollTop=app.querySelector('aside')?.scrollTop ?? 0;
  app.innerHTML=`<div class="shade" data-act="nav"></div><aside>${projectId?`<div class="project-name">${esc(db.project.name)}</div>`:brand}
  ${db.owner&&projectId?'<div class="nav project-nav">'+btn('project-info','Мой проект','settings')+'</div>':''}
  ${can('deliveries')?'<div class="nav-title">Заказы</div><div class="nav">'+nav('deliveries','box')+(db.user.admin?btn('orders','Детали и уведомления','list'):'')+'</div>':''}
  ${canReceive()?'<div class="nav-title">Склад</div><div class="nav">'+nav('receipts','package')+'</div>':''}
  ${can('catalog')?`  <div class="nav-title">Каталог</div><div class="nav">${nav('items','package')+nav('quality','badge-check')+nav('review','flower-2')}${nav('photos','images')}${db.user.admin?nav('postcards','image'):''}${nav('groups','layers')}${nav('terms','shapes')}${db.user.admin?nav('trash','trash-2'):''}</div>
  <div class="nav-title">Подборки</div><div class="nav shortcuts">${btn('preset:sale','Акции','percent')}${btn('preset:noCat','Без категории <span class="badge">'+db.products.filter(p=>p.status==='active'&&!category(p).length).length+'</span>','folder') }${btn('preset:noFlower','Без отметок о цветах','flower-2')}${db.units?btn('preset:noRecipe','Нет норм расхода <span class="badge">'+db.products.filter(p=>!p.ingredients?.length).length+'</span>','list'):''}${btn('preset:review','Метки состава <span class="badge">'+db.products.filter(needsReview).length+'</span>','circle-alert')}</div>
`:''}
  <div class="nav-title">Управление</div><div class="nav">${db.user.admin?btn('branding','Витрина','images')+btn('legal','Документы','file-text')+nav('stats','list')+nav('staff','circle-user-round')+nav('points','store')+nav('alerts','settings')+nav('log','history')+nav('config','settings'):btn('logout','Выйти','log-out')}</div>
  <div class="side-art"></div><div class="sidebar-foot">${db.user.admin?`<a href="${projectPath('/api/backup')}"  class="side-backup" download>${ic('database-backup')} Каталог в JSON</a>`:''}</div></aside>
  <main><header><div class="flex crumb">${icon('nav','Открыть меню','menu','mobile flat')}<div class="only-mobile mobile-brand flex"><img src="./static/flower.svg" alt=""><bdi class="ell">${esc(db.project.name)}</bdi></div><div class="desktop flex" id="head-tools"><span>${['items','photos','postcards','groups','terms','trash'].includes(here)?'Каталог':'Управление'}</span>${ic('chevron-right',true)}<b>${pages[here]}</b></div></div>
  <div class="flex">${themeButton()}${remotePanel?icon('refresh','Обновить общий каталог','rotate-ccw'):''}<div class="flex local"><i class="dot"></i> ${projectId?(db.project.published?'Витрина открыта':'Витрина закрыта'):'Витрина GitHub'}</div><button class="flat user" data-act="profile"><span class="avatar">${db.user.admin?'А':esc(db.user.name.slice(0,1))}</span><span class="desktop">${esc(db.user.name)}</span>${ic('chevron-down',true)}</button></div></header>
  ${scopeBar()}<section id="main"></section></main>`;
  if($('#shopScope'))$('#shopScope').onchange=e=>switchShop(e.target.value).catch(error);
  if(menuScrollTop)app.querySelector('aside').scrollTop=menuScrollTop;
  if(here==='photos'){
    history.replaceState(null,'','#photos');
    photoLibrary().catch(error)
  }else if(here==='review')history.replaceState(null,'','#review');
  else if(here==='trash')history.replaceState(null,'','#trash');
  else if(here==='postcards')history.replaceState(null,'','#postcards');
  else if(['#photos','#review','#trash','#postcards'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
  if(here==='receipts'&&canReceive())await receiptBoard();
  if(here==='deliveries')await deliveryBoard();
  if(here==='alerts'&&db.user.admin)await orderSettings();
  if(here==='profile')$('#main').innerHTML=title('Мой профиль')+'<p>Доступ к разделам пока не назначен.</p>'+btn('contact','Мой Telegram');
  if(here==='postcards'&&db.user.admin)await postcardBoard();
  if(here==='items')catalog();
  if(here==='trash'&&db.user.admin)await trashBoard();
  if(here==='quality')qualityBoard();
  if(here==='review')photoReview();
  if(here==='groups'||here==='terms')directory();
  if(here==='log')await historyList();
  if(here==='stats'&&db.user.admin)await statistics();
  if(here==='points'&&db.user.admin)pointBoard();
  if(here==='staff')await employees();
  if(here==='config'&&db.user.admin)config()
}
const title=(t,actions='',count='')=>`<div class="between title"><h1>${esc(t)}${count!==''?`<span class="num">${count}</span>`:''}</h1><div class="actions">${actions}</div></div>`;
const optionsOf=kind=>Object.fromEntries(db.terms.filter(t=>t.kind===kind).map(t=>[t.id,t.name]));
function revealTab(row){
  const active=row?.querySelector('button.on')
  if(!active||row.scrollWidth<=row.clientWidth)return
  const delta=active.getBoundingClientRect().left-row.getBoundingClientRect().left
  if(delta<0||delta+active.offsetWidth>row.clientWidth)
    row.scrollLeft+=delta-(row.clientWidth-active.offsetWidth)/2
}
function catalog(){
  $("#head-tools").replaceChildren();
  $('#main').innerHTML=title('Товары',(db.user.admin?btn('export','<span class="desktop">Экспорт</span>','download','','aria-label="Экспорт"'):'')+(can('create')?btn('new','<span class="desktop">Добавить товар</span><span class="only-mobile">Добавить</span>','plus','primary'):''),db.products.length)+
  `<div class="tabbar">${Object.entries(tabs).map(([k,t])=>btn('tab:'+k,`${t}<span class="badge">${db.products.filter(p=>inTab(p,k)).length}</span>`,'',tab===k?'on':'')).join('')}</div>
  <div class="products"><div class="toolbar">
  <div class="find">${ic('search')}<input type="search" id="search" placeholder="Поиск по названию, артикулу или составу" aria-label="Поиск" value="${esc(filters.q)}"><kbd>/</kbd></div>
  <select id="category" aria-label="Категория"><option value="">Все категории</option>${opts(optionsOf('category'),filters.cat)}</select>
  ${btn('filters','Фильтры','sliders-horizontal')}
  <div class="orders"><button data-act="sortmenu" id="orderMode" aria-label="Сортировка">${ic('arrow-down')}<span>${sorts[order+':'+direction]||'Порядок'}</span>${ic('chevron-down',true)}</button></div>
  <div class="view">${icon('view:list','Список','list','flat '+(view==='list'?'on':''))}${icon('view:tiles','Плитка','layout-grid','flat '+(view==='tiles'?'on':''))}</div></div>
  <div id="chips"></div><div id="selection"></div><div id="listing"></div></div>`;
  revealTab($('#main>.tabbar'))
  placeSearch();
  $('#search').oninput=e=>{filters.q=e.target.value;resetSelection()};
  $('#category').onchange=e=>{filters.cat=e.target.value;resetSelection()};
  showList()
}
function placeSearch(){
  if(!$('#search'))return;
  const mobile=innerWidth<=710;
  const host=mobile?$('.toolbar'):$('#head-tools');
  if($('#search').parentElement.parentElement!==host){
    if(!mobile)host.replaceChildren();
    host.prepend($('#search').parentElement);
  }
  $('#search').placeholder=mobile?'Поиск товаров':'Поиск по названию, артикулу или составу'
}
window.addEventListener('resize',placeSearch);
function resetSelection(){chosen.clear();page=1;showList()}
function stock(p,shop=''){
  if(shop)return p.availability[shop]||'check';
  const values=Object.keys(visibleShops()).map(k=>p.availability[k]||'check');
  return new Set(values).size>1?'mixed':values[0]||'check'
}
function category(p){
  let group=p.terms.map(k=>terms.get(k)).filter(t=>t.kind==='category');
  const main=['cat:88','cat:120','cat:89','cat:96','cat:95','cat:125'];
  const rank=t=>main.includes(t.source)?main.indexOf(t.source):t.metadata.parent==='20'?15:10;
  group.sort((a,b)=>rank(a)-rank(b));
  return group
}
function priced(p){
  const d=p.details;
  return !!(d.sale&&(!d.start||d.start<=db.today)&&(!d.end||d.end>=db.today))
}
const priceOf=p=>Number(priced(p)?p.details.sale:p.price);
// Suggestions remain separate from measured dimensions, filters and stock deductions.
const photoChecks={
 photoUncertain:['Сложный состав',p=>p.photoDraft?.uncertain&&!p.photoDraft.verified,'recipe'],
 photoPending:['Ожидают сверки',p=>p.photoDraft&&!p.photoDraft.verified,'recipe'],
 photoChecked:['Сверены флористом',p=>p.photoDraft?.verified,'recipe'],
 photoNumber:['Расхождение номеров',p=>{
   const n=p.name.match(/№\s*(\d+)/)?.[1],code=p.code.match(/^\d+/)?.[0];
   return !!n&&!!code&&n!==code
 },'main'],
 photoMissing:['Нет оценки для обложки',p=>!p.photoDraft,'recipe']
};
function mergePair(first,second){
 const pair=[first,second];
 const option=p=>`<label class="merge-option"><input required type="radio" name="keep" value="${p.id}">
   <img ${picture(p.photos[0])} alt=""><span><b>${esc(p.name)}</b><small>Арт. ${esc(p.code)} · ${statuses[p.status]}</small>${priceTag(p)}</span></label>`;
 dialog('Какую позицию оставить?',`<div class="stack">
   ${pair.map(option).join('')}
   <label class="flex" hidden id="copy-option"><input type="checkbox" name="copyPhotos"><span></span></label>
   <div role="status" class="hint" id="merge-result">Выберите карточку. Её цена, состав, статус и обложка сохранятся. Вторая позиция попадёт в корзину.</div>
 </div>`,'Объединить',async v=>{
   const main=pair.find(p=>p.id===Number(v.keep)),other=pair.find(p=>p!==main);
   const ref=({id,version})=>({id,version});
   const result=await api('merge-products',{keep:ref(main),duplicate:ref(other),copyPhotos:!!v.copyPhotos});
   closeModal();await refresh();
   notify('Оставлен арт. '+main.code+' · в корзине арт. '+other.code,false,result.operation)
 });
 const submit=modal.querySelector('[type=submit]'),copy=$('#copy-option'),check=copy.querySelector('input');
 submit.disabled=true;
 for(const radio of modal.querySelectorAll('[name=keep]'))radio.onchange=()=>{
   const main=pair.find(p=>p.id===Number(radio.value)),other=pair.find(p=>p!==main);
   const extra=other.photos.filter(key=>!main.photos.includes(key)).length;
   const full=main.photos.length+extra>10;
   check.checked=false;check.disabled=full||!extra;copy.hidden=!extra;
   copy.querySelector('span').textContent=full?'Фото не поместятся в галерею (максимум 10).':'Добавить в галерею фото второй позиции ('+extra+')';
   $('#merge-result').textContent='Останется арт. '+main.code+' · '+statuses[main.status]+'. Арт. '+other.code+' переместится в корзину во всех магазинах.'+
     (other.visible&&!main.visible?' Обе позиции исчезнут с витрины.':'')+' Отменить объединение можно в истории.';
   submit.disabled=false
 }
}
function photoReview(){
 const pending=db.products.filter(photoChecks.photoPending[1]);
 const tile=(key,scope,label)=>btn('drafts:'+key+':'+scope,
   '<strong>'+db.products.filter(p=>(scope==='all'||p.status===scope)&&photoChecks[key][1](p)).length+'</strong><span>'+label+'</span>','','work-kpi');
 const pairs=[...(db.photoPairs||[])],covers=new Map();
 for(const p of db.products){
   const key=p.photos[0];
   if(!key)continue;
   if(covers.has(key))pairs.unshift({ids:[covers.get(key),p.id],kind:'exact',reason:'Один файл используется как обложка двух товаров.'});
   else covers.set(key,p.id)
 }
 const titles={archived:'Дубль в архиве',exact:'Общая обложка',photo:'Повтор фотографии',likely:'Возможный дубль',similar:'Варианты оформления',number:'Совпал номер'};
 const card=p=>`<div class="pair-item">
   ${btn('photo:'+p.id,`<img loading="lazy" ${picture(p.photos[0])} alt="${esc(p.name)}">`,'','pair-photo','aria-label="Увеличить фото · '+esc(p.name)+'"')}
   <small>${statuses[p.status]} · арт. ${esc(p.code)}</small>
   <b>${esc(p.name)}</b>${priceTag(p)}
   ${btn('recipe:'+p.id,p.photoDraft?.verified?'Сверено':'Состав',p.photoDraft?.verified?'check':'flower-2','tiny')}</div>`;
 const block=r=>`<article class="card pair-card"><h3>${titles[r.kind]}</h3>
   <div class="pair-grid">${r.ids.map(id=>card(byId.get(id))).join('')}</div>
   <p>${esc(r.reason)}</p>
   ${db.user.admin?btn('merge:'+r.ids.join(':'),'Объединить','','merge-pair'):''}</article>`;
 const missing=db.products.filter(photoChecks.photoMissing[1]).length;
 const archived=pairs.filter(r=>r.kind==='archived');
 const primary=pairs.filter(r=>!['similar','number','archived'].includes(r.kind)),numbers=pairs.filter(r=>r.kind==='number'),other=pairs.filter(r=>r.kind==='similar');
 const different=db.products.filter(photoChecks.photoNumber[1]).length;
 const count=db.products.length-missing;
 $('#main').innerHTML=title('Сверка фото')+
 `<div class="review-intro"><div><b>Сверено флористами ${count-pending.length} из ${count}</b>
 <p>Откройте подборку, исправьте состав и размеры во вкладке «Состав» и отметьте проверку. На витрине видны ориентировочные размеры. После проверки они обновятся.</p></div>
 ${missing?btn('drafts:photoMissing:all','Без оценки · '+missing):''}</div>
 <div class="work-grid">${tile('photoUncertain','all','Сложный состав')}${tile('photoPending','active','К сверке · активные')}${tile('photoPending','archive','К сверке · архив')}${tile('photoChecked','all','Сверены флористом')}</div>
 <h2>Проверить на дубли</h2><p class="review-copy">Откройте снимок для увеличения. У похожих композиций могут различаться сорта, размер и упаковка. Перед изменением карточек согласуйте с флористом, какой артикул оставить.</p>
 <div class="pair-list">${primary.map(block).join('')||'<p>Совпадений нет.</p>'}</div>
 ${other.length?`<details class="other-pairs"><summary>Похожие варианты · ${other.length}</summary><div class="pair-list">${other.map(block).join('')}</div></details>` :''}
 ${archived.length?`<details class="other-pairs"><summary>В архиве после сверки · ${archived.length}</summary><div class="pair-list">${archived.map(block).join('')}</div></details>`:''}
 <h2>Проверить номера</h2><p class="review-copy">Один номер в названии может относиться к разным артикулам.</p>
 ${different?btn('drafts:photoNumber:all','Различаются номер и артикул · '+different,'list','tiny'):''}
 <div class="pair-list">${numbers.map(block).join('')}</div>`
}
function draftPanel(p){
 const d=p.photoDraft;
 if(!d)return '';
 const size=(k,label)=>field(label,input('estimate'+k[0].toUpperCase()+k.slice(1),d[k],'maxlength="24" placeholder="25–35"'));
 return `<section class="wide estimate">
 <div class="estimate-info">
 <a href="${photoBase+d.photo}" target="_blank" rel="noopener" title="Открыть исходный снимок"><img ${picture(d.photo,'original')} alt="${esc(p.name)}"></a>
 <div><small>${esc(p.name)} · ${esc(p.code)}</small><h3>Оценка по фото</h3>
 ${d.uncertain&&!d.verified?'<b>Уточнить состав</b>':''}
 <p>${esc(d.format)}. Размеры с оформлением. На фото нет масштаба. Высоту нужно уточнить при сборке.</p></div></div>
 ${field('Предполагаемый состав',area('estimateComposition',d.composition,'maxlength="1500" rows="3"'),true)}
 <div class="estimate-sizes">${size('width','Ширина, см')}${size('height','Высота, см')}</div>
 ${field('Цветовые акценты',input('estimateTone',d.tone,'maxlength="120"'))}
 ${field('Комментарий к фото',area('estimateNote',d.note,'rows="2" maxlength="800" placeholder="Что уточнить при сборке"'))}
 <label class="flex"><input type="checkbox" name="estimateVerified" ${d.verified?'checked':''}> Сверено флористом</label>
 <small>Текст и заметки здесь видят только сотрудники. Цветы для витрины выберите ниже. Исправленные размеры появятся после отметки о проверке. Замеры диаметра и высоты имеют приоритет.</small></section>
 <div class="wide hint" id="replaced-photo" hidden>Обложка изменилась. Оценка относится к прежней фотографии.</div>`
}
function readDraft(p,v,form){
 const d=p.photoDraft;
 if(!d||!can('recipe'))return;
 const next={...d,composition:v.estimateComposition,tone:v.estimateTone,note:v.estimateNote,
   width:v.estimateWidth,height:v.estimateHeight,verified:form.elements.estimateVerified.checked};
 if(JSON.stringify(next)===JSON.stringify(d))return;
 if(p.photos[0]!==d.photo)throw Error('Сначала сохраните исправления к исходной фотографии. Затем смените обложку.');
 return next
}

const marked=(p,kind)=>p.terms.some(id=>terms.get(id)?.kind===kind);
const checks={
 noColor:['Не отмечен оттенок',p=>!marked(p,'color'),'recipe','Выберите заметные оттенки цветков. Цвет бумаги и лент в палитру не входит.'],
 noOccasion:['Не указан повод',p=>!marked(p,'occasion'),'recipe','Выберите подходящие поводы. Для сезонных композиций проверьте праздник.'],
 noFlower:['Без меток состава',p=>!marked(p,'flower'),'recipe','Проверьте состав по фотографии перед включением в фильтры.'],
 review:['Проверить метки состава',p=>needsReview(p),'recipe','На витрине видна проверенная часть состава. Снимите пометку в заметках после проверки остальных цветов.'],
 noCat:['Нет категории',p=>!category(p).length,'main','Укажите формат, чтобы товар появился в нужном разделе.'],
 noSeo:['Нет заголовка или описания для поиска',p=>!p.details.title||!p.details.meta,'seo','Заполните пустые поля и посмотрите пример выдачи.'],
 unconfirmed:['Наличие не проверено',p=>Object.keys(visibleShops()).some(k=>stock(p,k)==='check'),'stock','Проверьте доступность товара.'],
 noSize:['Нет размера',p=>!p.details.diameter&&!p.details.height,'recipe','Измерьте одну готовую композицию.'],
 noRecipe:['Нет точной рецептуры',p=>!p.ingredients?.length,'recipe','Укажите количество и единицу для каждого материала.'],
 onePhoto:['Одно фото',p=>p.photos.length===1,'main','Добавьте второй ракурс или фото в руках для масштаба.'],
 noAlt:['Нет подписи к фото',p=>!p.details.alt,'seo','Проверьте автоматически предложенное описание.'],
 noTime:['Нет времени сборки',p=>!p.details.minutes,'main','Оцените обычную длительность сборки в минутах.'],
 held:['На паузе',p=>stock(p)==='pause','stock','Недоступны для самовывоза в выбранных точках.'],
 ...photoChecks
};
function qualityBoard(){
 const list=db.products.filter(p=>p.status==='active');
 const groups=Object.entries(checks).filter(([k])=>!Object.hasOwn(photoChecks,k)).map(([k,[name,test,pane,hint]])=>({k,name,pane,hint,rows:list.filter(test)}));
 const feature=(label,n,key)=>btn('queue:'+key,'<strong>'+n+'</strong><span>'+label+'</span>','','work-kpi');
 $('#main').innerHTML=title('Качество каталога',btn('page:review','Сверка фото','flower-2','primary')+(db.user.admin?btn('orders','Заказы','package'):''))+
 `<div class="work-grid">${feature('Активные',list.length,'')}${feature('Метки состава',groups[0].rows.length,'review')}${feature('Без SEO',groups[2].rows.length,'noSeo')}${feature('Уточнить наличие',groups[3].rows.length,'unconfirmed')}</div>
 <div class="card pad work-board"><h2>Очередь проверки</h2><p>Только активные позиции. Один товар может попасть в несколько списков.</p>
 ${groups.map(g=>`<div class="work-row"><div><strong>${g.name}</strong><small>${g.hint}</small></div>
 <div><progress aria-label="${g.name}" max="${list.length||1}" value="${g.rows.length}"></progress></div>
 ${btn('queue:'+g.k,g.rows.length+' из '+list.length,'chevron-right','tiny',g.rows.length?'':'disabled')}</div>`).join('')}</div>`
}
function seoTools(p,form){
 const box=$('#seo-sample');
 const preview=()=>{
   const title=form.elements.title.value.trim(),meta=form.elements.meta.value.trim();
   box.innerHTML=`<small>Пример результата поиска · ${esc(db.project.name)}</small><strong>${esc(title||'Нет заголовка')}</strong><p>${esc(meta||'Нет описания')}</p><small>Title · ${title.length} знаков　 Description · ${meta.length} знаков</small>`
 };
 form.addEventListener('input',preview);preview();
 const fill=$('#suggest-seo');
 if(fill)fill.onclick=()=>{
   const values=productSEO({name:form.elements.namedItem('name').value,code:form.elements.code.value,summary:form.elements.summary.value,terms:$$('input[name=terms]:checked').map(el=>Number(el.value)),ingredients:p.ingredients||[]},db.terms,db.project);
   let count=0;
   for(const k of ['title','h1','meta','alt','tags']){
     const f=form.elements.namedItem(k);
     if(!f.disabled&&!f.value.trim()&&values[k]){f.value=values[k];count++}
   }
   if(count)dirty=true;
   fill.textContent=count?'Заполнено полей · '+count:'Нет пустых полей для заполнения';preview()
 }
}
function matches(p){
  if(!inTab(p,tab))return false;
  const f=filters;
  if(Object.hasOwn(checks,f.issue)&&!checks[f.issue][1](p))return false;
  const query=norm(f.q).replace(/^№\s*/,'');
  if(query.startsWith('id:')?String(p.legacy||'')!==query.slice(3).trim():!query.split(/\s+/).every(w=>p.search.includes(w)))return false;
  if(['cat','flower','color','size','occasion'].some(k=>f[k]&&!p.terms.includes(+f[k])))return false;
  if((f.min&&priceOf(p)<+f.min)||(f.max&&priceOf(p)>+f.max))return false;
  if(f.stock&&stock(p,f.shop)!==f.stock)return false;
  if(f.issue==='noCat'&&category(p).length)return false;
  if(f.issue==='review'&&!needsReview(p))return false;
  if(f.issue==='noRecipe'&&p.ingredients?.length)return false;
  if(f.issue==='recipe'&&!p.ingredients?.length)return false;
  if(f.issue==='noPhoto'&&p.photos.length)return false;
  if(f.issue==='noFlower'&&p.terms.some(k=>terms.get(k).kind==='flower'))return false;
  if(f.issue==='sale'&&!priced(p))return false;
  if(f.issue==='season'&&!(p.details.season_from||p.details.season_to))return false;
  if(f.issue==='noSeo'&&p.details.title&&p.details.meta)return false;
  return true
}
const needsReview=p=>p.details.notes?.includes('Уточнить состав по фото у флориста.');
const issues={...Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,v[0]])),review:'Метки состава',noCat:'Без категории',noPhoto:'Без фото',noFlower:'Без отметок о цветах',noRecipe:'Без рецептуры',recipe:'С рецептурой',noSeo:'Без SEO-полей',sale:'Акция сейчас',season:'Сезонные'};
const image=(p)=>p.photos.length?`<img class="thumb" loading="lazy" ${picture(p.photos[0])} alt="${esc(p.name)}" data-act="photo:${p.id}">`:`<span class="thumb">${ic('image')}</span>`;
const pill=p=>`<span class="pill ${p.status}"><span class="dot"></span>${statuses[p.status]}</span>${p.hidden?'<small>Скрыт от клиентов</small>':''}`;
const priceTag=p=>`<span class="price">${priced(p)?`<del>${fmt(p.price)}</del>`:''}${fmt(priceOf(p))} <small>BYN</small></span>`;
const price=p=>db.user.admin?btn('price:'+p.id,priceTag(p),'','inline-price','title="Изменить цену"'):priceTag(p);
const check=p=>`<input type="checkbox" data-choose="${p.id}" aria-label="Выбрать ${esc(p.name)}" ${chosen.has(p.id)?'checked':''}>`;
const more=p=>icon('more:'+p.id,'Действия · '+p.name,'ellipsis');
function row(p){
  let c=category(p), stockVal=stock(p,filters.shop);
  const cDisplay=c.length?esc(c[0].name)+(c.length>1?` <span class="badge" title="${esc(c.map(t=>t.name).join(', '))}">+${c.length-1}</span>`:''):'<small>Без категории</small>';
  const open=`data-open="${p.id}"`;
  if(view==='tiles')return `<div class="tile ${chosen.has(p.id)?'checked':''}" ${open}>
  <div class="tile-cover">${check(p)}${image(p)}${pill(p)}${icon('open:'+p.id,db.user.edit?'Редактировать':'Открыть',db.user.edit?'pencil':'eye','edit-hover')}</div>
  <div class="tile-content"><div class="between"><button class="item-title" data-act="open:${p.id}" title="${esc(p.name)}">${esc(p.name)}</button>${more(p)}</div>
  <div class="tile-sub ell">${esc(c[0]?.name||'Без категории')}<span> · </span>Арт. ${esc(p.code)}</div>
  <div class="between tile-bottom">${price(p)}${Object.keys(db.shops).length?btn('stock:'+p.id,states[stockVal]+(can('stock')?ic('chevron-down',true):''),'','stock '+stockVal):''}</div></div></div>`;
  return `<tr ${open} class="${chosen.has(p.id)?'chosen':''}"><td>${check(p)}</td><td class="name"><div class="flex item">${image(p)}
  <div><button class="item-title" data-act="open:${p.id}">${esc(p.name)}</button><small>Арт. ${esc(p.code)}</small><div class="only-mobile line">${pill(p)}</div></div></div></td>
  <td class="group colgroup">${cDisplay}</td><td>${price(p)}</td><td class="colstatus">${pill(p)}</td>
  <td class="colstock">${Object.keys(db.shops).length?btn('stock:'+p.id,states[stockVal]+(can('stock')?ic('chevron-down',true):''),'','stock '+stockVal):''}</td><td>${more(p)}</td></tr>`
}
const pageCheck=()=>`<input type="checkbox" id="pageCheck" aria-label="Выбрать страницу" ${!db.user.admin?'disabled':''}>`;
function showList(){
  const o=$('#orderMode span');
  if(o)o.textContent=sorts[order+':'+direction]||'Порядок';
  if($('#orderMode'))$('#orderMode').title='Сортировка: '+o.textContent;
  $$('.shortcuts button').forEach(el=>el.classList.toggle('selected',el.dataset.act==='preset:'+filters.issue));
  $('.toolbar [data-act="filters"]').classList.toggle('isFiltered',!!Object.entries(filters).find(([k,v])=>v&&k!=='q'&&k!=='cat'));

  const controls=Object.entries(filters).filter(([k,v])=>v&&k!=='q'&&k!=='cat');
  const filterLabel=(k,v)=>({min:'От '+v+' BYN',max:'До '+v+' BYN',stock:states[v],shop:db.shops[v],issue:issues[v]})[k]||terms.get(+v)?.name;
  $('#chips').innerHTML=(controls.length||filters.q||filters.cat)?`<div class="quick flex wrap">${controls.map(([k,v])=>btn('unfilter:'+k,esc(filterLabel(k,v))+ic('x',true),'','chip')).join('')}${btn('reset','Сбросить всё','','link')}</div>`:'';
  const value=p=>order==='showcase'?defaultRank(p):order==='price'?priceOf(p):p[order];
  result=db.products.filter(matches).sort((a,b)=>direction*(typeof value(a)==='number'?value(a)-value(b):String(value(a)).localeCompare(value(b),'ru',{numeric:true})));
  const total=result.length, pages=Math.max(1,Math.ceil(total/limit));
  page=Math.min(page,pages);
  let from=(page-1)*limit;
  $('#chips').querySelector('.quick')?.insertAdjacentHTML('afterbegin','<span class="muted">Найдено: '+total+'</span>');
  part=result.slice(from,from+limit);
  const sort=(k,t)=>btn('sort:'+k,t+ic(order===k?(direction>0?'arrow-up':'arrow-down'):'chevrons-up-down',true),'','flat');
  let head=`<table><thead><tr><th>${pageCheck()}</th><th>${sort('name','Товар')}</th><th class="colgroup">Категория</th><th>${sort('price','Цена')}</th><th class="colstatus">${sort('status','Статус')}</th><th class="colstock">${esc(db.shops[selectedShop||filters.shop]||'Наличие')}</th><th></th></tr></thead><tbody>`;
  let pager=Array.from({length:pages},(_,i)=>i+1).filter(i=>i===1||i===pages||Math.abs(i-page)<=1||page<=3&&i<=4||page>=pages-2&&i>=pages-3);
  $('#listing').innerHTML=total?(view==='list'?head+part.map(row).join('')+'</tbody></table>':`<div class="tiles">${part.map(row).join('')}</div>`)+
    `<div class="between pager"><small>${from+1}–${from+part.length} из ${total}</small><div class="flex">${btn('prev','','chevron-left','icon flat','aria-label="Назад" '+(page===1?'disabled':''))}${pager.map((i,n)=>(n&&i>pager[n-1]+1?'…':'')+btn('go:'+i,i,'','icon flat '+(i===page?'current':''))).join('')}${btn('next','','chevron-right','icon flat','aria-label="Далее" '+(page===pages?'disabled':''))}</div>
    <select id="perPage" aria-label="На странице">${opts({24:'По 24',48:'По 48',96:'По 96'},limit)}</select></div>`:
    `<div class="empty">${ic('search')}<h3>Товаров не найдено</h3><p>Попробуйте другие условия</p>${btn('reset','Сбросить фильтры','','link')}</div>`;
  document.querySelector('#tilesSelect')?.remove();
  if(total&&view==='tiles'&&db.user.admin) $('.orders').insertAdjacentHTML('beforebegin',`<label class="flex" id="tilesSelect">${pageCheck()} <span>Выбрать страницу</span></label>`);
  if(total){
    $('#perPage').onchange=e=>{limit=+e.target.value;page=1;showList();scrollTo(0,0)};
    if($('#pageCheck'))$('#pageCheck').onchange=e=>{part.forEach(p=>e.target.checked?chosen.add(p.id):chosen.delete(p.id));showList()};
    $$('[data-choose]').forEach(c=>{
      c.disabled=!db.user.admin;
      c.onchange=()=>{c.checked?chosen.add(+c.dataset.choose):chosen.delete(+c.dataset.choose);c.closest('[data-open]').classList.toggle(view==='list'?'chosen':'checked',c.checked);syncSelection()}
    })
  }
  syncSelection()
}
function syncSelection(){
  let count=part.filter(p=>chosen.has(p.id)).length;
  if($('#pageCheck')){$('#pageCheck').checked=count>0&&count===part.length;$('#pageCheck').indeterminate=count>0&&count<part.length}
  $('#selection').innerHTML=chosen.size?`<div class="selection flex"><b>Выбрано ${chosen.size}</b><div class="grow">${chosen.size<result.length?btn('choose-all','Выбрать все ('+result.length+')','','link'):''}</div>${btn('batch','Изменить','square-pen','primary')}${db.user.admin?btn('delete-selected','Удалить','trash-2','danger','aria-label="Удалить выбранные товары"'):''}${btn('clear','Снять выбор','','flat')}</div>`:''
}

function closeModal(){
  dirty=false;modal.close();modal.innerHTML='';editor=null
}
function dismiss(){
  if(!busy&&(!dirty||confirm('Закрыть без сохранения изменений?')))closeModal()
}
modal.oncancel=e=>{if(e.target!==modal)return;e.preventDefault();if(!editor||!matchMedia('(pointer:coarse)').matches)dismiss()};
modal.addEventListener('click',e=>{if(e.target===modal&&!editor){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function dialog(title,content,submit='',onSubmit=null,{drawer=false,top='',left='',cancel='Отмена',track=false}={}){
  dirty=false;pop.hidden=true;toast.hidden=true;
  modal.className=drawer?'drawer':'';
  modal.innerHTML=`<form novalidate><div class="between modalhead"><h2>${esc(title)}</h2>${icon('close','Закрыть','x')}</div>${top}<div class="modalbody">${content}</div><div class="err" role="alert"></div>
  <div class="modalfoot">${left?`<div class="grow">${left}</div>`:''}${btn('close',cancel)}${submit?`<button type="submit" class="primary">${submit}</button>`:''}</div></form>`;
  if(!modal.open)modal.showModal();
  modal.querySelector('.modalbody').scrollTop=0;
  const form=modal.querySelector('form');
  if(track)form.oninput=()=>{dirty=true};
  form.onsubmit=async e=>{
    e.preventDefault();if(busy||!onSubmit)return;
    const save=form.querySelector('button[type=submit]');
    form.querySelector('.err').textContent='';
    if(!form.checkValidity()){
      const first=form.querySelector(':invalid');
      if(first.closest('[data-panel]'))switchEditor(first.closest('[data-panel]').dataset.panel);
      first.reportValidity();return
    }
    busy=true;save.disabled=true;
    try{await onSubmit(Object.fromEntries(new FormData(form)),form)}
    catch(e){error(e)}
    finally{busy=false;save.disabled=false}
  }
}
function filterPanel(){
  const f=filters;
  const pick=(k,options,label,any='Все')=>field(label,`<select name="${k}"><option value="">${any}</option>${opts(options,f[k])}</select>`);
  dialog('Фильтры',`<div class="fields">
    ${field('Цена от, BYN',input('min',f.min,'type="number" step=".01" min="0"'))}
    ${field('Цена до, BYN',input('max',f.max,'type="number" step=".01" min="0"'))}
    ${pick('flower',optionsOf('flower'),'Состав')+pick('color',optionsOf('color'),'Цвет')}
    ${pick('occasion',optionsOf('occasion'),'Повод')+pick('size',optionsOf('size'),'Длина')}
    ${(selectedShop?'':pick('shop',db.shops,'Магазин'))+(Object.keys(db.shops).length?pick('stock',states,'Наличие'):'')}
    <div class="wide">${pick('issue',issues,'Подборка')}</div>
    </div>`,'Применить',v=>{
    if(v.min&&v.max&&+v.min>+v.max)throw Error('Минимальная цена больше максимальной.');
    Object.assign(filters,v);closeModal();if(v.shop)return switchShop(v.shop);resetSelection()
  },{left:btn('reset','Сбросить всё','','link')})
}
function picks(kind,label,product){
  const list=db.terms.filter(t=>t.kind===kind);
  const mini=kind==='category';
  if(!mini)list.sort((a,b)=>Number(product.terms.includes(b.id))-Number(product.terms.includes(a.id))||a.name.localeCompare(b.name,'ru'));
  if(mini)list.sort((a,b)=>Number(product.terms.includes(b.id))-Number(product.terms.includes(a.id))||Number(['cat:88','cat:120','cat:89','cat:95','cat:96','cat:132'].includes(b.source))-Number(['cat:88','cat:120','cat:89','cat:95','cat:96','cat:132'].includes(a.source)));
  return `<div class="wide"><div class="between section-label">${label}${mini?btn('expand','Все категории ('+list.length+')','','link'):''}</div><div class="picks ${mini?'short':''}">${list.map(t=>`<label><input type="checkbox" name="terms" value="${t.id}" ${product.terms.includes(t.id)?'checked':''}>${ic('check',true)}${esc(t.name)}</label>`).join('')||'<small>Добавьте значения в разделе «Характеристики».</small>'}</div></div>`
}
const todayAttr='type="date"';
const moneyAttr='type="number" min=".01" step=".01" max="99999999.99"';
const recipeText=rows=>rows?.map(r=>[r.kind,r.variety,'×',String(r.quantity).replace('.',','),r.unit].filter(Boolean).join(' ')).join(', ')||'—';
const suggestions=values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'ru')).map(v=>`<option value="${esc(v)}"></option>`).join('');
const ingredientKey=value=>norm(value).normalize('NFC').replace(/\s+/g,' ');
function recipePanel(){
  if(!db.units)return '';
  const kinds=db.terms.filter(t=>t.kind==='flower').map(t=>t.name);
  return `<section class="wide recipe-editor">
    <div class="between"><h3>На один товар</h3><output id="recipe-total" aria-live="polite"></output></div>
    <small>Укажите расход на одну сборку. Сохранённые сорта и материалы появятся в подсказках для всех товаров.</small>
    <datalist id="ingredient-kinds">${suggestions([...kinds,...db.materials.map(m=>m.kind)])}</datalist>
    <div id="ingredients"></div>
    ${btn('add-ingredient','Добавить позицию','plus')}
  </section>`
}
function readIngredients(){
  return $$('#ingredients .ingredient').map(line=>Object.fromEntries(
    Array.from(line.querySelectorAll('input,select'),el=>[el.name,el.value.trim()])))
}
function recipeTotal(){
  const rows=readIngredients(),totals=new Map();
  for(const row of rows){
    const qty=Number(row.quantity.replace(',','.'));
    if(!Number.isFinite(qty)||qty<=0)continue;
    totals.set(row.unit,(totals.get(row.unit)||0)+Math.round(qty*1000))
  }
  $('#recipe-total').textContent=[...totals].map(([key,n])=>(n/1000).toLocaleString('ru-RU')+' '+(key==='стебель'?'стеб.':key)).join(' · ');
  $('[data-act="add-ingredient"]').disabled=rows.length>=100||!db.user.edit
}
function addIngredient(row){
  const line=document.createElement('div'),id='varieties-'+crypto.randomUUID();
  line.className='ingredient';
  line.innerHTML=field('Цветок или материал',input('kind',row?.kind,'list="ingredient-kinds" placeholder="Хризантема" maxlength="120" required autocomplete="off"'))+
    field('Сорт / уточнение',input('variety',row?.variety,'list="'+id+'" placeholder="Балтика" maxlength="120" autocomplete="off"'))+
    field('Кол-во',input('quantity',String(row?.quantity??1).replace('.',','),'inputmode="decimal" maxlength="10" required'))+
    field('Ед. изм.',select('unit',Object.fromEntries(db.units.map(unit=>[unit,unit])),row?.unit))+
    icon('remove-ingredient','Удалить позицию','trash-2')+'<datalist id="'+id+'"></datalist>';
  $('#ingredients').append(line);
  const [kind,variety]=line.querySelectorAll('input'),unit=line.querySelector('select');
  const suggest=()=>{
    const options=db.materials.filter(m=>ingredientKey(m.kind)===ingredientKey(kind.value));
    line.querySelector('datalist').innerHTML=suggestions(options.map(m=>m.variety).filter(Boolean));
    const known=options.find(m=>ingredientKey(m.variety)===ingredientKey(variety.value));
    if(known)unit.value=known.unit;
    unit.disabled=!!known||!db.user.edit
  };
  suggest();
  line.oninput=e=>{
    if(e.target===kind||e.target===variety)suggest();
    recipeTotal()
  };
  if(!row){dirty=true;recipeTotal();kind.focus()}
}
const editTabs={main:'Основное',recipe:'Состав',price:'Цены и даты',stock:'Наличие',seo:'SEO'};
function switchEditor(k){
  $$('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==k);
  $$('.editor-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.act==='editor:'+k));
  revealTab($('.editor-tabs'))
  $('.modalbody').scrollTop=0
}
function visibilityNote(p){
  const help='Для всех точек сразу. Наличие не изменится. На витрине видны активные товары с фото, положительной ценой и без паузы во всех точках.';
  if(!p.id||p.visible!==false||db.project.id||!db.user.admin)return help;
  const reasons=[];
  if(p.hidden)reasons.push('отключён показ клиентам');
  if(p.status==='draft')reasons.push('товар в черновиках');
  if(p.status==='archive')reasons.push('товар в архиве');
  if(!p.photos.length)reasons.push('нет фото');
  if(!(priceOf(p)>0))reasons.push('не указана цена выше нуля');
  if(db.points.length&&db.points.every(({key})=>p.availability[key]==='pause'))reasons.push('во всех точках установлена пауза');
  return reasons.length?'Товар скрыт, потому что '+reasons.join(' и ')+'. Изменения вступят в силу после сохранения.':help
}
function edit(id=0,copy=false,focus='main'){
  let p=id?structuredClone(byId.get(id)):{name:'',code:'',status:'draft',price:'',summary:'',description:'',photos:[],terms:[],availability:{},details:{}};
  if(copy){
    delete p.id;delete p.version;delete p.legacy;delete p.photoDraft;
    delete p.hidden;p.code='';p.status='draft';p.name='Копия · '+p.name;p.availability={};
    for(let k of ['alias','title','meta','h1','sale','start','end','season_from','season_to'])delete p.details[k]
  }
  editor=p;
  const d=p.details,ro=!db.user.edit;
  const extra=(k,t,wide=false,attr='')=>field(t,input(k,d[k],attr),wide);
  const title=ro?p.name:copy?'Копия товара':id?'Редактирование товара':'Новый товар';
  const panes={
    main:`<div class="wide hero-edit"><div id="gallery" class="gallery"></div><div class="fields summary-fields">
    ${field('Название *',input('name',p.name,'required maxlength="180" placeholder="Например, Букет №1800"'),true)}
    ${field('Артикул *',input('code',p.code,'required maxlength="80" placeholder="Уникальный код"'))}
    ${field('Цена, BYN *',input('price',p.price,moneyAttr+' required'))}
    ${field('Статус',select('status',statuses,p.status))}
    ${extra('minutes','Время сборки, мин',false,'type="number" min="1" max="9999"')}
    </div></div><div id="gallery-extra" class="gallery wide"></div><small class="wide">До 10 фото. Первое фото — обложка.</small>
    ${can('visibility')?`<div class="wide hint"><label class="flex"><input type="checkbox" role="switch" name="showCustomers" ${p.hidden?'':'checked'}> <b>Показывать всем клиентам</b></label>
    <small>${visibilityNote(p)}</small></div>`:''}
    ${picks('category','Категории',p)}
    ${field('Краткое описание',area('summary',p.summary,'maxlength="5000"'),true)}
    ${field('Описание товара',area('description',p.description,'maxlength="30000"'),true)}
    ${p.legacy?`<small class="wide">ID OpenCart ${p.legacy} · Изменено ${time(p.updated)}</small>`:''}`,
    recipe:draftPanel(p)+recipePanel()+field('Описание состава и упаковки',area('recipe',d.recipe,'placeholder="Описание для флориста"'),true)+picks('color','Палитра цветов',p)+picks('occasion','Поводы',p)+picks('flower','Состав для витрины и фильтров',p)+picks('size','Длина стебля',p)+
    '<h3 class="wide">Замеры для витрины</h3>'+extra('diameter','Диаметр, см')+extra('height','Высота, см')+
    field('Допустимые замены',area('replace',d.replace),true)+field('Заметка для сотрудников',area('notes',d.notes),true),
    price:`<div class="wide hint">Основная цена задаётся во вкладке «Основное». Акция действует включительно по дату окончания, по времени Минска. Пустая граница означает отсутствие ограничения.</div>
    ${extra('sale','Акционная цена, BYN',true,moneyAttr)}
    ${extra('start','Начало акции',false,todayAttr)+extra('end','Конец акции',false,todayAttr)}
    <div class="wide">${btn('no-sale','Очистить акцию','','link')}</div>
    <h3 class="wide">Сезон продажи</h3>
    ${extra('season_from','Начало сезона',false,todayAttr)+extra('season_to','Конец сезона',false,todayAttr)}
    <small class="wide">Даты используются для планирования ассортимента в панели. Статус карточки меняется вручную.</small>`,
    stock:`<p class="hint wide">${Object.keys(db.shops).length?'Укажите, когда можно собрать товар.':'Нет доступных объектов.'}</p>
    ${Object.entries(visibleShops()).map(([k,t])=>field(esc(t),select(k,Object.fromEntries(Object.entries(states).slice(0,4)),stock(p,k)),true)).join('')}`,
    seo:'<div class="wide" id="seo-sample"></div>'+(p.id&&!ro&&db.user.admin?'<button type="button" class="wide" id="suggest-seo">Заполнить пустые SEO-поля</button>':'')+(p.id?'':'<p class="hint wide">Поля заполняются автоматически. Введённые вручную значения сохраняются.</p>')+extra('alias','Адресная часть товара',true,'maxlength="300"')+extra('title','Заголовок страницы · Title',true)+extra('h1','Заголовок H1',true)+field('Описание страницы · Description',area('meta',d.meta),true)+extra('alt','Описание основного фото · Alt',true)+extra('tags','Поисковые метки',true)+
    '<p class="hint wide">Title, Description и Alt применяются после загрузки витрины. Для изменения исходного HTML и адресов нужна сборка сайта.</p>'
  };
  const top=`<div class="tabbar editor-tabs">${Object.entries(editTabs).map(([k,t])=>btn('editor:'+k,t)).join('')}</div>`;
  dialog(title,Object.entries(panes).map(([k,body])=>`<div class="fields" data-panel="${k}" hidden>${body}</div>`).join(''),ro?'':'Сохранить',ro?null:async(v,form)=>{
    const details={};
    // Disabled controls are omitted by FormData. Preserve restricted values from the original card.
    if(!db.user.admin){
      for(const node of form.querySelectorAll(':disabled[name]'))if(node.name!=='terms')v[node.name]=node.value
    }
    for(let k of ['minutes','diameter','height','recipe','replace','notes','sale','start','end','season_from','season_to','alias','title','h1','meta','alt','tags'])if(v[k])details[k]=v[k];
    const item={id:p.id,version:p.version,photos:p.photos,terms:$$('input[name=terms]:checked').map(el=>Number(el.value)),details,availability:{}};
    for(let k of ['name','code','price','status','summary','description'])item[k]=v[k];
    if(selectedShop&&p.id)item.availability={...p.availability};
    for(const k of Object.keys(visibleShops())){
      if(v[k]==='check')delete item.availability[k];
      else item.availability[k]=v[k]
    }
    if(can('visibility'))item.hidden=!form.elements.showCustomers.checked;
    if(db.units)item.ingredients=readIngredients();
    const revision=readDraft(p,v,form);
    if(revision)item.photoDraft=revision;
    if(!db.user.admin){
      if(!p.id)for(const key of ['alias','title','h1','meta','alt','tags'])delete details[key];
      if(p.id&&!can('stock'))item.availability=p.availability
    }
    await commit({item})
  },{drawer:true,top,track:!ro,cancel:ro?'Закрыть':'Отмена',left:p.id&&db.user.admin?
    '<div class="product-actions">'+btn('product-log:'+p.id,'История','history','flat')+
    btn('delete-product:'+p.id,'Удалить товар','trash-2','flat delete-product')+'</div>':''});
  if(db.units){p.ingredients?.forEach(addIngredient);recipeTotal()}
  if(ro)$$('.modalbody input,.modalbody textarea,.modalbody select,.modalbody button').forEach(el=>el.disabled=true);
  gallery();setupProductForm(p);seoTools(p,modal.querySelector("form"));switchEditor(focus)
}
// Preserve the original for employees and Excel. Send a sized copy to the public gallery.
function orderPostcard(card){
  return card?`<div class="flex">${can('catalog')?`<img ${picture(card.photo)} width="72" height="56" style="object-fit:contain" alt="">`:''}Открытка · ${esc(card.name)}</div>`:''
}
async function postcardBoard(){
  const main=$('#main')
  const catalog=await api('manage-postcards')
  if(!main.isConnected||here!=='postcards')return
  const {postcards}=catalog
  const description=()=>catalog.enabled
    ?'Покупатели могут написать поздравление и выбрать один из включённых дизайнов в наличии.'
    :'Открытки скрыты на витрине. Дизайны и остатки сохранены.'
  main.innerHTML=title('Открытки',btn('page:postcards','Обновить','rotate-ccw')+'<button class="primary" id="new-postcard">'+ic('plus')+'Добавить открытку</button>',postcards.length)+
    `<div class="stack"><label class="postcard-setting card pad between">
      <span><strong id="postcard-label">Бесплатные открытки</strong>
      <span id="postcard-description">${description()}</span></span>
      <input type="checkbox" role="switch" class="postcard-switch" id="free-postcards" aria-labelledby="postcard-label" aria-describedby="postcard-description" ${catalog.enabled?'checked':''}>
    </label><p class="postcard-info">${postcards.length>1?`Перетащите открытку за значок ${ic('grip-vertical')} или нажмите на него, чтобы выбрать место в списке. `:''}Тестовый заказ с выбранным дизайном списывает одну открытку.</p>`+
    (postcards.length?`<div class="postcard-list">${postcards.map((card,i)=>`<article class="card postcard-design">
      ${postcards.length>1?`<button type="button" class="postcard-grip" title="Перетащить или выбрать место" aria-label="Переместить открытку «${esc(card.name)}»" aria-haspopup="dialog">${ic('grip-vertical')}</button>`:''}
      <button type="button" class="pad stack" data-postcard="${i}">
        <img ${picture(card.photo)} draggable="false" alt=""><strong>${esc(card.name)}</strong>
        <span>${card.quantity?card.quantity+' шт.':'Нет в наличии'} · Изменить</span>
      </button>
      <label class="design-visibility between">
        <span>${card.enabled?'Включён':'Выключен'}</span>
        <input type="checkbox" class="postcard-switch" role="switch" data-design-toggle="${i}"
          aria-label="Дизайн «${esc(card.name)}»" ${card.enabled?'checked':''}>
      </label>
    </article>`).join('')}</div>`:'<p>Загрузите первый дизайн и укажите количество открыток.</p>')+'</div>'
  const toggle=$('#free-postcards'),hint=$('#postcard-description')
  toggle.onchange=async()=>{
    toggle.disabled=true
    try{
      const saved=await api('manage-postcards',{action:'setEnabled',enabled:toggle.checked,revision:catalog.settingsRevision})
      Object.assign(catalog,saved)
      hint.textContent=description()
      notify(catalog.enabled?'Бесплатные открытки включены':'Бесплатные открытки выключены')
    }catch(e){error(e)}
    finally{toggle.checked=catalog.enabled;toggle.disabled=false}
  }
  main.querySelectorAll('[data-design-toggle]').forEach(control=>{
    const card=postcards[control.dataset.designToggle]
    const edit=control.closest('article').querySelector('[data-postcard]')
    const state=control.previousElementSibling
    control.onchange=async()=>{
      control.disabled=edit.disabled=true
      try{
        const saved=await api('manage-postcards',{action:'setDesignEnabled',photo:card.photo,enabled:control.checked,revision:card.revision})
        Object.assign(card,saved)
        state.textContent=card.enabled?'Включён':'Выключен'
        notify(`Дизайн «${card.name}» ${card.enabled?'включён':'выключен'}`)
      }catch(e){error(e)}
      finally{control.checked=card.enabled;control.disabled=edit.disabled=false}
    }
  })
  if(postcards.length>1)bindPostcardOrder(main.querySelector('.postcard-list'),postcards)
  $('#new-postcard').onclick=()=>editPostcard()
  main.querySelectorAll('[data-postcard]').forEach(button=>button.onclick=()=>editPostcard(postcards[button.dataset.postcard]))
}
function bindPostcardOrder(grid,postcards){
  const tiles=()=>Array.from(grid.children)
  const design=tile=>postcards[tile.querySelector('[data-postcard]').dataset.postcard]
  const photos=list=>list.map(tile=>design(tile).photo)
  let saving=false,dragging=false,ignoreClick=false
  async function move(tile,to){
    const original=tiles(),from=original.indexOf(tile)
    if(saving||from<0||to===from||!original[to])return
    const handle=tile.querySelector('.postcard-grip')
    const restoreBefore=tile.nextElementSibling
    saving=true
    grid.setAttribute('aria-busy','true')
    grid.insertBefore(tile,from<to?original[to].nextElementSibling:original[to])
    handle.focus({preventScroll:true})
    tile.scrollIntoView({block:'nearest'})
    try{
      await api('manage-postcards',{action:'reorder',before:photos(original),photos:photos(tiles())})
      if(grid.isConnected)notify('Порядок открыток сохранён')
    }catch(e){
      if(!grid.isConnected)return
      grid.insertBefore(tile,restoreBefore)
      error(e)
      // A concurrent edit or a lost response may have changed the server order.
      await postcardBoard().catch(()=>{})
    }finally{
      saving=false
      grid.removeAttribute('aria-busy')
    }
  }
  grid.addEventListener('click',e=>{
    if(ignoreClick&&e.detail){ignoreClick=false;e.preventDefault();e.stopPropagation();return}
    const grip=e.target.closest('.postcard-grip')
    if(!grip||saving||dragging)return
    const tile=grip.closest('article'),list=tiles()
    dialog('Переместить открытку',`<div class="stack"><strong>${esc(design(tile).name)}</strong>
      ${field('Место в списке от 1 до '+list.length,input('position',list.indexOf(tile)+1,
        'type="number" inputmode="numeric" min="1" max="'+list.length+'" required'))}</div>`,
      'Переместить',data=>{closeModal();return move(tile,Number(data.position)-1)})
    modal.querySelector('[name=position]').select()
  },true)
  grid.onpointerdown=e=>{
    ignoreClick=false
    if(saving||dragging||e.button!==0||!e.isPrimary)return
    const source=e.target.closest('button')
    if(!source||(!source.matches('.postcard-grip')&&e.pointerType!=='mouse'))return
    const tile=source.closest('article'),list=tiles(),from=list.indexOf(tile)
    const controller=new AbortController(),options={signal:controller.signal}
    let x=e.clientX,y=e.clientY,to=from,preview,frame,slots
    source.setPointerCapture(e.pointerId)
    function paint(){
      const box=grid.getBoundingClientRect()
      const inside=x>=box.left-12&&x<=box.right+12&&y>=box.top-58&&y<=box.bottom+58
      let nearest=from,distance=Infinity
      if(inside)slots.forEach(({cx,cy},i)=>{
        const d=(x-box.left-cx)**2+(y-box.top-cy)**2
        if(d<distance){nearest=i;distance=d}
      })
      if(nearest!==to){
        to=nearest
        const next=list.slice()
        next.splice(from,1)
        next.splice(to,0,tile)
        next.forEach((card,i)=>card.style.order=i)
      }
      preview.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(-3deg)`
    }
    function scroll(){
      if(!grid.isConnected)return finish(false)
      const box=grid.getBoundingClientRect()
      const delta=y<58?Math.max(-18,box.top,(y-58)/3):Math.min(18,box.bottom-innerHeight,(y-innerHeight+58)/3)
      if(y<58&&delta<0||y>innerHeight-58&&delta>0)window.scrollBy(0,delta)
      paint()
      frame=requestAnimationFrame(scroll)
    }
    function point(event){
      if(event.pointerId!==e.pointerId)return
      x=event.clientX;y=event.clientY
      if(preview||Math.hypot(x-e.clientX,y-e.clientY)<6)return
      dragging=true
      const box=grid.getBoundingClientRect()
      slots=list.map(card=>{
        const r=card.getBoundingClientRect()
        return {cx:r.left-box.left+r.width/2,cy:r.top-box.top+r.height/2}
      })
      preview=new Image()
      preview.alt=''
      preview.className='postcard-preview'
      preview.src=tile.querySelector('img').src
      preview.style.width=Math.min(174,tile.offsetWidth-16)+'px'
      document.body.append(preview)
      tile.classList.add('moving')
      grid.classList.add('reordering')
      scroll()
    }
    function finish(commit){
      controller.abort()
      if(!preview)return
      cancelAnimationFrame(frame)
      if(commit)paint()
      preview.remove()
      grid.classList.remove('reordering')
      tile.classList.remove('moving')
      list.forEach(card=>card.style.removeProperty('order'))
      dragging=false
      // Escape may precede the pointer release by seconds. Suppress its click until a new press.
      ignoreClick=true
      if(commit)move(tile,to)
    }
    source.addEventListener('pointermove',point,options)
    source.addEventListener('pointerup',event=>{
      if(event.pointerId===e.pointerId){x=event.clientX;y=event.clientY;finish(true)}
    },options)
    for(const type of ['pointercancel','lostpointercapture'])source.addEventListener(type,()=>finish(false),options)
    window.addEventListener('keydown',event=>{if(event.key==='Escape')finish(false)},options)
    window.addEventListener('blur',()=>finish(false),options)
    const width=grid.clientWidth
    window.addEventListener('resize',()=>{if(grid.clientWidth!==width)finish(false)},options)
  }
}
function editPostcard(card){
  dialog(card?'Изменить открытку':'Добавить открытку',`<div class="stack">
    ${card?orderPostcard(card):field('Изображение · JPG, PNG или WebP до 20 МБ','<input required type="file" name="image" accept="image/jpeg,image/png,image/webp">')}
    ${field('Название дизайна',input('name',card?.name,'required maxlength="60"'))}
    ${field('Количество, шт.',input('quantity',card?.quantity??1,'type="number" min="0" max="999999" step="1" required'))}
    <label class="design-visibility between">Включить дизайн
      <input type="checkbox" class="postcard-switch" role="switch" name="enabled" ${card?.enabled===false?'':'checked'}>
    </label>
    <p class="hint">Отключение дизайна сохраняет остаток. При нулевом остатке дизайн не виден покупателям.</p></div>`,'Сохранить',async data=>{
    let photo=card?.photo
    if(!photo){
      if(data.image.size>20*1024*1024)throw Error('Максимальный размер файла — 20 МБ.')
      const upload=new FormData()
      const preview=await photoPreview(data.image).catch(()=>null)
      upload.append('photo',preview||data.image)
      photo=(await api('upload',upload)).key
    }
    await api('manage-postcards',{photo,name:data.name,quantity:Number(data.quantity),enabled:data.enabled==='on',revision:card?.revision??0})
    closeModal()
    await postcardBoard()
  },{track:true})
}
async function photoPreview(file){
  if(typeof createImageBitmap!=='function')return;
  const image=await createImageBitmap(file);
  try{
    const ratio=Math.min(1,1200/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*ratio));
    canvas.height=Math.max(1,Math.round(image.height*ratio));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.84))
  }finally{image.close()}
}
function gallery(){
  const p=editor;
  if(p.photoDraft){
    const changed=p.photos[0]!==p.photoDraft.photo;
    $('.estimate').hidden=changed;$('#replaced-photo').hidden=!changed
  }
  const pics=p.photos.map((f,i)=>`<div class="photo"><a target="_blank" rel="noopener" href="${photoBase+f}"><img ${picture(f)} alt="Фото ${i+1}"></a>${i===0?'<span>Обложка</span>':''}
  ${can('photos')?`<div class="flex">${i?icon('cover:'+i,'Сделать обложкой','star'):''}${icon('remove-photo:'+i,'Убрать из карточки','trash-2')}</div>`:''}</div>`);
  const add=(can('photos')&&p.photos.length<10?`<label class="add-photo">${ic('camera')}Добавить фото · ${p.photos.length}/10<input type="file" id="file" hidden accept="image/jpeg,image/png,image/webp" multiple></label>`:'');
  $('#gallery').innerHTML=pics.length?pics[0]+add:add||'<small>Нет фотографии</small>';
  $('#gallery-extra').innerHTML=pics.slice(1).join('');
  if($('#file'))$('#file').onchange=async e=>{
    const files=[...e.target.files];
    if(!files.length)return;
    if(files.length+p.photos.length>10){e.target.value='';error(Error('Можно выбрать ещё '+(10-p.photos.length)+' фото. Всего до 10 на товар.'));return}
    const submit=modal.querySelector('[type=submit]');
    busy=true;submit.disabled=true;
    modal.querySelector('.err').textContent='';
    $('.add-photo').textContent='Загрузка…';
    try{
      for(let file of files){
        if(file.size>20*1024*1024)throw Error('Фотография должна быть не больше 20 МБ.');
        const form=new FormData();form.append('photo',file);
        const preview=await photoPreview(file).catch(()=>null);
        if(preview?.type==='image/webp'&&preview.size<=1500000)form.append('preview',preview);
        let {key}=await api('upload',form);
        if(!p.photos.includes(key)){p.photos.push(key);dirty=true}
      }
    }catch(e){error(e)}finally{busy=false;submit.disabled=false;if(modal.open)gallery()}
  }
}
function compare(before,after){
  if(!before||!after)return esc(!before?'Создание товара':'Удаление товара');
  let lines=[];
  function diff(k,t,show=v=>v||'—'){
    if(JSON.stringify(before[k])!==JSON.stringify(after[k]))lines.push(t+': '+show(before[k])+' → '+show(after[k]))
  }
  if(!!before.hidden!==!!after.hidden)lines.push(after.hidden?'Скрыт от всех клиентов':'Показ клиентам разрешён');
  diff('price','Цена',v=>fmt(v)+' BYN');diff('status','Статус',v=>statuses[v]);
  for(const [k,name] of Object.entries(db.shops)){
    const a=before.availability[k]||'check',b=after.availability[k]||'check';
    if(a!==b)lines.push(name+' · '+states[a]+' → '+states[b])
  }
  diff('ingredients','Рецептура',recipeText);
  diff('photoDraft','Сверка фото',v=>v?[v.composition,v.tone,v.width+' × '+v.height+' см',v.note,v.verified?'Сверено':'Черновик'].filter(Boolean).join(' · '):'Исходная оценка');
  diff('terms','Группы',v=>v.map(i=>terms.get(i)?.name).join(', ')||'—');
  diff('name','Название');diff('code','Артикул');
  diff('description','Описание');diff('summary','Анонс');
  if(JSON.stringify(before.photos)!==JSON.stringify(after.photos))lines.push('Фотографии изменены');
  if(before.details.sale!==after.details.sale||before.details.start!==after.details.start||before.details.end!==after.details.end){
    const sale=d=>d.sale?fmt(d.sale)+' BYN '+(d.start||'…')+' — '+(d.end||'…'):'без скидки';
    lines.push('Акция: '+sale(before.details)+' → '+sale(after.details))
  }
  for(const [key,label] of Object.entries({recipe:'Состав',replace:'Замены',minutes:'Сборка, мин',diameter:'Диаметр',height:'Высота',notes:'Заметки',title:'Title',h1:'H1',meta:'Description',alt:'Alt',alias:'URL',tags:'Метки',season_from:'Начало сезона',season_to:'Конец сезона'})){
    const a=before.details[key],b=after.details[key];
    if(a!==b)lines.push(label+' · '+(a||'—')+' → '+(b||'—'))
  }
  return esc(lines.join('\n'))
}
const changesHTML=rows=>rows.map(r=>r.purged?'<div class="preview-row">Товар удалён навсегда</div>':`<div class="preview-row"><b>${esc((r.after||r.before).name)}</b><small>${compare(r.before,r.after)}</small></div>`).join('');
async function commit(payload){
  const r=await api('save',payload);
  closeModal();
  if(payload.item&&!payload.item.id){tab=payload.item.status;filters=emptyFilter();order='id';direction=-1;page=1}
  await refresh();
  notify(payload.item?'Товар сохранён':'Изменено товаров: '+r.items.length,false,db.user.admin?r.operation:0)
}
function deleteSelected(){
  if(!db.user.admin||!chosen.size)return;
  const rows=result.filter(p=>chosen.has(p.id));
  if(rows.length!==chosen.size)throw Error('Выбор изменился. Обновите список товаров.');
  const items=rows.map(({id,version})=>({id,version}));
  const count=items.length;
  const summary=count===db.products.length?'Вы выбрали весь каталог. ':count>part.length||rows.some(p=>!part.includes(p))?'В список входят товары с других страниц. ':'';
  const list=rows.map(p=>`<li><b>${esc(p.name)}</b><small>Артикул ${esc(p.code)} · ${fmt(p.price)} BYN</small></li>`).join('');
  dialog('Удалить выбранные товары?',`<p><b>${summary}Выбрано: ${count}.</b> Карточки исчезнут из каталога и с витрины. В разделе «Корзина» можно восстановить отдельные товары или всю группу.</p>
    <ol class="delete-list">${list}</ol>`,'Удалить ('+count+')',async()=>{
      const reply=await api('delete-products',{items});
      closeModal();
      await refresh();
      notify('Удалено товаров: '+reply.count,false,reply.operation)
    });
  modal.classList.add('delete-confirm');
  modal.querySelector('.modalfoot [data-act=close]').focus({preventScroll:true})
}
function batch(ids,kind='price'){
  const items=ids.map(id=>({id,version:byId.get(id).version}));
  const actionKinds={price:'Изменить цену',stock:'Изменить наличие',status:'Изменить статус',add:'Добавить категорию или свойство',remove:'Убрать категорию или свойство',sale:'Назначить скидку',no_sale:'Убрать скидку'};
  dialog('Изменение товаров',`<div class="stack"><div class="hint">Выбрано товаров: ${ids.length}. Перед применением вы увидите все изменения.</div>${field('Действие',select('kind',actionKinds,kind))}<div id="args" class="stack"></div></div>`,'Предпросмотр',async v=>{
    if(['add','remove'].includes(v.kind))v.value=Number(v.value);
    const payload={items,action:v};
    const r=await api('save',{...payload,preview:true});
    dialog('Проверка изменений',`<div class="hint">${actionKinds[v.kind]} · изменится ${r.preview.length} из ${items.length}. Только в тестовой копии.</div>`+changesHTML(r.preview),'Применить ('+r.preview.length+')',()=>commit(payload),{left:btn('back-batch:'+v.kind,'Назад','arrow-left','flat')})
  });
  const control=modal.querySelector('[name=kind]');
  control.onchange=()=>{
    const k=control.value;
    const values=Object.fromEntries(Object.entries(states).slice(0,4));
    $('#args').innerHTML=({
      price:field('Способ',select('mode',{percent:'Изменить на %',add:'Прибавить BYN',fixed:'Установить цену в BYN'}))+field('Значение',input('value','','type="number" step=".01" placeholder="Например, 10 или −5" required')),
      stock:field('Магазин',select('shop',selectedShop?visibleShops():{all:'Все магазины',...db.shops}))+field('Наличие',select('value',values,'today')),
      status:field('Статус',select('value',statuses,'active')),
      sale:field('Скидка, %',input('value','10','type="number" step=".01" min=".01" max="99.99" required'))+field('С какого дня',input('start',db.today,todayAttr))+field('По какое число',input('end','',todayAttr)),
      no_sale:'<p>Акционная цена и сроки акции будут очищены.</p>'
    })[k]||field('Категория или свойство',`<select name="value">${Object.entries(kinds).map(([g,t])=>`<optgroup label="${t}">${opts(optionsOf(g))}</optgroup>`).join('')}</select>`)
  };control.onchange()
}

async function undo(id){
  dialog('Отменить операцию №'+id+'?',`<p>Панель вернёт прежние данные для всей операции. Если товары менялись позже, отмена будет заблокирована.</p>`,'Вернуть данные',async()=>{
    await api('undo',{id});closeModal();await refresh();notify('Изменения отменены')
  },{cancel:'Оставить'})
}

function directory(){
  const k=here==='groups'?'category':groupType;
  const list=db.terms.filter(t=>t.kind===k);
  $('#main').innerHTML=title(pages[here],db.user.admin?btn('term:0','Добавить','plus','primary'):'',list.length)+
  (here==='terms'?`<div class="tabbar">${Object.entries(kinds).filter(([id])=>id!=='category').map(([id,t])=>btn('kind:'+id,t,'',id===k?'on':'')).join('')}</div>`:'')+
  `<div class="directory">${list.map(t=>{
    const ps=db.products.filter(p=>p.terms.includes(t.id)),pictures=ps.filter(p=>p.photos.length).slice(0,3);
    return `<div class="card pad"><div class="between"><h3 class="ell" title="${esc(t.name)}">${esc(t.name)}</h3>${db.user.admin?icon('term:'+t.id,'Переименовать','pencil'):''}</div>
    <div class="term-pic">${[0,1,2].map(n=>pictures[n]?`<img loading="lazy" ${picture(pictures[n].photos[0])} alt="">`:'<div></div>').join('')}</div>
    <div class="between"><small>Активных ${ps.filter(p=>p.status==='active').length} из ${ps.length}</small>${btn('browse:'+t.id,'Товары','chevron-right','link')}</div></div>`
  }).join('')||'<p class="muted">Пока нет значений</p>'}</div>`
}
function editTerm(id){
  const t=terms.get(id),kind=t?.kind||(here==='groups'?'category':groupType);
  let contents=field('Название',input('name',t?.name,'required maxlength="120"'));
  if(kind==='category'){
    const m=t?.metadata||{};
    contents+=field('Описание',area('intro',m.intro))+field('Подробный текст',area('body',m.body))+field('Заголовок страницы · Title',input('title',m.title))+field('Заголовок H1',input('h1',m.h1))+field('Описание страницы · Description',area('description',m.description))
  }
  dialog(kinds[kind]+' · '+(t?'Редактирование':'Новое значение'),'<div class="stack">'+contents+'</div>','Сохранить',async v=>{
    await api('term',{...v,id,kind,before:t?.name,original:t?.metadata});closeModal();await refresh();notify('Справочник сохранён')
  },{track:true})
}
async function trashBoard(){
  const main=$('#main');
  main.innerHTML=title('Корзина')+'<p role="status">Загружаем удалённые товары…</p>';
  const {items}=await api('trash');
  if(!main.isConnected||here!=='trash')return;
  const clear=items.length?btn('trash-clear','Очистить корзину','trash-2','danger'):'';
  main.innerHTML=title('Корзина',btn('page:items','К товарам','package')+clear,items.length);
  if(!items.length){
    main.insertAdjacentHTML('beforeend',`<div class="card empty trash-empty">${ic('trash-2')}<h2>Корзина пуста</h2>Здесь появятся товары, удалённые из каталога.</div>`);
    return
  }
  main.insertAdjacentHTML('beforeend',`<div class="trash-board">
    <p>Эти товары скрыты от покупателей. При восстановлении сохраняются прежние статус, цена и фотографии.</p>
    <div class="find">${ic('search')}<input id="trash-search" type="search" aria-label="Поиск по корзине" placeholder="Название или артикул"></div>
    <div class="trash-tools"><label><input id="trash-all" type="checkbox"><span>Выбрать все</span></label>
      <span role="status" id="trash-count"></span><div class="trash-actions" hidden>
      ${btn('trash-restore','Восстановить','rotate-ccw','primary')}${btn('trash-purge','Удалить навсегда','trash-2','danger')}</div>
    </div><div class="card" id="trash-list"></div></div>`);
  const selected=new Set(),all=$('#trash-all'),list=$('#trash-list'),tools=$('.trash-tools');
  let visible=items;
  function sync(){
    all.checked=selected.size>0&&selected.size===visible.length;
    all.indeterminate=selected.size>0&&!all.checked;
    all.disabled=!visible.length;
    $('#trash-count').textContent=selected.size?'Выбрано: '+selected.size:'Найдено: '+visible.length;
    tools.querySelector('.trash-actions').hidden=!selected.size;
    for(const input of list.querySelectorAll('input')){
      input.checked=selected.has(+input.value);
      input.closest('article').classList.toggle('picked',input.checked)
    }
  }
  function drawTrash(){
    selected.clear();
    const q=norm($('#trash-search').value.trim());
    visible=items.filter(p=>norm(p.name+' '+p.code).includes(q));
    list.innerHTML=visible.map(p=>`<article class="trash-row">
      <label><input type="checkbox" value="${p.id}" aria-label="Выбрать ${esc(p.name)}">
      ${p.photo?`<img loading="lazy" ${picture(p.photo)} alt="">`:ic('image')}</label>
      <div><b>${esc(p.name)}</b><small>Арт. ${esc(p.code)} · ${fmt(p.price)} BYN · ${statuses[p.status]}</small>
      <small>${time(p.at)} · ${esc(p.author)}</small></div>
      <div class="trash-actions">${btn('trash-restore:'+p.id,'Восстановить','rotate-ccw')}
      ${icon('trash-purge:'+p.id,'Удалить навсегда · '+p.name,'trash-2','danger')}</div>
    </article>`).join('')||'<div class="empty">Ничего не найдено</div>';
    sync()
  }
  function confirmTrash(action,id){
    const clearAll=action==='clear';
    const rows=clearAll?items:visible.filter(p=>id?p.id===id:selected.has(p.id));
    if(!rows.length)return;
    const purge=clearAll||action==='purge',n=rows.length;
    const scope=clearAll?'<strong>Будут удалены все товары из корзины ('+n+'), включая скрытые поиском.</strong> ':'';
    const msg=purge?'Восстановить карточки через корзину или историю будет невозможно. Фотографии останутся в медиатеке.':'Карточки вернутся в каталог. Активные товары снова появятся на витрине, если выполнены условия показа.';
    const content='<p>'+scope+msg+'</p><ol class="delete-list">'+rows.map(p=>`<li><b>${esc(p.name)}</b><small>Артикул ${esc(p.code)} · ${fmt(p.price)} BYN</small></li>`).join('')+'</ol>';
    dialog(clearAll?'Очистить корзину?':purge?'Удалить навсегда?':'Восстановить из корзины?',content,
      (purge?'Удалить навсегда':'Восстановить')+' ('+n+')',async v=>{
        const reply=await api('trash',{action:purge?'purge':'restore',clearAll,confirm:v.permanent==='on',items:rows.map(({id,operation})=>({id,operation}))});
        closeModal();await refresh();
        notify((purge?'Удалено навсегда: ':'Восстановлено: ')+reply.count)
      },{left:purge?'<label class="purge-check"><input type="checkbox" name="permanent" required>Подтверждаю удаление без возможности восстановления</label>':''});
    if(purge){
      modal.classList.add('delete-confirm','purge-dialog');
      const agree=modal.querySelector('[name=permanent]'),submit=modal.querySelector('[type=submit]');
      submit.disabled=true;
      agree.onchange=()=>submit.disabled=!agree.checked
    }
    modal.querySelector('.modalfoot [data-act=close]').focus({preventScroll:true})
  }
  $('#trash-search').oninput=drawTrash;
  all.onchange=()=>{selected.clear();if(all.checked)for(const p of visible)selected.add(p.id);sync()};
  list.onchange=e=>{const el=e.target;if(el.checked)selected.add(+el.value);else selected.delete(+el.value);sync()};
  main.onclick=e=>{
    const button=e.target.closest('button[data-act^="trash-"]');
    if(!button||busy)return;
    const [action,id]=button.dataset.act.split(':');
    confirmTrash(action.slice(6),Number(id))
  };
  drawTrash()
}
async function historyList(){
  const h=await api('history?offset='+historyOffset+'&product='+historyProduct);
  if(here!=='log')return;
  $('#main').innerHTML=title('История изменений','',h.total)+
  (historyProduct?`<div class="flex wrap quick">${btn('all-ops',esc(byId.get(historyProduct)?.name||'Товар')+ic('x',true),'','chip')}</div>`:'')+
  `<div class="card pad">${h.ops.map(o=>`<div class="entry flex"><div class="stamp">${ic(({import:'database',undo:'undo-2',term:'layers',access:'shield-check'})[o.kind]||'pencil')}</div>
  <div class="grow"><b>${esc(o.title)}</b>${o.undone?' <span class="chip">Отменено</span>':''}<small>№${o.id} · ${time(o.at)} · ${esc(o.author)} · Записей: ${o.size}</small></div>
  <div class="actions">${['change','undo'].includes(o.kind)?btn('changes:'+o.id,'Подробнее','','flat'):''}
  ${db.user.edit&&o.kind==='change'&&!o.undone&&!o.trashChanged?btn('undo:'+o.id,'Отменить','undo-2','tiny'):''}</div></div>`).join('')||'<div class="empty">Изменений пока нет</div>'}
  ${h.total>40?`<div class="between pager">${btn('older','Раньше','','flat',historyOffset+40>=h.total?'disabled':'')}${btn('newer','Позже','','flat',historyOffset===0?'disabled':'')}</div>`:''}</div>`
}
async function statistics(days=7){
 const {rows}=await api('stats?days='+days);
 if(here!=='stats')return;
 const metrics={visit:'Посещения',category:'Просмотры категорий',product:'Просмотры товаров',instagram:'Переходы в Instagram',phone:'Нажатия «Позвонить»',add:'Добавлено, шт.',remove:'Удалено, шт.'};
 const categories={0:'Все цветы',88:'Букеты',120:'В коробке',96:'В корзине',95:'В сумочке',89:'Свадебные',132:'VIP',125:'Зимние'};
 if(projectId){
   categories[0]='Все товары';
   for(const t of db.terms)if(t.kind==='category')categories[20000+t.id]=t.name;
 }
 const products=new Map(db.products.map(p=>[p.legacy||1000000+p.id,p.name]));
 const visits=new Map(rows.filter(r=>r.event==='visit').map(r=>[r.item,r.total]));
 const devices='<section class="card pad"><small>Посещения по типу устройства</small>'+
   [[1,'Телефон'],[2,'Планшет'],[3,'Компьютер'],[0,'Не определено']]
    .filter(([id])=>id||visits.has(id))
    .map(([id,label])=>`<div class="between"><span>${label}</span><b>${visits.get(id)||0}</b></div>`).join('')+'</section>';
 const table=event=>{
   const list=rows.filter(r=>r.event===event);
   return `<section class="card pad stack"><h3>${metrics[event]}</h3>${list.map(r=>`<div class="between"><span>${esc((event==='category'?categories[r.item]:products.get(r.item))||'Товар №'+r.item)}</span><b>${r.total}</b></div>`).join('')||'<small>Пока нет данных</small>'}</section>`
 };
 $('#main').innerHTML=title('Статистика','<select id="days" aria-label="Период">'+opts({1:'Сегодня',7:'7 дней',30:'30 дней',90:'90 дней'},days)+'</select>')+
  '<div class="stack"><div class="hint">По Минску, включая сегодня. Учитываются действия после согласия. Новое посещение начинается в новой вкладке или после 30 минут бездействия. Нажатия не подтверждают звонок или покупку.</div>'+
  '<div class="directory">'+Object.entries(metrics).map(([k,label])=>`<div class="card pad stack"><small>${label}</small><h2>${rows.filter(r=>r.event===k).reduce((sum,r)=>sum+r.total,0)}</h2></div>`).join('')+devices+'</div>'+
  '<div class="settings">'+['category','product','add','remove'].map(table).join('')+'</div></div>';
 $('#days').onchange=e=>statistics(+e.target.value).catch(error)
}
const roleNames={courier:'Курьер',florist:'Флорист',admin:'Админ'};
const editableRoles=()=>Object.keys(team.roles).filter(id=>id==='courier'||id==='florist'||id==='seller');
const roleLabel=id=>id==='seller'?'Продавец':roleNames[id];
const permissions={deliveries:'Видеть заказы своего объекта',dispatch:'Менять статус доставки',catalog:'Видеть каталог и карточки товаров',visibility:'Показывать и скрывать товары на витрине',create:'Создавать черновики с начальной ценой',edit:'Менять название, артикул, описание, категории и время сборки',recipe:'Заполнять состав и характеристики',photos:'Добавлять и менять фотографии',stock:'Менять наличие по магазинам',price:'Редактировать цены и акции'};
const can=k=>db.user.admin||db.user.grants?.includes(k);
let team;
async function employees(){
  if(!db.user.admin)return;
  const result=await api('staff');
  if(here!=='staff'||!db?.user.admin)return;
  team=result;
  $('#main').innerHTML=title('Сотрудники',btn('employee:new','Добавить сотрудника','plus','primary'),team.accounts.length)+
    `<div class="stack"><div class="hint">Доступ к этому разделу есть только у администратора. Админ имеет полный доступ. Права остальных ролей применяются при следующем запросе. Чтобы обновить меню, сотруднику нужно обновить страницу.</div>
    <div class="settings">${editableRoles().map(id=>`<section class="card pad stack"><h3>${roleLabel(id)}</h3>
      ${Object.entries(permissions).map(([key,t])=>`<label class="flex"><input type="checkbox" data-role="${id}" value="${key}" ${team.roles[id].includes(key)?'checked':''}>${t}</label>`).join('')}</section>`).join('')}</div>
    <div>${btn('save-roles','Сохранить права','shield-check','primary')}</div>
    <div class="card pad">${team.accounts.map(account=>`<div class="between entry"><div><b>${esc(account.name)}</b><small>${esc(account.login)} · ${roleLabel(account.role)} · ${account.enabled?'Доступ открыт':'Доступ отключён'}</small><small>${esc(team.shops[account.shop]||'Без привязки')}</small>${account.telegramId?`<small>Telegram · ${esc(account.telegramId)} ${btn('copy-contact:'+account.telegramId,'Копировать','','tiny')}</small>`:''}</div>${icon('employee:'+account.id,'Изменить доступ','pencil')}</div>`).join('')||'<p class="muted">Сотрудников пока нет. Настройте права ролей перед добавлением.</p>'}</div></div>`;
  $$('[data-role]').forEach(el=>el.onchange=()=>{
    dirty=true;
    const boxes=$$('[data-role="'+el.dataset.role+'"]');
    const parent=key=>key==='dispatch'?'deliveries':['catalog','deliveries'].includes(key)?null:'catalog';
    for(const box of boxes){
      if(el.checked&&box.value===parent(el.value))box.checked=true;
      if(!el.checked&&parent(box.value)===el.value)box.checked=false
    }
  })
}
function pointBoard(){
  const move=(p,delta,disabled)=>{
    const label=(delta<0?'Переместить выше':'Переместить ниже')+' · '+esc(p.address);
    return btn('move-point:'+p.key+':'+delta,'',delta<0?'arrow-up':'arrow-down','icon',
      `aria-label="${label}" title="${label}" ${disabled?'disabled':''}`)
  };
  $('#main').innerHTML=title('Объекты',btn('point:new','Добавить объект','plus','primary'),db.points.length)+
    '<div class="stack"><p class="hint">Меняйте порядок стрелками. Он сохранится автоматически и будет одинаковым в списках сотрудников, наличии товаров и самовывозе.</p>'+
    (db.points.map((p,i)=>`<section class="card pad stack" style="overflow-wrap:anywhere">
      <div class="point-order"><h3>${esc(p.address)}</h3>
        ${move(p,-1,i===0)}${move(p,1,i===db.points.length-1)}</div>
      <div>${esc(p.name)}${p.metro?' · м. '+esc(p.metro):''}<small style="display:block">${esc(p.phone)} · ${esc(p.hours)}</small>${p.note?'<small>'+esc(p.note)+'</small>':''}</div>
      <div class="flex" style="flex-wrap:wrap">${btn('point:'+p.key,'Изменить','pencil')}${projectId?'':btn('shopchat:'+p.key,'Telegram магазина','settings')}
      ${p.map?`<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(p.map)}">Яндекс Карты</a>`:''}
      ${btn('remove-point:'+p.key,'Удалить','trash-2','flat')}</div>
    </section>`).join('')||'<p>Пока нет объектов. Доступна только доставка.</p>')+'</div>'
}
async function savePoint(data){
  await api('points',{...data,version:db.pointVersion});
  if(data.remove&&filters.shop===data.key)filters.shop='';
  closeModal();await refresh();notify(data.remove?'Объект удалён':'Объект сохранён')
}
function pointDialog(key,remove){
  const p=db.points.find(x=>x.key===key);
  if(remove)return dialog('Удалить объект?',`<p><b>${esc(p.address)}</b></p><p>Точка исчезнет с витрины и из самовывоза. Данные о наличии по этому адресу будут удалены. Оформленные заказы сохранят прежний адрес.</p>`,'Удалить',()=>savePoint({key,remove:true}));
  const row=(name,label,max,attrs='')=>field(label,input(name,p?.[name]??'',`maxlength="${max}" ${attrs}`));
  const body=row('name','Название',90,'required')+row('address','Адрес для самовывоза',160,'required')+
    row('metro','Метро · необязательно',80)+row('phone','Телефон',32,'type="tel" required')+
    row('hours','Часы работы',120,'required placeholder="Ежедневно с 9:00 до 21:00"')+
    row('note','Как найти вход · необязательно',240)+row('map','Карточка в Яндекс Картах · необязательно',1024,'placeholder="Ссылка на карту или ID организации"')+
    '<small>Для отзывов и рейтинга укажите числовой ID или полную ссылку с /org/. Для отметки на карте подойдёт и ссылка на координаты.</small>';
  dialog(p?'Изменить объект':'Добавить объект','<div class="stack">'+body+'</div>','Сохранить',v=>savePoint({...v,key:p?.key||''}),{track:true})
}
function editEmployee(id){
  const a=team.accounts.find(x=>x.id===id);
  const body=field('Роль',select('role',a?.role==='seller'?{...roleNames,seller:roleLabel('seller')}:roleNames,a?.role??'florist'))+
    field('Имя',input('name',a?.name,'required maxlength="90"'))+
    field('Логин',input('login',a?.login,'required minlength="3" maxlength="64" autocomplete="off" autocapitalize="off"'))+
    field('Объект',select('shop',{'':'Без привязки',...team.shops},a?.shop||''))+
    '<small>Сотрудники видят заказы и наличие только своего объекта в пределах прав роли. Администраторы видят все объекты.</small>'+
    contactField(a?.telegramId)+
    field(a?'Новый пароль · оставьте пустым, чтобы сохранить текущий':'Пароль · от 12 символов',input('password','','type="password" minlength="12" maxlength="160" autocomplete="new-password" '+(a?'':'required')))+
    `<label class="flex"><input type="checkbox" name="enabled" ${!a||a.enabled?'checked':''}>Разрешить вход</label><small>Админ получает полный доступ, включая управление сотрудниками. После изменения доступа сотруднику нужно войти заново.</small>`;
  dialog(a?'Изменить доступ':'Добавить сотрудника','<div class="stack">'+body+'</div>','Сохранить',async v=>{
    await api('staff',{...v,id:a?.id,version:a?.version,enabled:!!v.enabled});
    closeModal();await employees();notify('Доступ сохранён')
  },{track:true})
}
function setupProductForm(p){
  const form=modal.querySelector('form');
  if(!db.user.admin){
    for(const node of form.querySelectorAll('[data-panel] input,[data-panel] select,[data-panel] textarea,[data-panel] button')){
      const tab=node.closest('[data-panel]').dataset.panel;
      const allowed=tab==='main'?(node.name==='showCustomers'?can('visibility'):node.name==='status'?false:node.name==='price'?!p.id||can('price'):node.closest('.gallery')?can('photos'):!p.id||can('edit')):can(tab);
      if(!allowed)node.disabled=true
    }
  }
  if(p.id)return;
  const manual=new Set();
  const update=e=>{
    if(e?.target.closest('[data-panel=seo]'))manual.add(e.target.name);
    const data=productSEO({name:form.elements.namedItem('name').value,code:form.elements.code.value,
      summary:form.elements.summary.value,terms:$$('input[name=terms]:checked').map(el=>Number(el.value)),ingredients:readIngredients()},db.terms,db.project);
    for(const [key,value] of Object.entries(data))if(!manual.has(key))form.elements.namedItem(key).value=value
  };
  form.addEventListener('input',update);form.addEventListener('recipechange',update);update()
}
function recipientRow(r={}){
 return `<div class="recipient flex">${field('Получатель',input('label',r.name,'required maxlength="80" placeholder="Имя"'))}${field('ID чата Telegram',input('chat',r.chat,'required maxlength="17" placeholder="Числовой ID"'))}${icon('drop-chat','Удалить получателя','trash-2')}</div>`
}
const contactField=value=>field('Telegram ID · необязательно',input('telegramId',value,'inputmode="numeric" pattern="[1-9][0-9]{0,15}" maxlength="16" placeholder="Например, 123456789"'))+
  '<small>Числовой ID пользователя без @. Его видят администраторы. Уведомления подключаются отдельно.</small>';
async function myContact(){
 const {telegramId}=await api('contact');
 if(!db)return;
 dialog('Мой Telegram',`<div class="stack">${contactField(telegramId)}</div>`,'Сохранить',async v=>{
   await api('contact',{telegramId:v.telegramId,previous:telegramId});
   closeModal();if(here==='staff')await employees();notify('Контакт сохранён')
 },{track:true})
}
const dispatchLabels={waiting:'Ожидает',moving:'В пути',done:'Доставлен'};
const pickupLabels={waiting:'Ожидает',moving:'Готов к выдаче',done:'Выдан'};
const rollbackStatus={moving:'waiting',done:'moving'};
let boardOrders=[];
async function deliveryBoard(change){
 const scope=selectedShop;
 const {orders}=await api('deliveries'+shopQuery(),change);
 if(!db||here!=='deliveries'||scope!==selectedShop)return;
 orders.sort((a,b)=>(a.dispatch==='done')-(b.dispatch==='done')||a.date.localeCompare(b.date)||a.time.localeCompare(b.time,'ru',{numeric:true}));
 boardOrders=orders;
 $('#main').innerHTML=title('Заказы',btn('page:deliveries','Обновить','rotate-ccw'),orders.length)+
 `<div class="stack"><div class="hint">Тестовые заказы за последние 7 дней. Не собирайте и не доставляйте их.${db.user.admin?' Заказы без объекта видят только администраторы.':''}</div>
 ${orders.map(o=>{
   const pickup=o.mode.startsWith('Самовывоз');
   return `<section class="card pad stack"><div class="between"><b>№T${o.id} · ${esc(o.mode)}</b><strong>${(pickup?pickupLabels:dispatchLabels)[o.dispatch]}</strong></div>
   <div class="between"><span>${esc(shopLabel(o.shop))}</span>
   ${db.user.admin&&(!o.shop||o.dispatch==='waiting'&&!pickup)?btn('assign:'+o.id,o.shop?'Сменить объект':'Назначить объект','store'):''}</div>
   <div>${esc(o.date.split('-').reverse().join('.'))} · ${esc(o.time)}</div>
   <div>${o.lines.map(x=>esc(x.name)+' × '+x.qty).join('<br>')}</div>
   ${orderPostcard(o.postcard)}
   ${o.shop&&db.user.admin?'<div>'+btn('order-status:'+o.id,'Изменить статус','pencil')+'</div>':''}
   ${!pickup&&o.shop&&can('dispatch')?`<div class="flex wrap">
     ${o.dispatch!=='done'?btn('dispatch:'+o.id+':'+o.dispatch,o.dispatch==='waiting'?'Взять в доставку':'Отметить доставленным','','primary'):''}
     ${rollbackStatus[o.dispatch]?btn('rollback:'+o.id+':'+o.dispatch,'Вернуть в «'+dispatchLabels[rollbackStatus[o.dispatch]]+'»','rotate-ccw'):''}
   </div>`:''}</section>`
 }).join('')||'<div class="empty">Заказов пока нет</div>'}</div>`
}
function editOrderStatus(id){
 const order=boardOrders.find(o=>o.id===id);
 if(!order)return;
 const labels=order.mode.startsWith('Самовывоз')?pickupLabels:dispatchLabels;
 dialog('Статус заказа №T'+id,'<div class="stack"><p>'+esc(order.mode)+' · '+esc(shopLabel(order.shop))+'</p>'+
   field('Статус',select('status',labels,order.dispatch))+'</div>','Сохранить',async ({status})=>{
     if(status===order.dispatch)return closeModal();
     await deliveryBoard({id,previous:order.dispatch,status});
     closeModal();notify('Заказ №T'+id+' · '+labels[status])
   })
}
function assignOrder(id){
 const order=boardOrders.find(o=>o.id===id);
 if(!order)return;
 dialog('Объект заказа №T'+id,`<div class="stack"><p>${esc(order.mode)}</p>`+
   field('Объект',select('assign',{'':'Без объекта',...db.shops},order.shop))+
   '<small>Сотрудники увидят заказ только на выбранной точке, если их роль разрешает просмотр заказов.</small></div>','Сохранить',async v=>{
     await deliveryBoard({id,previous:order.shop,assign:v.assign});closeModal();notify('Объект заказа сохранён')
   })
}
async function orderSettings(){
 const s=await api('order-settings?bots=quick');
 if(!db?.user.admin||here!=='alerts')return;
 const bots={...s.bots};
 if(!bots[s.bot])bots[s.bot]='Бот не подключён';
 const channel=(key,label,name,ready,help,setup)=>`<section class="card pad stack">
 <div class="between"><h2>${label}</h2><label class="flex"><input type="checkbox" name="${key}" ${s[key]?'checked':''} ${ready?'':'disabled'}>Отправлять</label></div>
 ${key==='telegram'?field('Бот для заказов',select('orderBot',bots,s.bot))+'<small>Для дополнительного бота добавьте секрет TELEGRAM_BOT_TOKEN_SHOP в настройках сайта. Вместо SHOP укажите своё имя латиницей в верхнем регистре.</small>':''}
 ${field(key==='mail'?'Адреса email':'Telegram ID пользователей или групп',area(name,s[name].join('\n'),'rows="6" spellcheck="false" placeholder="'+(key==='mail'?'orders@example.com':'123456789')+'"'))}
 <small>${help}</small>${ready?'':'<div class="hint">'+setup+' Список можно сохранить заранее.</div>'}</section>`;
 $('#main').innerHTML=title('Уведомления о заказах')+`<form id="orderSettings" class="stack">
 <p>Получатели увидят номер тестового заказа, товары, время, способ получения и сумму. Контакты клиентов и комментарии не отправляются.</p>
 <div class="settings">
 ${channel('telegram','Telegram','chats',Object.keys(s.bots).length,'Для личных сообщений сначала откройте бота и нажмите «Старт». Для группы укажите ID со знаком минус.','Бот не подключён.')}
 ${channel('mail','Email','emails',s.mailReady,'Каждый получатель получит отдельное письмо.','Для отправки подключите Resend и укажите адрес отправителя на сервере.')}
 </div><small>По одному получателю на строку, до 15 на канал. Эти списки не влияют на уведомления об изменениях каталога.</small>
 <section class="card pad stack">
 <div class="between"><h2>Эмодзи в заказе</h2><div class="flex"><button type="button" id="floralIcons">Цветочный набор</button><button type="button" id="resetIcons">Только обычные</button></div></div>
 <small>Цветочный набор меняет ID для пяти видов товаров и доставки. Очистите ID, чтобы оставить обычный эмодзи. Для своего набора укажите ID и соответствующий ему эмодзи. В письме и в примере отображается обычный эмодзи.</small>
 <div class="settings">
 <div class="stack">
 ${['Товары','Получение и оплата'].map((group,i)=>`<details ${i?'':'open'}><summary>${group}</summary>
 <div class="order-icon-row"><small>Строка</small><small>Эмодзи</small><small>ID в Telegram</small></div>
 ${Object.entries(orderIcons).filter(([key],j)=>i?j>=9:j<9).map(([key,[label,symbol]])=>`<div class="order-icon-row">
 <label for="oi-${key}">${label}<small id="iconHint-${key}"></small></label>
 ${input('symbol_'+key,s.icons[key]?.symbol,`id="oi-${key}" placeholder="${symbol}" maxlength="24" autocomplete="off"`)}
 ${input('custom_'+key,s.icons[key]?.custom,`aria-label="ID эмодзи · ${label}" maxlength="19" inputmode="numeric" placeholder="Необязательно" autocomplete="off"`)}
 </div>`).join('')}</details>`).join('')}
 </div>
 <div class="stack order-example"><h3>Пример уведомления</h3><div id="orderExample"></div>
 <button type="button" id="testOrderBot">Отправить тест в Telegram</button>
 <small>${s.chats.length?'Только в первый сохранённый чат '+esc(s.chats[0])+'. Используются выбранный бот и эмодзи. Заказ не создаётся.':'Сначала сохраните ID чата.'}</small><small id="testOrderResult" aria-live="polite"></small></div>
 </div></section>
 <div class="flex"><button type="submit" class="primary">Сохранить настройки</button><span role="status"></span></div></form>`;
 const form=$('#orderSettings'),status=form.querySelector('[role=status]');
 if(Object.values(s.bots).some(name=>!name.startsWith('@'))){
   api('order-settings?bots=names').then(({bots})=>{
     if(!form.isConnected)return
     for(const option of form.elements.orderBot.options)if(bots[option.value])option.textContent=bots[option.value]
   }).catch(()=>{}) // Aliases still work when Telegram is unreachable.
 }
 const readIcons=()=>Object.fromEntries(Object.keys(orderIcons).map(key=>[key,{
   symbol:form.elements['symbol_'+key].value.trim(),custom:form.elements['custom_'+key].value.trim()
 }]));
 const preview=()=>{
   const icons=readIcons();
   for(const [key,[id,,name]] of Object.entries(floralSet)){
     $('#iconHint-'+key).textContent=icons[key].custom===id?name:''
   }
   $('#orderExample').textContent=sampleOrder(icons,projectId?db.project.name:undefined).text
 };
 const testButton=$('#testOrderBot'),testResult=$('#testOrderResult');
 const updateBot=()=>{
   const ready=!!s.bots[form.elements.orderBot.value];
   form.elements.telegram.disabled=!ready;
   testButton.disabled=!ready||!s.chats.length;
   testResult.textContent=''
 };
 form.elements.orderBot.onchange=updateBot;
 updateBot();
 testButton.onclick=async()=>{
   const bot=form.elements.orderBot.value;
   testButton.disabled=true;form.elements.orderBot.disabled=true;
   testResult.textContent='Отправляем…';
   try{
     await api('order-settings',{revision:s.revision,test:true,bot,icons:readIcons()});
     testResult.textContent='Telegram принял тестовое сообщение.'
   }catch(err){testResult.textContent=err.message}
   finally{testButton.disabled=false;form.elements.orderBot.disabled=false}
 };
 preview();
 $('#floralIcons').onclick=()=>{
   for(const [key,[id]] of Object.entries(floralSet))form.elements['custom_'+key].value=id;
   form.oninput()
 };
 $('#resetIcons').onclick=()=>{
   for(const key of Object.keys(orderIcons))form.elements['custom_'+key].value='';
   form.oninput()
 };
 form.oninput=()=>{preview();dirty=true;status.textContent='Есть несохранённые изменения'};
 form.onsubmit=async e=>{
   e.preventDefault();
   const values=form.elements,split=el=>el.value.split(/[\s,;]+/).filter(Boolean);
   const payload={bot:values.orderBot.value,icons:readIcons(),revision:s.revision,telegram:values.telegram.checked,mail:values.mail.checked,chats:split(values.chats),emails:split(values.emails)};
   for(const el of values)el.disabled=true;
   try{
     await api('order-settings',payload);
     if(!form.isConnected)return;
     dirty=false;await orderSettings();notify('Настройки сохранены')
   }catch(err){
     for(const el of values)el.disabled=false;
     updateBot();values.mail.disabled=!s.mailReady;
     status.textContent=err.message
   }
 }
}
async function showOrders(change){
 const {enabled,orders}=await api('orders'+shopQuery(),change);
 if(!db?.user.admin)return;
 const money=cents=>(cents/100).toFixed(2)+' BYN';
 const states={pending:'Ожидает отправки',sent:'Отправлено',failed:'Не все уведомления отправлены',off:'Выключено'};
 dialog('Детали заказов',`<div class="stack">${field('Объект',select('orderScope',{'':'Все объекты',...db.shops},selectedShop))}<div class="order-summary"><strong>${orders.length} заказов</strong><span>Уведомления · ${enabled?'включены':'выключены'}</span></div><p>Последние 50 за неделю. Оплата и доставка отключены. Контакты и тексты не передаются.</p>
 <div class="flex">${btn('orders','Обновить')} ${btn('open-alerts','Уведомления о заказах')}</div>

 ${orders.map(({id,created,details:d,delivery})=>`<div class="card pad stack"><strong>№T${id} · ${d.fee===null?'Товары без доставки · ':''}${money(d.total)}</strong>
 <small>${new Date(created).toLocaleString('ru-RU',{timeZone:'Europe/Minsk'})} · ${esc(shopLabel(d.shop))}</small>
 ${d.lines.map(x=>`<div>${esc(x.name)} × ${x.qty} · ${money(x.price*x.qty)}</div>`).join('')}
 <div>${esc(d.mode)} · ${d.fee===null?'По согласованию · '+esc(d.condition):money(d.fee)}<br>${esc(d.date)} · ${esc(d.time)}<br>${esc(d.payment)}</div>
 ${orderPostcard(d.postcard)}<div>${[d.photo&&'Фото',d.card&&!d.postcard&&'Открытка',d.note&&'Комментарий'].filter(Boolean).join(' · ')}</div>
 <strong class="status-${delivery}">Уведомления · ${states[delivery]}</strong>${delivery==='failed'&&enabled?btn('order-retry:'+id,'Повторить отправку','rotate-ccw'):''}</div>`).join('')||'<p>Заказов пока нет.</p>'}</div>`,'',null,{cancel:'Закрыть'})
 modal.querySelector('[name=orderScope]').onchange=async e=>{
   try{await switchShop(e.target.value);await showOrders()}catch(err){error(err)}
 }
}
async function telegram(){
 const settings=await api('notifications');
 if(!db?.user.admin)return;
 dialog('Уведомления Telegram',`<div class="stack">
   <div class="hint">${settings.configured?'Токен задан. Для проверки отправьте тестовое сообщение.':'Получателей можно сохранять. Для отправки нужен токен бота в закрытых настройках сервера.'} Каждый получатель должен сначала открыть чат с ботом и нажать «Старт».</div>
   <div id="recipients" class="stack">${settings.recipients.map(recipientRow).join('')}</div>
   ${btn('add-chat','Добавить получателя','plus')}
   <label class="flex"><input type="checkbox" name="enabled" ${settings.enabled?'checked':''} ${!settings.configured?'disabled':''}>Оповещать о добавлении и изменении товаров</label>
   ${settings.configured&&settings.recipients.length?btn('test-chat:'+settings.revision,'Отправить проверку сохранённым получателям'):''}
   <small id="send-result" aria-live="polite"></small></div>`,'Сохранить',async v=>{
     const recipients=$$('#recipients .recipient').map(line=>({name:line.querySelector('[name=label]').value,chat:line.querySelector('[name=chat]').value}));
     await api('notifications',{recipients,revision:settings.revision,enabled:!!v.enabled});
     closeModal();notify('Уведомления сохранены')
   },{track:true})
}
async function pricingEditor(){
 const project=db.project;
 const {version,pricing,defaults,maxBounds}=await api('branding-prices');
 if(db?.project!==project)return;
 const currencies={EUR:'Евро',USD:'Доллары США',BYN:'Только BYN'};
 dialog('Ценовые диапазоны и валюта',`<div class="price-editor stack">
   <div><h3>Границы цен в BYN</h3>
     <p>Можно задать до ${maxBounds} границ с точностью до копейки. Суммы автоматически встанут по возрастанию.</p></div>
   <div class="price-bounds"></div>
   <div class="between wrap"><button type="button" data-add-bound>${ic('plus')}Добавить границу</button>
     <button type="button" data-default-bounds class="link">Вернуть стандартные</button></div>
   <fieldset><legend>Валюта в английской версии</legend>
     <div class="price-currencies">${Object.entries(currencies).map(([code,title])=>
       `<label><input type="radio" name="currency" value="${code}" ${code===pricing.currency?'checked':''}>${title}</label>`).join('')}</div>
     <p>Курс Нацбанка Беларуси используется для подсказок в фильтрах и карточках товаров. Цены и суммы заказа остаются в BYN.</p>
   </fieldset>
   <div class="price-preview" aria-live="polite"></div>
 </div>`,'Сохранить',async ({currency},form)=>{
   await api('branding-prices',{version,bounds:values(),currency});
   if(form.isConnected){closeModal();notify('Настройки цен сохранены. Обновите витрину, чтобы увидеть изменения.')}
 },{track:true});
 const form=modal.querySelector('form'),list=form.querySelector('.price-bounds');
 const add=form.querySelector('[data-add-bound]'),preview=form.querySelector('.price-preview');
 const inputs=()=>Array.from(list.querySelectorAll('input'));
 const readBound=el=>Number(el.value.trim().replace(',','.'));
 const values=()=>inputs().map(readBound).sort((a,b)=>a-b);
 const row=v=>`<div>${input('bound',String(v).replace('.',','),'inputmode="decimal" autocomplete="off" placeholder="Сумма" required')}
   <button type="button" class="icon flat" data-delete-bound>${ic('x')}</button></div>`;
 const rates=new Map();
 function update(){
   const bounds=values(),currency=form.elements.currency.value;
   add.disabled=bounds.length>=maxBounds;
   let error='';
   inputs().forEach((el,i)=>{
     el.setAttribute('aria-label','Граница '+(i+1)+' в BYN');
     el.nextElementSibling.setAttribute('aria-label','Удалить границу '+(i+1));
     const n=readBound(el);
     const msg=!/^\d{1,6}([.,]\d{1,2})?$/.test(el.value.trim())||!n?'Введите сумму от 0,01 до 999 999,99 BYN.':
       bounds.indexOf(n)!==bounds.lastIndexOf(n)?'Границы цен должны отличаться.':'';
     el.setCustomValidity(msg);
     error||=msg
   });
   if(error){preview.textContent=error;return}
   const group=(lang,display)=>`<div><b>${lang}</b>${display.ranges.map(r=>`<span>${display.label(r)}</span>`).join('')}</div>`;
   if(!bounds.length){preview.textContent='Быстрые диапазоны скрыты. Покупатели смогут ввести цену вручную.';return}
   const ru=priceLabels({bounds},false);
   const en=priceLabels({bounds,currency},true,rates.get(currency));
   preview.innerHTML=group('RU',ru)+group('EN',en);
   if(currency==='BYN')return;
   if(!rates.has(currency)){
     rates.set(currency,null);
     referenceRate(remotePanel,currency).then(rate=>{
       rates.set(currency,rate);
       if(form.isConnected)update()
     })
   }
   const hint=document.createElement('small');
   hint.textContent=en.converted?'Справочный курс · 1 '+currency+' ≈ '+rates.get(currency).toLocaleString('ru-RU',{maximumFractionDigits:6})+' BYN':
     rates.get(currency)===null?'Загружаем курс…':'Курс недоступен. Пока цены показаны в BYN.';
   preview.append(hint)
 }
 function reset(bounds){list.innerHTML=bounds.map(row).join('');update()}
 add.onclick=()=>{
   if(add.disabled)return;
   dirty=true;list.insertAdjacentHTML('beforeend',row(''));update();
   list.lastElementChild.querySelector('input').focus()
 };
 list.onclick=e=>{
   const button=e.target.closest('[data-delete-bound]');
   if(!button)return;
   const next=button.parentElement.nextElementSibling;
   dirty=true;button.parentElement.remove();update();
   (next?.querySelector('input')||add).focus()
 };
 form.querySelector('[data-default-bounds]').onclick=()=>{dirty=true;reset(defaults.bounds)};
 form.addEventListener('input',update);
 reset(pricing.bounds)
}
function mapsExport(){
  if(projectId&&!db.project.published){
    return dialog('Яндекс Карты','<p>Сначала откройте витрину в настройках проекта. Для загрузки Яндексу нужен публичный доступ к каталогу и фотографиям.</p>','',null,{cancel:'Закрыть'})
  }
  dialog('Яндекс Карты',`<div class="stack maps-export">
    <fieldset><legend>Какие товары выгружать</legend>
      <label><input type="radio" name="scope" value="all" checked>Весь каталог</label>
      <label><input type="radio" name="scope" value="today">Только в наличии</label>
    </fieldset>
    <div id="maps-shop" hidden>${field('Магазин',select('shop',{'':'Все магазины',...db.shops},selectedShop))}</div>
    <div class="maps-info">
      <strong id="maps-count" role="status"></strong>
      <p id="maps-rule"></p>
    </div>
    ${projectId?'':'<label class="maps-links"><input type="checkbox" name="links">Ссылки на тестовую витрину GitHub</label>'}
    <div class="maps-feed">
      ${field('Постоянная ссылка на YML-фид',input('feed','','readonly spellcheck="false"'))}
      <div>${btn('maps-copy','Скопировать ссылку','copy','primary','disabled')}${btn('maps-save','Скачать YML','download','','disabled')}</div>
    </div>
    <p>В <a href="https://business.yandex.ru/" target="_blank" rel="noopener noreferrer">Яндекс Бизнесе</a> откройте «О компании» → «Товары и услуги». В поле «Источник» выберите «YML-фид» и вставьте ссылку.</p>
    <p class="hint">Каталог по ссылке обновляется автоматически. Для другого режима замените ссылку в Яндексе. При загрузке файла прежний прайс-лист удаляется.</p>
  </div>`,'',null,{cancel:'Закрыть'});
  const form=modal.querySelector('form'),{scope,shop,feed,links}=form.elements;
  const count=$('#maps-count'),rule=$('#maps-rule'),shopBox=$('#maps-shop');
  const copy=form.querySelector('[data-act=maps-copy]'),save=form.querySelector('[data-act=maps-save]');
  const err=form.querySelector('.err'),copyLabel=copy.innerHTML;
  const plurals=new Intl.PluralRules('ru');
  const quantity=(n,one,few,many)=>n+' '+({one,few,many})[plurals.select(n)];
  let pending;
  feed.onclick=()=>feed.select();
  async function preview(){
    pending?.abort();
    const controller=pending=new AbortController();
    const today=scope.value==='today';
    shopBox.hidden=!today||!db.points.length;
    const url=new URL(projectPath('/api/yandex-maps.yml'),remotePanel||location.origin);
    if(today){
      url.searchParams.set('stock','today');
      if(shop.value)url.searchParams.set('shop',shop.value)
    }
    if(links?.checked)url.searchParams.set('links','1');
    rule.textContent=today?'Только со статусом «Сегодня» '+(shop.value?'в выбранном магазине.':'хотя бы в одном магазине.'):
      'Все товары с витрины передаются как «В наличии». Остатки в магазинах не меняются.';
    copy.disabled=save.disabled=true;
    copy.innerHTML=copyLabel;
    err.textContent=feed.value='';
    count.textContent='Проверяем выгрузку…';
    try{
      const response=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)throw Error((await response.json()).error);
      const file=await response.blob();
      const doc=new DOMParser().parseFromString(await file.text(),'application/xml');
      if(controller.signal.aborted||!form.isConnected)return;
      if(!doc.querySelector('yml_catalog > shop > offers')||doc.querySelector('parsererror'))throw Error();
      const total=doc.querySelectorAll('offer').length;
      if(!total){
        count.textContent='Нет товаров для выгрузки';
        rule.textContent=today?'Поставьте отметку «Сегодня» в карточках товаров или выберите весь каталог.':'Проверьте видимость товаров, фотографии и цены.';
        return
      }
      count.textContent=quantity(total,'товар','товара','товаров')+' · '+quantity(doc.querySelectorAll('category').length,'категория','категории','категорий');
      feed.value=url.href;
      copy.disabled=save.disabled=false;
      copy.onclick=async()=>{
        try{
          await navigator.clipboard.writeText(url.href);
          if(!controller.signal.aborted)copy.innerHTML=ic('check')+'Скопировано'
        }catch{
          feed.focus();feed.select();err.textContent='Скопируйте выделенную ссылку вручную.'
        }
      };
      save.onclick=()=>{
        const a=document.createElement('a');
        a.href=URL.createObjectURL(file);
        a.download='yandex-maps-'+(today?shop.value||'today':'all')+'.yml';
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      }
    }catch(e){
      if(controller.signal.aborted||!form.isConnected)return;
      count.textContent='Не удалось подготовить выгрузку';
      err.textContent=e.name==='Error'&&e.message||'Проверьте подключение и откройте выгрузку ещё раз.'
    }
  }
  form.onchange=preview;
  preview()
}
function config(){
  $('#main').innerHTML=title('Настройки')+`<div class="settings">
  <div class="card pad stack">${db.project.template==='basic'?'':btn('branding:hero','Заглавное фото','images')}
  ${btn('branding','Оформление и контакты витрины','store')}
  ${db.project.template==='basic'?'':btn('pricing','Ценовые диапазоны и валюта','sliders-horizontal')}
  <h3 class="flex">${ic('database')} Общий каталог</h3>
  <div class="hint">${db.products.length} товаров<br>${projectId?esc(db.project.name):'Цены, акции, наличие и галереи обновляются на витрине GitHub после перезагрузки. Действующий магазин 1flower.by работает отдельно.'}</div>
  <h3 class="flex">${ic('file-spreadsheet')} Excel</h3>
  <p>Скачайте каталог, внесите правки в Excel и загрузите файл обратно. На листе «Рецептура» для каждого сорта или материала отведена отдельная строка. Ссылки на все снимки есть на листе «Фотографии». Для просмотра войдите в панель.</p>
  ${btn('excel-all','Скачать каталог Excel (.xlsx)','download','primary')}
  ${db.user.edit?btn('excel-import','Загрузить изменения из Excel','upload'):''}
  <section id="yandex-settings" class="stack" aria-labelledby="maps-heading">
    <h3 id="maps-heading">Яндекс Карты</h3>
    ${btn('yandex-maps','Выгрузить товары в Яндекс Карты','store')}
    <div class="maps-guide">
      <strong>Как подключить автоматическое обновление</strong>
      <ol>
        <li>Нажмите кнопку выгрузки и выберите «Весь каталог» или «Только в наличии». Во втором режиме можно выбрать магазин.</li>
        <li>Нажмите «Скопировать ссылку». В <a href="https://business.yandex.ru/" target="_blank" rel="noopener noreferrer">Яндекс Бизнесе</a> выберите компанию и откройте «О компании» → «Товары и услуги».</li>
        <li>В поле «Источник» выберите «YML-фид» и вставьте ссылку.</li>
      </ol>
      <p>Яндекс будет автоматически обновлять товары, цены и фото. При смене режима или магазина замените ссылку в Яндекс Бизнесе.</p>
      <p>Для разовой загрузки нажмите «Скачать YML», затем «Загрузить XLS/YML» в Яндекс Бизнесе. <b>Новый файл заменит прежний прайс-лист.</b></p>
      <a href="https://yandex.ru/support/business-priority/ru/manage/price-list" target="_blank" rel="noopener noreferrer">Инструкция Яндекса</a>
    </div>
  </section>
  <h3>Другие форматы</h3>
  <p>В JSON входят товары, справочники и ключи фотографий. Сами снимки хранятся отдельно.</p>
  <a class="btn" href="${projectPath('/api/backup')}"  download>${ic('database-backup')} Скачать каталог в JSON</a>
  ${btn('export-all','Выгрузить все товары в CSV','download')}</div>
  <div class="card pad stack"><h3 class="flex">${ic('store')} Магазины</h3>${Object.values(db.shops).map(t=>`<div class="flex"><i class="dot"></i>${esc(t)}</div>`).join('')}
  ${btn('page:points','Управление объектами','store')}<p>Наличие задаётся вручную в карточке товара или сразу для группы товаров.</p><h3>Тестовые заказы</h3>${btn('orders','Заказы и уведомления')}<h3>Telegram</h3><p>Получатели уведомлений о добавлении и изменении товаров.</p>${btn('telegram','Настроить уведомления','settings')}<h3>Доступ к панели</h3>
  <p>${remotePanel?'Сеанс действует один час или до перезагрузки вкладки. Для обновления используйте меню профиля.':'Вход по логину и паролю действует один час в этом браузере.'} На общем устройстве завершайте сеанс после работы.</p><button type="button" data-act="logout">Выйти</button></div></div>`
}
function excelTask(products,file){
  return new Promise((resolve,reject)=>{
    const worker=new Worker('./static/excel.js?v=projects31');
    const stop=()=>{clearTimeout(timeout);worker.terminate()};
    const fail=msg=>{stop();reject(Error(msg))};
    const timeout=setTimeout(()=>fail('Обработка заняла слишком много времени. Попробуйте меньший файл.'),60000);
    worker.onerror=()=>fail('Не удалось запустить обработку Excel. Обновите страницу.');
    worker.onmessage=({data})=>{
      stop();
      if(data.error)reject(Error(data.error));
      else resolve(data.result)
    };
    worker.postMessage({brand:db.project.name,products,file,units:db.units,materials:db.materials,media:photoBase,shops:visibleShops(),terms:db.terms,kinds,statuses,states})
  })
}
async function downloadExcel(rows){
  const session=db;
  busy=true;
  notify('Готовим файл Excel…');
  try{
    const bytes=await excelTask(rows);
    if(db!==session)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    a.download=(projectId||'1flower')+'-'+db.today+'-'+rows.length+'.xlsx';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    toast.hidden=true
  }finally{busy=false}
}
function uploadExcel(){
  const session=db;
  dialog('Загрузка из Excel',`<div class="stack">
    <p>Выберите выгрузку из этой панели. На листе «Товары» сохраните заголовки и столбцы с серыми ячейками. Вместо формул вставьте значения.</p>
    <p>Категории и характеристики берите с листа «Справочники». Несколько значений разделяйте знаком <b>|</b>.</p>
    <p>На листе «Рецептура» заполните расход на один товар. Для дополнительной строки скопируйте первые четыре столбца и оставьте «Позицию» пустой. Удалять позиции можно в карточке товара.</p>
    <div class="hint">Обновляются только существующие товары. Пропущенные строки останутся без изменений. Пустая ячейка очистит необязательное поле.</div>
    ${field('Книга Excel (.xlsx, до 10 МБ)','<input type="file" name="file" accept=".xlsx" required>')}
    </div>`,'Проверить',async({file},form)=>{
      if(!/\.xlsx$/i.test(file.name)||!file.size||file.size>10*1024*1024)throw Error('Выберите непустой файл .xlsx до 10 МБ.');
      const submit=form.querySelector('button[type=submit]');
      submit.textContent='Проверяем…';
      try{
        const items=await excelTask(session.products,file);
        if(db!==session)return;
        const payload={items,action:{kind:'excel'}};
        const {preview}=await api('save',{...payload,preview:true});
        if(db!==session)return;
        dialog('Изменения из Excel',`<div class="hint">Товаров с изменениями: ${preview.length}. Правки попадут только в тестовый каталог. Их можно отменить в истории изменений.</div>`+changesHTML(preview),'Применить ('+preview.length+')',()=>commit(payload))
      }finally{submit.textContent='Проверить'}
    })
}
function download(rows){
  const columns=['ID','ID OpenCart','Артикул','Название','Статус','Цена BYN','Цена со скидкой BYN','Начало акции','Конец акции','Начало сезона','Конец сезона',...Object.values(kinds),...Object.values(visibleShops()),'Краткое описание','Описание','Состав','Замены','Сборка, мин','Высота','Диаметр','Заметки','Title','H1','Description','Alt','URL','Метки','Фотографии'];
  const values=rows.map(p=>{
    const d=p.details;
    return [p.id,p.legacy,p.code,p.name,statuses[p.status],p.price.replace('.',','),d.sale?.replace('.',','),d.start,d.end,d.season_from,d.season_to,...Object.keys(kinds).map(k=>p.terms.map(i=>terms.get(i)).filter(t=>t.kind===k).map(t=>t.name).join(' | ')),...Object.keys(visibleShops()).map(k=>states[stock(p,k)]),p.summary,p.description,d.recipe,d.replace,d.minutes,d.height,d.diameter,d.notes,d.title,d.h1,d.meta,d.alt,d.alias,d.tags,p.photos.map(key=>photoBase+key).join(' | ')]
  });
  const sanitize=x=>{let s=String(x??'');return '"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'};
  const text=[columns,...values].map(line=>line.map(sanitize).join(';')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));a.download=(projectId||'1flower')+'-'+db.today+'-'+rows.length+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function popup(el,body){
  pop.innerHTML=body;pop.hidden=false;
  const r=el.getBoundingClientRect();
  pop.style.left=Math.max(7,Math.min(innerWidth-pop.offsetWidth-9,r.right-pop.offsetWidth))+'px';
  pop.style.top=(r.bottom+pop.offsetHeight+12>innerHeight?Math.max(7,r.top-pop.offsetHeight-4):r.bottom+4)+'px'
}
function productHistory(id){
  if(dirty&&!confirm('Перейти к истории без сохранения изменений?'))return;
  if(modal.open)closeModal();
  historyProduct=id;historyOffset=0;here='log';return render()
}
async function act(button){
  const [a,k,arg]=button.dataset.act.split(':'),id=Number(k),p=byId?.get(id);
  if(a==='theme'){
    adminTheme.toggle();
    button.setAttribute('aria-pressed',String(adminTheme.dark));
    return
  }
  if(a==='shopchat'&&db.user.admin&&!projectId)return editShopChat(k);
  if(a==='legal'&&db.user.admin){
    if(dirty&&!confirm('Перейти без сохранения изменений?'))return;
    document.body.classList.remove('navopen');
    return documentList()
  }
  if(a==='document'&&db.user.admin)return documentEditor(k)
  if(a==='pricing'&&db.user.admin&&here==='config')return pricingEditor();
  if(a==='branding'&&db.user.admin){
    if(dirty&&!confirm('Перейти без сохранения изменений?'))return;
    document.body.classList.remove('navopen');
    return storefrontEditor(k==='hero')
  }
  if(a==='project-info'&&db.owner&&projectId){
    document.body.classList.remove('navopen');
    if(dirty&&!confirm('Открыть настройки проекта без сохранения изменений?'))return;
    return projectDialog()
  }
  if(a==='edit-project'&&db.owner&&projectId)return projectForm(db.project)
  if(here==='alerts'&&dirty&&['page','orders','logout','refresh','contact'].includes(a)){
    if(!confirm('Продолжить без сохранения настроек уведомлений?'))return;
    dirty=false
  }
  if(a==='open-alerts'&&db.user.admin){closeModal();here='alerts';return render()}
  if(a==='copy-contact'){await navigator.clipboard.writeText(k);return notify('Telegram ID скопирован')}
  if(a==='order-status'&&db.user.admin)return editOrderStatus(id);
  if(a==='assign'&&db.user.admin)return assignOrder(id);
  if((a==='dispatch'||a==='rollback')&&can('dispatch')){
    const status=a==='rollback'?rollbackStatus[arg]:arg==='waiting'?'moving':'done';
    if(a==='rollback'&&!confirm('Вернуть заказ №T'+id+' из статуса «'+dispatchLabels[arg]+'» в «'+dispatchLabels[status]+'»?'))return;
    if(status==='done'&&!confirm('Отметить заказ №T'+id+' доставленным?'))return;
    const actions=button.parentElement.querySelectorAll('button');
    actions.forEach(b=>b.disabled=true);
    try{return await deliveryBoard({id,previous:arg,status})}finally{actions.forEach(b=>b.disabled=false)}
  }
  if(['orders','order-retry'].includes(a)&&db.user.admin){
    if(here==='staff'&&dirty&&!confirm('Открыть заказы без сохранения прав?'))return;
    document.body.classList.remove('navopen');
    button.disabled=true;
    try{return await showOrders(a==='orders'?undefined:{retry:id})}finally{button.disabled=false}
  }
  if(a==='telegram'&&db.user.admin)return telegram();
  if(a==='add-chat'){
    if($$('.recipient').length>=15)throw Error('Максимум 15 получателей.');
    $('#recipients').insertAdjacentHTML('beforeend',recipientRow());dirty=true;return
  }
  if(a==='drop-chat'){button.closest('.recipient').remove();dirty=true;return}
  if(a==='test-chat'){
    if(dirty)throw Error('Сначала сохраните изменения.');
    button.disabled=true;
    try{
      const answer=await api('notifications',{test:true,revision:id});
      $('#send-result').textContent='Отправлено '+answer.sent+' из '+answer.total
    }finally{button.disabled=false}
    return
  }
  if(a==='save-roles'&&db.user.admin){
    const roles=Object.fromEntries(editableRoles().map(role=>[role,$$('[data-role="'+role+'"]:checked').map(el=>el.value)]));
    await api('staff',{roles,version:team.version});dirty=false;await employees();notify('Права сохранены');return
  }
  if(here==='staff'&&dirty&&['contact','employee','page','logout','refresh'].includes(a)){
    if(!confirm('Продолжить без сохранения прав?'))return;
    dirty=false
  }
  if(a==='move-point'&&db.user.admin){
    busy=true;
    try{
      await api('points',{key:k,move:Number(arg),version:db.pointVersion});
      await refresh();
      const controls=$$('[data-act^="move-point:"]').filter(el=>el.dataset.act.split(':')[1]===k);
      const next=controls.find(el=>!el.disabled&&el.dataset.act===button.dataset.act)||controls.find(el=>!el.disabled);
      next?.focus({preventScroll:true});
      next?.scrollIntoView({block:'nearest'});
      notify('Порядок объектов сохранён')
    }finally{busy=false}
    return
  }
  if(['point','remove-point'].includes(a)&&db.user.admin)return pointDialog(k,a==='remove-point');
  if(a==='employee'&&db.user.admin)return editEmployee(k);
  if(a==='original')return showOriginal(k);
  if(a==='copy-link')return copyPhoto(k,button);
  if(a==='nav')return document.body.classList.toggle('navopen');
  if(a==='close')return dismiss();
  if(a==='page'){if(k==='items'&&here==='items'){tab='all';page=1;filters=emptyFilter();chosen.clear()}here=k;historyProduct='';historyOffset=0;scrollTo(0,0);return render()}
  if(a==='contact')return myContact();
  if(a==='profile')return popup(button,btn('contact','Мой Telegram','circle-user-round')+(db.user.admin?btn('page:config','Настройки','settings'):'')+btn('refresh','Обновить данные','rotate-ccw')+btn('logout','Выйти','log-out'));
  if(a==='refresh')return refresh();
  if(a==='logout')return logout()
  if(a==='tab'){tab=k;page=1;chosen.clear();return catalog()}
  if(a==='filters')return filterPanel();
  if(a==='reset'){if(modal.open)closeModal();filters=emptyFilter();tab='all';page=1;chosen.clear();return catalog()}
  if(a==='unfilter'){filters[k]='';return resetSelection()}
  if(a==='view'){localStorage.flowerView=view=k;return catalog()}
  if(a==='sortmenu')return popup(button,Object.entries(sorts).slice(0,7).map(([v,t])=>btn('order:'+v,t,order+':'+direction===v?'check':'')).join(''));
  if(a==='sort'||a==='order'){direction=a==='order'?Number(arg):order===k?-direction:1;order=k;localStorage.sortKey=k;localStorage.sortDir=direction;page=1;return showList()}
  if(a==='drafts'){filters=emptyFilter();filters.issue=k;tab=arg;here='items';page=1;chosen.clear();scrollTo(0,0);return render()}
  if(a==='queue'){filters=emptyFilter();filters.issue=k;tab='active';here='items';page=1;chosen.clear();scrollTo(0,0);return render()}
  if(a==='preset'){tab=['review','noRecipe'].includes(k)?'all':'active';filters=emptyFilter();filters.issue=k;page=1;here='items';chosen.clear();scrollTo(0,0);return render()}
  if(['go','prev','next'].includes(a)){page=a==='go'?id:page+(a==='prev'?-1:1);showList();scrollTo(0,0);return}
  if(a==='delete-selected')return deleteSelected();
  if(a==='choose-all'){chosen=new Set(result.map(p=>p.id));return showList()}
  if(a==='clear'){chosen.clear();return showList()}
  if(a==='batch'||a==='back-batch')return batch([...chosen],k);
  if(a==='price'){
    dialog('Изменить цену','<div class="stack"><b>'+esc(p.name)+'</b>'+field('Основная цена, BYN',input('value',p.price,moneyAttr+' required'))+(p.details.sale?'<div class="hint">Акционная цена: '+fmt(p.details.sale)+' BYN</div>':'')+'</div>','Сохранить',v=>commit({items:[{id,version:p.version}],action:{kind:'price',mode:'fixed',value:v.value}}),{track:true});
    modal.querySelector('[name=value]').select();return
  }
  if(a==='add-ingredient')return addIngredient();
  if(a==='remove-ingredient'){
    button.closest('.ingredient').remove();dirty=true;recipeTotal();modal.querySelector('form').dispatchEvent(new Event('recipechange'));return
  }
  if(a==='merge'&&db.user.admin)return mergePair(p,byId.get(Number(arg)));
  if(a==='recipe')return edit(id,false,'recipe');
  if(a==='new')return edit();
  if(a==='open'||a==='copy')return edit(id,a==='copy',a==='open'&&checks[filters.issue]?checks[filters.issue][2]:'main');
  if(a==='photo')return showOriginal(p.photos[0],p);
  if(a==='from-photo'){closeModal();return edit(id)}
  if(a==='more')return popup(button,btn('open:'+id,db.user.edit?'Редактировать':'Посмотреть','pencil')+btn('recipe:'+id,'Состав','flower-2')+(db.user.admin?btn('copy:'+id,'Дублировать','copy')+btn('set-status:'+id,p.status==='archive'?'Восстановить':'В архив',p.status==='archive'?'rotate-ccw':'archive')+btn('product-log:'+id,'История товара','history'):''));
  if(a==='delete-product'&&db.user.admin&&p&&editor?.id===id){
    const warning=dirty?'Несохранённые изменения пропадут. ':'';
    if(!confirm('Удалить «'+p.name+'» (артикул '+p.code+')?\n\n'+warning+
      'Карточка исчезнет из каталога и с витрины. Восстановить её можно в разделе «Корзина».'))return;
    busy=true;button.disabled=true;
    try{
      const result=await api('delete-product',{id,version:editor.version});
      closeModal();
      await refresh();
      notify('Товар удалён',false,result.operation)
    }finally{busy=false;button.disabled=false}
    return
  }
  if(a==='set-status'){
    const status=p.status==='archive'?'active':'archive';
    return dialog(status==='active'?'Восстановить товар?':'Перенести в архив?',`<p>${esc(p.name)} · ${esc(p.code)}</p><p class="muted">Фотографии и история сохранятся.</p>`,'Подтвердить',()=>commit({items:[{id,version:p.version}],action:{kind:'status',value:status}}))
  }
  if(a==='stock'){
    if(!can('stock'))return edit(id,false,'stock');
    return popup(button,`<span class="muted">${esc(db.shops[selectedShop||filters.shop]||'Все магазины')}</span>`+Object.entries(states).slice(0,4).map(([v,n])=>btn('set-stock:'+id+':'+v,n,stock(p,filters.shop)===v?'check':'')).join('')+(selectedShop?'':btn('shops:'+id,'По магазинам','store')))
  }
  if(a==='shops')return edit(id,false,'stock');
  if(a==='set-stock'){
    const payload={items:[{id,version:p.version}],action:{kind:'stock',shop:selectedShop||filters.shop||'all',value:arg}};
    if(!filters.shop&&stock(p)==='mixed')return dialog('Изменить наличие во всех магазинах?',esc(p.name)+' · '+states[arg],'Применить',()=>commit(payload));
    return commit(payload)
  }
  if(a==='expand'){
    const short=button.closest('.wide').querySelector('.picks').classList.toggle('short');
    button.textContent=short?'Все категории ('+db.terms.filter(t=>t.kind==='category').length+')':'Свернуть';return
  }
  if(a==='editor')return switchEditor(k);
  if(a==='no-sale'){for(let name of ['sale','start','end'])modal.querySelector('[name='+name+']').value='';dirty=true;return}
  if(['cover','remove-photo'].includes(a)&&!busy){
    const removed=editor.photos.splice(id,1);
    if(a==='cover')editor.photos.unshift(...removed);dirty=true;return gallery()
  }
  if(a==='kind'){groupType=k;return directory()}
  if(a==='term')return editTerm(id);
  if(a==='browse'){
    const t=terms.get(id);filters=emptyFilter();filters[t.kind==='category'?'cat':t.kind]=String(id);page=1;here='items';tab='all';chosen.clear();scrollTo(0,0);return render()
  }
  if(a==='yandex-maps'&&db.user.admin)return mapsExport();
  if(a==='excel-import'&&db.user.edit)return uploadExcel();
  if(a==='excel-all')return downloadExcel(db.products);
  if(a==='excel')return downloadExcel(chosen.size?result.filter(p=>chosen.has(p.id)):result);
  if(a==='export-all')return download(db.products);
  if(a==='export'){
    const rows=chosen.size?result.filter(p=>chosen.has(p.id)):result;
    const scope=(chosen.size?'выбранные':'по фильтру')+' ('+rows.length+')';
    const all='весь каталог ('+db.products.length+')';
    const subset=rows.length&&(chosen.size||rows.length<db.products.length);
    return popup(button,btn('yandex-maps','Яндекс Карты · YML','store')+
      (subset?btn('excel','Excel · '+scope,'file-spreadsheet'):'')+
      btn('excel-all','Excel · '+all,'file-spreadsheet')+
      (db.user.edit?btn('excel-import','Загрузить из Excel','upload'):'')+
      (subset?btn('csv','CSV · '+scope,'download'):'')+btn('export-all','CSV · '+all,'download')+
      (db.user.admin?btn('page:config','Каталог в JSON','database-backup'):''))
  }
  if(a==='csv')return download(chosen.size?result.filter(p=>chosen.has(p.id)):result);
  if(a==='undo')return undo(id);
  if(a==='product-log'||a==='all-ops')return productHistory(id||'');
  if(a==='older'||a==='newer'){historyOffset+=a==='older'?40:-40;scrollTo(0,0);return historyList()}
  if(a==='changes'){let r=await api('history?id='+id);return dialog('Операция №'+id,changesHTML(r.changes),'',null,{cancel:'Закрыть'})}

}
document.addEventListener('click',e=>{
  pop.hidden=true;
  const b=e.target.closest('[data-act]');
  if(b){if(!busy)act(b).catch(error);return}
  const row=e.target.closest('[data-open]');
  if(row&&!e.target.closest('input,button,label,a'))edit(+row.dataset.open)
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){pop.hidden=true;document.body.classList.remove('navopen')}
  if(!modal.open&&e.key==='/'&&$('#search')&&e.target.tagName!=='INPUT'){e.preventDefault();$('#search').focus()}
});
window.addEventListener('resize',()=>pop.hidden=true);
window.addEventListener('scroll',()=>pop.hidden=true);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&expiresAt&&Date.now()>=expiresAt)signin()
})
async function start(){
  if(remotePanel){
    if(window.top!==window.self){
      app.textContent='Откройте панель в отдельной вкладке.';
      return
    }
    return signin()
  }
  try{if(localStorage.getItem(logoutKey))return logout()}catch{}
  await refresh()
}
start().catch(e=>{if(e.message)error(e)});

function projectDialog(){
 const current=db.project;
 dialog(current.name,`<div class="stack">
     ${field('Ссылка для входа сотрудников',`<input readonly value="${esc(panelHome(projectId))}">`)}
     ${current.published?`<a class="btn" target="_blank" rel="noopener" href="${remotePanel}/store/${projectId}">Открыть витрину</a>`:'<div class="muted">Витрина закрыта для посетителей</div>'}
     <div>Басмановка · ${current.supplierName?esc(current.supplierName):'не подключена'}</div>
     ${btn('edit-project','Настройки проекта','settings')}
     ${current.template==='full'?btn('branding','Витрина и условия заказа','images'):''}
 </div>`,'',null,{cancel:'Закрыть'});
}
function projectForm(p){
 dialog('Настройки проекта',`<div class="stack">
   ${field('Название',input('name',p.name,'required maxlength="60" autocomplete="off"'))}
   <small>Витрина · ${p.template==='full'?'С корзиной и оформлением заказа':'Базовый каталог'}</small>
   ${field('Описание витрины для поиска',area('description',p?.description,'maxlength="300"'))}
   <b>Цветовая схема</b>
   ${field('Свой цвет',input('color',p.color,'type="color"'))}
   <fieldset class="stack"><legend>Выгрузка заказов из Басмановки</legend>
     ${field('Наименование у поставщика',input('supplierName',p.supplierName||'','maxlength="120" autocomplete="off"'))}
     ${field('Объект приёмки','<select name="supplierShop">'+opts({'':'Выберите объект',...db.shops},p.supplierShop)+'</select>')}
     <small>Укажите согласованное с поставщиком наименование. Для подключения передайте поставщику ID проекта. Очистите наименование для отключения. Полученные заказы появятся в разделе «Приход товара».</small>
     ${field('ID проекта',input('supplierProject',p.id,'readonly'))}
   </fieldset>
   ${p?.template==='full'?`<details class="stack"><summary>Внешние ссылки на документы</summary>
     <small>Ссылки действуют до публикации собственных текстов в разделе «Документы».</small>
     ${field('Политика обработки данных',input('privacy',p.links?.privacy,'type="url" placeholder="https://" maxlength="1024"'))}
     ${field('Публичная оферта',input('offer',p.links?.offer,'type="url" placeholder="https://" maxlength="1024"'))}
   </details>`:''}
   <label class="flex"><input type="checkbox" name="published"  ${p.published?'checked':''}> Открыть витрину для всех</label>
     <div class="hint">Посетители увидят активные товары, адреса и телефоны объектов. Сохранённые SEO-тексты карточек останутся прежними.</div>
 </div>`,'Сохранить',async data=>{
   if(p.template==='full')data.links={instagram:p.links?.instagram,privacy:data.privacy,offer:data.offer};
   Object.assign(data,{id:p.id,version:p.version,published:!!data.published});
   await api('projects',data);
   closeModal();await refresh();return projectDialog()
 },{track:true});
 projectPalette(modal.querySelector('[name=color]'))
}

function bannerPicker(mode,uploaded,blank){
 const option=(id,label)=>`<label class="cover-choice" ${id==='custom'&&!uploaded?'hidden':''}>
   <span class="cover-thumb ${id==='custom'?'brand-preview':''}" data-cover="${id}">${ic('images')}</span>
   <span><input type="radio" name="bannerMode" value="${id}" ${mode===id?'checked':''}>${label}</span>
 </label>`;
 return `<section class="cover-editor" data-image="banner">
   <div class="cover-options" role="group" aria-label="Заглавное фото">
     ${option('original',blank?'Без фото':'Оригинал')}${blank?'':option('1220','Букет №1220')}${option('custom','Своё фото')}
     <button type="button" class="cover-add" data-pick ${uploaded?'hidden':''}>${ic('upload')}Загрузить фото</button>
   </div>
   <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
   <div class="flex cover-files" ${uploaded?'':'hidden'}>
     <button type="button" data-pick>Заменить своё фото</button><button type="button" class="link" data-reset>Убрать своё фото</button>
   </div>
   <small>JPG, PNG или WebP до 8 МБ. Рекомендуемый размер 2050 × 759 пикселей.</small>
   <div class="between cover-bar"><b>Предпросмотр</b>
     <div class="flex" role="group" aria-label="Размер предпросмотра">
       <button type="button" data-screen="desktop" aria-pressed="true">Компьютер</button>
       <button type="button" data-screen="phone" aria-pressed="false">Телефон</button>
     </div>
   </div>
   <div class="cover-example" aria-hidden="true"><img alt="" hidden><div><b></b><em></em><p></p><span></span></div></div>
 </section>`
}
const commercePayments={webpay:'WEBPAY',erip:'ЕРИП',cash:'Наличные',terminal:'Терминал',halva:'Халва',transfer:'Безналичный расчёт'};
function commerceForm(c){
 const check=(name,label,on)=>`<label class="flex"><input type="checkbox" name="${name}" ${on?'checked':''}> ${label}</label>`;
 const amount=(name,n)=>input(name,n==null?'':String(n/100),'type="number" step="0.01" min="0.01" max="999999.99" inputmode="decimal"');
 const choices={off:'Не предлагать доставку',free:'Бесплатно',fixed:'Фиксированная цена',custom:'Другое условие'};
 return `<div class="stack" data-commerce>
   ${field('Курьерская доставка','<select name="delivery">'+Object.entries(choices).map(([k,label])=>'<option value="'+k+'" '+(c.delivery===k?'selected':'')+'>'+label+'</option>').join('')+'</select>')}
   <div data-rate="fixed" class="stack">
     ${field('Цена доставки, руб. (BYN)',amount('fee',c.fee))}
     ${field('Бесплатно от суммы, руб. (необязательно)',amount('threshold',c.threshold))}
   </div>
   <div data-rate="custom" class="stack">
     ${field('Условие доставки',area('condition',c.condition,'maxlength="500" rows="3" placeholder="Например, по тарифу курьерской службы"'))}
     <small>Покупатель увидит ваше условие и сумму товаров без доставки. Стоимость согласуется отдельно.</small>
   </div>
   ${check('pickup','Самовывоз из добавленных объектов',c.pickup)}
   ${check('photo','Фото перед отправкой или выдачей',c.photo)}
   <small>Для оформления тестового заказа включите доставку или добавьте объект и включите самовывоз. Открытки настраиваются отдельно.</small>
   <b>Способы оплаты</b>
   ${Object.entries(commercePayments).map(([k,label])=>check('pay_'+k,label,c.payments.includes(k))).join('')}
   <small>Если ничего не выбрано, способ оплаты не запрашивается. Реального списания денег нет.</small>
   <b>График выдачи и доставки</b>
   ${field('Интервалы в целых часах, через запятую',input('slots',c.slots.map(t=>t.replaceAll(':00','').replace(' – ','-')).join(', '),'placeholder="9-12, 12-15" maxlength="240"'))}
   ${field('Принимать на сегодня до часа (0–23, Минск)',input('cutoff',c.cutoff==null?'':String(c.cutoff),'type="number" min="0" max="23" step="1"'))}
   ${field('Даты без интервалов (день.месяц)',input('holidays',c.holidays.map(t=>t.split('-').reverse().join('.')).join(', '),'placeholder="ДД.ММ, ДД.ММ" maxlength="2600"'))}
   <small>Без интервалов время согласуется с покупателем. Цены в BYN, часовой пояс UTC+3.</small>
 </div>`
}
function readCommerce(d){
 const list=v=>v.trim()?v.split(',').map(s=>s.trim()):[];
 const cents=v=>v?Math.round(Number(v)*100):null;
 if(d.delivery==='custom'&&!d.condition.trim())throw Error('Опишите условие доставки.');
 return {delivery:d.delivery,fee:cents(d.fee),threshold:cents(d.threshold),condition:d.condition||'',
   pickup:!!d.pickup,photo:!!d.photo,payments:Object.keys(commercePayments).filter(k=>d['pay_'+k]),
   slots:list(d.slots).map(t=>t.replace(/^(\d{1,2})\s*[-–]\s*(\d{1,2})$/, '$1:00 – $2:00')),
   cutoff:d.cutoff===''?null:Number(d.cutoff),holidays:list(d.holidays).map(t=>t.split('.').reverse().join('-'))}
}
async function storefrontEditor(photoOnly=false){
 const project=db.project, basic=project.template==='basic';
 const {version,fields,defaults,images,limits,cleanTemplate,commerce,bannerMode=images.banner?'custom':'original'}=await api('branding');
 if(db?.project!==project)return;
 const media={...images},pending={},uploads=new Map();
 const translations=[];
 const text=(key,label,multi=false)=>{
   const en='en_'+key;
   if(limits[en]){
     const attr='lang="en" maxlength="'+limits[en]+'"';
     translations.push(field(label+' · EN', (multi?area:input)(en,fields[en]||'',attr)))
   }
   const value=fields[key]??defaults[key]??'';
   const attr='maxlength="'+limits[key]+'"'+((!cleanTemplate||key==='headline')&&['headline','cta','finder','catalog'].includes(key)?' required':'');
   return field(label,multi?area(key,value,attr):input(key,value,attr))
 };
 const pictureRow=(key,label,hint)=>`<div class="brand-image" data-image="${key}">
   <div class="brand-preview">${ic('images')}</div>
   <div><b>${label}</b><small>${hint}</small>
   <div class="flex"><button type="button" class="btn" data-pick>Выбрать файл</button>
     <button type="button" class="link" data-reset ${images[key]?'':'hidden'}>Сбросить</button>
     <input type="file" accept="image/png,image/jpeg,image/webp" hidden></div></div></div>`;
 const block=(title,body,open=false)=>`<details class="design-block" ${open?'open':''}><summary>${title}</summary><div class="stack">${body}</div></details>`;
 const hero=basic?text('headline','Заголовок')+text('intro','Текст над каталогом',true):
   text('headline','Заголовок баннера')+text('accent','Вторая строка')+text('caption','Подзаголовок',true)+
   (project.id?text('cta','Кнопка каталога'):'')+text('finder','Кнопка подбора')+text('catalog','Заголовок каталога')+text('intro','Текст под каталогом',true);
 const extra=basic?'':block('Преимущества',[1,2,3].map(n=>text('benefit'+n,'Заголовок '+n)+text('note'+n,'Подпись')).join(''))+
   block('Вопросы и ответы',text('faq','Заголовок раздела')+[1,2,3,4].map(n=>text('question'+n,'Вопрос '+n)+text('answer'+n,'Ответ',true)).join(''));
 const mobile=pictureRow('mobileBanner','Фото для телефона','По умолчанию используется заглавное фото.');
 const covers=basic?'':bannerPicker(bannerMode,images.banner,cleanTemplate)+mobile;
 const body=photoOnly?`<div class="design-form cover-only stack">${covers}</div>`:
   `<div class="design-form"><p class="hint">Изменения будут видны на витрине «${esc(project.name)}» после сохранения и обновления страницы.</p>`+
   (commerce?block('Доставка, оплата и услуги',commerceForm(commerce),true):'')+
   (basic?'':block('Заглавное фото',covers,!commerce))+
   block(basic?'Логотип и баннеры':'Логотип',pictureRow('logo','Логотип','PNG с прозрачным фоном или JPG, WebP')+
     (basic?pictureRow('banner','Главный баннер','Горизонтальный, например 2050 × 760')+mobile:'')+
     '<small>PNG, JPG или WebP до 8 МБ. Сброс возвращает оформление по умолчанию.</small>',basic)+
   block('Тексты главной страницы',hero)+extra+
   (commerce?block('Карточка товара',text('substitution','Наличие и замены',true)+text('care','Рекомендации по уходу',true)):'')+
   block('Контакты',text('phone','Общий телефон')+text('email','Электронная почта')+text('hours','Часы работы')+text('instagram','Instagram · имя профиля')+
   '<small>Телефоны и адреса точек самовывоза меняются в разделе «Объекты».</small>')+
   block('Реквизиты организации',text('company','Юридическое наименование')+text('tax','УНП')+text('address','Юридический адрес',true)+text('registry','Сведения о регистрации',true)+text('bank','Банковские и другие публичные реквизиты',true)+
   '<small>Данные публикуются на витрине. Оферта и политика в разделе «Документы» используют эти реквизиты автоматически.</small>')+
   block('English · Перевод витрины','<small>Здесь можно указать английские тексты и точное написание реквизитов для витрины и документов. При изменении исходных данных обновите и ручной перевод.</small>'+translations.join('')+
     field('Дополнительные переводы · одна строка на фразу',area('glossary',fields.glossary||'','rows="5" maxlength="24000" placeholder="Название категории | Category name"'))+
     '<small>Укажите точные названия товаров, категорий, объектов или адреса и их переводы через |. Эти строки публичны.</small>')+'</div>';
 dialog(photoOnly?'Заглавное фото':'Витрина · '+project.name,body,'Сохранить',async (data,form)=>{
   await Promise.all(Object.values(pending));
   const changes=photoOnly?{...fields}:{};
   for(const [k,v] of Object.entries(data))if(Object.hasOwn(limits,k)&&v.trim()!==(defaults[k]??''))changes[k]=v.trim();
   for(const [key,file] of uploads){
     const payload=new FormData();payload.set('image',file);
     media[key]=(await api('branding-upload',payload)).key
   }
   if(!form.isConnected)return;
   await api('branding',{commerce:commerce&&!photoOnly?readCommerce(data):undefined,fields:changes,images:media,version,bannerMode:form.elements.bannerMode?.value});
   closeModal();notify('Витрина «'+project.name+'» сохранена')
 },{track:true});
 const form=modal.querySelector('form');
 form.addEventListener('invalid',e=>{const box=e.target.closest('details');if(box)box.open=true},true);
 if(commerce&&!photoOnly){
   const select=form.elements.delivery;
   const updateRate=()=>{
     for(const row of form.querySelectorAll('[data-rate]')){
       row.hidden=row.dataset.rate!==select.value;
       for(const el of row.querySelectorAll('input,textarea')){
         el.disabled=row.hidden;el.required=!row.hidden&&el.name!=='threshold'
       }
     }
   };
   select.addEventListener('change',updateRate);updateRate()
 }
 const cover=form.querySelector('.cover-editor'),urls=new Map();
 let phone=false;
 function forget(key){
   if(urls.has(key))URL.revokeObjectURL(urls.get(key));
   urls.delete(key)
 }
 modal.addEventListener('close',()=>{for(const key of urls.keys())forget(key)},{once:true});
 function refreshCover(){
   if(!cover)return;
   const mode=form.elements.bannerMode.value;
   const separate=media.mobileBanner||uploads.has('mobileBanner');
   const key=phone&&separate?'mobileBanner':mode==='custom'?'banner':mode;
   form.querySelector('[data-image=mobileBanner] small').textContent=separate?
     'На телефоне показывается этот снимок. Сброс вернёт заглавное фото.':'Используется заглавное фото. Можно загрузить отдельный снимок.';
   const box=cover.querySelector('.cover-example'),img=box.querySelector('img');
   box.classList.toggle('phone-preview',phone);
   box.classList.toggle('uploaded',key==='banner'||key==='mobileBanner');
   img.hidden=!urls.has(key);
   if(!img.hidden)img.src=urls.get(key);
   const value=k=>form.elements.namedItem(k)?.value??fields[k]??defaults[k]??'';
   box.querySelector('b').textContent=phone&&!projectId&&!fields.headline&&value('headline')===defaults.headline?'Цветы':value('headline');
   box.querySelector('em').textContent=value('accent');
   box.querySelector('p').textContent=value('caption');
   box.querySelector('span').textContent=value('finder')
 }
 async function previewImage(key,blob,preview,valid){
   const src=URL.createObjectURL(blob),img=new Image();
   img.src=src;img.alt='';
   try{await img.decode()}
   catch{URL.revokeObjectURL(src);throw Error('Не удалось открыть изображение. Проверьте файл.')}
   if(!form.isConnected||!valid()){URL.revokeObjectURL(src);return}
   forget(key);urls.set(key,src);preview.replaceChildren(img);
   refreshCover()
 }
 if(cover){
   if(!cleanTemplate)for(const [key,path] of [['original','banner'],['1220','1220']]){
     const preview=cover.querySelector('[data-cover="'+key+'"]');
     panelFile('/api/branding-default/'+path).then(file=>previewImage(key,file,preview,()=>true)).catch(e=>{if(form.isConnected)error(e)})
   }
   form.addEventListener('input',refreshCover);
   for(const button of cover.querySelectorAll('[data-screen]'))button.onclick=()=>{
     phone=button.dataset.screen==='phone';
     for(const b of cover.querySelectorAll('[data-screen]'))b.setAttribute('aria-pressed',String(b===button));
     refreshCover()
   };
   refreshCover()
 }
 for(const row of form.querySelectorAll('[data-image]')){
   const key=row.dataset.image,preview=row.querySelector('.brand-preview'),picker=row.querySelector('input[type=file]'),reset=row.querySelector('[data-reset]');
   const empty=preview.innerHTML;
   let generation=0;
   const show=(blob,seq)=>previewImage(key,blob,preview,()=>generation===seq);
   function custom(available){
     if(row!==cover)return;
     preview.closest('label').hidden=!available;
     row.querySelector('.cover-add').hidden=available;
     row.querySelector('.cover-files').hidden=!available;
     const group=form.elements.bannerMode;
     if(available)group.value='custom';
     else if(group.value==='custom')group.value='original'
   }
   function showDefault(seq){
     if(key==='logo'&&!projectId){
       panelFile('/api/branding-default/'+key).then(file=>show(file,seq)).catch(e=>{if(form.isConnected)error(e)})
     }
   }
   if(media[key])panelFile('/api/branding-file/'+media[key]).then(file=>show(file,0)).catch(e=>{if(form.isConnected&&!generation)error(e)});
   else showDefault(0);
   for(const button of row.querySelectorAll('[data-pick]'))button.onclick=()=>picker.click();
   reset.onclick=()=>{
     generation++;delete pending[key];delete media[key];uploads.delete(key);forget(key);
     preview.innerHTML=empty;picker.value='';reset.hidden=true;dirty=true;custom(false);showDefault(generation);
     form.querySelector('.err').textContent='';refreshCover()
   };
   picker.onchange=()=>{
     const file=picker.files[0];if(!file)return;
     picker.value='';
     const seq=++generation;
     pending[key]=(async()=>{
       if(!file.size||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8388608)throw Error('Выберите PNG, JPG или WebP до 8 МБ.');
       await show(file,seq);
       if(generation!==seq||!form.isConnected)return;
       uploads.set(key,file);reset.hidden=false;dirty=true;
       custom(true);refreshCover();form.querySelector('.err').textContent=''
     })();
     pending[key].catch(e=>{if(form.isConnected&&generation===seq){delete pending[key];error(e)}})
   }
 }
}

const shopDocuments={offer:'Публичная оферта',privacy:'Политика обработки персональных данных'};
async function documentList(){
 const project=db.project;
 const cards=await Promise.all(Object.entries(shopDocuments).map(async([kind,label])=>{
   const info=await api('legal/'+kind);
   const state=[info.live?(projectId&&!project.published?'Готово к открытию витрины':'На витрине'):info.external?'Внешняя ссылка':'Нет на витрине',info.hasDraft?'Есть черновик':''].filter(Boolean).join(' · ');
   return `<button type="button" class="legal-card" data-act="document:${kind}">${ic('file-text')}<span>${label}<small>${state}</small></span>${ic('pencil')}</button>`
 }));
 if(db?.project!==project)return;
 dialog('Документы · '+project.name,`<div class="stack">${cards.join('')}<div class="hint">Оба документа используют реквизиты и общие контакты этой витрины. Изменения реквизитов сразу видны в опубликованных документах.</div>
 ${btn('branding','Изменить реквизиты','store')}</div>`,'',null,{cancel:'Закрыть'})
}
async function documentEditor(kind){
 const project=db.project,route='legal/'+kind;
 const info=await api(route);
 if(db?.project!==project)return;
 const title=shopDocuments[kind];
 const isClosed=projectId&&!project.published;
 const path=projectId?(remotePanel||'')+'/store/'+projectId+'/':(location.hostname==='127.0.0.1'&&!remotePanel?'/shop/':'https://s72jbzg7b6-ship-it.github.io/1flower-storefront/');
 const link=info.live&&!isClosed?`<a href="${path+kind}.html" target="_blank" rel="noopener noreferrer">Открыть на витрине</a>`:'';
 const version=info.hasDraft?'Сохранённый черновик':info.live?'Опубликованная версия':'Новый документ';
 const languages=['ru','en'];
 const fields=languages.map(lang=>`<section class="stack" data-doc-lang="${lang}" ${lang==='en'?'hidden':''}>
   ${field('Заголовок',input(lang+'Title',info.text[lang].title,'maxlength="180"'))}
   ${field(lang==='ru'?'Текст документа':'Перевод на английский · необязательно',area(lang+'Body',info.text[lang].body,'maxlength="60000" lang="'+lang+'" placeholder="Введите текст или вставьте его из файла"'))}
 </section>`).join('');
 const inserts=Object.entries(info.labels).map(([k,labels])=>`<button type="button" data-insert="${k}">${esc(labels[0])}</button>`).join('');
 const body=`<div class="doc-edit stack">
   <div class="between"><small>${esc(project.name)} · ${version}</small>${link}</div>
   <div class="doc-tools"><div class="flex"><button type="button" aria-pressed="true" data-lang="ru">Русский</button><button type="button" aria-pressed="false" data-lang="en">English</button></div>
   <button type="button" data-preview>Предпросмотр</button></div>
   <div class="stack" data-writing>${fields}
     <details><summary>Вставить данные проекта в текст</summary>
       <p>Реквизиты появятся в конце документа автоматически. Чтобы сослаться на них ещё и в тексте, поставьте курсор в нужное место и нажмите на поле.</p>
       <div class="flex">${inserts}</div>
       <p>Для подзаголовка начните строку с ## и пробела. Для выделения напишите **слово**. Ссылки можно оформить как [название](https://example.org).</p>
     </details>
     <small>Редактируйте переводы отдельно. Если перевод не готов, посетитель увидит подсказку на английском, как открыть оригинал.</small>
     ${info.hasDraft?'<button type="button" class="link" data-discard>Удалить черновик</button>':''}
   </div>
   <article class="doc-review" inert hidden></article>
   <div class="hint">${isClosed?'Витрина закрыта. Документ станет доступен покупателям после её открытия.':info.external&&!info.live?'После публикации этот текст заменит внешнюю ссылку на витрине.':'Сохранённый черновик видят только администраторы проекта.'}</div>
 </div>`;
 const payload=(action,form)=>({action,version:info.version,values:info.values,projectVersion:info.projectVersion,
   text:Object.fromEntries(languages.map(lang=>[lang,{title:form.elements[lang+'Title'].value,body:form.elements[lang+'Body'].value}]))});
 dialog(title,body,'Опубликовать',async(_,form)=>{
   if(!confirm('Опубликовать документ «'+title+'» для проекта «'+project.name+'»?'))return;
   await api(route,payload('publish',form));
   closeModal();await documentList();notify('Документ опубликован')
 },{track:true,left:'<button type="button" data-draft>Сохранить черновик</button>'});
 const form=modal.querySelector('form'),review=form.querySelector('article'),writing=form.querySelector('[data-writing]'),preview=form.querySelector('[data-preview]');
 let lang='ru';
 const run=fn=>async()=>{
   if(busy)return;
   busy=true;form.querySelector('.err').textContent='';
   try{await fn()}catch(e){error(e)}finally{busy=false}
 };
 function write(){
   review.hidden=true;writing.hidden=false;preview.textContent='Предпросмотр';
 }
 for(const control of form.querySelectorAll('[data-lang]'))control.onclick=()=>{
   if(busy)return;
   lang=control.dataset.lang;write();
   for(const node of form.querySelectorAll('[data-lang]'))node.setAttribute('aria-pressed',String(node.dataset.lang===lang));
   for(const section of form.querySelectorAll('[data-doc-lang]'))section.hidden=section.dataset.docLang!==lang
 };
 for(const button of form.querySelectorAll('[data-insert]'))button.onclick=()=>{
   const area=form.elements[lang+'Body'];area.setRangeText('{{'+button.dataset.insert+'}}',area.selectionStart,area.selectionEnd,'end');area.focus();dirty=true
 };
 preview.onclick=run(async()=>{
   if(!review.hidden)return write();
   const result=await api(route,{...payload('preview',form),lang});
   review.replaceChildren(legalContent(result.html,true));
   writing.hidden=true;review.hidden=false;preview.textContent='Редактировать';
   form.querySelector('.modalbody').scrollTop=0
 });
 form.querySelector('[data-draft]').onclick=run(async()=>{
   await api(route,payload('draft',form));closeModal();await documentList();notify('Черновик сохранён')
 });
 const discard=form.querySelector('[data-discard]');
 if(discard)discard.onclick=run(async()=>{
   if(!confirm('Удалить черновик и несохранённые изменения? Опубликованный текст сохранится.'))return;
   await api(route,{action:'discard',version:info.version});closeModal();await documentList()
 })
}
