importScripts('./exceljs-4.4.0.min.js');
onmessage=async({data})=>{
 try{
  const book=new ExcelJS.Workbook();
  if(!data){
    const sheet=book.addWorksheet('Приход');
    sheet.columns=['Товар','Количество','Закупка','Продажа','Артикул'].map((header,i)=>({header,width:i?20:44}));
    sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
    sheet.getRow(1).eachCell(c=>c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFAD2558'}});
    sheet.views=[{state:'frozen',ySplit:1}];
    postMessage(await book.xlsx.writeBuffer());return
  }
  await book.xlsx.load(data);
  const sheet=book.worksheets[0],lines=[];
  if(!sheet||sheet.rowCount>1001)throw Error('Нужен один лист с 1–1000 позициями.');
  const heads=sheet.getRow(1).values.map(v=>String(v).toLowerCase().trim());
  const col=(...names)=>heads.findIndex(h=>names.includes(h));
  const fields={name:col('товар','наименование','название'),qty:col('количество','кол-во','шт'),cost:col('закупка','закупочная цена','цена закупки','цена'),sale:col('продажа','продажная цена','розничная цена'),sku:col('артикул')};
  if([fields.name,fields.qty,fields.cost].some(x=>x<1))throw Error('Нужны заголовки «Товар», «Количество» и «Закупка».');
  sheet.eachRow((row,n)=>{
    if(n===1)return;
    const item={};
    for(const [k,i] of Object.entries(fields)){
     if(i<1)continue;
     const cell=row.getCell(i),v=String(cell.result??cell.text).trim();
     if(!v)continue;
     item[k]=['sku','name'].includes(k)?v:Number(v.replace(/\s/g,'').replace(',','.'))
    }
    if(!Object.keys(item).length)return;
    if(!item.name||!(item.qty>0)||!(item.cost>0)||('sale'in item&&!(item.sale>0)))throw Error('Проверьте название, количество и цены в строке '+n+'.');
    lines.push(item)
  });
  if(!lines.length)throw Error('В таблице нет товаров.');
  postMessage(lines)
 }catch(e){postMessage({error:/^[А-Я]/.test(e.message)?e.message:'Не удалось прочитать файл. Используйте шаблон .xlsx.'})}
}
