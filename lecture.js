'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const decks = JSON.parse(byId('lecture-data').textContent);
  const all = new Map(decks.map(deck => [deck.subject, deck]));
  if (!all.size) { byId('slide-stage').textContent = '教材準備中。'; return; }
  let params = new URLSearchParams(location.search);
  let subject = all.has(params.get('subject')) ? params.get('subject') : (all.has('c') ? 'c' : decks[0].subject);
  let index = Math.max(0, Math.min((Number.parseInt(params.get('slide'),10)||1)-1, all.get(subject).slides.length-1));
  if (!params.has('slide') && params.has('unit')) {
    const first = all.get(subject).slides.findIndex(slide => slide.unit === params.get('unit'));
    if (first >= 0) index = first;
  }
  const frame=byId('lecture-frame'), stage=byId('slide-stage'), jump=byId('lecture-jump');
  const safe = value => {
    try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
  };
  const element = (tag, klass, text) => {
    const el = document.createElement(tag); if(klass) el.className=klass; if(text!==undefined) el.textContent=text; return el;
  };
  function link(label, url) {
    const el=element('a','',label), href=safe(url);
    if(href) { el.href=href; el.rel='noreferrer noopener'; el.target='_blank'; }
    return el;
  }
  function makeSlide(slide, printed=false) {
    const article=element(printed?'article':'div',printed?'lecture-print-slide':'slide-presentation');
    const head=element('div','slide-head');
    head.append(element('div','slide-unit',all.get(subject).title+'  /  '+slide.unit),element('h2','slide-title',slide.title),element('p','slide-takeaway',slide.takeaway));
    const layout=element('div','slide-layout'), figure=element('figure','slide-visual'), img=element('img');
    img.src=slide.image; img.alt=slide.imageAlt; img.decoding='async';
    if(!printed) img.loading='eager';
    const caption=element('figcaption','slide-caption',slide.caption);
    figure.append(img,caption);
    if(!printed) window.enhanceStudyFigure?.(figure,{title:slide.title,showAlt:true});
    const points=element('ol','slide-points');
    slide.points.forEach((point,i)=>{
      const li=element('li'); li.append(element('span','slide-number',String(i+1)),element('span','',point));points.append(li);
    });
    layout.append(figure,points);
    const source=element('footer','slide-source');
    if(slide.source) {
      if(slide.source.credit) source.append(element('span','',slide.source.credit));
      if(slide.source.url) source.append(link('原典・出典',slide.source.url));
      if(slide.source.license) source.append(slide.source.licenseUrl?link(slide.source.license,slide.source.licenseUrl):element('span','',slide.source.license));
      if(slide.source.licenseUrl&&!slide.source.license)source.append(link('ライセンス',slide.source.licenseUrl));
    } else source.append(element('span','','学習用の独自模式図（縮尺・形状は概念的）'));
    if(printed) {
      const qa=element('div','slide-check-print');
      qa.append(element('strong','','理解チェック：'+slide.check.q),element('p','','答え：'+slide.check.a));
      article.append(head,layout,source,qa);
    } else article.append(head,layout,source);
    return article;
  }
  function updateURL() {
    const url=new URL(location.href); url.searchParams.set('subject',subject);url.searchParams.set('slide',String(index+1));url.searchParams.delete('unit');
    try{ history.replaceState(null,'',url); }catch{}
  }
  function unitRoute(deck, slide) {
    const unitSlides = deck.slides.map((s,i)=>({s,i})).filter(({s})=>s.unit===slide.unit);
    const position = unitSlides.findIndex(({i})=>i===index)+1;
    const route=element('section','lecture-route');
    route.append(element('h2','',slide.unit+'｜学習の進め方'),
      element('p','', '① スライド '+position+' / '+unitSlides.length+'枚。図を見ずに要点を説明できるか、下の理解チェックで確かめよう。'));
    const options=element('div','lecture-route-options');
    const retestPastUnits = {"e":["内分泌","呼吸器","標本観察の基礎","消化管","生殖器","皮膚と感覚器","肝・胆・膵","腎・尿路","血管・リンパ"],"f":["本試重点｜タンパク質の構造と品質管理","本試重点｜分泌・オルガネラ・輸送","本試重点｜受容体・細胞応答","本試重点｜細胞骨格・筋収縮","本試重点｜膜・輸送","過去問論点補助｜核酸・DNA複製","過去問論点補助｜遺伝子発現・DNA修復"],"g":["リンパ・自律神経","上肢","下肢","神経解剖","胸部","腹部","頭頸部","骨盤・会陰"],"h":["TCA回路・酸化的リン酸化","アミノ酸・窒素代謝","分子と酵素","核酸代謝・遺伝情報","糖代謝","脂質代謝","臓器間代謝・臨床との接続","補酵素・酸化還元"]};
    const exam=subject==='c'||(/^[e-h]$/.test(subject)&&!retestPastUnits[subject]?.includes(slide.unit))?'practice':'past';
    for(const [group,label] of [['lessons','② 要点カード'],['quiz','③ 基礎4択'],[exam,exam==='practice'?'④ 予想問題':subject==='b'?'④ 予告・予想・記述':subject==='a'?'④ 過去問付き問題集':subject==='d'?'④ 年度別復元問題':'④ 過去問論点の類題']]) {
      const a=element('a','lecture-route-link',label);
      a.href='./'+subject+'/?'+new URLSearchParams({group,unit:slide.unit});
      options.append(a);
    }
    route.append(options,element('p','', 'この単元のスライドとカードを確認したら、資料なしで基礎4択を8割程度解けることを目安に④へ。全科目のスライドを終える必要はありません。'),
      element('p','lecture-route-note',subject==='c'?'掲載はオリジナル予想問題です。過去問は手元の資料で別途確認。':/^[e-h]$/.test(subject)?(exam==='past'?'本試と再試を同傾向と仮定した、過去問論点に基づく新作類題です。':'この単元は予想問題で基礎を固めます。'):subject==='b'?'予告・予想・記述問題です。年度別本試験の再現ではありません。':subject==='a'?'過去問付き問題集です。全問が過去の試験原題であるとは未確認です。':'年度別復元資料を使用。原本との完全一致は未検証の箇所があります。'));
    return route;
  }
  function show() {
    const deck=all.get(subject), slide=deck.slides[index]; if(!slide)return;
    document.body.dataset.accent=subject;
    const courseLabel=byId("lecture-course-label"); if(courseLabel)courseLabel.textContent="2年後期 / "+deck.title;
    stage.replaceChildren(makeSlide(slide));
    jump.value=String(index); byId('lecture-position').textContent=`${index+1} / ${deck.slides.length}`;
    const progress=byId('lecture-progress'); progress.max=deck.slides.length;progress.value=index+1;
    byId('lecture-prev').disabled=index===0;
    byId('lecture-next').disabled=index>=deck.slides.length-1;
    const more=byId('lecture-more'), check=element('details'), summary=element('summary','','理解チェック：'+slide.check.q);
    check.append(summary,element('p','','答え：'+slide.check.a));
    const notes=element('details');notes.append(element('summary','','もう少し詳しく'),element('p','',slide.notes||slide.takeaway));
    more.replaceChildren(check,notes,unitRoute(deck,slide));
    updateURL();
  }
  function controls() {
    const nav=byId('lecture-courses');
    nav.replaceChildren(...['c','a','b','d','e','f','g','h'].filter(c=>all.has(c)).map(code=>{
      const b=element('button','menu-item',all.get(code).title);b.type='button';b.dataset.accent=code;
      b.setAttribute('aria-pressed',code===subject?'true':'false');
      b.addEventListener('click',()=>{subject=code;index=0; controls();show();});
      return b;
    }));
    const deck=all.get(subject);
    const options=deck.slides.map((slide,i)=>{
      const op=element('option','',`${i+1}. ${slide.unit}｜${slide.title}`);op.value=String(i);return op;
    });
    jump.replaceChildren(...options);
    jump.value=String(index);
  }
  function move(delta) { const next=index+delta; if(next>=0&&next<all.get(subject).slides.length){index=next;show(); if(!document.fullscreenElement&&stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:"start",behavior:"instant"}); } }
  byId('lecture-prev').addEventListener('click',()=>move(-1));
  byId('lecture-next').addEventListener('click',()=>move(1));
  jump.addEventListener('change',()=>{index=Number(jump.value);show();});
  addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||/^(INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(e.target.tagName))return;
    if(e.key==='ArrowLeft'){e.preventDefault();move(-1);} else if(e.key==='ArrowRight'){e.preventDefault();move(1);}
  });
  const fullscreen=byId('lecture-fullscreen');
  if(typeof frame.requestFullscreen!=='function')fullscreen.hidden=true;
  else {
    fullscreen.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await frame.requestFullscreen();}catch{}});
    byId('lecture-exit').addEventListener('click',()=>document.exitFullscreen().catch(()=>{}));
    document.addEventListener('fullscreenchange',()=>{fullscreen.textContent=document.fullscreenElement?'全画面を終了':'全画面';byId('lecture-exit').hidden=!document.fullscreenElement;});
  }
  byId('lecture-print').addEventListener('click',async()=>{
    if(document.fullscreenElement) {try{await document.exitFullscreen();}catch{}}
    const target=byId('lecture-print-pages');target.replaceChildren(...all.get(subject).slides.map(s=>makeSlide(s,true)));
    await Promise.all([...target.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
    window.print();
  });
  controls();show();
})();
