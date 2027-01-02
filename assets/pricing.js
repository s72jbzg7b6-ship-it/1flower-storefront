'use strict'
// Shared by the storefront and the admin preview. Filters always use exact BYN values.
function priceLabels(settings,english,rate){
 const saved=settings?.bounds
 const bounds=Array.isArray(saved)&&saved.every((v,i)=>Number.isFinite(v)&&v>(saved[i-1]||0)&&v<=999999.99)?saved:[100,150,250]
 const ranges=bounds.length?[0,...bounds].map((lo,i)=>[lo,bounds[i]||0]):[]
 const currency=english?(['USD','BYN'].includes(settings?.currency)?settings.currency:'EUR'):'BYN'
 const converted=currency!=='BYN'&&Number.isFinite(rate)&&rate>0
 const symbol=currency==='USD'?'$':'€'
 const number=new Intl.NumberFormat(english?'en-GB':'ru-RU',{maximumFractionDigits:2}).format
 // Round to whole currency units unless that would collapse two nearby thresholds.
 const formats=converted?[0,1,2,3].map(maximumFractionDigits=>{
   const formatter=new Intl.NumberFormat('en-GB',{maximumFractionDigits})
   return v=>formatter.format(v/rate)
 }):[]
 const standard=formats.find(format=>ranges.every(([a,b])=>format(a)!==format(b)))||formats.at(-1)
 function currencyFormat(lo,hi){
   if(lo===hi||standard(lo)!==standard(hi))return standard
   return formats.find(format=>format(lo)!==format(hi))||formats.at(-1)
 }
 const estimate=v=>converted?'≈ '+symbol+currencyFormat(+v,0)(v):''
 const label=([lo,hi],reference=converted)=>{
   const format=reference?currencyFormat(+lo,+hi):number,sign=reference?symbol:''
   if(!lo)return (english?'Up to ':'До ')+sign+format(hi)
   if(!hi)return (english?'From ':'От ')+sign+format(lo)
   return sign+format(lo)+'–'+format(hi)
 }
 return {ranges,currency,converted,label,estimate}
}

async function referenceRate(origin,currency,snapshot){
 if(currency!=='EUR'&&currency!=='USD')return
 try{
   const url=snapshot||origin+'/api/'+currency.toLowerCase()
   const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal:AbortSignal.timeout?.(8000)})
   if(!response.ok)return
   const quote=await response.json()
   // The live API verifies the Minsk calendar day. Pages may still have yesterday's file.
   if(snapshot&&quote.date!==new Date(Date.now()+10800000).toISOString().slice(0,10))return
   const value=currency==='EUR'?quote.bynPerEur:quote.bynPerUsd
   if(Number.isFinite(value)&&value>0)return value
 }catch{} // A missing quote must never block the catalog.
}

// A cached catalog can appear before live settings. Ignore a late quote for
// the previous currency and update labels without replacing focused controls.
function storefrontPrices(english,origin,onRate,snapshot){
 let display,settingsKey
 function configure(settings){
   const key=JSON.stringify(settings||{})
   if(settingsKey===key)return
   settingsKey=key
   const pending=display=priceLabels(settings,english)
   if(pending.currency==='BYN')return
   function applyRate(rate){
     if(!rate||display!==pending)return
     display=priceLabels(settings,english,rate)
     for(const el of document.querySelectorAll('.estimate[data-byn]')){
       el.textContent=display.estimate(el.dataset.byn)
     }
     onRate()
   }
   // The store API may be slow or blocked on mobile, even on a first visit.
   referenceRate(origin,pending.currency).then(applyRate)
   if(snapshot)referenceRate(origin,pending.currency,snapshot).then(applyRate)
 }
 function product(value){
   if(display.currency==='BYN')return ''
   return `<small class="estimate" data-byn="${Number(value)}" title="Approximate ${display.currency} value at the National Bank of Belarus exchange rate">${display.estimate(value)}</small>`
 }
 function summary(f,compact=false){
   if(!f.min&&!f.max)return ''
   const pair=[f.min,f.max],exact=display.label(pair,false)
   if(compact)return display.converted?'≈ '+display.label(pair):exact
   if(!display.converted)return exact+' BYN'
   if(!f.min||!f.max)return exact+' BYN · '+display.estimate(f.min||f.max)
   return '≈ '+display.label(pair)+' · '+exact+' BYN'
 }
 function buttons(box,kind,selection){
   const {ranges,converted,currency,label}=display
   box.hidden=!ranges.length
   const strip=kind==='budget'
   const active=[+selection.min,+selection.max].join(',')
   if(box.dataset.bounds!==String(ranges)){
     box.dataset.bounds=String(ranges)
     box.innerHTML=(strip?'<span></span>':'')+ranges.map(pair=>`<button type="button" data-${kind}="${pair}"></button>`).join('')
   }
   if(strip){
     box.firstChild.textContent=converted?'≈ '+currency:english?'BYN':'Цена, BYN'
     box.classList.toggle('converted',converted)
   }else{
     const hint=box.previousElementSibling
     hint.hidden=!converted||!ranges.length
     hint.textContent=converted?'Approximate ranges in '+currency+'. Enter custom amounts in BYN.':''
   }
   box.querySelectorAll('button').forEach((el,i)=>{
     const pair=ranges[i],text=label(pair)
     if(el.textContent!==text)el.textContent=text
     el.setAttribute('aria-pressed',String(String(pair)===active))
     if(converted)el.title='Approximate · '+label(pair,false)+' BYN'
     else el.removeAttribute('title')
   })
 }
 return {configure,product,summary,buttons}
}
