'use strict'
;(()=>{
  const kind=document.currentScript.dataset.document
  const origin=location.hostname==='127.0.0.1'?location.origin:'https://oneflower-catalog-studio.daringlily3.chatgpt.site'
  const lang=document.documentElement.lang==='en'?'en':'ru'
  const page=document.querySelector('article[lang="'+lang+'"] [data-page]')
  async function load(){
    const r=await fetch(origin+'/api/public-legal/'+kind,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
    if(!r.ok)throw Error()
    const {content,logo}=await r.json()
    if(logo)document.querySelector('.logo img').src=origin+'/api/design/'+logo
    const doc=content[lang]
    // The server formats the escaped text. Move the original controls together
    // so the consent preferences and their event handlers stay on this origin.
    page.innerHTML=doc.html
    document.title=doc.title+' | 1flower.by'
    const controls=page.parentNode.querySelector('[data-controls]')
    if(controls)page.querySelector('[data-stats-position]')?.replaceWith(controls)
    const key=location.hash.slice(1)
    if(key)requestAnimationFrame(()=>{
      const target=document.getElementById(lang==='en'?key.replace(/-en$/,'')+'-en':key.replace(/-en$/,''))
      target?.scrollIntoView()
    })
  }
  load().catch(()=>{
    page.querySelector('p').textContent=lang==='en'?'Document unavailable. Please reload this page.':'Документ временно недоступен. Обновите страницу.'
  })
})()
