'use strict';
const photoBase=remotePanel?new URL('./',location.href).href+'#photo/':location.origin+'/media/original/';
const downloadPhoto=(key,label='')=>`<a class="btn photo-download" href="${photoBase+key}" data-photo="${key}" download aria-label="Скачать фото" title="Скачать фото">${ic('download')}${label}</a>`;
const linkButton=key=>icon('copy-link:'+key,'Скопировать ссылку на фото','link-2');
async function copyPhoto(key,button){
  try{
    await navigator.clipboard.writeText(photoBase+key);
    button.innerHTML=ic('check');
    button.setAttribute('aria-label','Ссылка скопирована');
    setTimeout(()=>{button.innerHTML=ic('link-2');button.setAttribute('aria-label','Скопировать ссылку на фото')},1800)
  }catch{window.prompt('Скопируйте ссылку',photoBase+key)}
}
function showOriginal(key,p=db.products.find(row=>row.photos.includes(key))){
  const title=p?p.name:'Фотография';
  dialog(title,`<a href="${photoBase+key}" target="_blank" rel="noopener"><img class="original-photo" ${picture(key,'original')} alt="${esc(title)}"></a>
    <div class="between photo-links"><span class="ell">${p?'Арт. '+esc(p.code)+' · '+(p.photos.indexOf(key)+1)+' из '+p.photos.length:'Без товара'}</span>
    <div class="flex">${linkButton(key)}${downloadPhoto(key,'Скачать')}</div></div>`,'',null,
    {cancel:'Закрыть',left:p?btn('from-photo:'+p.id,'Открыть товар','square-pen','link'):''});
  $('.original-photo').onerror=()=>{modal.querySelector('.err').textContent='Не удалось открыть фото. Обновите страницу и повторите попытку.'}
}
async function photoLibrary(){
  const files=new Map();
  for(const p of db.products)for(const key of p.photos){
    if(!files.has(key))files.set(key,[]);
    files.get(key).push(p)
  }
  $('#main').innerHTML=title('Фотографии',db.user.admin?btn('excel-all','Excel','file-spreadsheet','', 'title="Каталог со ссылками на фото"'):'',files.size)+
    `<div class="photo-tools flex wrap"><div class="find">${ic('search')}<input type="search" id="photo-query" placeholder="Название, артикул или ID" aria-label="Поиск фотографий"></div>
    <select id="photo-filter" aria-label="Тип фотографии">${opts({all:'Все фотографии',cover:'Обложки',extra:'Дополнительные',unused:'Без товара'})}</select>
    <small id="photo-count"></small></div>
    <div id="photo-grid" class="tiles"></div><div class="photo-pager between"></div>`;
  const grid=$('#photo-grid'),query=$('#photo-query'),filter=$('#photo-filter'),pager=$('.photo-pager');
  let page=1;
  function show(){
    const q=norm(query.value),type=filter.value;
    const matches=Array.from(files).filter(([key,rows])=>{
      if(type==='unused'&&rows.length)return false;
      if(type==='cover'&&!rows.some(p=>p.photos[0]===key))return false;
      if(type==='extra'&&!rows.some(p=>p.photos.indexOf(key)>0))return false;
      return !q||key.includes(q)||rows.some(p=>norm([p.name,p.code,p.id,p.legacy].join(' ')).includes(q))
    });
    const pages=Math.max(1,Math.ceil(matches.length/24));
    page=Math.min(page,pages);
    const start=(page-1)*24;
    $('#photo-count').textContent=matches.length?'Показано '+(start+1)+'–'+Math.min(start+24,matches.length)+' из '+matches.length:'';
    grid.innerHTML=matches.slice(start,start+24).map(([key,rows])=>{
      const name=rows[0]?.name||'Без товара';
      return `<article class="card library-photo">
        <button class="photo-view" data-act="original:${key}" aria-label="Открыть фото · ${esc(name)}">
          <img loading="lazy" ${picture(key)} alt="${esc(name)}"></button>
        <div class="photo-body">${rows.map(p=>`<button class="photo-item" data-act="open:${p.id}" title="${esc(p.name)}">
          <b class="ell">${esc(p.name)}</b><small class="ell">Арт. ${esc(p.code)} · ${p.photos[0]===key?'Обложка':'Фото '+(p.photos.indexOf(key)+1)}</small></button>`).join('')||'<small>Без товара</small>'}
          <div class="between photo-links">${downloadPhoto(key,'Скачать')}${linkButton(key)}</div>
        </div></article>`
    }).join('')||'<div class="empty">Фотографии не найдены</div>';
    pager.innerHTML=pages>1?`<button id="photo-prev" ${page===1?'disabled':''}>Назад</button><small>${page} из ${pages}</small><button id="photo-next" ${page===pages?'disabled':''}>Далее</button>`:'';
    if(pages>1){
      $('#photo-prev').onclick=()=>{page--;show();scrollTo(0,0)};
      $('#photo-next').onclick=()=>{page++;show();scrollTo(0,0)}
    }
  }
  query.oninput=filter.onchange=()=>{page=1;show()};
  show();
  const linkedCount=files.size;
  let cursor='';
  do{
    const batch=await api('photos?cursor='+encodeURIComponent(cursor));
    if(!grid.isConnected)return;
    for(const key of batch.keys)if(!files.has(key))files.set(key,[]);
    cursor=batch.cursor
  }while(cursor);
  $('#main h1 .num').textContent=files.size;
  if(files.size!==linkedCount&&filter.value!=='cover'&&filter.value!=='extra')show()
}
