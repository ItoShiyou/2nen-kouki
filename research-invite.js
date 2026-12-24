/* Voluntary research link. Local timing only; no analytics, identity, or data transfer. */
(() => {
  'use strict';
  const KEY='med2-chemtex-invite-v1', DAY=86400000, INITIAL=120000, GAP=10*60*60*1000, CLICKED=30*DAY;
  const now=()=>Date.now();
  let state;
  function read(){
    try {
      const value=JSON.parse(localStorage.getItem(KEY)||'null');
      if(value && Number.isFinite(value.firstSeen) && value.firstSeen<=now()) return value;
      return {firstSeen:now(),shown:0,clicked:0};
    } catch { return null; }
  }
  function write(value){try{localStorage.setItem(KEY,JSON.stringify(value));return true}catch{return false}}
  state=read();
  if(!state||!write(state))return;
  const card=document.getElementById('research-invite');
  if(!card)return;
  const close=document.getElementById('research-invite-close'),link=document.getElementById('research-invite-link');
  let timer;
  function eligible(s){return s&&now()-s.firstSeen>=INITIAL&&(!s.shown||now()-s.shown>=GAP)&&(!s.clicked||now()-s.clicked>=CLICKED)}
  function reveal(){
    if(document.hidden){return;}
    state=read();if(!eligible(state))return;
    state.shown=now();
    if(write(state))card.hidden=false;
  }
  function schedule(){clearTimeout(timer);if(document.hidden)return;state=read();if(!state)return;if((state.shown&&now()-state.shown<GAP)||(state.clicked&&now()-state.clicked<CLICKED))return;timer=setTimeout(reveal,Math.max(8000,INITIAL-(now()-state.firstSeen)))}
  close?.addEventListener('click',()=>{card.hidden=true;clearTimeout(timer);state=read();if(state){state.shown=now();write(state)}});
  link?.addEventListener('click',()=>{state=read();if(state){state.clicked=now();state.shown=now();write(state)}card.hidden=true;clearTimeout(timer)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&card.hidden)schedule()});
  window.addEventListener('storage',e=>{if(e.key===KEY&&card.hidden)schedule()});
  schedule();
})();
