(function(root){
'use strict';
function validate(state){
 if(!state||!Array.isArray(state.factors)||!state.factors.length||new Set(state.factors.map(f=>f.id)).size!==state.factors.length)throw new Error('Definisci almeno un fattore con identificatori distinti.');
 const names=new Set();
 for(const f of state.factors){
  if(typeof f.id!=='string'||!f.id||!Number.isSafeInteger(f.nextGroup)||f.nextGroup<1)throw new Error('Definizione del fattore non valida.');
  if(typeof f.name!=='string'||!f.name.trim()||names.has(f.name.trim().toLowerCase()))throw new Error('I fattori devono avere nomi distinti.');
  names.add(f.name.trim().toLowerCase());
  if(!Array.isArray(f.groups)||f.groups.length<2||new Set(f.groups.map(g=>g.id)).size!==f.groups.length||new Set(f.groups.map(g=>g.name.trim().toLowerCase())).size!==f.groups.length||f.groups.some(g=>!g.id||!g.name.trim()))throw new Error('Ogni fattore richiede almeno due livelli distinti.');
  if(!Array.isArray(f.assignments)||f.assignments.some(p=>!Array.isArray(p)||typeof p[0]!=='string'||!f.groups.some(g=>g.id===p[1])))throw new Error('Assegnazione di un fattore non valida.');
 }
 if(!state.factors.some(f=>f.id===state.active)||!Array.isArray(state.selected)||state.selected.some(id=>!state.factors.some(f=>f.id===id)))throw new Error('Selezione dei fattori non valida.');
 return state;
}
function compose(subjects,definitions){
 const factors=definitions.map(f=>({...f,assignments:new Map(f.assignments)})),groups=[],cells=new Map();
 const rows=subjects.map(s=>{
  const levels=factors.map(f=>f.groups.findIndex(g=>g.id===(f.assignments.get(s.id)||f.groups[0].id)));
  const key=levels.join(':');if(!cells.has(key)){cells.set(key,groups.length);groups.push({id:key,name:levels.map((l,i)=>(factors.length>1?factors[i].name+': ':'')+factors[i].groups[l].name).join(' · ')});}
  return {...s,factorLevels:levels,groupIndex:cells.get(key)};
 });
 groups.sort((a,b)=>{const x=a.id.split(':').map(Number),y=b.id.split(':').map(Number);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;});
 const ordered=new Map(groups.map((g,i)=>[g.id,i]));for(const row of rows)row.groupIndex=ordered.get(row.factorLevels.join(':'));
 for(let j=0;j<factors.length;j++)if(new Set(rows.map(s=>s.factorLevels[j])).size<2)throw new Error('Il fattore '+factors[j].name+' ha meno di due livelli nel campione utilizzabile.');
 return {subjects:rows,groups,factors:definitions.map(f=>({id:f.id,name:f.name,levels:f.groups.map(g=>g.name)}))};
}
const api={validate,compose};if(typeof module==='object'&&module.exports)module.exports=api;else root.MetricsFactorial=api;
})(globalThis);
