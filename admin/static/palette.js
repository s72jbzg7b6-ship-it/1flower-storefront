'use strict';
// Each accent generates matching backgrounds, borders and dark theme colors.
function projectPalette(input){
 const colors={'Хвоя':'#28594b','Океан':'#155b92','Ирис':'#5945a4','Слива':'#823d78','Гранат':'#992046','Терракота':'#a03c21','Мёд':'#835711','Олива':'#526423','Лагуна':'#00686c','Графит':'#424e61'};
 const group=document.createElement('div')
 group.setAttribute('role','group')
 group.setAttribute('aria-label','Цветовая схема')
 group.className='palette'
 input.closest('label').before(group)
 const sync=()=>{
   for(const b of group.children)b.setAttribute('aria-pressed',String(b.value===input.value))
 }
 for(const [name,color] of Object.entries(colors)){
   const b=document.createElement('button')
   b.type='button';b.value=color;b.textContent=name
   b.style.setProperty('--tone',color)
   b.onclick=()=>{
     input.value=color
     for(const event of ['input','change'])input.dispatchEvent(new Event(event,{bubbles:true}))
   }
   group.append(b)
 }
 input.addEventListener('input',sync)
 input.form.addEventListener('reset',()=>queueMicrotask(sync))
 sync()
}
