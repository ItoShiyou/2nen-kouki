(() => {
  'use strict';
  const EXAMS = [
    {id:'c', name:'医科生理学', date:'2027-01-18T13:00:00+09:00'},
    {id:'a', name:'免疫学', date:'2027-01-20T09:00:00+09:00'},
    {id:'d', name:'寄生虫学', date:'2027-01-25T13:00:00+09:00'},
    {id:'b', name:'統合生理学', date:'2027-01-27T13:00:00+09:00'},
    {id:'histology', name:'組織学', date:'2027-02-01T10:30:00+09:00'},
    {id:'biochem', name:'機能生化学', date:'2027-02-05T08:40:00+09:00'},
    {id:'anatomy', name:'解剖学', date:'2027-02-09T13:00:00+09:00'},
    {id:'medical-biochem', name:'医科生化学', date:'2027-02-16T13:00:00+09:00'}
  ];
  const courseByExam = {histology:'e',biochem:'f',anatomy:'g','medical-biochem':'h'};
  const examByCourse = Object.fromEntries(Object.entries(courseByExam).map(([id,code])=>[code,id]));
  const codeFor = id => courseByExam[id] || id;
  const subject = examByCourse[document.body.dataset.subject] || document.body.dataset.subject;
  const ROOT = new URL('./', document.currentScript.src);
  const KEY = '2nen-kouki:planner:v1';
  const fmt = new Intl.DateTimeFormat('ja-JP', {timeZone:'Asia/Tokyo', month:'numeric', day:'numeric', weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const countFmt = new Intl.NumberFormat('ja-JP', {maximumFractionDigits:2});
  const el = (tag, text, cls) => {const n=document.createElement(tag); if(text!==undefined)n.textContent=text; if(cls)n.className=cls; return n;};
  const btn = (text, fn, cls) => {const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
  const link = (text, href, cls) => {const n=el('a',text,cls);n.href=href;return n;};
  const box = (tag, cls, ...children) => {const n=el(tag,undefined,cls);n.append(...children);return n;};
  const getExam = id => EXAMS.find(e=>e.id===id);
  const plannerUrl = id => new URL('planner.html'+(id?'?subject='+encodeURIComponent(id):''), ROOT).href;
  const courseUrl = id => new URL(codeFor(id)+'/', ROOT).href;
  const duration = (ms, ended='試験時刻を経過') => {
    if(ms<=0)return ended;
    const minutes=Math.ceil(ms/60000), hours=Math.floor(minutes/60);
    return hours>=24? Math.floor(hours/24)+'日 '+hours%24+'時間' : hours?hours+'時間 '+minutes%60+'分' : minutes+'分';
  };
  const deadline = date => Date.parse(date+'T23:59:59+09:00');
  const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(deadline(d)) && new Date(deadline(d)+9*3600000).toISOString().slice(0,10)===d;
  const auto = id=>/^[a-h]$/.test(codeFor(id));
  const available = typeof window.Med2PlannerKeys === 'object' ? window.Med2PlannerKeys : {};
  let lastStateError = false;
  function readGoals() {
    try {
      const raw=JSON.parse(localStorage.getItem(KEY)||'[]');
      if(!Array.isArray(raw))throw new Error();
      lastStateError=false;
      return raw.filter(g=>g && typeof g.id==='string' && getExam(g.subject) &&
        typeof g.title==='string' && validDate(g.due) && Number.isFinite(g.target) && g.target>0 &&
        ['manual','answered','correct'].includes(g.mode) && (g.mode==='manual'||auto(g.subject)) &&
        typeof g.unit==='string' && Number.isFinite(g.current) && g.current>=0);
    } catch { lastStateError=true;return []; }
  }
  function writeGoals(goals) {
    try {localStorage.setItem(KEY,JSON.stringify(goals));lastStateError=false;return true;}
    catch {lastStateError=true;return false;}
  }
  function metrics(id) {
    try {
      const state=JSON.parse(localStorage.getItem('2nen-kouki:'+codeFor(id)+':study')||'{}');
      const keys=available[codeFor(id)]?.filter(key=>window.Med2ExamScope?.current(codeFor(id),key)??true);
      if(!Array.isArray(keys))return null;
      const answers=keys.map(key=>state.results?.[key]).filter(result=>typeof result?.correct==='boolean');
      return {total:keys.length,answered:answers.length,correct:answers.filter(a=>a.correct).length};
    } catch {return null;}
  }
  function value(g) {return g.mode==='manual'?g.current:(metrics(g.subject)?.[g.mode]??null);}
  function complete(g) {const n=value(g);return n!==null && n>=g.target;}
  function goalStatus(g, now=Date.now()) {
    if(value(g)===null)return '読み込み不可';
    if(complete(g))return '達成';
    if(now>deadline(g.due))return '期限超過';
    return '残り '+duration(deadline(g.due)-now,'期限超過');
  }
  function bar(n,max,label) {
    const p=el('progress',undefined,'planner-progress');
    p.max=max;if(n!==null)p.value=Math.min(max,Math.max(0,n));else p.value=0;
    p.setAttribute('aria-label',label);return p;
  }
  function examClock(exam, compact=false) {
    const item=el('span',undefined,'planner-clock');
    item.dataset.examTime=exam.date;
    if(compact)item.dataset.compact='1';
    item.textContent=duration(Date.parse(exam.date)-Date.now());
    return item;
  }
  function refreshClocks() {
    const now=Date.now();
    document.querySelectorAll('[data-exam-time]').forEach(n=>n.textContent=duration(Date.parse(n.dataset.examTime)-now));
    document.querySelectorAll('[data-goal-due]').forEach(n=>{
      if(n.dataset.done==='1'||n.dataset.unavailable==='1')return;
      const remaining=deadline(n.dataset.goalDue)-now;
      n.textContent=remaining<=0?'期限超過':'残り '+duration(remaining,'期限超過');
      n.classList.toggle('planner-overdue',remaining<=0);
    });
  }
  function summary() {
    const slot=document.getElementById('planner-home');
    const courseSlot=document.getElementById('planner-course');
    const goals=readGoals();
    const now=Date.now();
    const next=EXAMS.find(e=>Date.parse(e.date)>now);
    if(slot){
      const title=el('h2','試験・学習計画');
      const body=next?box('div','planner-next',box('div','',el('small','次の試験'),el('strong',next.name),el('span',fmt.format(new Date(next.date))+'（日本時間）')),box('div','planner-next-clock',el('small','残り'),examClock(next,true))):el('p','登録された試験時刻はすべて経過しました。');
      const done=goals.filter(complete).length;
      const overdue=goals.filter(g=>!complete(g)&&deadline(g.due)<now).length;
      const detail=lastStateError?'この端末の目標記録を読み込めません。':goals.length?'目標 '+done+' / '+goals.length+'件 達成'+(overdue?' ／ 期限超過 '+overdue+'件':''):'自分の学習目標・期限を設定できます。';
      slot.replaceChildren(box('div','planner-row',title,link('全8科目・目標管理 →',plannerUrl(),'planner-link')),body,el('p',detail,'planner-muted'));
    }
    if(courseSlot && getExam(subject)){
      const exam=getExam(subject), gs=goals.filter(g=>g.subject===subject);
      courseSlot.replaceChildren(box('div','',el('small','試験まで · '+fmt.format(new Date(exam.date))+' JST'),examClock(exam,true)),
        box('div','planner-course-right',el('small',gs.length?gs.filter(complete).length+' / '+gs.length+'目標 達成':'目標未設定'),link('学習計画 →',plannerUrl(subject),'planner-link')));
    }
    document.querySelectorAll('[data-planner-exam]').forEach(n=>{
      if(!n.hasChildNodes()&&getExam(n.dataset.plannerExam))n.append(el('small','試験まで '),examClock(getExam(n.dataset.plannerExam),true));
    });
  }

  const app=document.getElementById('planner-app');
  if(app){
    let filter=new URLSearchParams(location.search).get('subject')||'all';
    if(filter!=='all'&&!getExam(filter))filter='all';
    let editing=null;
    const filterSelect=document.getElementById('planner-filter');
    const subjectSelect=document.getElementById('goal-subject');
    const title=document.getElementById('goal-title');
    const due=document.getElementById('goal-due');
    const mode=document.getElementById('goal-mode');
    const target=document.getElementById('goal-target');
    const unit=document.getElementById('goal-unit');
    const current=document.getElementById('goal-current');
    const manual=document.getElementById('goal-manual');
    const form=document.getElementById('goal-form');
    const formTitle=document.getElementById('goal-form-title');
    const formError=document.getElementById('goal-error');
    const notice=document.getElementById('planner-notice');
    const formToggle=document.getElementById('goal-add');
    const list=document.getElementById('goal-list');
    const examList=document.getElementById('exam-list');
    const filterMetrics=document.getElementById('planner-metrics');
    const options=(node,values)=>node.replaceChildren(...values.map(([v,t])=>{const n=el('option',t);n.value=v;return n;}));
    options(filterSelect,[['all','すべての科目'],...EXAMS.map(e=>[e.id,e.name])]);
    options(subjectSelect,EXAMS.map(e=>[e.id,e.name]));
    filterSelect.value=filter;
    function setModes(selected='manual') {
      options(mode,[['manual','手動で進捗を記録'],...(auto(subjectSelect.value)?[['answered','演習済み問題数（自動）'],['correct','現在の正答数（自動）']]:[])]);
      mode.value=[...mode.options].some(o=>o.value===selected)?selected:'manual';
      updateMode();
    }
    function updateMode(){
      const isManual=mode.value==='manual';
      manual.hidden=!isManual;
      current.disabled=!isManual;unit.disabled=!isManual;
      const m=metrics(subjectSelect.value);
      document.getElementById('goal-mode-hint').textContent=isManual?'例：カード30枚、過去問100問、学習20時間。':'現行対策に含まれる演習記録を自動取得します。参考教材の記録は保持し、集計から除外します。'+(m?' 全'+m.total+'問。':' 読み込めないときは進捗を未取得として表示します。');
      if(!isManual&&m)target.max=m.total;else target.removeAttribute('max');
      unit.required=isManual;current.required=isManual;
    }
    const dateToday = ()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
    function defaultDue(id){const e=getExam(id);const prev=new Date(Date.parse(e.date)+9*3600000-86400000).toISOString().slice(0,10);return prev<dateToday()?dateToday():prev;}
    function begin(g=null){
      editing=g?.id??null;form.hidden=false;formToggle.hidden=true;
      formTitle.textContent=g?'目標を編集':'新しい目標';
      subjectSelect.value=g?.subject||(getExam(filter)?filter:(EXAMS.find(e=>Date.parse(e.date)>Date.now())||EXAMS[0]).id);
      title.value=g?.title??'';due.value=g?.due??defaultDue(subjectSelect.value);
      target.value=g?.target??10;unit.value=g?.unit??'問';current.value=g?.current??0;
      setModes(g?.mode??'manual');formError.textContent='';
      form.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});title.focus({preventScroll:true});
    }
    function finish(){editing=null;form.hidden=true;formToggle.hidden=false;formError.textContent='';formToggle.focus();}
    formToggle.addEventListener('click',()=>begin());
    document.getElementById('goal-cancel').addEventListener('click',finish);
    subjectSelect.addEventListener('change',()=>{const old=mode.value;setModes(old);due.value=defaultDue(subjectSelect.value);});
    mode.addEventListener('change',updateMode);
    filterSelect.addEventListener('change',()=>{filter=filterSelect.value;render();});
    function save(gs,msg){if(!writeGoals(gs)){notice.textContent='保存できません。この端末のストレージ設定を確認してください。';return false;}notice.textContent=msg;render();return true;}
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const t=Number(target.value), c=mode.value==='manual'?Number(current.value):0;
      if(!title.value.trim()||!validDate(due.value)||!Number.isFinite(t)||t<=0||!Number.isFinite(c)||c<0||c>1e9||t>1e9||(mode.value==='manual'&&!unit.value.trim())){
        formError.textContent='目標名、期限、数量、単位、進捗を確認してください。';return;
      }
      if(mode.value!=='manual'&&!Number.isInteger(t)){formError.textContent='演習問題数は整数で指定してください。';return;}
      const metric=metrics(subjectSelect.value);
      if(mode.value!=='manual'&&metric&&t>metric.total){formError.textContent='目標は全問題数以下にしてください。';return;}
      const goals=readGoals();if(lastStateError){formError.textContent='既存の目標を読み込めません。上書きを避けるため保存しません。';return;}
      const id=editing??(globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2));
      const item={id,subject:subjectSelect.value,title:title.value.trim(),due:due.value,mode:mode.value,target:t,unit:mode.value==='manual'?unit.value.trim():'問',current:c};
      if(!save([...goals.filter(g=>g.id!==id),item],editing?'目標を更新しました。':'目標を追加しました。'))return;
      filter=item.subject;filterSelect.value=filter;render();finish();
    });
    function change(g,delta) {
      const gs=readGoals();if(lastStateError){notice.textContent='目標を読み込めません。';return;}
      const found=gs.find(x=>x.id===g.id);
      if(!found)return;
      found.current=Math.max(0,Math.round((found.current+delta)*100)/100);
      save(gs,'進捗を更新しました。');
    }
    function goalCard(g) {
      const n=value(g), pct=n===null?'—':Math.round(n/g.target*100)+'%';
      const status=el('span',goalStatus(g),'planner-tag'+(complete(g)?' planner-achieved':(!complete(g)&&deadline(g.due)<Date.now()?' planner-overdue':'')));
      status.dataset.goalDue=g.due;status.dataset.done=complete(g)?'1':'0';status.dataset.unavailable=n===null?'1':'0';
      const head=box('div','planner-row',el('small',getExam(g.subject).name,'planner-muted'),status);
      const quant=box('div','planner-row',el('strong',(n===null?'—':countFmt.format(n))+' / '+countFmt.format(g.target)+' '+g.unit),el('strong',pct));
      const actions=box('div','planner-actions');
      if(g.mode==='manual'){
        const minus=btn('−1',()=>change(g,-1));minus.setAttribute('aria-label',g.title+'を1減らす');minus.disabled=n<=0;
        const plus=btn('+1',()=>change(g,1));plus.setAttribute('aria-label',g.title+'を1増やす');
        actions.append(minus,plus);
        if(!complete(g))actions.append(btn('達成にする',()=>change(g,g.target-(n??0)),'primary'));
      }else actions.append(link('演習へ →',courseUrl(g.subject),'planner-link'));
      actions.append(btn('編集',()=>begin(g),'quiet'));
      const remove=btn('削除',()=>{if(!confirm('「'+g.title+'」を削除しますか？'))return;const gs=readGoals();if(lastStateError){notice.textContent='目標を読み込めません。';return;}save(gs.filter(x=>x.id!==g.id),'目標を削除しました。');},'quiet planner-delete');
      remove.setAttribute('aria-label',g.title+'を削除');actions.append(remove);
      return box('article','planner-goal-card',head,el('h3',g.title),el('p','期限 '+g.due.replaceAll('-','/')+' 23:59 JST'+(g.mode!=='manual'?' ・演習記録と連携':''),'planner-muted'),quant,bar(n,g.target,g.title+'の進捗'),actions);
    }
    function render(){
      const allGoals=readGoals();const gs=allGoals.filter(g=>filter==='all'||g.subject===filter).sort((a,b)=>Number(complete(a))-Number(complete(b))||a.due.localeCompare(b.due)||a.title.localeCompare(b.title,'ja'));
      if(lastStateError)notice.textContent='この端末の目標記録を読み込めません。上書きは行いません。';
      const summaryCount=el('strong',gs.filter(complete).length+' / '+gs.length+'件 達成');
      filterMetrics.replaceChildren(summaryCount);
      if(filter!=='all'&&auto(filter)){
        const m=metrics(filter);
        if(m)filterMetrics.append(el('span','演習 '+m.answered+' / '+m.total+'問 ・ 現在の正答 '+m.correct+'問','planner-muted'));
        else filterMetrics.append(el('span','演習履歴を取得できません','planner-muted'));
      }
      if(!gs.length)list.replaceChildren(box('div','planner-empty',el('strong','まだ目標は設定されていません'),el('p','目標を作り、期限と達成したい量を設定しましょう。', 'planner-muted')));
      else list.replaceChildren(...gs.map(goalCard));
      examList.replaceChildren(...EXAMS.map(e=>{
        const dt=Date.parse(e.date), m=auto(e.id)?metrics(e.id):null;
        const sel=btn('目標を見る →',()=>{filter=e.id;filterSelect.value=filter;render();document.getElementById('planner-goals').scrollIntoView({block:'start'});},'quiet');
        const remaining=dt>Date.now()?'約 '+Math.ceil((dt-Date.now())/3600000).toLocaleString('ja-JP')+'時間': '試験時刻経過';
        const detail=el('small',remaining,'planner-muted');detail.dataset.totalHours=e.date;
        const card=box('article','planner-exam-card',box('div','planner-row',el('h3',e.name),el('span',fmt.format(new Date(e.date)),'planner-muted')),
          box('div','planner-exam-time',examClock(e),detail),m?box('div','planner-exam-study',el('small','演習済み '+m.answered+' / '+m.total+'問'),bar(m.answered,m.total,e.name+'演習済み')):el('small',auto(e.id)?'演習履歴を取得できません':'目標のみ管理できます。','planner-muted'),
          box('div','planner-row',sel, ...(auto(e.id)?[link('演習へ →',courseUrl(e.id),'planner-link')]:[])));
        if(auto(e.id))card.dataset.accent=codeFor(e.id);return card;
      }));
      refreshClocks();
    }
    render();
    window.addEventListener('pageshow',render);
    window.addEventListener('storage',event=>{if(event.key===KEY||event.key?.startsWith('2nen-kouki:'))render();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
  } else {
    summary();
    window.addEventListener('pageshow',summary);
    window.addEventListener('storage',summary);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)summary();});
  }
  setInterval(()=>{refreshClocks();document.querySelectorAll('[data-total-hours]').forEach(n=>{const ms=Date.parse(n.dataset.totalHours)-Date.now();n.textContent=ms>0?'約 '+Math.ceil(ms/3600000).toLocaleString('ja-JP')+'時間':'試験時刻経過';});},15000);
})();
