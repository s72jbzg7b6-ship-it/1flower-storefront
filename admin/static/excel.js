'use strict';
// ExcelJS runs on demand, outside the UI thread. The workbook stays in the browser.
importScripts('./exceljs-4.4.0.min.js');

function columns({shops,kinds,statuses,states,media}){
  const stock=Object.fromEntries(Object.entries(states).filter(([id])=>id!=='mixed'));
  const detail=(key,title,width,type='text')=>({key,title,width,type,group:'details'});
  return [
    {key:'id',title:'ID',width:11,readonly:true},
    {key:'code',title:'Артикул',width:19},
    {key:'name',title:'Название',width:43},
    {key:'price',title:'Цена BYN',width:17,type:'money'},
    detail('sale','Цена со скидкой BYN',25,'money'),
    {key:'status',title:'Статус',width:19,options:statuses},
    ...Object.entries(shops).map(([key,title])=>({key,title,width:26,group:'availability',options:stock})),
    {key:'photos',title:'Обложка',width:23,readonly:true,media},
    ...Object.entries(kinds).map(([key,title])=>({key,title,width:32,group:'terms'})),
    detail('start','Начало акции',21,'date'),detail('end','Конец акции',21,'date'),
    detail('season_from','Начало сезона',21,'date'),detail('season_to','Конец сезона',21,'date'),
    {key:'summary',title:'Краткое описание',width:46},
    {key:'description',title:'Описание',width:56},
    detail('recipe','Состав',40),detail('replace','Замены',36),detail('minutes','Сборка, мин',20),
    detail('height','Высота, см',19),detail('diameter','Диаметр, см',19),detail('notes','Заметки',40),
    detail('title','Title',45),detail('h1','H1',40),detail('meta','Description',55),
    detail('alt','Alt',40),detail('alias','URL',45),detail('tags','Метки',32),
    {key:'legacy',title:'ID OpenCart',width:19,readonly:true},
    {key:'version',title:'Версия',width:19,readonly:true}
  ]
}
function valueOf(p,c,terms){
  if(c.group==='terms')return p.terms.map(id=>terms.get(id)).filter(t=>t.kind===c.key).map(t=>t.name).join(' | ')||null;
  if(c.group==='availability')return c.options[p.availability[c.key]||'check'];
  if(c.key==='photos')return p.photos.length?{text:'Открыть фото',hyperlink:c.media+p.photos[0]}:null;
  if(c.key==='version')return p.id+'-v'+p.version;
  const v=(c.group==='details'?p.details:p)[c.key];
  if(v==null||v==='')return null;
  if(c.options)return c.options[v];
  if(c.type==='money')return Number(v);
  if(c.type==='date')return new Date(v+'T00:00:00Z');
  return v
}
const fill=argb=>({type:'pattern',pattern:'solid',fgColor:{argb}});
const linkStyle={name:'Calibri',size:11,underline:true,color:{argb:'FF135CAB'}};
function heading(row,cols){
  row.height=31;
  row.eachCell((cell,n)=>{
    cell.fill=fill(cols[n-1]?.readonly?'FF585461':'FF9F2451');
    cell.font={name:'Calibri',size:11,bold:true,color:{argb:'FFFFFFFF'}};
    cell.alignment={vertical:'middle',indent:1}
  })
}
async function writeBook(data,cols,terms){
  const book=new ExcelJS.Workbook();
  book.creator='1flower.by';
  const sheet=book.addWorksheet('Товары',{views:[{state:'frozen',xSplit:2,ySplit:1,showGridLines:false}]});
  sheet.columns=cols.map(c=>({header:c.title,width:c.width}));
  const last=data.products.length+1;
  sheet.autoFilter={from:{row:1,column:1},to:{row:last,column:cols.length}};
  heading(sheet.getRow(1),cols);
  cols.forEach((c,i)=>{
    const col=sheet.getColumn(i+1);
    col.numFmt=c.type==='money'?'#,##0.00':c.type==='date'?'dd.mm.yyyy':c.readonly?'General':'@';
    if(c.options&&last>1)sheet.dataValidations.add(col.letter+'2:'+col.letter+last,{
      type:'list',allowBlank:false,formulae:['"'+Object.values(c.options).join(',')+'"'],
      showErrorMessage:true,errorTitle:'Проверьте значение',error:'Выберите значение из списка.'
    })
  });
  for(const p of data.products){
    const row=sheet.addRow(cols.map(c=>valueOf(p,c,terms)));
    row.height=23;
    row.eachCell({includeEmpty:true},(cell,n)=>{
      const c=cols[n-1];
      cell.fill=fill(c.readonly?'FFF0EFF3':row.number%2?'FFFAF6F8':'FFFFFFFF');
      cell.font=cell.hyperlink?linkStyle:{name:'Calibri',size:11,color:{argb:c.readonly?'FF60606D':'FF193E69'}};
      cell.alignment={vertical:'middle',indent:1,horizontal:c.type==='money'?'right':'left'}
    })
  }
  const photos=book.addWorksheet('Фотографии',{views:[{state:'frozen',ySplit:1,xSplit:2}]});
  photos.columns=['ID','Артикул','Название','Фото','Ссылка на оригинал'].map((header,i)=>({header,width:[12,19,46,19,145][i]}));
  photos.getColumn(2).numFmt='@';
  heading(photos.getRow(1),[]);
  for(const p of data.products)p.photos.forEach((key,i)=>{
    const url=data.media+key;
    const row=photos.addRow([p.id,p.code,p.name,i?'Фото '+(i+1):'Обложка',{text:url,hyperlink:url}]);
    row.height=20;
    row.getCell(5).font=linkStyle
  });
  photos.autoFilter='A1:E'+photos.rowCount;
  const ref=book.addWorksheet('Справочники',{views:[{state:'frozen',ySplit:1}]});
  ref.columns=Object.values(data.kinds).map(header=>({header,width:32}));
  heading(ref.getRow(1),[]);
  Object.keys(data.kinds).forEach((kind,index)=>{
    data.terms.filter(t=>t.kind===kind).forEach((t,i)=>{ref.getCell(i+2,index+1).value=t.name})
  });
  return book.xlsx.writeBuffer()
}
function check(ok,message){if(!ok)throw new Error(message)}
function textOf(value){
  if(value instanceof Date)return value.toISOString().slice(0,10);
  if(value?.richText)return value.richText.map(t=>t.text).join('');
  if(value?.hyperlink)return value.text;
  check(!value||typeof value!=='object','Вставьте значения без формул и ошибок Excel.');
  return String(value??'').replace(/\r\n?/g,'\n').trim()
}
function parseDate(s){
  if(!s)return '';
  const iso=s.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/,'$3-$2-$1');
  const date=new Date(iso+'T00:00:00Z');
  check(/^\d{4}-\d\d-\d\d$/.test(iso)&&Number.isFinite(+date)&&textOf(date)===iso,'Укажите дату в формате ДД.ММ.ГГГГ.');
  return iso
}
function parseMoney(s){
  if(!s)return '';
  const amount=s.replace(',','.');
  check(/^\d{1,8}(\.\d{1,2})?$/.test(amount)&&Number(amount)>0,'Укажите положительную цену с точностью до копейки.');
  return Number(amount).toFixed(2)
}
function edit(p,patch,c,s,terms){
  const key=c.key;
  check(!c.readonly,'Служебное значение изменено. Скачайте свежую выгрузку.');
  if(c.options){
    const option=Object.keys(c.options).find(k=>c.options[k].toLowerCase()===s.toLowerCase());
    check(option,'Выберите значение из списка — '+Object.values(c.options).join(', ')+'.');
    if(c.group==='availability'){
      patch.availability??={...p.availability};
      patch.availability[key]=option
    }else patch[key]=option;
    return
  }
  if(c.group==='terms'){
    const ids=(patch.terms||p.terms).filter(id=>terms.get(id).kind!==key);
    for(const name of s?s.split('|').map(v=>v.trim()):[]){
      const match=Array.from(terms.values()).find(t=>t.kind===key&&t.name.toLowerCase()===name.toLowerCase());
      check(match,'Нет значения «'+name.slice(0,80)+'». Проверьте лист «Справочники».');
      ids.push(match.id)
    }
    patch.terms=[...new Set(ids)].sort((a,b)=>a-b);
    return
  }
  if(c.type==='money')s=parseMoney(s);
  if(c.type==='date')s=parseDate(s);
  if(['price','code','name'].includes(key))check(s,'Заполните обязательное поле.');
  if(c.group==='details'){
    patch.details??={...p.details};
    if(s)patch.details[key]=s;
    else delete patch.details[key]
  }else patch[key]=s
}
async function readBook(data,cols,terms){
  const book=new ExcelJS.Workbook();
  try{await book.xlsx.load(await data.file.arrayBuffer(),{ignoreNodes:['dataValidations','conditionalFormatting','drawing','mergeCells','picture','extLst']})}
  catch{throw Error('Не удалось открыть книгу. Сохраните её в формате Excel (.xlsx) без пароля.')}
  const sheet=book.getWorksheet('Товары');
  check(sheet,'Используйте выгрузку из панели с листом «Товары».');
  const headers=new Map();
  sheet.getRow(1).eachCell((cell,n)=>{
    const title=textOf(cell.value);
    check(cols.some(c=>c.title===title)&&!headers.has(title),'Проверьте заголовок «'+title.slice(0,80)+'» в первой строке.');
    headers.set(title,n)
  });
  for(const c of cols)check(headers.has(c.title),'Не найден столбец «'+c.title+'». Сохраните все заголовки выгрузки.');
  const products=new Map(data.products.map(p=>[p.id,p]));
  const seen=new Set(),items=[];
  sheet.eachRow((row,n)=>{
    if(n===1)return;
    const get=title=>textOf(row.getCell(headers.get(title)).value);
    let col='ID';
    try{
      const id=Number(get(col)),p=products.get(id);
      check(p,'Нет такого товара. Можно обновлять только существующие товары.');
      check(!seen.has(id),'Товар с ID '+id+' указан дважды.');
      seen.add(id);
      col='Версия';
      check(get(col)===p.id+'-v'+p.version,'Проверьте ID и версию товара. Скачайте свежую выгрузку.');
      const patch={};
      for(const c of cols){
        col=c.title;
        const s=get(col);
        if(s!==textOf(valueOf(p,c,terms)))edit(p,patch,c,s,terms)
      }
      if(Object.keys(patch).length)items.push({id,version:p.version,patch})
    }catch(e){throw Error('Строка '+n+', «'+col+'». '+e.message)}
  });
  check(seen.size,'На листе «Товары» нет данных.');
  check(items.length,'В книге нет изменений.');
  return items
}
self.onmessage=async({data})=>{
  try{
    const cols=columns(data),terms=new Map(data.terms.map(t=>[t.id,t]));
    const result=await (data.file?readBook:writeBook)(data,cols,terms);
    self.postMessage({result})
  }catch(e){self.postMessage({error:e.message})}
};
