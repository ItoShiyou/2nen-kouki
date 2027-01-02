function renderCardVisual(visual) {
  if (!visual) return '';
  const caption = '<figcaption>' + escapeText(visual.title) + '</figcaption>';
  if (visual.type === 'flow' || visual.type === 'compare') {
    const tag = visual.type === 'flow' ? 'ol' : 'ul';
    return '<figure class="card-visual">' + caption + '<' + tag + ' class="' + visual.type + '">' +
      visual.nodes.map(({label, detail}) => '<li><strong>' + escapeText(label) + '</strong>' +
        (detail ? '<span>' + escapeText(detail) + '</span>' : '') + '</li>').join('') + '</' + tag + '></figure>';
  }
  const {xLabel, yLabel, series} = visual;
  const all = series.flatMap(row => row.points);
  function axis(values, specified) {
    const min = Math.min(...values, ...(specified ?? []));
    const max = Math.max(...values, ...(specified ?? []));
    const length = max - min || 1;
    return {min, length, ticks: specified ?? Array.from({length: 5}, (_, i) => min + i * length / 4)};
  }
  const x = axis(all.map(point => point[0]), visual.xTicks);
  const y = axis(all.map(point => point[1]), visual.yTicks);
  const format = new Intl.NumberFormat('ja', {maximumFractionDigits: 2});
  const px = value => 55 + 285 * (value - x.min) / x.length;
  const py = value => 170 - 155 * (value - y.min) / y.length;
  const grid = x.ticks.map(value => '<path d="M' + px(value) + ' 15V170"/><text x="' + px(value) +
    '" y="194" text-anchor="middle">' + format.format(value) + '</text>').join('') +
    y.ticks.map(value => '<path d="M55 ' + py(value) + 'H340"/><text x="48" y="' + (py(value) + 4) +
      '" text-anchor="end">' + format.format(value) + '</text>').join('');
  const lines = series.map(({points}, i) => '<polyline class="trace trace-' + i % 3 + '" points="' +
    points.map(([a,b]) => px(a) + ',' + py(b)).join(' ') + '"/>').join('');
  return '<figure class="card-visual">' + caption + '<p>' + escapeText(yLabel) + '</p>' +
    '<svg aria-hidden="true" viewBox="0 0 360 204">' + grid + lines + '</svg><p>' + escapeText(xLabel) + '</p>' +
    '<details><summary>系列と値</summary><ul>' + series.map(({name, points}, i) =>
      '<li class="visual-key key-' + i % 3 + '"><strong>' + escapeText(name) + '</strong><ul>' +
      points.map(([a,b]) => '<li>' + escapeText(xLabel) + ' ' + format.format(a) + ' ／ ' +
        escapeText(yLabel) + ' ' + format.format(b) + '</li>').join('') + '</ul></li>').join('') +
    '</ul></details><ul class="legend" aria-hidden="true">' + series.map(({name}, i) =>
      '<li class="visual-key key-' + i % 3 + '">' + escapeText(name) + '</li>').join('') + '</ul></figure>';
}

'use strict';

function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/gu, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
}

