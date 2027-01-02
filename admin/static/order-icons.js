const orderIcons={
 bouquet:['Букет','💐'],wedding:['Свадебный букет','👰'],box:['Коробка','🎁'],basket:['Корзина','🧺'],
 bag:['Сумочка','👜'],arrangement:['Композиция','🌷'],wreath:['Венок','🌿'],tree:['Ёлка','🎄'],other:['Другой товар','🛍️'],
 title:['Заголовок',''],courier:['Доставка','🚚'],pickup:['Самовывоз','🏬'],surprise:['Сюрприз','🎉'],
 date:['Дата','📅'],time:['Время','🕘'],fee:['Стоимость доставки','📦'],photo:['Фото','📸'],
 call:['Звонок получателю','📞'],total:['Итого','💰'],payment:['Способ оплаты','💳'],warning:['Тестовый заказ','⚠️']
};
// Telegram requires each custom entity to wrap the pack's original emoji.
const floralSet={
 bouquet:['5454209837120397605','💐','Персиковые розы'],
 wedding:['5454113032852517181','💐','Белые лилии с лентой'],
 box:['5451826113091251769','💐','Розовые розы в коробке'],
 basket:['5451619911711372048','💐','Корзина с розовыми цветами'],
 arrangement:['5454287597503292104','💐','Фиолетовые цветы в вазе'],
 courier:['6323583295971919539','🚚','Грузовик']
};
const floralDefaults=Object.fromEntries(Object.entries(floralSet).map(([key,[custom]])=>[key,{custom,symbol:''}]));
function orderProductIcon(name){
 const n=name.toLowerCase().replaceAll('ё','е');
 if(/короб|бокс/.test(n))return 'box';
 if(/корзин/.test(n))return 'basket';
 if(/сумоч|сумк/.test(n))return 'bag';
 if(/венок/.test(n))return 'wreath';
 if(/елка/.test(n))return 'tree';
 if(/букет/.test(n))return /вадеб/.test(n)?'wedding':'bouquet';
 return /композиц/.test(n)?'arrangement':'other'
}
function orderMessage(id,d,icons={},brand='1FLOWER.BY'){
 let text='',telegram='';
 const entities=[];
 function line(key,value){
   const {symbol,custom}=icons[key]||{},icon=symbol||orderIcons[key][1]||(custom?'🌸':'');
   const alt=custom&&Object.values(floralSet).find(([id])=>id===custom)?.[1]||icon;
   if(text){text+='\n';telegram+='\n'}
   if(custom)entities.push({type:'custom_emoji',offset:telegram.length,length:alt.length,custom_emoji_id:custom});
   const suffix=(icon?' ':'')+value.replace(/[\r\n\u2028\u2029]+/g,' ');
   text+=icon+suffix;telegram+=alt+suffix
 }
 const money=value=>(value/100).toFixed(2)+' BYN';
 const pickup=d.mode.startsWith('Самовывоз');
 line('title',brand+(id===null?' · Проверка эмодзи':' · Новый тестовый заказ №T'+id));
 for(const item of d.lines)line(orderProductIcon(item.name),item.name+' × '+item.qty);
 if(d.postcard)line('title','Открытка · '+d.postcard.name);
 line(pickup?'pickup':d.mode.startsWith('Сюрприз')?'surprise':'courier',d.mode);
 line('date','Дата · '+d.date.split('-').reverse().join('.'));
 line('time','Время · '+d.time);
 if(!pickup)line('fee','Доставка · '+(d.fee===null?'по согласованию · '+d.condition:d.fee?money(d.fee):'без доплаты'));
 if(d.photo)line('photo','Перед отправкой · фото в мессенджер');
 if(!d.flexible&&!pickup&&d.time==='По согласованию')line('call','Вручение до 22:00 после звонка получателю, без раскрытия сюрприза');
 line('total',(d.fee===null?'Товары · ':'Итого · ')+money(d.total));
 line('payment','Оплата · '+d.payment);
 line('warning','Тест без оплаты. Не собирать и не доставлять.');
 return {text,telegram,entities}
}

function sampleOrder(icons,brand){
 const lines=['Букет','Свадебный букет','Коробка','Корзина','Сумочка','Композиция','Венок','Ёлка','Другой товар'].map(name=>({name,qty:1}));
 return orderMessage(null,{lines,mode:'Доставка',date:'2027-01-02',time:'9:00 – 12:00',fee:0,photo:true,total:65000,payment:'WEBPAY'},icons,brand)
}
