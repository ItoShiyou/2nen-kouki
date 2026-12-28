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
    head.append(element('div','slide-unit',all.get(subject).title+'  /  '+(window.Med2ExamScope?.title(slide.unit)??slide.unit)),element('h2','slide-title',slide.title),element('p','slide-takeaway',slide.takeaway));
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
    route.append(element('h2','',(window.Med2ExamScope?.title(slide.unit)??slide.unit)+'｜学習の進め方'),
      element('p','', '① スライド '+position+' / '+unitSlides.length+'枚。図を見ずに要点を説明できるか、下の理解チェックで確かめよう。'));
    const options=element('div','lecture-route-options');
    const exam=subject==='a'||subject==='d'?'past':subject==='c'&&["心筋・心周期","循環調節・毛細血管","呼吸","血液・止血","腎・体液・酸塩基","消化・吸収","内分泌","生殖","体温調節"].includes(slide.unit)?'examformat':'practice';
    for(const [group,label] of [['lessons','② 要点カード'],['quiz','③ 基礎4択'],[exam,exam==='examformat'?'④ 本試形式（新作）':exam==='practice'?'④ 独自演習':subject==='a'?'④ 講義問題集':'④ 近年復元問題（候補）']]) {
      const a=element('a','lecture-route-link',label);
      a.href='./'+subject+'/?'+new URLSearchParams({group,unit:slide.unit});
      options.append(a);
    }
    route.append(options,element('p','', 'この単元のスライドとカードを確認したら、資料なしで基礎4択を8割程度解けることを目安に④へ。全科目のスライドを終える必要はありません。'),
      element('p','lecture-route-note',window.Med2ExamScope?.note[subject]??'直近5年度の原題は確認中。'));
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
      const op=element('option','',`${i+1}. ${(window.Med2ExamScope?.title(slide.unit)??slide.unit)}｜${slide.title}`);op.value=String(i);return op;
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
