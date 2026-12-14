/* The editor uses the game's own URL so both views share the balance storage. */
(()=>{
 'use strict';
 window.ScrewEnglish?.apply();
 const script=document.createElement('script');
 /* editor-only:start */
 if(new URLSearchParams(window.location.search).get('painel')==='skills'){
  document.title='Screwvivors — configurar skills';
  document.querySelectorAll('link[rel="stylesheet"]').forEach(link=>link.remove());
  document.body.className='';
  const root=document.createElement('div');root.id='skills-panel-root';
  const loading=document.createElement('p');loading.textContent='Carregando painel de skills…';
  loading.style.cssText='font:16px system-ui;padding:24px;color:#dbe5ef';root.append(loading);
  const picker=document.querySelector('.language-picker');
  picker.style.cssText='display:block;color:white;padding:10px 3vw;background:#0b1119';
  picker.querySelector('select').style.cssText='background:#153347;color:white;border:1px solid #62cdfa;border-radius:4px;padding:7px;margin-left:8px';
  document.body.replaceChildren(picker,root);
  for(const name of ['alert','confirm']){
   const native=window[name].bind(window);
   window[name]=message=>native(window.ScrewEnglish.translate(message));
  }
  window.ScrewEnglish.apply();document.body.style.background='#0b1119';
  const css=document.createElement('link');css.rel='stylesheet';css.href='tools/skills-panel/panel.css';document.head.append(css);
  script.src='tools/skills-panel/panel.js';
  script.onerror=()=>{loading.textContent='Não foi possível carregar o painel. Extraia o ZIP inteiro e tente novamente.';};
  document.body.append(script);
  return;
 }
 /* editor-only:end */
 script.src='game.js';
 script.onload=()=>window.dispatchEvent(new Event('screwvivors-ready'));
 document.body.append(script);
})();
