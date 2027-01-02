'use strict'
;(()=>{
  const kind=document.currentScript.dataset.document
  const origin=location.hostname==='127.0.0.1'?location.origin:'https://oneflower-catalog-studio.daringlily3.chatgpt.site'
  const lang=document.documentElement.lang==='en'?'en':'ru'
  const page=document.querySelector('article[lang="'+lang+'"] [data-page]')
  function showPaymentGuide(){
    const template=document.getElementById('guide-'+lang)
    if(!template)return
    const heading=page.querySelector('h2#erip,h2#erip-en')
    if(heading){
      const summary=heading.nextElementSibling
      if(summary?.matches('p') && /^(Тестовые заказы оплачивать нельзя\. Для подтверждённого заказа|Do not pay for test orders\. For confirmed orders)/.test(summary.textContent))summary.remove()
      heading.replaceWith(template.content.cloneNode(true))
      return
    }
    // Published versions of the offer can still contain the original payment link.
    const link=page.querySelector('a[href="https://1flower.by/oplata-zakaza"],a[href="https://1flower.by/oplata-zakaza/"]')
    if(!link)return
    const paragraph=link.closest('p')
    const previous=paragraph.previousElementSibling
    if(previous?.textContent.startsWith('ЕРИП. Для подтверждённого заказа на действующем сайте') && previous.textContent.includes('4665391'))previous.remove()
    const oldCopy=/^(ЕРИП доступен через интернет-банк|For a confirmed order on the original site)/.test(paragraph.textContent)
    const guide=template.content.cloneNode(true)
    if(oldCopy || paragraph.textContent.trim()===link.textContent)paragraph.replaceWith(guide)
    else{
      link.href='#erip'
      paragraph.after(guide)
    }
  }
  async function load(){
    const r=await fetch(origin+'/api/public-legal/'+kind,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
    if(!r.ok)throw Error()
    const {content,logo}=await r.json()
    if(typeof logo==='string'&&/^[a-f0-9]{64}\.(?:webp|jpg|png)$/.test(logo))document.querySelector('.logo img').src=origin+'/api/design/'+logo
    const doc=content[lang]
    // The server formats the escaped text. Move the original controls together
    // so the consent preferences and their event handlers stay on this origin.
    page.replaceChildren(legalContent(doc.html))
    if(kind==='offer')showPaymentGuide()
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
