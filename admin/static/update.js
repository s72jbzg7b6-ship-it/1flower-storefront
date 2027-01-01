// Both hosts timestamp this file when publishing. Probe the same URL on every
// page, including deep links, independently of catalog and account requests.
;(()=>{
 const endpoint=new URL(document.currentScript.src)
 const notice=document.createElement('section')
 notice.id='release-notice'
 notice.setAttribute('role','region')
 notice.setAttribute('aria-labelledby','release-title')
 notice.setAttribute('aria-live','polite')
 const en=document.documentElement.lang.startsWith('en')
 notice.innerHTML=`<strong id="release-title">${en?'A new version is available':'Вышла новая версия сайта'}</strong>
 <p>${en?'Reload this page to see the changes.':'Обновите страницу, чтобы увидеть изменения.'}</p>
 <div><button type="button">${en?'Reload page':'Обновить страницу'}</button>
 <button type="button">${en?'Stay here':'Остаться'}</button></div>`
 const [reload,stay]=notice.querySelectorAll('button')
 let current=0,latest=0,checking=false
 const dialog=document.querySelector('dialog')
 function mount(){
   if(latest<=current)return
   // A modal makes the rest of the document inert, including fixed buttons.
   const parent=dialog?.open?dialog:document.body
   if(notice.parentNode!==parent)parent.append(notice)
   if(notice.showPopover&&!notice.matches(':popover-open'))notice.showPopover()
 }
 const observer=new MutationObserver(mount)
 if(notice.showPopover)notice.popover='manual'
 notice.addEventListener('click',e=>e.stopPropagation())
 reload.onclick=()=>location.reload()
 stay.onclick=()=>{
   current=latest
   observer.disconnect()
   notice.remove()
 }
 async function check(){
   if(document.hidden||checking||navigator.onLine===false)return
   checking=true
   const controller=new AbortController()
   const timeout=setTimeout(()=>controller.abort(),10000)
   try{
     endpoint.searchParams.set('check',Date.now())
     const response=await fetch(endpoint,{method:'HEAD',cache:'no-store',credentials:'omit',
       redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal})
     if(!response.ok||!response.headers.get('content-type')?.includes('javascript'))return
     const stamp=Date.parse(response.headers.get('last-modified'))
     // Pages replicas can timestamp the same build a few seconds apart.
     const skew=location.hostname.endsWith('.github.io')?15000:0
     if(!Number.isFinite(stamp)||stamp<=latest+skew)return
     latest=stamp
     if(!current){current=stamp;return}
     if(dialog)observer.observe(dialog,{attributes:true,attributeFilter:['open'],childList:true})
     mount()
   }catch{
     // An offline tab or an incomplete deployment is not an update.
   }finally{
     clearTimeout(timeout)
     checking=false
   }
 }
 document.addEventListener('visibilitychange',check)
 window.addEventListener('online',check)
 window.addEventListener('pageshow',e=>{if(e.persisted)check()})
 setInterval(check,60000)
 check()
})()