(() => {
  const data = JSON.parse(document.getElementById('lesson').textContent);
  const warning = document.getElementById('storage-warning');
  const subject = document.body.dataset.subject;
  const examPolicy=window.Med2ExamScope;
  const isCurrent=(code,key)=>examPolicy?.current(code,key)??true;
  const keyStatus=(code,key)=>examPolicy?.status(code,key)??'study';
  const displayTitle=(label)=>examPolicy?.title(label)??label;
  const keyFor = subject => '2nen-kouki:' + subject + ':study';
  const empty = () => ({results: {}, marks: {}, drafts: {}, sessions: {}, cards: {}});
  function read(subject) {
    const saved = JSON.parse(localStorage.getItem(keyFor(subject)));
    const state = empty();
    for (const section of Object.keys(state)) {
      const value = saved?.[section];
      if (value && typeof value === 'object' && !Array.isArray(value)) state[section] = value;
    }
    return state;
  }
  function load(subject) {
    try {
      return read(subject);
    } catch {
      warning.textContent = 'この端末の記録を読み込めませんでした。';
      return empty();
    }
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, action, className, disabled = false) {
    const node = el('button', text, className);
    node.type = 'button';
    node.disabled = disabled;
    node.onclick = action;
    return node;
  }
  function region(tag, className, ...children) {
    const node = el(tag, undefined, className);
    node.append(...children);
    return node;
  }
  function field(text, control) {
    return region('label', 'field', el('span', text), control);
  }
  function select(options, value = '') {
    const control = el('select');
    for (const [id, title] of options) {
      const option = el('option', title);
      option.value = id;
      control.append(option);
    }
    control.value = value || options[0]?.[0] || '';
    return control;
  }
  const norm = text => text.normalize('NFKC').replace(/\s/gu, '').toLowerCase();

  const pastLabel=examPolicy?.names[subject]??'直近5年度の過去問';
  const groupNames = {past: pastLabel, examformat: '直近本試形式の新作演習', practice: '予想問題', quiz: '4択', written: '記述', mock: '模試', lessons: '要点カード', parasites: '鑑別ナビ'};
  const groupOrder = ['past', 'examformat', 'practice', 'lessons', 'quiz', 'written', 'mock', 'parasites'];

  function stats(keys, state) {
    const answered = keys.filter(key => typeof state.results[key]?.correct === 'boolean');
    const correct = answered.filter(key => state.results[key].correct).length;
    return {done: answered.length, accuracy: answered.length ? Math.round(100 * correct / answered.length) + '%' : '—'};
  }

  function resumable(saved, hasQuestion) {
    return Array.isArray(saved?.ids) && saved.ids.length > 0 && !saved.complete &&
      Array.isArray(saved.entries) && saved.entries.length === saved.ids.length &&
      Number.isInteger(saved.index) && saved.index >= 0 && saved.index < saved.ids.length &&
      saved.ids.every((id, index) => hasQuestion(id) && saved.entries[index] && typeof saved.entries[index] === 'object');
  }

  const icons = {
    check: 'm5 12 4 4L19 6', x: 'm6 6 12 12M18 6 6 18', left: 'm15 6-6 6 6 6',
    right: 'm9 6 6 6-6 6', arrow: 'M5 12h14m-6-6 6 6-6 6', play: 'M9 5l11 7-11 7z',
    past: 'M5 4h14v16H5zM8 8h8m-8 4h8m-8 4h5',
    examformat: 'M5 3h14v18H5zM8 8h8M8 12h5m1 5 2 2 3-4',
    practice: 'M12 2l1.6 6.4L20 10l-6.4 1.6L12 18l-1.6-6.4L4 10l6.4-1.6zM19 16v5m-2.5-2.5h5',
    lessons: 'M5 7h14v13H5zM8 4h11M9 12h6m-6 4h4',
    quiz: 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
    written: 'm4 20 1-5L16 4l4 4L9 19zm10-14 4 4',
    mock: 'M9 3h6m-3 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4v4l3 1',
    parasites: 'm20 20-5-5m-2-10a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
    retry: 'M4 11a8 8 0 1 1 2 7m-2-7V5m0 6h6',
    mark: 'M6 4h12v16l-6-4-6 4z'
  };

  function svg(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function icon(name) {
    const node = svg('svg', {viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true'});
    node.append(svg('path', {d: icons[name]}));
    return node;
  }

  function iconButton(label, name, action, className = '', disabled = false) {
    const control = button('', action, 'icon-button ' + className, disabled);
    control.setAttribute('aria-label', label);
    control.append(icon(name));
    return control;
  }

  function ring(done, total, label, complete = false) {
    const percent = total ? Math.round(100 * done / total) : 0;
    const node = svg('svg', {viewBox: '0 0 100 100', 'aria-hidden': 'true'});
    node.append(svg('circle', {cx: 50, cy: 50, r: 43, class: 'ring-track'}),
      svg('circle', {cx: 50, cy: 50, r: 43, pathLength: 100, 'stroke-dasharray': percent + ' 100',
        transform: 'rotate(-90 50 50)', class: percent ? 'ring-fill' : 'ring-fill ring-empty'}));
    const center = complete ? icon('check') : el('span', percent + '%');
    const result = region('span', 'ring', node, center);
    result.setAttribute('role', 'img');
    result.setAttribute('aria-label', label + ' ' + percent + '%');
    return result;
  }

  const illustrations = {
    a: '<circle cx="154" cy="117" r="88" class="art-halo"/><path d="M126 207v-76L59 64l24-24 65 64 64-64 24 24-66 67v76z" class="art-fill"/><path d="M126 207v-76L59 64l24-24 65 64 64-64 24 24-66 67v76M104 103L72 71m120 32 33-32M126 156h44m-44 24h44" class="art-line"/><path d="M32 57V37m-10 10h20m216 134v-24m-12 12h24" class="art-line"/><circle cx="222" cy="134" r="7" class="art-fill"/><circle cx="79" cy="145" r="10" class="art-line"/>',
    b: '<circle cx="170" cy="120" r="96" class="art-halo"/><path d="M37 152c46 0 50-14 63-14 22 0 21 14 36 14 33 0 30-90 53-90 26 0 25 111 55 111 14 0 21-21 47-21v43H37z" class="art-fill"/><path d="M40 73v122h249M41 151h248m-213 43V70m43 123V70m44 123V70m44 123V70m44 123V70" class="art-grid"/><path d="M37 152c46 0 50-14 63-14 22 0 21 14 36 14 33 0 30-90 53-90 26 0 25 111 55 111 14 0 21-21 47-21" class="art-line"/><circle cx="189" cy="62" r="9" class="art-dot"/>',
    c: '<circle cx="171" cy="110" r="96" class="art-halo"/><path d="M168 197C145 174 62 127 62 76c0-46 61-63 106-17 45-46 106-29 106 17 0 51-83 98-106 121z" class="art-fill"/><path d="M168 197C145 174 62 127 62 76c0-46 61-63 106-17 45-46 106-29 106 17 0 51-83 98-106 121zM38 112h83l16-24 18 47 26-68 16 45h89" class="art-line"/><path d="M245 155v28m-14-14h28M46 47v22M35 58h22" class="art-line"/><circle cx="95" cy="174" r="7" class="art-dot"/>',
    d: '<circle cx="169" cy="114" r="95" class="art-halo"/><g transform="rotate(29 177 115)"><ellipse cx="177" cy="115" rx="64" ry="92" class="art-fill"/><ellipse cx="177" cy="115" rx="64" ry="92" class="art-line"/><ellipse cx="177" cy="115" rx="49" ry="74" class="art-grid"/><path d="M155 63c-40 29 14 50 35 25 27-32 43 24 10 35-20 6-42-15-55 4-9 17 10 36 34 27 17-7 29 0 21 14" class="art-line"/></g><ellipse cx="69" cy="144" rx="23" ry="34" transform="rotate(28 69 144)" class="art-grid"/><path d="M268 112v24m-12-12h24" class="art-line"/><circle cx="244" cy="195" r="7" class="art-dot"/>',
    e: '<circle cx="155" cy="115" r="85" class="art-halo"/><g class="art-line"><rect x="65" y="50" width="120" height="145" rx="18"/><path d="M75 90h100M75 130h100M75 170h100"/></g><g class="art-fill"><circle cx="100" cy="70" r="12"/><circle cx="150" cy="110" r="13"/><circle cx="110" cy="150" r="12"/></g>',
    f: '<circle cx="160" cy="115" r="90" class="art-halo"/><path d="M70 115l45-72h83l43 72-43 72h-83zM115 43l43 72-43 72m43-72h83" class="art-line"/><circle cx="158" cy="115" r="18" class="art-fill"/>',
    g: '<circle cx="164" cy="115" r="92" class="art-halo"/><circle cx="161" cy="55" r="24" class="art-line"/><path d="M161 79v70m-48-45 48-18 48 18m-48 45-32 50m32-50 32 50M133 110h56m-52 20h48" class="art-line"/>',
    h: '<circle cx="164" cy="113" r="90" class="art-halo"/><path d="M87 48c130 0 130 132 0 132M239 48c-130 0-130 132 0 132M111 65h104M125 90h76M125 138h76M111 163h104" class="art-line"/><circle cx="87" cy="48" r="8" class="art-dot"/>'
  };

  function art(code) {
    const node = svg('svg', {viewBox: '0 0 300 230', class: 'subject-art', 'aria-hidden': 'true'});
    node.innerHTML = illustrations[code];
    return node;
  }

  function record(code, section, id, value) {
    try {
      const current = read(code);
      current[section][id] = value;
      localStorage.setItem(keyFor(code), JSON.stringify(current));
      warning.textContent = '';
      return current;
    } catch {
      warning.textContent = 'この端末に記録を保存できませんでした。';
    }
  }

  const dayNumber = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;

  function sameAnswers(a, b) {
    return a.length === b.length && b.every(value => a.includes(value));
  }

  const shortWordBank = q => q.options?.length >= 12 && q.options.every(text => text.length <= 16);
  function focusHeading(heading) {
    heading.tabIndex = -1;
    heading.focus();
  }

  const clozeAnswer = q => q.answers.map((answers, i) => (i + 1) + '　' + answers.join(' ／ ')).join('\n');

  function verdictHeading(correct, tag) {
    return region(tag, 'verdict-title', region('span', 'verdict-icon', icon(correct ? 'check' : 'x')),
      el('span', correct ? '正解' : '不正解'));
  }

  // Split at sentence ends, but not inside parentheses.
  function sentences(text) {
    const parts = [];
    let depth = 0;
    let start = 0;
    [...text].reduce((at, char) => {
      if ('（(「'.includes(char)) depth++;
      else if ('）)」'.includes(char)) depth = Math.max(0, depth - 1);
      const end = at + char.length;
      if (char === '。' && !depth) {
        parts.push(text.slice(start, end));
        start = end;
      }
      return end;
    }, 0);
    if (start < text.length) parts.push(text.slice(start));
    // Keep a short "this is called ..." sentence with the one it refers to.
    return parts.reduce((lines, part) => {
      if (lines.length && part.length < 22 && /^(?:これ|この)/u.test(part)) lines[lines.length - 1] += part;
      else lines.push(part);
      return lines;
    }, []);
  }

  function cardText(card) {
    const [lead, ...rest] = sentences(card.body);
    return [el('p', lead, 'card-lead'), ...rest.map(text => el('p', text, 'card-sentence'))];
  }

  function cardFlow(points) {
    const chains = points.flatMap(point => point.includes('→') ? point.split('／') : [point]);
    const blocks = [];
    let list;
    for (const point of chains) {
      if (!point.includes('→')) {
        const pair = point.match(/^([^：＝]{1,28})[：＝](.+)$/u);
        if (!list) blocks.push(list = el('ul', undefined, 'card-points'));
        list.append(pair ? region('li', '', el('strong', pair[1]), el('span', pair[2])) : el('li', point));
        continue;
      }
      list = undefined;
      const [, label, chain] = point.match(/^(?:([^：→]{1,20})：)?(.+)$/su);
      const steps = region('ol', 'flow-steps', ...chain.split('→').map(step => el('li', step.trim())));
      blocks.push(label ? region('div', 'flow-group', el('strong', label), steps) : steps);
    }
    return blocks;
  }

  function selfCheck(check) {
    const box = region('details', 'self-check',
      region('summary', '', el('span', '説明してみよう', 'check-label'), el('span', check.q)));
    box.append(el('p', check.a));
    return box;
  }

  // Shown after a fill-in answer: the completed sentence, then the matching card.
  function understanding(q) {
    if (q.type !== 'cloze') return [];
    const blocks = [];
    const parts = q.stem.split(/([（(][ 　]+[）)])/gu);
    if ((parts.length - 1) / 2 === q.answers.length) {
      blocks.push(region('div', 'completed', el('small', '文で確認'), region('p', '',
        ...parts.map((part, i) => i % 2 ? el('strong', q.answers[(i - 1) / 2][0]) : part))));
    }
    const card = q.card && data.lessons?.[q.card[0]]?.cards[q.card[1]];
    if (card) {
      blocks.push(region('details', 'related-card',
        region('summary', '', el('span', '関連する要点', 'check-label'), el('span', displayTitle(card.title.replace(/^入門\d+｜/u, '')))),
        ...cardText(card), ...(card.contrast ? [el('p', card.contrast, 'card-note')] : [])));
    }
    return blocks;
  }

  function questionFigure(spec,label) {
    if (!spec || typeof spec.src !== 'string' || !/^figures\/c-exam-[a-z0-9-]+\.svg$/.test(spec.src)) return null;
    const figure=region('figure','question-figure');
    const heading=el('figcaption',label);
    const img=el('img'); img.src='../'+spec.src;
    img.alt=spec.alt || label; img.decoding='async';
    figure.append(heading,img);
    window.enhanceStudyFigure?.(figure,{title:label,showAlt:true});
    return figure;
  }

  function feedback(q, entry, correct, review = false, heading = 'h2') {
    const box = region('section', 'feedback ' + (correct ? 'correct' : 'incorrect'));
    if (heading) box.append(verdictHeading(correct, review ? 'h3' : heading));
    if (q.type === 'choice') {
      if (review) box.append(el('p', '解答　' + (entry.selected ?? []).map(i => q.options[i]).join(' ／ '), 'preserve'));
      box.append(el('p', '正答　' + q.answer.map(i => q.options[i]).join(' ／ '), 'preserve'));
    } else if (q.type === 'cloze') {
      if (review && entry.inputs?.some(Boolean)) box.append(el('p', '解答　' + entry.inputs.join(' ／ '), 'preserve'));
      box.append(el('p', clozeAnswer(q), 'preserve'));
    } else if (q.model) {
      box.append(el('p', q.model, 'preserve'));
    }
    if (q.explanation) box.append(el('p', q.explanation, 'preserve'));
    const answerDiagram=questionFigure(q.answerFigure,'解説図');
    if(answerDiagram)box.append(answerDiagram);
    if(q.sourceUrl&&q.sourceUrl.startsWith('https://openstax.org/'))box.append(sources([{url:q.sourceUrl,label:'参考：OpenStax Anatomy and Physiology 2e'}]));
    box.append(...understanding(q));
    return box;
  }

  function choiceOptions(q, entry, onSelect, wordBank = false) {
    const multiple = q.answer.length > 1;
    const selected = entry.selected ?? [];
    const label = multiple ? '当てはまるものを選ぶ' : '1つ選ぶ';
    const options = region('fieldset', 'choices', el('legend', wordBank ? '語群 · ' + label : label));
    const dense = shortWordBank(q);
    const list = region('div', dense ? 'choice-list word-bank' : 'choice-list');
    const controls = [];
    for (const [i, text] of q.options.entries()) {
      const letter = !dense && !/^\s*(?:[①-⑳㉑-㉟㊱-㊿]|[（(][0-9０-９A-Za-zＡ-Ｚａ-ｚア-ン]+[）)]|(?:[0-9０-９]+|[A-Za-zＡ-Ｚａ-ｚア-ン])[.．、:：)）])/u.test(text)
        ? el('span', String.fromCharCode(65 + i), 'choice-letter') : undefined;
      letter?.setAttribute('aria-hidden', 'true');
      const content = [letter, el('span', text, 'preserve')].filter(Boolean);
      let option;
      if (!multiple) {
        option = button('', () => {
          entry.selected = [i];
          controls.forEach((control, j) => control.setAttribute('aria-pressed', j === i));
          onSelect();
        }, 'choice', entry.revealed);
        option.append(...content);
        option.setAttribute('aria-pressed', selected.includes(i));
        controls.push(option);
      } else {
        const toggle = el('input', undefined, letter ? 'visually-hidden' : '');
        toggle.type = 'checkbox';
        toggle.checked = selected.includes(i);
        toggle.disabled = entry.revealed;
        option = region('label', 'choice multi-choice', toggle, ...content);
        toggle.onchange = () => {
          const saved = entry.selected ?? [];
          entry.selected = toggle.checked ? [...saved, i] : saved.filter(value => value !== i);
          onSelect();
        };
      }
      if (entry.revealed && q.answer.includes(i)) option.classList.add('right-choice');
      if (entry.revealed && selected.includes(i) && !q.answer.includes(i)) option.classList.add('wrong-choice');
      list.append(option);
    }
    options.append(list);
    return options;
  }

  if (data.overview) {
    const hero = document.getElementById('home-hero');
    const resumeSlot = document.getElementById('home-resume');
    const dailySlot = document.getElementById('daily-slot');
    const names = Object.fromEntries(data.overview.map(({subject}) => [
      subject, document.getElementById('subject-' + subject).textContent
    ]));
    let shownDay;
    function overview(keepDaily = false) {
      const day = dayNumber(new Date());
      shownDay = day;
      const dailyList=(data.daily??[]).filter(q=>isCurrent(q.subject,q.group+':'+q.id));
      const daily = dailyList.length?dailyList[((day % dailyList.length) + dailyList.length) % dailyList.length]:undefined;
      const week = Array(7).fill(0);
      let latest;
      let reviewSubject;
      let mostMissed = 0;
      let missedTotal = 0;
      for (const {subject: code, groups: allGroups, sets} of data.overview) {
        const state = load(code);
        const groups=Object.fromEntries(Object.entries(allGroups).map(([g,ids])=>[g,ids.filter(id=>isCurrent(code,id))]));
        const keys = Object.values(groups).flat();
        const {done} = stats(keys, state);
        document.getElementById('progress-' + code).replaceChildren(art(code),
          ring(done, keys.length, '進み具合'),
          el('span', done + ' / ' + keys.length + '問', 'progress-label'), icon('arrow'));

        let missed = 0;
        for (const key of keys) {
          const result = state.results[key];
          if (result?.correct === false) missed++;
          if (!Number.isFinite(result?.at)) continue;
          const age = day - dayNumber(new Date(result.at));
          if (age >= 0 && age < week.length) week[week.length - 1 - age]++;
        }
        missedTotal += missed;
        if (missed > mostMissed) {
          mostMissed = missed;
          reviewSubject = code;
        }

        for (const [group, ids] of [...Object.entries(groups), ['review', keys]]) {
          if (!ids.length) continue;
          const keySet = new Set(ids);
          const previous=state.sessions[group];
          const saved=Array.isArray(previous?.ids)&&previous.ids.every(id=>keySet.has(group==='review'?id:group+':'+id))?previous:undefined;
          const resume = resumable(saved, id => keySet.has(group === 'review' ? id : group + ':' + id));
          if (group === 'review' && !resume) continue;
          let recentKey;
          let resultTime = 0;
          if (group !== 'review') {
            for (const key of ids) {
              if (typeof state.results[key]?.correct !== 'boolean') continue;
              const time = state.results[key].at ?? 0;
              if (!recentKey || time > resultTime) {
                recentKey = key;
                resultTime = time;
              }
            }
          }
          if (!resume && !saved?.lastActive && !recentKey) continue;
          const rank = Math.max(saved?.lastActive ?? 0, resultTime, resume ? 1 : 0);
          if (latest && rank <= latest.rank) continue;
          const activeId = (resume || (saved?.lastActive ?? 0) >= resultTime) ? saved?.ids?.[saved.index] : undefined;
          const [setGroup, id] = group === 'review' || !activeId
            ? (activeId ?? recentKey ?? '').split(/:(.*)/su) : [group, activeId];
          const set = sets[setGroup]?.find(set => set.questions.includes(id));
          latest = {code, group, resume, rank, saved, set, done, total: keys.length};
        }
      }

      const retry = region(reviewSubject ? 'a' : 'div', 'home-tile retry-tile', icon('retry'),
        el('h2', '解き直し'), el('p', String(missedTotal) + '問', 'tile-value'));
      if (reviewSubject) retry.href = './' + reviewSubject + '/?review=1';
      const weekly = week.reduce((sum, count) => sum + count, 0);
      const chart = svg('svg', {viewBox: '0 0 112 42', class: 'week-bars', role: 'img',
        'aria-label': '6日前から今日まで、' + week.map(count => count + '問').join('、')});
      const max = Math.max(1, ...week);
      week.forEach((count, i) => {
        const height = count ? 5 + 34 * count / max : 4;
        chart.append(svg('rect', {x: i * 16 + 4, y: 41 - height, width: 7, height, rx: 3.5,
          class: count ? 'week-bar' : 'week-bar empty-bar'}));
      });
      document.getElementById('home-tiles').replaceChildren(retry,
        region('section', 'home-tile week-tile', chart, el('h2', '今週'), el('p', weekly + '問', 'tile-value')));

      if (keepDaily) return;
      hero.dataset.accent = latest?.code ?? daily?.subject ?? 'a';
      hero.className = 'home-hero color-surface ' + (latest ? 'resume-hero' : 'daily-hero');
      document.body.dataset.accent = hero.dataset.accent;
      if (latest) {
        const {code, group, resume, saved, set, done, total} = latest;
        const link = region('a', 'resume-link', region('span', 'play-icon', icon('play')), el('span', '続きから'));
        link.href = './' + code + '/?' + (group === 'review' ? 'review=1' : 'group=' + group) + (resume ? '&resume=1' : '');
        const setDone = resume ? saved.entries.filter(entry => typeof entry.correct === 'boolean').length : done;
        const setTotal = resume ? saved.ids.length : total;
        resumeSlot.replaceChildren(art(code), region('div', 'hero-resume-content',
          region('div', 'hero-copy', el('h2', names[code]),
            el('p', set?.title ?? groupNames[group] ?? '解き直し'), link),
          region('div', 'hero-progress', ring(setDone, setTotal, '進み具合'),
            el('span', setDone + ' / ' + setTotal + '問'))));
        dailySlot.replaceChildren(...(daily ? [dailyCard(daily, day)] : []));
      } else {
        dailySlot.replaceChildren();
        resumeSlot.replaceChildren(...(daily ? [art(daily.subject), dailyCard(daily, day)] : []));
      }
    }

    function dailyCard(q, day) {
      const key = q.group + ':' + q.id;
      const saved = load(q.subject).results[key];
      const entry = saved?.daily === day ? {selected: saved.response, correct: saved.correct, revealed: true} : {};
      const title = el('h2', '今日の1問');
      const top = region('div', 'daily-prompt',
        el('p', names[q.subject], 'daily-subject'), title, el('p', q.stem, 'daily-stem preserve'));
      const answer = el('div', undefined, 'daily-answer');
      const card = region('section', 'daily-card', top, answer);
      card.dataset.accent = q.subject;
      function render(moveFocus = false) {
        const options = choiceOptions(q, entry, () => { submit.disabled = !entry.selected?.length; });
        const submit = button('答え合わせ', () => {
          entry.correct = sameAnswers(entry.selected, q.answer);
          entry.revealed = true;
          record(q.subject, 'results', key, {correct: entry.correct, response: entry.selected, at: Date.now(), daily: day});
          render(true);
          // Update the learning totals without moving the answer or its focus.
          overview(true);
        }, 'primary', !entry.selected?.length);
        answer.replaceChildren(options);
        if (!entry.revealed) answer.append(submit);
        else {
          const verdict = feedback(q, entry, entry.correct, false, 'h3');
          answer.append(verdict);
          if (moveFocus) focusHeading(verdict.children[0]);
        }
      }
      render();
      return card;
    }

    overview();
    window.addEventListener('pageshow', event => {
      if (event.persisted || shownDay !== dayNumber(new Date())) overview();
    });
    window.addEventListener('focus', () => {
      if (shownDay !== dayNumber(new Date())) overview();
    });
    return;
  }

  if (data.groups.written.some(set => set.items.some(q => q.type === 'recall'))) groupNames.written = '練習・記述';
  const sections = groupOrder.filter(id => id==='past'||data.groups[id]?.some(set => set.items.length) || data[id]?.length);
  const activity = document.getElementById('activity');
  const side = document.getElementById('study-nav');
  const questions = Object.fromEntries(Object.entries(data.groups).map(([group, sets]) => [group,
    new Map(sets.flatMap(set => set.items.map(q => [q.id, {...q, setId: set.id, setTitle: set.title}])))]));
  let state = load(subject);
  const passages = new Map();
  const passageKey = (group, q) => JSON.stringify([group, q.setId, q.context]);
  const markerPattern = /^[（(][A-Z0-9０-９①-㊿ア-ン]+[）)]$/u;
  for (const [group, items] of Object.entries(questions)) {
    for (const q of items.values()) {
      if (!q.context || !markerPattern.test(q.stem) || !q.context.includes(q.stem)) continue;
      const key = passageKey(group, q);
      if (!passages.has(key)) passages.set(key, new Map());
      passages.get(key).set(q.stem, q);
    }
  }
  const params = new URLSearchParams(window.location?.search);
  const initialGroup = sections.includes(params.get('group')) ? params.get('group') : subject==='c'&&sections.includes('examformat')?'examformat':sections[0];
  // A unit-scoped URL is opt-in; ordinary tabs and saved progress retain their behaviour.
  let flowUnit = data.lessons?.findIndex(unit => unit.title === params.get('unit')) ?? -1;
  let group = initialGroup;
  let referenceView=params.get('scope')==='reference';
  let legacySession=false;
  let lessonIndex = -1;
  let session;
  let reviewing = false;
  let lastProgress;
  const backlog = new Map(Object.entries(questions).flatMap(([id, items]) =>
    [...items].map(([qid, q]) => [id + ':' + qid, {q, group: id, key: id + ':' + qid}])));

  function item(id) {
    return reviewing ? backlog.get(id) : {q: questions[group].get(id), group, key: group + ':' + id};
  }

  function subjectProgress() {
    const keys = [...backlog.keys()].filter(key=>isCurrent(subject,key));
    const {done, accuracy} = stats(keys, state);
    document.getElementById('subject-progress').replaceChildren(
      ring(done, keys.length, '現行対策の進み具合'),
      region('div', 'subject-score', el('strong', accuracy), el('span', '現行対策の正答率')));
  }
  document.getElementById('subject-art').replaceChildren(art(subject));
  let passageView;
  let filter = 'all';
  let shuffled = false;

  function save(section, id, value) {
    state[section][id] = value;
    state = record(subject, section, id, value) ?? state;
  }

  function panel(heading, ...body) {
    const title = el('h2', heading);
    activity.replaceChildren(region('div', 'panel', title, ...body));
    return title;
  }

  function flowLink(label, href) {
    const link = el('a', label, 'source-link');
    link.href = href;
    return link;
  }

  function unitURL(mode, unit) {
    return '?' + new URLSearchParams({group: mode, unit: unit.title}).toString();
  }

  function examMode(unit) {
    if(subject==='a'||subject==='d')return 'past';
    if(subject==='c'&&sections.includes('examformat')&&data.groups.examformat.some(set=>set.items.some(q=>q.unit===unit.title)))return 'examformat';
    return sections.includes('practice')?'practice':'mock';
  }

  // Recommended study order. Data keeps its original order so saved progress stays valid.
  const unitOrder = data.order ?? data.lessons?.map((_, i) => i) ?? [];
  const orderOf = title => unitOrder.findIndex(i => data.lessons[i].title === title);

  function unitFlow(unit, stage, score) {
    const lecture = '../lecture.html?' + new URLSearchParams({subject, unit: unit.title});
    const exam = examMode(unit);
    const examLabel = exam === 'past' ? pastLabel : exam==='examformat' ? '本試形式（新作）' : exam === 'practice' ? '独自演習' : '模試';
    const examNote=examPolicy?.note[subject]??'直近5年度・現行方式を基準にする。';
    const instruction = stage === 'quiz-result'
      ? (score >= 0.8 ? 'この単元の基礎問題全体で8割以上正解済み。次は試験形式の演習で不足を見つけよう。' : 'この単元の基礎問題全体で正解済みが8割未満。未演習の問題も解き、分からなかった仕組みをカードに戻って確認しよう。')
      : 'スライド→要点カード→単元別4択→試験形式の順。基本問題を資料なしで8割程度解けることが次の目安。';
    const links = unit.noDrill
      ? [['鑑別ナビ', unitURL('parasites', unit)], [examLabel, unitURL(exam, unit)]]
      : [['図解スライド', lecture], ['要点カード', unitURL('lessons', unit)],
        ['基礎4択', unitURL('quiz', unit)], [examLabel, unitURL(exam, unit)]];
    const body = [el('p', unit.noDrill ? 'カードで組合せと理由をつかんだら、鑑別ナビで比べ、近年の復元候補で確かめよう。' : instruction),
      region('div', 'route-links', ...links.map(([label, href], i) => flowLink('①②③④'[i] + ' ' + label, href))),
      el('p', examNote, 'muted'),
      el('p', '8割は学習の目安であり、本試験の得点を保証するものではありません。', 'muted')];
    if (stage === 'cards-top') return region('details', 'lesson-card study-flow', el('summary', 'この単元の学習ルート'), ...body);
    return region('aside', 'lesson-card study-flow', el('h3', stage === 'cards' ? '次にすること' : 'この単元の学習ルート'), ...body);
  }

  function menu() {
    const tabs = sections.map(id => {
      const short = {past: subject==='a'?'問題集':'過去問', examformat: '本試形式', practice: '予想', lessons: '要点', quiz: '4択', written: '記述', mock: '模試', parasites: '鑑別'};
      const tab = button('', () => { flowUnit = -1; referenceView=false; legacySession=false; open(id, true); }, 'menu-item');
      tab.setAttribute('aria-pressed', id === group);
      tab.setAttribute('aria-label', groupNames[id]);
      tab.append(icon(id), region('span', 'tab-text', el('span', short[id], 'tab-short'),
        el('span', groupNames[id], 'tab-full')));
      return tab;
    });
    side.replaceChildren(...tabs);
  }

  let stopCardTracker = () => {};
  function open(id, moveFocus = false) {
    stopCardTracker();
    group = id;
    lessonIndex = id === 'lessons' ? flowUnit : -1;
    session = undefined;
    filter = 'all';
    shuffled = false;
    document.body.dataset.mode = '';
    menu();
    subjectProgress();
    let heading;
    if (group === 'lessons') heading = lessons();
    else if (group === 'parasites') heading = parasites();
    else heading = setup();
    if (moveFocus) focusHeading(heading);
    return heading;
  }

  function validSaved(saved,accept) { return resumable(saved,id=>questions[group]?.has(id)&&accept(id)); }
  function inScope(id){return isCurrent(subject,group+':'+id)!==referenceView;}
  function savedSession() {
    const saved=state.sessions[referenceView?'reference:'+group:group];
    if(validSaved(saved,inScope))return saved;
    const prior=state.sessions[group];
    return referenceView&&validSaved(prior,inScope)?prior:undefined;
  }
  function saveSession() {
    session.lastActive = Date.now();
    const target=reviewing?'review':legacySession?'legacy:'+group:referenceView?'reference:'+group:group;
    const previous=state.sessions[target];
    const isExcluded=reviewing?(k=>!isCurrent(subject,k)):(id=>!isCurrent(subject,group+':'+id));
    if(target===group||target==='review'){if(Array.isArray(previous?.ids)&&previous!==session&&previous.ids.some(isExcluded)&&!state.sessions['legacy:'+target])save('sessions','legacy:'+target,previous);}
    save('sessions',target,session);
  }

  function setup() {
    document.body.dataset.mode = '';
    passageView = undefined;
    reviewing = false;
    legacySession=false;
    lastProgress = undefined;
    subjectProgress();
    const rawSets=data.groups[group]??[];
    const currentCount=rawSets.reduce((n,set)=>n+set.items.filter(q=>isCurrent(subject,group+':'+q.id)).length,0);
    const referenceCount=rawSets.reduce((n,set)=>n+set.items.filter(q=>!isCurrent(subject,group+':'+q.id)).length,0);
    const allSets=rawSets.map(set=>({...set,items:set.items.filter(q=>inScope(q.id))})).filter(set=>set.items.length);
    if (group === 'quiz' && data.order) allSets.sort((a, b) => orderOf(a.title) - orderOf(b.title));
    const selectedUnit = data.lessons?.[flowUnit];
    // Immunology's question bank spans chapters; other past-question groups are year/form based.
    const chapterGroups = [[1],[2],[3],[4,5],[6,7],[8],[9],[10],[11],[12],[13]];
    const idsForChapter = subject === 'a' && group === 'past' && selectedUnit
      ? chapterGroups[flowUnit]?.map(n => 'a-ch' + String(n).padStart(2, '0')) : null;
    const scoped = selectedUnit && group==='examformat' ? allSets.map(set=>({...set,items:set.items.filter(q=>q.unit===selectedUnit.title)})).filter(set=>set.items.length) : selectedUnit && group === 'quiz' ? allSets.filter(set => set.title === selectedUnit.title)
      : idsForChapter ? allSets.filter(set => idsForChapter.includes(set.id)) : selectedUnit && /^[e-h]$/.test(subject) && ['past','practice','written'].includes(group) ? allSets.map(set => ({...set, items:set.items.filter(q=>q.unit===selectedUnit.title)})).filter(set=>set.items.length) : allSets;
    const strictRetest=Boolean(selectedUnit&&(group==='examformat'||group==='quiz'||idsForChapter||(/^[e-h]$/.test(subject)&&['past','practice','written'].includes(group))));
    const sets = scoped.length || strictRetest ? scoped : allSets;
    const message = el('p', '', 'inline-message');
    message.setAttribute('role', 'status');

    function begin(sets) {
      const ids = sets.flatMap(set => set.items.map(q => q.id)).filter(id => {
        const key = group + ':' + id;
        if (filter === 'unanswered') return typeof state.results[key]?.correct !== 'boolean';
        if (filter === 'missed') return state.results[key]?.correct === false;
        if (filter === 'marked') return state.marks[key];
        return true;
      });
      if (!ids.length) {
        message.textContent = '条件に合う問題がありません。';
        return;
      }
      if (shuffled) {
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      }
      start(ids);
    }

    const saved = savedSession();
    const scopedIds = new Set(sets.flatMap(set => set.items.map(q => q.id)));
    const inProgress = saved && saved.ids.every(id => scopedIds.has(id)) ? saved : undefined;
    const actions = region('div', 'setup-actions');
    const old=state.sessions['legacy:'+group]??state.sessions[group];
    if(referenceView&&validSaved(old,()=>true)&&old.ids.some(id=>!isCurrent(subject,group+':'+id))&&old.ids.some(id=>isCurrent(subject,group+':'+id))){
      actions.append(button('旧範囲の途中記録から再開（参考）',()=>{legacySession=true;session=old;saveSession();focusHeading(renderQuestion());},'quiet'));
    }
    if (inProgress) {
      const currentSet = questions[group].get(inProgress.ids[inProgress.index]).setTitle;
      const resume = button('続きから', () => {
        session = inProgress;
        saveSession();
        focusHeading(renderQuestion());
      }, 'resume-link');
      resume.replaceChildren(
        region('span', 'resume-copy', el('strong', currentSet),
          el('small', (inProgress.index + 1) + ' / ' + inProgress.ids.length + '問')),
        region('span', 'resume-action', icon('play'), el('span', '続きから')));
      actions.append(resume);
    }
    const startAll = button(inProgress ? 'すべてのセットから始める' : group === 'mock' ? '模試を始める' : '演習を始める',
      () => begin(sets), inProgress ? 'quiet' : 'primary');
    actions.append(startAll);

    const chips = region('div', 'filter-chips');
    const unanswered = button('未演習の問題', () => setFilter('unanswered'), 'chip');
    const missed = button('間違えた問題', () => setFilter('missed'), 'chip');
    const marked = button('ブックマーク', () => setFilter('marked'), 'chip');
    const shuffle = button('シャッフル', () => {
      shuffled = !shuffled;
      shuffle.setAttribute('aria-pressed', shuffled);
    }, 'chip');
    shuffle.setAttribute('aria-pressed', shuffled);
    function setFilter(value) {
      filter = filter === value ? 'all' : value;
      updateFilters();
    }
    function updateFilters() {
      unanswered.setAttribute('aria-pressed', filter === 'unanswered');
      missed.setAttribute('aria-pressed', filter === 'missed');
      marked.setAttribute('aria-pressed', filter === 'marked');
      message.textContent = '';
    }
    updateFilters();
    chips.append(unanswered, missed, marked, shuffle);

    const progress = sets.map(set => stats(set.items.map(q => group + ':' + q.id), state));
    const next = progress.findIndex(({done}, i) => done < sets[i].items.length);
    const rows = sets.map((set, i) => {
      const {done, accuracy} = progress[i];
      const total = set.items.length;
      const row = button('', () => begin([set]), 'set-row' + (i === next ? ' next-set' : ''));
      row.append(ring(done, total, '進み具合', done === total),
        region('span', 'set-info', el('strong', referenceView?set.title:displayTitle(set.title)), el('span', done + ' / ' + total + '問', 'muted'), ...(referenceView?[el('small','参考・現行集計外','muted')]:group==='past'&&subject==='d'?[el('small','近年候補・担当一致未確認','muted')]:[])),
        el('span', '正答率 ' + accuracy, 'set-accuracy'),
        icon('right'));
      return row;
    });
    const flow = selectedUnit ? unitFlow(selectedUnit, 'setup') : null;
    const scopeNote=group==='examformat'?'近年本試の出題スタイルを参考にした新作（2026年12月28日作成）。原題・原図ではなく、今年度の担当・形式は未確認。選択は完全一致、記述・訂正は自己採点。':group==='past'?examPolicy?.note[subject]:referenceView?'過去問の年度・担当・形式に関する再検証待ち、または旧年度由来の教材です。現行対策の集計対象外です。':subject==='c'&&['practice','mock'].includes(group)?'公開教材は独自の予想・模試です。本試験原題は未収載。':null;
    const note=scopeNote?el('p',scopeNote,'exam-scope-note'):null;
    const scopeControls=referenceCount?region('div','exam-scope-controls',
      el('p','現行対策 '+currentCount+'問　・　参考 '+referenceCount+'問（集計外）','muted'),
      button(referenceView?'現行対策に戻る':'参考・旧年度・年度未確認を表示',()=>{referenceView=!referenceView;flowUnit=-1;filter='all';focusHeading(setup());},'quiet')):null;
    if(!sets.length){startAll.disabled=true;message.textContent=referenceView?'参考資料は未掲載です。':group==='past'?'直近5年度・現行担当の原題は確認中。確認できていない問題を過去問扱いしません。独自演習を利用してください。':'この単元の現行対象問題は未掲載です。';}
    const resetScope = selectedUnit ? button('全単元・全セットを表示', () => { flowUnit = -1; focusHeading(setup()); }, 'quiet') : null;
    const fallback=!referenceView&&!sets.length&&group==='past'&&sections.includes('practice')?flowLink(subject==='c'&&sections.includes('examformat')?'本試形式（新作）へ':'独自演習へ',subject==='c'&&sections.includes('examformat')?'?group=examformat':'?group=practice'):null;
    const heading=referenceView?'参考教材（現行集計外）｜'+groupNames[group]:groupNames[group];
    return panel(selectedUnit && sets !== allSets ? displayTitle(selectedUnit.title)+'｜'+heading:heading,
      ...[note,scopeControls,flow,resetScope,fallback].filter(Boolean), actions, chips, message, region('div', 'set-list', ...rows));
  }

  function start(ids) {
    lastProgress = undefined;
    session = {ids, entries: ids.map(() => ({})), index: 0, complete: false};
    saveSession();
    focusHeading(renderQuestion());
  }

  function current() {
    const id = session.ids[session.index];
    return {...item(id), entry: session.entries[session.index]};
  }

  function remember(q, entry, key) {
    const response = q.type === 'choice' ? entry.selected : entry.inputs;
    save('results', key, {correct: entry.correct, at: Date.now(), ...(response?.length && {response}), ...(key.startsWith('examformat:')&&q.checks?.length&&entry.self?{selfAssessment:{met:entry.checks?.length??0,total:q.checks.length}}:{})});
  }

  function grade(q, entry, key, correct) {
    entry.correct = correct;
    entry.revealed = true;
    remember(q, entry, key);
    saveSession();
  }

  function choices(q, entry, key, wordBank) {
    const mock = !reviewing && group === 'mock';
    const submit = button(mock ? nextLabel() : '答え合わせ', () => {
      if (mock) move(1);
      else {
        grade(q, entry, key, sameAnswers(entry.selected ?? [], q.answer));
        showAnswer();
      }
    }, 'primary', !entry.selected?.length);
    const options = choiceOptions(q, entry, () => {
      submit.disabled = !entry.selected?.length;
      saveSession();
    }, wordBank);
    const body = entry.revealed
      ? region('div', 'response-content', feedback(q, entry, entry.correct, false, null), options) : options;
    return {body, actions: entry.revealed ? [] : [submit]};
  }

  function showAnswer() {
    const heading = renderQuestion();
    focusHeading(activity.querySelector('.feedback h2') ?? heading);
  }

  function cloze(q, entry, key) {
    const form = el('form', undefined, 'cloze-form');
    form.id = 'cloze-form';
    const fields = q.answers.map((_, i) => {
      const input = el('input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.required = true;
      input.value = entry.inputs?.[i] ?? '';
      input.readOnly = Boolean(entry.revealed);
      form.append(field('空欄 ' + (i + 1), input));
      input.oninput = () => {
        entry.inputs = fields.map(field => field.value);
        saveSession();
      };
      return input;
    });
    const actions = [];
    if (!entry.revealed) {
      const submit = button('答え合わせ', undefined, 'primary');
      submit.type = 'submit';
      submit.setAttribute('form', form.id);
      form.onsubmit = event => {
        event.preventDefault();
        const answers = fields.map(field => norm(field.value));
        if (answers.some(answer => !answer)) {
          fields[answers.indexOf('')].focus();
          return;
        }
        grade(q, entry, key, q.answers.every((accepted, i) => accepted.some(text => norm(text) === answers[i])));
        showAnswer();
      };
      actions.push(reveal(entry), submit);
    } else if (entry.correct === undefined || entry.self) {
      form.append(model(q, entry, key, '答え', clozeAnswer(q)));
    } else {
      form.append(feedback(q, entry, entry.correct, false, null));
    }
    return {body: form, actions};
  }

  function reveal(entry, text = '答えを見る') {
    return button(text, () => {
      entry.revealed = true;
      saveSession();
      showAnswer();
    });
  }

  function model(q, entry, key, label, answer) {
    const box = region('section', 'feedback', el('h2', label), el('p', answer, 'preserve'));
    if (q.explanation) box.append(el('p', q.explanation, 'preserve'));
    const answerDiagram=questionFigure(q.answerFigure,'解説図');
    if(answerDiagram)box.append(answerDiagram);
    if(q.sourceUrl&&q.sourceUrl.startsWith('https://openstax.org/'))box.append(sources([{url:q.sourceUrl,label:'参考：OpenStax Anatomy and Physiology 2e'}]));
    box.append(...understanding(q));
    const rubric=key.startsWith('examformat:')&&q.checks?.length;
    const scoreText=rubric?el('p','','muted'):null;
    const renderScore=()=>{if(scoreText)scoreText.textContent='自己採点：'+(entry.checks?.length??0)+' / '+q.checks.length+'項目';};
    if (q.checks?.length) {
      const list = region('fieldset', 'checks', el('legend', '採点の要点'));
      if(rubric)list.append(el('p','解答に含まれていた項目をチェックしてください。'));
      for (const [i, text] of q.checks.entries()) {
        const check = el('input');
        check.type = 'checkbox';
        check.checked = Boolean(entry.checks?.includes(i));
        if(rubric&&entry.correct!==undefined)check.disabled=true;
        check.onchange = () => {
          const checked = entry.checks ?? [];
          entry.checks = check.checked ? [...checked, i] : checked.filter(value => value !== i);
          renderScore();
          saveSession();
        };
        list.append(region('label', 'check-row', check, el('span', text)));
      }
      box.append(list);
      if(rubric){renderScore();box.append(scoreText,el('p','全項目達成で正解。部分達成は記録しますが、正答率には含めません。','muted'));}
    }
    if (entry.correct === undefined) {
      box.append(rubric?region('div','actions',button('自己採点を確定',()=>rate((entry.checks?.length??0)===q.checks.length),'primary')):region('div', 'actions',
        button('できた', () => rate(true), 'primary'), button('できなかった', () => rate(false))));
    } else {
      const rating = el('p', entry.correct ? '○ できた' : '× できなかった', 'rating');
      box.append(rating);
    }
    function rate(correct) {
      entry.self = true;
      grade(q, entry, key, correct);
      renderQuestion();
      focusHeading(activity.querySelector('.rating'));
    }
    return box;
  }

  function writtenResponse(q, entry, key) {
    const box = el('div', undefined, 'response-content');
    if (q.type === 'written') {
      const input = el('textarea');
      input.rows = 5;
      input.value = state.drafts[key] ?? '';
      input.oninput = () => {
        save('drafts', key, input.value);
        saveSession();
      };
      box.append(field('解答欄', input));
    }
    const label = q.type === 'written' ? '解答例' : '答え';
    if (entry.revealed) box.append(model(q, entry, key, label, q.model));
    return {body: box, actions: entry.revealed ? [] : [reveal(entry, label + 'を見る')]};
  }

  function contextFor(q, questionGroup) {
    if (!q.context) return {};
    const bank = q.options && '\n語群\n' + q.options.join(', ');
    const wordBank = Boolean(bank && q.context.endsWith(bank));
    const text = wordBank ? q.context.slice(0, -bank.length) : q.context;
    const markers = passages.get(passageKey(questionGroup, q));
    const responses = new Map();
    if (markers) {
      const indices = new Map(session.ids.map((id, index) => [id, index]));
      for (const [marker, item] of markers) {
        const index = indices.get(reviewing ? questionGroup + ':' + item.id : item.id);
        const entry = session.entries[index];
        const saved = state.results[questionGroup + ':' + item.id]?.response;
        // A fresh attempt starts with empty blanks for the questions it contains.
        const response = entry ? (entry.revealed || (!reviewing && group === 'mock') ? entry.selected ?? entry.inputs : undefined) : saved;
        const answer = (item.options ? response?.map(i => item.options[i]) : response)?.filter(Boolean).join(' ／ ');
        if (answer) responses.set(marker, answer);
      }
    }
    const lines = text.split('\n');
    let active;
    const paragraphs = lines.map((line, index) => {
      const paragraph = el('p', undefined, 'preserve');
      if (!markers || (index === 0 && lines.length > 1 && /^(?:次の|以下の)/u.test(line))) {
        paragraph.append(line);
        return paragraph;
      }
      for (const part of line.split(/([（(][A-Z0-9０-９①-㊿ア-ン]+[）)])/gu)) {
        if (markers.has(part)) {
          const current = q.stem === part;
          const answer = responses.get(part);
          const blank = el(current ? 'mark' : 'span', part, current ? 'blank active-blank' : 'blank');
          if (current) {
            blank.setAttribute('aria-current', 'true');
            active ??= blank;
          }
          if (answer) blank.append(el('span', ' ' + answer, 'blank-answer'));
          paragraph.append(blank);
        } else {
          paragraph.append(part);
        }
      }
      return paragraph;
    });
    const passage = region('div', 'passage', ...paragraphs);
    passage.tabIndex = 0;
    passage.setAttribute('role', 'region');
    passage.setAttribute('aria-label', '共通文の本文');
    const context = region('details', 'context', el('summary', '共通文'), passage);
    context.open = true;
    return {context, wordBank, passage, active, key: passageKey(questionGroup, q)};
  }

  function questionTitle(q, index = session.index) {
    return q.label ?? q.no ?? ('問' + (index + 1));
  }

  function nextLabel() {
    return session.index === session.ids.length - 1 ? '結果を見る' : '次へ';
  }

  function renderQuestion() {
    document.body.dataset.mode = 'question';
    const {q, entry, key, group: questionGroup} = current();
    const view = contextFor(q, questionGroup);
    const {context, wordBank, passage, active} = view;
    const bookmark = iconButton('ブックマーク', 'mark', () => {
      save('marks', key, !state.marks[key]);
      markLabel();
    }, 'bookmark');
    function markLabel() {
      bookmark.setAttribute('aria-pressed', Boolean(state.marks[key]));
    }
    markLabel();
    const close = iconButton('閉じる', 'x', () => focusHeading(setup()), 'close');
    const title = el('h1', questionTitle(q), 'question-title');
    const count = el('span', (session.index + 1) + ' / ' + session.ids.length, 'question-count');
    count.id = 'question-position';
    title.setAttribute('aria-describedby', count.id);
    const percent = 100 * (session.index + 1) / session.ids.length;
    const progress = svg('svg', {viewBox: '0 0 100 10', preserveAspectRatio: 'none',
      class: 'question-meter', role: 'progressbar', 'aria-label': '問題番号',
      'aria-valuemax': session.ids.length, 'aria-valuemin': 0, 'aria-valuenow': session.index + 1});
    const track = svg('line', {x1: 0, y1: 5, x2: 100, y2: 5, class: 'meter-track'});
    const fill = svg('line', {x1: 0, y1: 5, x2: percent, y2: 5, class: 'meter-fill'});
    const moving = lastProgress !== percent && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (moving) fill.append(svg('animate', {attributeName: 'x2', from: lastProgress ?? 0, to: percent,
      dur: '260ms', calcMode: 'spline', keySplines: '.15 .65 .25 1'}));
    progress.append(track, fill);
    const controls = region('div', 'question-top',
      region('div', 'question-toolbar', close, region('div', 'question-heading', title, count), bookmark),
      progress);
    const category=keyStatus(subject,key);
    const sourceLabel=questionGroup==='examformat'?'本試形式・新作（原題ではありません）':category==='reference'?'参考・現行集計外':category==='candidate'?'近年候補・担当一致未確認':category==='course'?'講義問題集（年度原題ではない）':'';
    const meta = [sourceLabel, category==='reference'?q.setTitle:displayTitle(q.setTitle), displayTitle(q.unit)].filter((value, index, all) => value && value !== title.textContent && all.indexOf(value) === index);
    const stem = el('p', q.stem, 'stem preserve');
    if (active) stem.classList.add('visually-hidden');
    if (q.type === 'cloze') {
      stem.replaceChildren(...q.stem.split(/([（(][ 　]+[）)])/gu).map((part, i) =>
        i % 2 ? el('mark', part, 'blank active-blank') : part));
    }
    const response = q.type === 'choice' ? choices(q, entry, key, wordBank) :
      q.type === 'cloze' ? cloze(q, entry, key) : writtenResponse(q, entry, key);
    const prompt = region('div', 'question-prompt',
      ...(meta.length ? [el('p', meta.join(' · '), 'question-meta')] : []),
      ...(!context || active ? [stem] : []));
    const diagram=questionFigure(q.figure,'設問図');
    if(diagram)prompt.append(diagram);
    let content;
    if (context) {
      const answer = region('div', 'question-response', ...(active ? [] : [stem]), response.body);
      content = region('div', shortWordBank(q) ? 'question-split word-bank-layout' : 'question-split',
        region('div', 'question-reading', prompt, context), answer);
    } else {
      content = region('div', 'question-single', prompt, response.body);
    }

    const previous = iconButton('前へ', 'left', () => move(-1), 'previous', session.index === 0);
    const graded = typeof entry.correct === 'boolean' && (reviewing || group !== 'mock');
    if (graded) response.actions.push(button(nextLabel(), () => move(1), 'primary'));
    const verdict = graded && !entry.self ? [verdictHeading(entry.correct, 'h2')] : [];
    const footer = region('div', 'question-footer' + (verdict.length ? ' feedback ' + (entry.correct ? 'correct' : 'incorrect') : ''),
      ...verdict, region('div', 'question-nav', previous, region('div', 'question-actions', ...response.actions)));
    const scroll = region('div', 'question-scroll', content);
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', '問題と解答');
    const samePassage = context && view.key === passageView?.key;
    const scrollTop = samePassage ? passageView.passage.scrollTop : 0;
    if (samePassage && (!active || q.stem === passageView.marker)) context.open = passageView.context.open;
    passageView = context ? {...view, marker: q.stem} : undefined;
    activity.replaceChildren(region('div', 'question-shell', controls, scroll, footer));
    if (moving) {
      content.animate?.([{transform: 'translateX(9px)', opacity: .65}, {transform: 'translateX(0)', opacity: 1}],
        {duration: 190, easing: 'ease-out'});
    }
    lastProgress = percent;
    if (context?.open) passage.scrollTop = scrollTop;
    if (context?.open && active?.getBoundingClientRect) {
      const blank = active.getBoundingClientRect();
      const visible = passage.getBoundingClientRect();
      if (blank.top < visible.top || blank.bottom > visible.bottom - 12) {
        passage.scrollTop += blank.top - visible.top - 44;
      }
    }
    return title;
  }

  function move(by) {
    if (session.index + by === session.ids.length) {
      session.complete = true;
      if (!reviewing && group === 'mock') {
        session.ids.forEach((id, i) => {
          const q = questions[group].get(id);
          const entry = session.entries[i];
          entry.correct = sameAnswers(entry.selected ?? [], q.answer);
          remember(q, entry, group + ':' + id);
        });
      }
      saveSession();
      focusHeading(summary());
      return;
    }
    session.index += by;
    saveSession();
    focusHeading(renderQuestion());
  }

  function summary() {
    document.body.dataset.mode = 'result';
    const total = session.ids.length;
    const correct = session.entries.filter(entry => entry.correct).length;
    const missed = session.ids.filter((_, i) => session.entries[i].correct === false);
    const buttons = region('div', 'actions result-actions');
    if (missed.length) buttons.append(button('間違えた問題だけもう一度', () => start(missed), 'primary'));
    buttons.append(button('演習一覧へ', () => focusHeading(setup()), missed.length ? undefined : 'primary'));
    const entries = session.ids.map((id, i) => {
      const entry = session.entries[i];
      const {q} = item(id);
      return {q, entry, title: questionTitle(q, i)};
    });
    function reviewList(title, entries) {
      return region('section', 'result-list', el('h2', title), ...entries.map(({q, entry, title}) =>
        region('details', 'result-item',
          region('summary', '', el('span', title, 'result-number'), el('span', q.setTitle)),
          ...(q.context ? [el('p', q.context, 'preserve')] : []),
          el('p', q.stem, 'preserve'), ...[questionFigure(q.figure,'設問図')].filter(Boolean), feedback(q, entry, entry.correct, true), ...(q.checks?.length&&entry.self?[el('p','自己採点：'+q.checks.filter((_, i) => entry.checks?.includes(i)).length+' / '+q.checks.length+'項目','muted'),
            ...(group==='examformat'&&!reviewing ? [region('ul', 'preserve', ...q.checks.map((text, i) => el('li', (entry.checks?.includes(i) ? '達成：' : '次回の重点：') + text)))] : [])]:[]))));
    }
    const wrong = session.entries.filter(entry => entry.correct === false &&
      (reviewing || group !== 'mock' || entry.selected?.length)).length;
    const unanswered = total - correct - wrong;
    const parts = [['正解', correct, 'correct'], ['間違い', wrong, 'incorrect'], ['未回答', unanswered, 'unanswered']];
    const bar = svg('svg', {viewBox: '0 0 100 10', preserveAspectRatio: 'none', class: 'score-bar',
      role: 'img', 'aria-label': parts.map(([label, count]) => label + ' ' + count + '問').join('、')});
    let x = 0;
    for (const [_, count, kind] of parts) {
      const width = 100 * count / total;
      if (count) bar.append(svg('rect', {x, y: 0, width, height: 10, class: kind}));
      x += width;
    }
    const body = [region('div', 'result-score',
      region('div', 'result-dial', ring(correct, total, '正答率'), el('span', '正答率'), el('p', correct + ' / ' + total + '問')),
      bar, region('div', 'score-tiles', ...parts.slice(0, 2).map(([label, count, kind]) =>
        region('div', 'score-tile ' + kind, icon(kind === 'correct' ? 'check' : 'x'), el('span', label), el('strong', count + '問')))),
      ...(unanswered ? [el('p', '未回答 ' + unanswered + '問', 'muted')] : [])), buttons];
    if (!reviewing && group === 'quiz' && data.lessons?.[flowUnit]) {
      const unit = data.lessons[flowUnit];
      const unitIds = data.groups.quiz.filter(set => set.title === unit.title).flatMap(set => set.items.map(q => q.id)).filter(id=>isCurrent(subject,'quiz:'+id));
      const unitCorrect = unitIds.filter(id => state.results['quiz:' + id]?.correct === true).length;
      body.push(unitFlow(unit, 'quiz-result', unitIds.length ? unitCorrect / unitIds.length : 0));
    }
    if (missed.length) body.push(reviewList('間違えた問題', entries.filter(({entry}) => !entry.correct)));
    // Exam-format written rubric achievements are informative, not official exam points.
    if (!reviewing && group === 'examformat') {
      const rubricRows = entries.filter(({q}) => q.type === 'written' && q.checks?.length);
      if (rubricRows.length) {
        const assessed = rubricRows.filter(({entry}) => entry.self && typeof entry.correct === 'boolean');
        const possible = rubricRows.reduce((n, {q}) => n + q.checks.length, 0);
        const met = assessed.reduce((n, {q, entry}) => n + q.checks.filter((_, i) => entry.checks?.includes(i)).length, 0);
        body.push(region('section', 'result-list', el('h2', '記述の自己採点・項目別達成'),
          region('div', 'feedback', el('p', '達成項目 ' + met + ' / ' + possible + '項目'),
            el('p', '自己採点済み ' + assessed.length + ' / ' + rubricRows.length + '問', 'muted'),
            el('p', '採点要点の自己評価です。本試験の配点・得点とは異なります。全項目達成の問題のみ上の正答数に含みます。', 'muted'))));
      }
    }
    if (!reviewing && (group === 'mock' || group === 'examformat') && correct) body.push(reviewList('正解した問題', entries.filter(({entry}) => entry.correct)));
    const title = el('h1', '結果');
    activity.replaceChildren(region('div', 'panel result-panel', title, ...body));
    return title;
  }

  function sources(entries, text) {
    if (!entries?.length && !text) return undefined;
    const block = region('details', 'sources', el('summary', '参考資料'));
    if (text) {
      const line = el('p');
      for (const part of text.split(/(https:\/\/[^\s、。）」〉]+)/gu)) {
        if (!part.startsWith('https://')) line.append(part);
        else line.append(reference(part, new URL(part).hostname));
      }
      block.append(line);
    }
    for (const {url, label} of entries ?? []) block.append(reference(url, label ?? new URL(url).hostname));
    return block;
  }

  function reference(url, text) {
    const link = el('a', text, 'source-link');
    if (new URL(url).protocol === 'https:') link.href = url;
    link.rel = 'noreferrer';
    return link;
  }

  function lessons() {
    stopCardTracker();
    document.body.dataset.mode = '';
    if (lessonIndex < 0) {
      const items = unitOrder.map((i, place) => {
        const unit = data.lessons[i];
        const done = unit.cards.filter(card => state.cards[i + ':' + card.title]).length;
        const control = button('', () => {
          lessonIndex = i;
          focusHeading(lessons());
        }, 'set-row unit-choice');
        control.append(ring(done, unit.cards.length, '確認済み', done === unit.cards.length),
          region('span', 'set-info', el('strong', (place + 1) + '. ' + displayTitle(unit.title)),
            ...(unit.summary ? [el('span', unit.summary, 'unit-summary')] : []),
            el('span', done + ' / ' + unit.cards.length + '枚', 'muted')),
          icon('right'));
        return control;
      });
      const refs = sources(data.refs);
      return panel('要点カード', el('p', '上から順に進めると、前の単元が次の土台になります。', 'muted'),
        region('div', 'unit-list', ...items), ...[refs].filter(Boolean));
    }
    const unit = data.lessons[lessonIndex];
    const recallParts = [];
    const jumps = [];
    const cards = unit.cards.map(card => {
      const body = cardText(card);
      if (card.image) {
        const image = el('img');
        image.alt = card.artAlt ?? card.title;
        image.src = '../' + card.image;
        image.loading = 'lazy';
        const figure=region('figure', 'lesson-figure', image, el('figcaption', card.artCaption));
        window.enhanceStudyFigure?.(figure,{title:displayTitle(card.title),showAlt:true});
        body.push(figure);
      }
      if (card.diagram) {
        const list = el(card.diagram.kind === 'flow' ? 'ol' : 'ul', undefined, card.diagram.kind === 'flow' ? 'flow' : 'compare');
        for (const node of card.diagram.nodes) list.append(region('li','', el('strong',node.label), ...(node.detail?[el('span',node.detail)]:[])));
        body.push(region('figure', 'card-visual', el('figcaption', card.diagram.caption), list));
      }
      if (card.visual) {
        const visual = el('div');
        visual.innerHTML = renderCardVisual(card.visual);
        const chart=visual.querySelector('figure');
        if(chart)window.enhanceStudyFigure?.(chart,{title:card.visual.title});
        body.push(visual);
      }
      if (card.flow) body.push(...cardFlow(card.flow));
      if (card.contrast) body.push(region('div', 'card-note', el('small', '押さえるポイント'), el('p', card.contrast, 'preserve')));
      if (card.myth) body.push(region('div', 'card-note card-myth', el('small', 'よくある誤解'), el('p', card.myth)));
      const content = region('div', 'card-body', ...body);
      const show = button('内容を見る', () => {
        content.hidden = false;
        show.hidden = true;
      }, 'recall-button');
      show.hidden = true;
      recallParts.push({content, show});
      const key = lessonIndex + ':' + card.title;
      const check = el('input');
      check.type = 'checkbox';
      check.checked = Boolean(state.cards[key]);
      check.onchange = () => {
        save('cards', key, check.checked);
      };
      const article = region('article', 'lesson-card', el('h3', displayTitle(card.title)),
        el('p', '何も見ずに、このカードの内容を声に出して説明してみよう。', 'recall-hint'), show, content,
        ...(card.check ? [selfCheck(card.check)] : []),
        region('label', 'check-row', check, el('span', '確認済み')));
      const jump = button(displayTitle(card.title), () => {
        overview.open = false;
        article.scrollIntoView({block: 'start'});
      }, 'jump-link');
      const mark = () => jump.classList.toggle('done', check.checked);
      check.addEventListener('change', mark);
      mark();
      jumps.push(jump);
      return article;
    });
    const overview = region('details', 'lesson-card card-overview', el('summary', 'カード一覧（' + cards.length + '枚）'),
      region('ol', '', ...jumps.map(jump => region('li', '', jump))));
    const recall = button('説明を隠して思い出す', () => {
      const on = recall.getAttribute('aria-pressed') !== 'true';
      recall.setAttribute('aria-pressed', on);
      document.body.classList.toggle('recall-on', on);
      for (const {content, show} of recallParts) {
        content.hidden = on;
        show.hidden = !on;
      }
    }, 'chip');
    recall.setAttribute('aria-pressed', false);
    document.body.classList.remove('recall-on');
    const refs = sources(unit.refs, unit.source);
    const position = el('span', '1 / ' + cards.length + '枚', 'card-position');
    position.setAttribute('role', 'status');
    position.setAttribute('aria-live', 'polite');
    const meter = el('progress');
    meter.max = Math.max(1, cards.length);
    meter.value = 1;
    meter.setAttribute('aria-label', '要点カードの閲覧位置');
    let current = 0;
    const previous = iconButton('前のカード', 'left', () => moveCard(-1), 'card-step', true);
    const next = iconButton('次のカード', 'right', () => moveCard(1), 'card-step', cards.length <= 1);
    const bar = region('nav', 'card-position-bar', previous,
      region('div', 'card-position-main', el('small', '現在のカード'), position, meter), next);
    bar.setAttribute('aria-label', 'カード閲覧位置');
    cards.forEach((card, i) => {
      card.dataset.cardNumber = String(i + 1);
    });
    function moveCard(delta) {
      const target = cards[current + delta];
      if (!target) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({block: 'start', behavior: reduced ? 'instant' : 'smooth'});
    }
    function syncPosition() {
      if (!cards.length || typeof cards[0].getBoundingClientRect !== 'function') return;
      const readingLine = Math.min(160, (window.innerHeight || 600) * .3);
      let at = 0;
      for (let i = 0; i < cards.length; i++) {
        if (cards[i].getBoundingClientRect().top <= readingLine) at = i;
        else break;
      }
      const scrollHeight = document.documentElement?.scrollHeight;
      if (scrollHeight && window.scrollY + window.innerHeight >= scrollHeight - 2) at = cards.length - 1;
      if (current !== at) { current = at; position.textContent = current + 1 + ' / ' + cards.length + '枚'; }
      meter.value = current + 1;
      previous.disabled = current === 0;
      next.disabled = current === cards.length - 1;
    }
    let frame = 0;
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; syncPosition(); });
    };
    const heading = panel(displayTitle(unit.title), button('単元一覧へ', () => {
      flowUnit = -1;
      lessonIndex = -1;
      focusHeading(lessons());
    }, 'quiet'), ...[unit.summary && el('p', unit.summary), recall].filter(Boolean), overview, unitFlow(unit, 'cards-top'), ...cards, unitFlow(unit, 'cards'), ...[refs].filter(Boolean), bar);
    document.body.dataset.mode = 'lesson';
    syncPosition();
    if (typeof window.addEventListener === 'function' && typeof window.requestAnimationFrame === 'function') {
      window.addEventListener('scroll', schedule, {passive:true});
      window.addEventListener('resize', schedule, {passive:true});
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
      for(const card of cards) observer?.observe(card);
      stopCardTracker = () => {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        observer?.disconnect();
        if(frame) window.cancelAnimationFrame(frame);
        stopCardTracker = () => {};
      };
      schedule();
    }
    return heading;
  }

  function parasites() {
    const facets = {group: '分類', specimen: '検体', route: '感染経路', symptom: '症状'};
    const search = el('input');
    search.type = 'search';
    const fields = Object.entries(facets).map(([key, label]) => {
      const values = [...new Set(data.parasites.flatMap(row => row[key]))].sort((a, b) => a.localeCompare(b, 'ja'));
      const control = select([['', 'すべて'], ...values.map(value => [value, value])]);
      control.onchange = update;
      return {key, control, field: field(label, control)};
    });
    const count = el('p', '', 'muted');
    count.setAttribute('role', 'status');
    const list = el('div', undefined, 'catalog-list');
    search.oninput = update;

    function update() {
      const terms = search.value.trim().split(/\s+/u).map(norm);
      const rows = data.parasites.filter(row => terms.every(term => norm(row.name + row.latin).includes(term)) &&
        fields.every(({key, control}) => !control.value || [row[key]].flat().includes(control.value)));
      count.textContent = rows.length + ' / ' + data.parasites.length + '種';
      list.replaceChildren(...rows.map(row => {
        const labels = {...facets, form: '形態', host: '中間宿主', definitive: '終宿主', vector: '媒介'};
        const attributes = el('dl', undefined, 'parasite-attributes');
        for (const [key, label] of Object.entries(labels)) {
          const values = [row[key]].flat();
          if (values.length) attributes.append(el('dt', label), el('dd', values.join('、')));
        }
        const phases = region('ol', '', ...row.cycle.map(phase => el('li', phase.site + '　' + phase.title)));
        const title = region('summary', '', el('strong', row.name), el('i', row.latin));
        return region('details', 'catalog-entry', title, attributes, el('h3', '生活環'), phases,
          ...[row.note && el('p', row.note), reference(row.source, 'CDC DPDx')].filter(Boolean));
      }));
      if (!rows.length) list.append(el('p', '条件に合う種がありません。'));
    }

    update();
    return panel('鑑別ナビ', field('和名・学名', search),
      region('div', 'catalog-filters', ...fields.map(field => field.field)), count, list);
  }

  open(group);
  if (params.get('review') === '1') {
    const saved = state.sessions.review;
    const missed = [...backlog.keys()].filter(key => isCurrent(subject,key)&&state.results[key]?.correct === false);
    if (params.get('resume') === '1' && resumable(saved, id => backlog.has(id)&&isCurrent(subject,id))) {
      reviewing = true;
      session = saved;
      saveSession();
      focusHeading(renderQuestion());
    } else if (missed.length) {
      reviewing = true;
      start(missed);
    }
  } else if (params.get('resume') === '1' && savedSession()) {
    session = savedSession();
    saveSession();
    focusHeading(renderQuestion());
  }
})();
