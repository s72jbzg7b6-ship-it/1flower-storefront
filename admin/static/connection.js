'use strict';
// A Pages tab uses the same server as the original panel, without third-party cookies.
const remotePanel=document.querySelector('meta[name="flower-api"]')?.content||'';
const requestedProject=new URLSearchParams(location.search).get('project');
const projectId=requestedProject===null?'':/^[a-f0-9]{32}$/.test(requestedProject)?requestedProject:'invalid';
const projectPath=path=>projectId?path+(path.includes('?')?'&':'?')+'project='+projectId:path;
const panelHome=id=>location.origin+location.pathname+(id?'?project='+id:'');
let tabSession='';
let panelSession=new AbortController();
function panelRequest(path,settings={}){
  if(!/^\/(?:api|media)\//.test(path))throw Error('Некорректный адрес.');
  path=projectPath(path);
  const headers=new Headers(settings.headers);
  if(remotePanel&&tabSession)headers.set('X-Flower-Session',tabSession);
  return fetch(remotePanel+path,{signal:panelSession.signal,...settings,headers,cache:'no-store',
    credentials:remotePanel?'omit':'same-origin',redirect:'error',referrerPolicy:'no-referrer'})
}
function picture(key,mode='thumb'){
  const path='/media/'+mode+'/'+key;
  return remotePanel||projectId?'data-media="'+path+'"':'src="'+path+'"'
}
async function panelFile(path){
  const session=panelSession;
  const response=await panelRequest(path);
  if(response.status===401&&session===panelSession&&db)signin();
  session.signal.throwIfAborted();
  if(!response.ok)throw Error('Не удалось получить файл. Проверьте подключение и вход в панель.');
  const blob=await response.blob();
  session.signal.throwIfAborted();
  return blob
}
async function savePanelFile(path,name){
  const file=await panelFile(path);
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);
  link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
if(remotePanel||projectId){
  // Fetch only visible images. Never place the session or password in an image URL.
  const visible=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const img=entry.target;
      visible.unobserve(img);
      panelFile(img.dataset.media).then(blob=>{
        if(!img.isConnected)return;
        img.src=URL.createObjectURL(blob);
        const anchor=img.closest('a');
        if(anchor&&img.dataset.media.startsWith('/media/original/'))anchor.href=img.src
      }).catch(()=>{if(img.isConnected)img.dispatchEvent(new Event('error'))})
    }
  },{rootMargin:'250px'});
  const eachImage=(nodes,fn)=>{
    for(const node of nodes){
      if(node.nodeType!==1)continue;
      if(node.matches('img[data-media]'))fn(node);
      node.querySelectorAll('img[data-media]').forEach(fn)
    }
  };
  new MutationObserver(records=>{
    for(const record of records){
      eachImage(record.removedNodes,img=>{
        if(img.isConnected)return;
        visible.unobserve(img);
        if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src)
      });
      eachImage(record.addedNodes,img=>{if(img.isConnected&&!img.src)visible.observe(img)})
    }
  }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[download]');
    if(!a)return;
    const key=a.dataset.photo;
    if(!key&&a.getAttribute('href')!==projectPath('/api/backup'))return;
    event.preventDefault();
    savePanelFile(key?'/media/original/'+key:'/api/backup',key||(projectId||'1flower')+'-catalog.json').catch(error)
  })
}
