'use strict';
const canReceive=()=>!projectId&&(db.user.admin||(db.user.role==='florist'&&db.user.shop&&can('stock')));
const receiptSources={basmanovka:'Басмановка',manual:'Вручную',excel:'Excel'};
const receiptTime=t=>new Date(t).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Minsk'});
const rubles=n=>n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
const receiptNumber=x=>Number(String(x??'').replace(/\s/g,'').replace(',','.'));
const receiptPercent=(sale,cost)=>cost>0&&sale>0?((sale/cost-1)*100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' %':'—';
async function editShopChat(shop){
 const {chats,bot}=await api('receipts');
 dialog('Telegram магазина',`<div class="stack"><b>${esc(shopLabel(shop))}</b>${field('ID чата Telegram',input('chat',chats[shop]||'','placeholder="-100…"'))}
 <p>Добавьте бота панели в чат магазина и разрешите ему отправлять сообщения и фото. Для отключения очистите поле.</p>${bot?'':'<p>Бот пока не подключён.</p>'}</div>`,'Сохранить',async d=>{
 await api('receipts',{op:'chat',shop,chat:d.chat.trim()});closeModal();if(here==='receipts')await receiptBoard();notify('Настройки магазина сохранены')
 })
}
const shownReceipts=new Set();
let receiptPolling;
async function receiptBoard(filterBy='all'){
 clearTimeout(receiptPolling);
 const root=$('#main'),scope=selectedShop;
 const {rows,last,chats,bot,unavailable}=await api('receipts');
 if(root!==$('#main')||here!=='receipts')return;
 const data=rows.filter(r=>!scope||r.shop===scope);
 root.innerHTML=title('Приход товара','<button id="riPrices">Продажные цены</button><button id="riExcel">'+ic('upload')+'Загрузить Excel</button><button id="riNew" class="primary">'+ic('plus')+'Добавить вручную</button>')+
 `<div class="stack"><section class="card pad between riSync"><div><strong>Басмановка</strong><small>${last?'Последний обмен '+receiptTime(last):'Ожидаем первый обмен'} · ${unavailable?'Не удалось обновить, повторим автоматически':'каждые 5 минут'}</small></div>
 <button id="riRefresh">${ic('rotate-ccw')}Обновить список</button></section>
 <div class="flex riTabs">${Object.entries({all:'Все',draft:'К приёмке',accepted:'Приняты',cancelled:'Отменены'}).map(([v,n])=>`<button data-filter="${v}">${n} · ${v==='all'?data.length:data.filter(x=>x.stage===v).length}</button>`).join('')}</div>
 <div class="card" id="riList"></div></div>`;
 const draw=filter=>{
   filterBy=filter;
   root.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('primary',b.dataset.filter===filter));
   $('#riList').innerHTML=data.filter(x=>filter==='all'||x.stage===filter).map(r=>`<article class="riDoc">
    <div><b>${esc(receiptSources[r.source])} · № ${esc(r.number)}</b><small>${receiptTime(r.created)} · Позиций ${r.count}</small></div>
    <div>${esc(shopLabel(r.shop))}<small class="${r.stage==='accepted'?'riGreen':''}">${r.discrepancy?'Поставщик изменил заказ после приёмки':r.sent?'Отправлен в магазин':({draft:'Ожидает приёмки',accepted:'Принят',cancelled:'Отменён или перенесён'})[r.stage]}</small></div>
    <div class="flex"><button data-open="${esc(r.id)}" class="${r.stage==='draft'?'primary':''}">${r.stage==='draft'?'Ценообразование':'Открыть'}</button>
    ${r.stage==='accepted'&&!r.sent&&!r.discrepancy?`<button data-send="${esc(r.id)}">Отправить приход в магазин</button>`:''}</div></article>`).join('')||'<div class="pad">Приходов пока нет.</div>'
 };
 draw(filterBy);
 root.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return;
   try{
     if(b.dataset.filter)draw(b.dataset.filter);
     if(b.id==='riPrices')return receiptPrices();
     if(b.id==='riNew')priceReceipt({source:'manual',lines:[{}]});
     if(b.id==='riExcel')importReceipt();
     if(b.id==='riRefresh')await receiptBoard();
     if(b.dataset.open){shownReceipts.add(b.dataset.open);priceReceipt(await api('receipts',{op:'open',id:b.dataset.open}))}
     if(b.dataset.send){
       const r=data.find(x=>x.id===b.dataset.send);
       if(!chats[r.shop]&&db.user.admin)return editShopChat(r.shop);
       if(!bot||!chats[r.shop])throw Error('Попросите администратора подключить Telegram магазина.');
       if(!confirm('Отправить приход № '+r.number+' в Telegram магазина «'+shopLabel(r.shop)+'»?'))return;
       b.disabled=true;
       try{await api('receipts',{op:'send',id:r.id});await receiptBoard();notify('Приход отправлен в магазин')}finally{b.disabled=false}
     }
   }catch(err){error(err)}
 }
 const pending=data.find(r=>r.stage==='draft'&&!shownReceipts.has(r.id));
 if(pending&&!modal.open&&filterBy==='all'){
   const doc=await api('receipts',{op:'open',id:pending.id});
   if(!modal.open&&root===$('#main')&&here==='receipts'&&doc.stage==='draft'){
     data.filter(x=>x.stage==='draft').forEach(x=>shownReceipts.add(x.id));priceReceipt(doc)
   }
 }
 const poll=async()=>{
   if(!db||root!==$('#main')||here!=='receipts')return;
   if(!modal.open&&!document.hidden){
     try{await receiptBoard(filterBy);return}catch(e){error(e)}
   }
   receiptPolling=setTimeout(poll,60000)
 };
 receiptPolling=setTimeout(poll,60000)
}
async function receiptPrices(){
 dialog('Продажные цены',field('Магазин','<select id="riShop">'+opts(visibleShops(),selectedShop)+'</select>')+
 '<p>Последняя подтверждённая цена за единицу и суммарный приход по магазину. Продажи и списания здесь не учитываются.</p><div id="riPriceList"></div>');
 const selector=$('#riShop'),list=$('#riPriceList');
 selector.onchange=async()=>{
  const shop=selector.value;
  if(!shop)return;
  list.textContent='Загрузка…';
  try{
   const {results}=await api('receipts',{op:'prices',shop});
   if(selector.value===shop)list.innerHTML=results.map(l=>`<div class="between riPrice"><div>${esc(l.name)}<small> · принято ${+l.received.toFixed(3)} шт.</small></div><b>${rubles(l.sale)} BYN</b></div>`).join('')||'Пока нет принятых товаров.'
  }catch(e){error(e)}
 };
 await selector.onchange()
}
function priceReceipt(r){
 const locked=!!r.id&&r.stage!=='draft',supplier=r.source==='basmanovka',token=crypto.randomUUID();
 const lines=r.lines.map(l=>({...l}));
 const shop=r.shop||selectedShop||'';
 dialog(locked?'Приход № '+r.number:'Ценообразование',`
 <div class="riTools">${r.id?'<div><b>'+esc(shopLabel(shop))+'</b><small>'+receiptSources[r.source]+' · № '+esc(r.number)+'</small></div>':field('Магазин','<select name="shop" required>'+opts({'':'Выберите объект',...visibleShops()},shop)+'</select>')}
 ${locked?'':field('Надбавка на все товары, %','<input id="riMarkup" inputmode="decimal" placeholder="Например, 80">')+'<button type="button" id="riApply">Применить ко всем</button>'}</div>
 ${supplier&&!locked?'<p>Сверьте количество с поставкой. Укажите 0, если позиция не пришла. Цены указаны за единицу в BYN.</p>':''}
 <div id="riLines"></div>${!locked&&!supplier?'<button type="button" id="riAdd">＋ Добавить позицию</button>':''}
 ${locked&&r.accepted?'<p>Принял(а) '+esc(r.actor)+' · '+receiptTime(r.accepted)+'</p>':''}`,
 locked?'':'Подтвердить и принять',async f=>{
   await api('receipts',{op:'accept',id:r.id,version:r.version,shop:r.shop||f.shop,token,source:r.source,lines});
   closeModal();await receiptBoard();notify('Приход принят. Продажные цены сохранены.')
 },{left:'<div id="riTotals" aria-live="polite"></div>',track:!locked,cancel:locked?'Закрыть':'Отмена'});
 modal.classList.add('riDialog');
 const list=$('#riLines');
 function totals(){
   let cost=0,sale=0,unknown=false;
   lines.forEach((l,i)=>{
     const q=l.qty||0;
     cost+=l.total&&q===(l.ordered??r.lines[i]?.qty)&&supplier?l.total:Math.round((l.cost||0)*q*100)/100;
     sale+=Math.round((l.sale||0)*q*100)/100;
     if(q&&(!l.cost||!l.sale))unknown=true;
     const row=list.children[i];
     row.querySelector('output').textContent=receiptPercent(l.sale,l.cost);
     if(supplier){
       const diff=+(q-(l.ordered??r.lines[i].qty)).toFixed(3);
       row.classList.toggle('riChanged',!!diff);
       row.querySelector('.riDiff').textContent=diff?(diff>0?'Излишек +':'Недостача ')+diff+' шт.':'';
     }
   });
   $('#riTotals').innerHTML='<span>Закупка <b>'+rubles(cost)+'</b></span><span>Продажа <b>'+rubles(sale)+'</b></span><span>Средняя надбавка <b>'+(unknown?'—':receiptPercent(sale,cost))+'</b></span>'
 }
 function draw(){
  list.innerHTML=lines.map((l,i)=>{
   const edit=(k,n,v,ro=false)=>field(n,`<input data-key="${k}" value="${esc(v??'')}" ${k==='name'?'maxlength="500"':'inputmode="decimal"'} ${ro||locked?'readonly':supplier&&['cost','sale'].includes(k)?'':'required'}>`);
   const local=l.photo?.startsWith('receipt-images/');
   return `<div class="riLine" data-index="${i}"><label class="riPhoto" title="Фотография товара">${l.photo?`<img alt="Фото" ${local?'':'src="'+esc(l.photo)+'"'} loading="lazy">`:'Фото'}${!locked?'<input type="file" accept="image/*" aria-label="Добавить фото">':''}</label>
   ${supplier||locked?`<div class="riName">${esc(l.name)}<small>${esc(l.sku)} </small>${supplier?'<span>Заказано <b>'+(l.ordered??r.lines[i].qty)+' шт.</b></span><strong class="riDiff"></strong>':''}</div>`:edit('name','Товар',l.name)}
   ${edit('qty','Принято, шт.',l.qty)}${edit('cost','Закупка',l.cost||'',supplier&&!!r.lines[i].cost)}${edit('sale','Продажа',l.sale)}
   <div><small>Надбавка</small><output></output></div>${!locked&&!supplier?'<button type="button" class="flat icon" aria-label="Удалить строку" data-delete>'+ic('trash-2')+'</button>':''}</div>`
  }).join('');
  totals();
  if(locked)lines.forEach(async(l,i)=>{
    if(!l.photo?.startsWith('receipt-images/'))return;
    const img=list.children[i].querySelector('img');
    try{
     const res=await panelRequest('/api/receipts',{method:'POST',headers:{'X-Flower-Request':'catalog','Content-Type':'application/json'},body:JSON.stringify({op:'photo',key:l.photo,id:r.id})});
     if(res.ok){const url=URL.createObjectURL(await res.blob());img.onload=()=>URL.revokeObjectURL(url);img.src=url}
    }catch{img.alt='Нет фото'}
  })
 }
 draw();
 if(locked)return;
 list.oninput=e=>{
   const k=e.target.dataset.key;if(!k)return;
   const l=lines[e.target.closest('.riLine').dataset.index];
   const v=e.target.value;
   l[k]=k==='name'?v:receiptNumber(v);
   e.target.setCustomValidity(k!=='name'&&v&&(!Number.isFinite(l[k])||l[k]<0)?'Введите неотрицательное число.':'');
   totals()
 };
 list.onchange=async e=>{
   const file=e.target.files?.[0];if(!file)return;
   const l=lines[e.target.closest('.riLine').dataset.index],save=modal.querySelector('[type=submit]');
   save.disabled=true;
   try{
     const img=await createImageBitmap(file),c=document.createElement('canvas'),scale=Math.min(1,720/Math.max(img.width,img.height));
     c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();
     l.photo=c.toDataURL('image/jpeg',.78);draw()
   }catch{error(Error('Не удалось прочитать фотографию.'))}finally{save.disabled=false}
 };
 list.onclick=e=>{if(e.target.closest('[data-delete]')){lines.splice(+e.target.closest('.riLine').dataset.index,1);dirty=true;draw()}};
 if($('#riAdd'))$('#riAdd').onclick=()=>{lines.push({});dirty=true;draw();list.lastChild.querySelector('[data-key=name]').focus()};
 $('#riApply').onclick=()=>{
   const v=$('#riMarkup').value,p=receiptNumber(v);
   if(!v.trim()||!Number.isFinite(p)||p<=-100||p>100000)return error(Error('Введите процент надбавки больше −100.'));
   if(lines.some(l=>l.sale)&&!confirm('Пересчитать все цены, включая введённые вручную?'))return;
   for(const l of lines)if(l.cost)l.sale=Math.round((l.cost*(100+p))+1e-8)/100;
   dirty=true;draw()
 };
 $('#riMarkup').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#riApply').click()}}
}
function importReceipt(){
 dialog('Загрузка из Excel',`<div class="stack"><p>Первый лист, заголовки в первой строке. Обязательные столбцы — «Товар», «Количество» и «Закупка». Можно добавить «Продажа» и «Артикул».</p>
 <button type="button" id="riTemplate">Скачать шаблон .xlsx</button>${field('Накладная Excel','<input type="file" id="riWorkbook" accept=".xlsx" required>')}</div>`,'Перейти к ценам',async()=>{
   const file=$('#riWorkbook').files[0];
   if(file.size>10000000)throw Error('Максимальный размер файла 10 МБ.');
   const rows=await receiptExcel(await file.arrayBuffer());
   priceReceipt({source:'excel',lines:rows});dirty=true
 });
 $('#riTemplate').onclick=async()=>{
   try{
    const a=document.createElement('a');a.download='Приход.xlsx';a.href=URL.createObjectURL(new Blob([await receiptExcel(null)]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   }catch(e){error(e)}
 }
}
function receiptExcel(data){
 return new Promise((resolve,reject)=>{
  const w=new Worker('./static/receipt-excel.js');
  const stop=()=>{clearTimeout(timer);w.terminate()};
  const timer=setTimeout(()=>{stop();reject(Error('Не удалось обработать файл за 30 секунд.'))},30000);
  w.onerror=()=>{stop();reject(Error('Не удалось открыть Excel.'))};
  w.onmessage=({data})=>{stop();data.error?reject(Error(data.error)):resolve(data)};
  w.postMessage(data)
 })
}
