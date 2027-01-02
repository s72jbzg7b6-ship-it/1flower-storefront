'use strict'
// Keep legalMarkup's formatting, but never attach nodes or arbitrary attributes
// received from the API to the page. The preview does not load payment artwork.
function legalContent(html,preview=false){
 if(typeof html!=='string')throw Error('Не удалось прочитать документ.')
 const template=document.createElement('template')
 template.innerHTML=html
 const allowed=new Set(['h1','h2','p','small','strong','br','section','div','a','img'])
 function safeLink(href){
   if(/^(?:#[-a-z0-9]+|\.\/(?:offer|privacy)\.html(?:#[-a-z0-9]+)?|tel:\+?\d+|mailto:[^\s?&#@]+@[^\s?&#@]+)$/.test(href))return href
   try{
     const url=new URL(href)
     if(url.protocol==='https:'&&!url.username&&!url.password)return url.href
   }catch{}
 }
 function copy(from,to){
   for(const node of from.childNodes){
     if(node.nodeType===Node.TEXT_NODE){to.append(node.data);continue}
     const tag=node.localName
     if(!allowed.has(tag)||node.namespaceURI!=='http://www.w3.org/1999/xhtml')continue
     const el=document.createElement(tag)
     if(tag==='a'){
       const href=safeLink(node.getAttribute('href')||'')
       if(href){el.setAttribute('href',href);el.rel='noopener noreferrer'}
     }
     if(tag==='img'){
       if(preview||node.getAttribute('src')!=='assets/payments.png')continue
       el.src='assets/payments.png';el.alt=node.alt;el.className='pay-logos'
     }
     if(tag==='div'&&node.hasAttribute('data-stats-position'))el.dataset.statsPosition=''
     if(tag==='h2'&&/^[a-z0-9-]+$/.test(node.id))el.id=node.id
     if(tag==='section'&&node.className==='org-details')el.className='org-details'
     if(tag==='p'&&node.className==='notice')el.className='notice'
     copy(node,el)
     to.append(el)
   }
 }
 const fragment=document.createDocumentFragment()
 copy(template.content,fragment)
 return fragment
}
