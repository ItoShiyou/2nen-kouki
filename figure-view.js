'use strict';
(() => {
  // Native accessible modal. Keep learning navigation and saved state untouched.
  let dialog, title, viewport, content, caption, fitBtn, zoomBtn, minus, plus, level, step=0, origin;
  const scales=[1,1.5,2,3];
  const node=(tag,className,text)=>{
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  function button(text,fn,klass='') {
    const b=node('button',klass,text); b.type='button';b.addEventListener('click',fn);return b;
  }
  function zoom(n,reset=false) {
    const old=scales[step], next=Math.max(0,Math.min(scales.length-1,n));
    const x=(viewport.scrollLeft+viewport.clientWidth/2)/old;
    const y=(viewport.scrollTop+viewport.clientHeight/2)/old;
    step=next;
    content.style.width=(100*scales[step])+'%';
    level.textContent=Math.round(scales[step]*100)+'%';
    minus.disabled=step===0;plus.disabled=step===scales.length-1;
    fitBtn.setAttribute('aria-pressed',String(step===0));
    zoomBtn.setAttribute('aria-pressed',String(step===2));
    if(reset){viewport.scrollLeft=0;viewport.scrollTop=0;}
    else {viewport.scrollLeft=x*scales[step]-viewport.clientWidth/2;viewport.scrollTop=y*scales[step]-viewport.clientHeight/2;}
  }
  function init() {
    if(dialog)return;
    dialog=node('dialog','study-figure-dialog');dialog.id='study-figure-dialog';dialog.setAttribute('aria-labelledby','study-figure-heading');
    const bar=node('header','study-figure-bar');title=node('h2','','図を拡大');title.id='study-figure-heading';
    const close=button('閉じる',()=>dialog.close(),'study-figure-close');bar.append(title,close);
    const controls=node('div','study-figure-controls');
    fitBtn=button('全体',()=>zoom(0,true));zoomBtn=button('拡大',()=>zoom(2,true));
    minus=button('−',()=>zoom(step-1));minus.setAttribute('aria-label','縮小');
    plus=button('＋',()=>zoom(step+1));plus.setAttribute('aria-label','拡大率を上げる');
    level=node('span','study-figure-level','100%');level.setAttribute('aria-live','polite');
    controls.append(fitBtn,zoomBtn,minus,level,plus);
    const help=node('p','study-figure-help','拡大した図は上下左右にスクロールできます。');
    viewport=node('div','study-figure-scroll');viewport.tabIndex=0;viewport.setAttribute('aria-label','図の表示領域');
    content=node('div','study-figure-content');viewport.append(content);caption=node('p','study-figure-caption');
    dialog.append(bar,controls,help,viewport,caption);
    // In fullscreen, descendants must remain inside the fullscreen element.
    (document.fullscreenElement||document.body).append(dialog);
    dialog.addEventListener('close',()=>{origin?.focus({preventScroll:true});content.replaceChildren();});
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  }
  window.enhanceStudyFigure=(figure,options={})=>{
    const image=figure.querySelector('img, svg');
    if(!image || typeof HTMLDialogElement==='undefined' || !('showModal' in HTMLDialogElement.prototype))return figure;
    const open=button('図を拡大',()=>{
      init();
      origin=open;
      if(dialog.parentElement!==(document.fullscreenElement||document.body)) (document.fullscreenElement||document.body).append(dialog);
      const cloned=image.cloneNode(true);
      cloned.removeAttribute('loading');
      cloned.removeAttribute('width');cloned.removeAttribute('height');
      if(cloned.tagName.toLowerCase()==='svg')cloned.removeAttribute('aria-hidden');
      content.replaceChildren(cloned);
      title.textContent=options.title||image.getAttribute('alt')||'図を拡大';
      caption.textContent=figure.querySelector('figcaption')?.textContent||image.getAttribute('alt')||'';
      dialog.showModal();
      // Start with readable enlargement on small screens; "全体" is one tap away.
      zoom(viewport.clientWidth<570?2:0,true);
    },'study-figure-expand');
    open.setAttribute('aria-haspopup','dialog');
    figure.append(open);
    // Text alternative stays alongside the image, not hidden in the modal.
    if(options.showAlt && image.tagName==='IMG' && image.alt && !(figure.querySelector('figcaption')?.textContent||'').includes(image.alt)) {
      const details=node('details','study-figure-alt');
      details.append(node('summary','','図の読み方'),node('p','',image.alt));figure.append(details);
    }
    return figure;
  };
})();
