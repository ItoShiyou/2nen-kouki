(function(){
  'use strict';
  const ENDPOINT='https://med2-study-visit-counter.nimble-gem-7195.chatgpt.site/api/visit';
  const OPT='med2-analytics-optout-v1',DAY='med2-analytics-day-v1',SEEN='med2-analytics-seen-v1';
  function device(nav){
    const u=nav.userAgent||'',p=nav.platform||'';
    if(/iPad/i.test(u)||(/Macintosh|MacIntel/i.test(u+' '+p)&&Number(nav.maxTouchPoints)>1))return 'iPad';
    if(/iPhone|iPod/i.test(u))return 'iPhone';
    if(/Android/i.test(u))return 'Android';
    if(/Windows NT|Macintosh|X11|Linux|CrOS/i.test(u))return 'PC';
    return 'Other';
  }
  function day(now=Date.now()){return new Date(now+9*3600*1000).toISOString().slice(0,10)}
  function get(k){try{return localStorage.getItem(k)}catch{return null}}
  function put(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}
  function privacyStop(){return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1'}
  function enabled(){return !privacyStop()&&get(OPT)!=='1'}
  async function visit(){
    if(!enabled()||navigator.webdriver===true||document.visibilityState==='hidden')return;
    const d=day(),storageOK=put('med2-analytics-storage-test-v1','1');
    let today=storageOK&&get(DAY)!==d,first=today&&get(SEEN)!=='1';
    // Only an enumerated device class and two boolean counters are sent.
    try{
      const response=await fetch(ENDPOINT,{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({device:device(navigator),today,first}),keepalive:true});
      if(response.ok&&today){put(DAY,d);put(SEEN,'1')}
    }catch{/* analytics must never interrupt study */}
  }
  function record(){
    if(navigator.locks?.request) navigator.locks.request('med2-analytics-visit-v1',visit).catch(()=>{});
    else void visit();
  }
  function setup(){
    const b=document.querySelector('[data-analytics-toggle]');
    if(b){
      function sync(){b.textContent=enabled()?'集計を停止':'集計を再開';b.setAttribute('aria-pressed',String(!enabled()));if(privacyStop()){b.disabled=true;b.textContent='集計停止中（端末設定）'}}
      sync();b.addEventListener('click',()=>{if(privacyStop())return;put(OPT,enabled()?'1':'0');sync()});
    }
    if(document.visibilityState==='hidden')document.addEventListener('visibilitychange',function onVisible(){if(document.visibilityState!=='hidden'){document.removeEventListener('visibilitychange',onVisible);record()}});
    else record();
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={device,day};return;}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
