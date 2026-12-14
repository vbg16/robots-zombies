/* Presentation only. IDs, saves, keyboard bindings and gameplay data stay canonical. */
(()=>{
 'use strict';
 const key='screwvivors.language', phrases=new Map(),cache=new Map(),original=new WeakMap();
 let language='pt-BR',pattern;
 try{if(localStorage.getItem(key)==='en')language='en';}catch{}
 function add(entries){
  for(const [source,target] of Object.entries(entries)){
   if(source.trim())phrases.set(source.trim().toLowerCase(),target.trim());
  }
  pattern=null;cache.clear();
 }
 function replacement(value){
  const result=phrases.get(value.toLowerCase());
  if(result===undefined)return value;
  if(value===value.toUpperCase())return result.toUpperCase();
  if(value===value.toLowerCase()&&/^[A-Z][a-z]+$/.test(result))return result.toLowerCase();
  return result;
 }
 function translate(input){
  if(language!=='en'||typeof input!=='string'||!/[a-zÀ-ÿ]/i.test(input))return input;
  if(cache.has(input))return cache.get(input);
  if(!pattern){
   const keys=[...phrases.keys()].sort((a,b)=>b.length-a.length)
    .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
   pattern=new RegExp('(?<![a-zÀ-ÿ])(?:'+keys.join('|')+')(?![a-zÀ-ÿ])','gi');
  }
  const trimmed=input.trim();
  const result=phrases.has(trimmed.toLowerCase())?input.replace(trimmed,()=>replacement(trimmed)):input.replace(pattern,replacement);
  if(cache.size>=4096)cache.clear();
  cache.set(input,result);
  return result;
 }
 const attrs=['title','alt','aria-label','placeholder','aria-description','aria-valuetext'];
 function update(node,attr){
  const current=attr?node.getAttribute(attr):node.data;
  if(!current)return;
  let saved=original.get(node);
  const prior=saved?.get(attr);
  const source=prior?.result===current?prior.source:current;
  const result=translate(source);
  if(current===result)return;
  if(!saved){saved=new Map();original.set(node,saved);}
  saved.set(attr,{source,result});
  if(attr)node.setAttribute(attr,result);else node.data=result;
 }
 function visit(node){
  if(node.nodeType===3){
   if(!node.parentElement?.closest('script,style,textarea,[translate=no]'))update(node);
  }else if(node.nodeType===1&&!node.matches('script,style,textarea,[translate=no]')){
   for(const attr of attrs)if(node.hasAttribute(attr))update(node,attr);
   for(const child of node.childNodes)visit(child);
  }
 }
 const observer=new MutationObserver(records=>{
  for(const change of records){
   if(!change.target.isConnected)continue;
   if(change.type==='attributes')update(change.target,change.attributeName);
   else if(change.type==='characterData')visit(change.target);
   else for(const node of change.addedNodes)if(node.isConnected)visit(node);
  }
 });
 function apply(){
  observer.disconnect();
  document.documentElement.lang=language;
  for(const box of document.querySelectorAll('[data-language]'))box.value=language;
  visit(document.documentElement);
  if(language==='en')observer.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:attrs,characterData:true,childList:true});
 }
 function select(value){
  language=value==='en'?'en':'pt-BR';
  try{localStorage.setItem(key,language);}catch{}
  apply();
 }
 document.addEventListener('change',e=>{if(e.target.matches('[data-language]'))select(e.target.value);});
 window.addEventListener('storage',e=>{if(e.key===key){language=e.newValue==='en'?'en':'pt-BR';apply();}});
 window.ScrewEnglish={add,translate,apply,get language(){return language;}};
})();
