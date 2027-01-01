// Same defaults for the live preview and for a new card saved through the API.
function productSEO(p,terms,project){
  const name=p.name.trim(),code=p.code.trim();
  const matches=terms.filter(t=>p.terms.includes(t.id)&&['category','flower','color'].includes(t.kind));
  const names=[...new Set([...matches.map(t=>t.name),...(p.ingredients||[]).map(r=>[r.kind,r.variety].filter(Boolean).join(' '))])];
  const alphabet='абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
  const latin=['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','h','ts','ch','sh','sch','','y','','e','yu','ya'];
  const slug=value=>value.toLowerCase().replace(/[а-яё]/g,c=>latin[alphabet.indexOf(c)]).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const base=slug(name),suffix=slug(code);
  const alias=[base,suffix&&base!==suffix&&!base.endsWith('-'+suffix)?suffix:''].filter(Boolean).join('-');
  const clip=(s,n)=>s.length>n?s.slice(0,n-1).trimEnd()+'…':s;
  const summary=p.summary?.trim().replace(/\s+/g,' ')||names.slice(0,4).join(', ');
  return {
    alias,title:name?project?.id?clip(name,55)+' | '+project.name:clip(name,47)+' в Минске | 1flower.by':'',h1:name,
    meta:name?project?.id?clip([name,summary,project.name].filter(Boolean).join(' · '),155):clip([name,summary].filter(Boolean).join(' · '),112)+'. Доставка по Минску или самовывоз.':'',
    alt:clip([name,...matches.filter(t=>t.kind==='flower').map(t=>t.name)].filter(Boolean).join(' · '),145),
    tags:clip([...new Set([name,code,...names].filter(Boolean))].join(', '),450)
  }
}
