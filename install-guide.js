/* Visual, interactive installation walkthrough. The illustrated controls do not alter browser settings. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('demo-stage'), picker = $('device-select');
  if (!stage || !picker) return;
  const S = (title,desc,scene,action,items=[],extra={}) => ({title,desc,scene,action,items,...extra});
  const share = (desc,loc) => S('共有を開く',desc,'browser','共有 ⤴',[],{loc});
  const menu = (title,desc,action,items) => S(title,desc,'menu',action,items);
  const confirm = (title,desc,action,toggle=false) => S(title,desc,'confirm',action,[],{toggle});
  const finish = (desktop=false) => S(desktop?'アイコンから開く':'ホーム画面から開く','追加された「2年後期」を開きます。','home','2年後期');
  const appleIphone='https://support.apple.com/ja-jp/guide/iphone/iphea86e5236/ios';
  const appleIpad='https://support.apple.com/ja-jp/guide/ipad/ipad8f1f7a29/ipados';
  const appleMac='https://support.apple.com/ja-jp/104996';
  const chromeIOS='https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DiOS&hl=ja';
  const chromeAndroid='https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=ja';
  const chromeDesktop='https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DDesktop&hl=ja';
  const edgeDesktop='https://support.microsoft.com/en-us/edge/install-manage-or-uninstall-apps-in-microsoft-edge';
  const firefoxAndroid='https://support.mozilla.org/en-US/kb/use-web-apps-firefox-android';
  const firefoxDesktop='https://support.mozilla.org/en-US/kb/web-apps-firefox-windows';
  const iosSteps=(location,desc)=>[
    share(desc,location),
    menu('ホーム画面に追加','共有メニューを下へ。','ホーム画面に追加',['コピー','ブックマークに追加','ホーム画面に追加','印刷']),
    confirm('追加する','表示される場合は「ウェブアプリとして開く」をオン。','追加',true),finish()
  ];
  const androidSteps=[
    S('メニューを開く','右上の︙を押します。','browser','︙',[],{loc:'top'}),
    menu('ホーム画面に追加','表示される追加項目を選びます。','ホーム画面に追加',['新しいタブ','共有','ホーム画面に追加','設定']),
    confirm('インストール','「インストール」または「追加」を選択。','インストール'),finish()
  ];
  const guides={
    iphone:{label:'iPhone · Safari',kind:'phone',source:appleIphone,steps:iosSteps('bottom','共有ボタン（□↑）を押します。機種によりページメニュー内にあります。'),support:'表示されないときは、共有メニューの「アクションを編集」を確認。'},
    ipad:{label:'iPad · Safari',kind:'tablet',source:appleIpad,steps:iosSteps('top','通常は上部の共有ボタン（□↑）。'),support:'「表示を増やす」からホーム画面に追加を探します。'},
    'ios-chrome':{label:'iPhone / iPad · Chrome',kind:'phone',source:chromeIOS,steps:iosSteps('top','アドレスバー付近の共有ボタン（□↑）。'),support:'追加項目が見つからない場合は Safari で開き直してください。'},
    'ios-other':{label:'iPhone / iPad · その他',kind:'phone',source:appleIphone,steps:iosSteps('top','ブラウザの共有メニューを開きます。'),support:'対応していない場合やアプリ内ブラウザでは、Safariでこのサイトを開く方法が確実です。'},
    'android-chrome':{label:'Android · Chrome',kind:'phone',source:chromeAndroid,steps:androidSteps,support:'「ショートカットを作成」だけの場合は通常ブラウザで開きます。'},
    'android-firefox':{label:'Android · Firefox',kind:'phone',source:firefoxAndroid,steps:[S('メニューを開く','Firefoxの︙を押します。','browser','︙',[],{loc:'top'}),menu('インストール','Webアプリの項目を選択。','インストール',['共有','ブックマーク','インストール','設定']),confirm('ホーム画面に追加','ホームに追加します。','追加'),finish()],support:'項目がない場合は「ホーム画面に追加」のショートカット、またはChromeを利用。'},
    'android-other':{label:'Android · その他',kind:'phone',source:chromeAndroid,steps:androidSteps,support:'ブラウザに追加・インストール項目がなければChromeで開いてください。メニュー位置は異なります。'},
    'desktop-chrome':{label:'Windows / Mac · Chrome',kind:'desktop',source:chromeDesktop,steps:[S('メニューを開く','右上の︙をクリック。','browser','︙',[],{loc:'top'}),menu('保存と共有','「キャスト、保存、共有」へ。','キャスト、保存、共有',['新しいタブ','履歴','キャスト、保存、共有','設定']),menu('アプリとしてインストール','ページをアプリとして追加します。','ページをアプリとしてインストール',['ページを保存','ページをアプリとしてインストール','キャスト']),confirm('インストール','アプリの追加を確認。','インストール'),finish(true)],support:'URL欄にインストールアイコンが出る場合は、直接選んでも追加できます。'},
    'desktop-edge':{label:'Windows / Mac · Edge',kind:'desktop',source:edgeDesktop,steps:[S('設定メニューを開く','右上の…をクリック。','browser','…',[],{loc:'top'}),menu('アプリ','「その他のツール」内のアプリ項目を開きます。','アプリ',['その他のツール','アプリ','設定']),menu('サイトをアプリとしてインストール','表示される追加項目を選びます。','このサイトをアプリとしてインストール',['アプリの管理','このサイトをアプリとしてインストール']),confirm('インストール','追加を確認します。','インストール'),finish(true)],support:'URL欄にアプリ追加アイコンがあれば、そこからも追加できます。'},
    'mac-safari':{label:'Mac · Safari',kind:'desktop',source:appleMac,steps:[share('ツールバーの共有ボタンを押します。','top'),menu('Dockに追加','共有、またはファイルメニューから選択。','Dockに追加',['リンクをコピー','ブックマークを追加','Dockに追加']),confirm('追加する','アプリ名とアイコンを確認。','追加'),finish(true)],support:'macOS Sonoma 14以降。古いMacではブックマーク、またはChromeを利用。'},
    'desktop-firefox':{label:'Windows · Firefox',kind:'desktop',source:firefoxDesktop,steps:[S('Webアプリのアイコン','URL欄のWebアプリ追加アイコンを選択。','browser','アプリ追加',[],{loc:'top'}),confirm('アプリを追加','Firefoxの画面に従って追加。','追加'),finish(true)],support:'対応するWindows版Firefoxが必要です。アイコンがなければChromeまたはEdgeを利用。'},
    other:{label:'その他・アプリ内ブラウザ',kind:'phone',source:appleIphone,steps:[S('標準ブラウザで開く','共有・メニューからSafariまたはChromeで開きます。','browser','共有 ⤴',[],{loc:'top'}),menu('ブラウザで開く','外部ブラウザで開く項目を選択。','ブラウザで開く',['リンクをコピー','ブラウザで開く','共有']),S('ブラウザを選ぶ','ここで端末とブラウザを選び直します。','home','端末を選択')],support:'LINEやSNSの内蔵ブラウザで追加ができない場合はURLをコピーして外部ブラウザへ。'}
  };
  function detect(ua=navigator.userAgent,platform=navigator.platform,touch=navigator.maxTouchPoints) {
    const ios=/iPhone|iPad|iPod/i.test(ua)||(/Mac/i.test(platform)&&touch>1);
    const android=/Android/i.test(ua);
    const webview=/Line\/|Instagram|FBAN|FBAV|MicroMessenger|; wv\)/i.test(ua);
    if(webview)return 'other';
    if(ios){if(/CriOS/i.test(ua))return'ios-chrome';if(/FxiOS|EdgiOS|OPiOS|GSA/i.test(ua))return'ios-other';if(/iPad/i.test(ua)||(/Mac/i.test(platform)&&touch>1))return'ipad';return /Safari/i.test(ua)?'iphone':'ios-other';}
    if(android){if(/Firefox/i.test(ua))return'android-firefox';if(/Chrome/i.test(ua)&&!/EdgA|OPR|SamsungBrowser/i.test(ua))return'android-chrome';return'android-other';}
    if(/Edg\//i.test(ua))return'desktop-edge';
    if(/Chrome|Chromium/i.test(ua))return'desktop-chrome';
    if(/Mac/i.test(platform)&&/Safari/i.test(ua))return'mac-safari';
    if(/Windows/i.test(ua)&&/Firefox/i.test(ua))return'desktop-firefox';
    return'other';
  }
  let guide=guides[detect()]||guides.iphone,index=0,timer=0;
  picker.value=Object.keys(guides).find(k=>guides[k]===guide);
  function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
  function hit(label,cls='demo-hit'){let b=el('button',cls,label);b.type='button';b.dataset.demoTarget='';b.setAttribute('aria-label',label+'：デモの次の手順');b.onclick=()=>advance();return b}
  function stub(){let box=el('div','demo-browser-content'),hero=el('div','demo-stub-hero','2年後期'),row=el('div','demo-stub-row');for(let i=0;i<4;i++)row.append(el('span'));box.append(hero,row);return box}
  function icon(){const img=el('img');img.src='./icons/icon-192.png';img.alt='';return img}
  function browser(screen,step){const address=el('div','demo-address');address.append(el('span',null,'itoshiyou.github.io'));if(step.scene==='browser'&&step.loc==='top')address.append(hit(step.action));else address.append(el('span',null,'⋯'));screen.append(address,stub());if(guide.kind!=='desktop'){const toolbar=el('div','demo-toolbar');toolbar.append(el('span',null,'‹'),el('span',null,'›'));if(step.scene==='browser'&&step.loc==='bottom')toolbar.append(hit(step.action));else toolbar.append(el('span','demo-share','□↑'));toolbar.append(el('span',null,'▣'));screen.append(toolbar)}}
  function drawArrow(){let target=stage.querySelector('[data-demo-target]'),frame=stage.querySelector('.demo-screen');if(!target||!frame)return;let prior=frame.querySelector('.demo-arrow');prior?.remove();const t=target.getBoundingClientRect(),f=frame.getBoundingClientRect();if(!f.width||!f.height)return;
    const w=f.width,h=f.height,cx=t.left-f.left+t.width/2,cy=t.top-f.top+t.height/2;
    let sy=cy<h*.48?Math.min(h-12,cy+80):Math.max(12,cy-80);
    let sx=cx>w*.58?Math.max(12,cx-50):cx<w*.42?Math.min(w-12,cx+50):cx;
    // The arrow ends just outside the control so it never hides the label.
    let dx=cx-sx,dy=cy-sy,mag=Math.hypot(dx,dy)||1;let ex=cx-dx/mag*(Math.min(t.height,t.width)/2+6),ey=cy-dy/mag*(Math.min(t.height,t.width)/2+6);
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('class','demo-arrow');svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(ns,'path');path.setAttribute('d','M '+sx+' '+sy+' L '+ex+' '+ey);path.setAttribute('fill','none');path.setAttribute('stroke-linecap','round');
    const white=path.cloneNode();white.setAttribute('stroke','#fff');white.setAttribute('stroke-width','13');path.setAttribute('stroke','#dc2350');path.setAttribute('stroke-width','8');
    let ux=dx/mag,uy=dy/mag,px=-uy,py=ux;
    const head=document.createElementNS(ns,'path');head.setAttribute('d','M '+ex+' '+ey+' L '+(ex-ux*17+px*11)+' '+(ey-uy*17+py*11)+' L '+(ex-ux*17-px*11)+' '+(ey-uy*17-py*11)+' Z');head.setAttribute('fill','#dc2350');head.setAttribute('stroke','#fff');head.setAttribute('stroke-width','2');
    svg.append(white,path,head);frame.append(svg);
  }
  function renderScene(step){
    stage.replaceChildren();
    let device=el('div','demo-device '+guide.kind),screen=el('div','demo-screen');
    if(step.scene==='home'){let home=el('div','demo-home');let app=hit('', 'demo-app-icon');app.append(icon());app.setAttribute('aria-label','2年後期を開くデモ');home.append(app,el('div','demo-app-icon-label',step.action));screen.append(home)}
    else{
      browser(screen,step);
      if(step.scene==='menu'){const sheet=el('div','demo-sheet'+(guide.kind==='desktop'?' desktop-menu':''));sheet.append(el('strong',null,guide.kind==='desktop'?'メニュー':'共有・メニュー'));for(const item of step.items){if(item===step.action){const btn=hit(item+'  ＋','demo-menu-row demo-hit');sheet.append(btn)}else sheet.append(el('div','demo-menu-row',item))}screen.append(sheet)}
      else if(step.scene==='confirm'){const confirm=el('div','demo-confirm'),header=el('div','demo-confirm-header');header.append(icon(),el('span',null,'2年後期'));confirm.append(header);if(step.toggle){const toggle=el('div','demo-switch');toggle.append(el('span',null,'ウェブアプリとして開く'),el('span','demo-switch-mark','オン'));confirm.append(toggle)}confirm.append(hit(step.action));screen.append(confirm)}
    }
    device.append(screen);stage.append(device);requestAnimationFrame(drawArrow);
  }
  function render(){
    const steps=guide.steps,step=steps[index];
    $('demo-device').textContent=guide.label;$('demo-title').textContent=step.title;$('demo-description').textContent=step.desc;
    $('demo-count').textContent=(index+1)+' / '+steps.length;
    const progress=$('demo-progress');progress.replaceChildren(...steps.map((_,i)=>el('span',i<=index?'done':'')));
    const list=$('demo-steps');list.replaceChildren(...steps.map((x,i)=>{const li=el('li'),b=el('button');b.type='button';if(i===index)b.setAttribute('aria-current','step');b.append(el('span','demo-step-n',String(i+1)),el('span',null,x.title));b.onclick=()=>{stop();index=i;render()};li.append(b);return li}));
    $('demo-prev').disabled=index===0;$('demo-next').textContent=index===steps.length-1?'はじめから ↻':'次へ →';
    $('demo-support').textContent=guide.support;$('demo-source').href=guide.source;$('demo-source').hidden=false;
    renderScene(step);
  }
  function advance(){if(index>=guide.steps.length-1){stop();index=0;}else index++;render()}
  function stop(){if(timer){clearInterval(timer);timer=0}$('demo-play').setAttribute('aria-pressed','false');$('demo-play').textContent='デモを再生'}
  function play(){if(timer){stop();return}if(index===guide.steps.length-1)index=0;render();$('demo-play').setAttribute('aria-pressed','true');$('demo-play').textContent='停止';timer=setInterval(()=>{if(index>=guide.steps.length-1){stop();return}index++;render()},2000)}
  picker.addEventListener('change',()=>{stop();guide=guides[picker.value]||guides.other;index=0;render()});
  $('demo-prev').onclick=()=>{stop();if(index>0){index--;render()}};$('demo-next').onclick=()=>{stop();advance()};$('demo-play').onclick=play;
  window.addEventListener('resize',()=>requestAnimationFrame(drawArrow),{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  render();
})();
