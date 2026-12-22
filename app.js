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

  function meter(label, count, total) {
    const meter = el('progress');
    meter.max = total || 1;
    meter.value = count;
    meter.setAttribute('aria-label', label);
    return meter;
  }

  const groupNames = {past: '過去問・問題集', practice: '予想問題', quiz: '4択', written: '記述', mock: '模試', lessons: '要点カード', parasites: '鑑別ナビ'};
  const groupOrder = ['past', 'practice', 'lessons', 'quiz', 'written', 'mock', 'parasites'];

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

  if (data.overview) {
    function overview() {
      let latest;
      for (const {subject, groups} of data.overview) {
        const state = load(subject);
        const keys = Object.values(groups).flat();
        const {done} = stats(keys, state);
        document.getElementById('progress-' + subject).replaceChildren(
          meter('進み具合', done, keys.length),
          el('span', done + ' / ' + keys.length + '問', 'progress-label'));
        for (const [group, ids] of Object.entries(groups)) {
          if (!ids.length) continue;
          const saved = state.sessions[group];
          const keySet = new Set(ids);
          const resume = resumable(saved, id => keySet.has(group + ':' + id));
          if (!resume && !saved?.lastActive && !ids.some(id => state.results[id])) continue;
          const rank = saved?.lastActive ?? (resume ? 1 : 0);
          if (!latest || rank > latest.rank) latest = {subject, group, resume, rank, saved};
        }
      }
      const home = document.getElementById('home-resume');
      if (latest) {
        const {subject, group, resume, saved} = latest;
        const name = document.getElementById('subject-' + subject).textContent;
        const link = region('a', 'resume-link', region('span', 'resume-copy',
          el('strong', name), el('small', groupNames[group] + (resume ? ' · ' + (saved.index + 1) + ' / ' + saved.ids.length + '問' : ''))),
        el('span', '続きから', 'resume-action'));
        link.dataset.accent = subject;
        link.href = './' + subject + '/?group=' + group + (resume ? '&resume=1' : '');
        home.replaceChildren(link);
      } else {
        home.replaceChildren();
      }
    }
    overview();
    window.addEventListener('pageshow', overview);
    return;
  }

  if (data.groups.written.some(set => set.items.some(q => q.type === 'recall'))) groupNames.written = '練習・記述';
  const sections = groupOrder.filter(id => data.groups[id]?.some(set => set.items.length) || data[id]?.length);
  const activity = document.getElementById('activity');
  const side = document.getElementById('study-nav');
  const questions = Object.fromEntries(Object.entries(data.groups).map(([group, sets]) => [group,
    new Map(sets.flatMap(set => set.items.map(q => [q.id, {...q, setId: set.id, setTitle: set.title}])))]));
  let state = load(subject);
  const passages = new Map();
  const passageKey = (group, q) => JSON.stringify([group, q.setId, q.context]);
  const markerPattern = /^[（(][A-Z0-9０-９①-㊿ア-ン]+[）)]$/u;
  const shortWordBank = q => q.options?.length >= 12 && q.options.every(text => text.length <= 16);
  for (const [group, items] of Object.entries(questions)) {
    for (const q of items.values()) {
      if (!q.context || !markerPattern.test(q.stem) || !q.context.includes(q.stem)) continue;
      const key = passageKey(group, q);
      if (!passages.has(key)) passages.set(key, new Map());
      passages.get(key).set(q.stem, q);
    }
  }
  const params = new URLSearchParams(window.location?.search);
  const initialGroup = sections.includes(params.get('group')) ? params.get('group') : sections[0];
  let group = initialGroup;
  let lessonIndex = -1;
  let session;
  let passageView;
  let filter = 'all';
  let shuffled = false;

  function save(section, id, value) {
    state[section][id] = value;
    try {
      const current = read(subject);
      current[section][id] = value;
      localStorage.setItem(keyFor(subject), JSON.stringify(current));
      state = current;
      warning.textContent = '';
    } catch {
      warning.textContent = 'この端末に記録を保存できませんでした。';
    }
  }

  function focusHeading(heading) {
    heading.tabIndex = -1;
    heading.focus();
  }

  function panel(heading, ...body) {
    const title = el('h2', heading);
    activity.replaceChildren(region('div', 'panel', title, ...body));
    return title;
  }

  function menu() {
    const tabs = sections.map(id => {
      const tab = button(groupNames[id], () => open(id, true), 'menu-item');
      tab.setAttribute('aria-pressed', id === group);
      return tab;
    });
    side.replaceChildren(...tabs);
    // The tab strip clips its own overflow, including on narrow screens.
    const selected = tabs[sections.indexOf(group)];
    if (selected?.offsetLeft < side.scrollLeft || selected?.offsetLeft + selected?.offsetWidth > side.scrollLeft + side.clientWidth) {
      side.scrollLeft = selected.offsetLeft;
    }
  }

  function open(id, moveFocus = false) {
    group = id;
    lessonIndex = -1;
    session = undefined;
    filter = 'all';
    shuffled = false;
    document.body.dataset.mode = '';
    menu();
    let heading;
    if (group === 'lessons') heading = lessons();
    else if (group === 'parasites') heading = parasites();
    else heading = setup();
    if (moveFocus) focusHeading(heading);
    return heading;
  }

  function savedSession() {
    const saved = state.sessions[group];
    return resumable(saved, id => questions[group]?.has(id)) ? saved : undefined;
  }

  function saveSession() {
    session.lastActive = Date.now();
    save('sessions', group, session);
  }

  function setup() {
    document.body.dataset.mode = '';
    passageView = undefined;
    const sets = data.groups[group].filter(set => set.items.length);
    const message = el('p', '', 'inline-message');
    message.setAttribute('role', 'status');

    function begin(sets) {
      const ids = sets.flatMap(set => set.items.map(q => q.id)).filter(id => {
        const key = group + ':' + id;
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

    const inProgress = savedSession();
    const actions = region('div', 'setup-actions');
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
        el('span', '続きから', 'resume-action'));
      actions.append(resume);
    }
    const startAll = button(inProgress ? 'すべてのセットから始める' : group === 'mock' ? '模試を始める' : '演習を始める',
      () => begin(sets), inProgress ? 'quiet' : 'primary');
    actions.append(startAll);

    const chips = region('div', 'filter-chips');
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
      missed.setAttribute('aria-pressed', filter === 'missed');
      marked.setAttribute('aria-pressed', filter === 'marked');
      message.textContent = '';
    }
    updateFilters();
    chips.append(missed, marked, shuffle);

    const rows = sets.map(set => {
      const {done, accuracy} = stats(set.items.map(q => group + ':' + q.id), state);
      const row = button('', () => begin([set]), 'set-row');
      const total = set.items.length;
      const arrow = el('span', '›', 'set-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      row.append(region('span', 'set-info',
        el('strong', set.title),
        region('span', 'set-stats', el('span', '進捗 ' + done + ' / ' + total + '問'), el('span', '正答率 ' + accuracy)),
        meter('進み具合', done, total)), arrow);
      return row;
    });
    return panel(groupNames[group], actions, chips, message, region('div', 'set-list', ...rows));
  }

  function start(ids) {
    session = {ids, entries: ids.map(() => ({})), index: 0, complete: false};
    saveSession();
    focusHeading(renderQuestion());
  }

  function current() {
    const id = session.ids[session.index];
    return {q: questions[group].get(id), entry: session.entries[session.index], key: group + ':' + id};
  }

  function remember(q, entry, key) {
    const response = q.type === 'choice' ? entry.selected : entry.inputs;
    save('results', key, {correct: entry.correct, ...(response?.length && {response})});
  }

  function grade(q, entry, key, correct) {
    entry.correct = correct;
    entry.revealed = true;
    remember(q, entry, key);
    saveSession();
  }

  function sameAnswers(a, b) {
    return a.length === b.length && b.every(value => a.includes(value));
  }

  function feedback(q, entry, correct, review = false) {
    const title = el(review ? 'h3' : 'h2', correct ? '○ 正解' : '× 不正解');
    const box = region('section', 'feedback ' + (correct ? 'correct' : 'incorrect'), title);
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
    return box;
  }

  function choices(q, entry, key, wordBank) {
    const multiple = q.answer.length > 1;
    const mock = group === 'mock';
    const selected = entry.selected ?? [];
    const label = multiple ? '当てはまるものを選ぶ' : '1つ選ぶ';
    const options = region('fieldset', 'choices', el('legend', wordBank ? '語群 · ' + label : label));
    const list = region('div', shortWordBank(q) ? 'choice-list word-bank' : 'choice-list');
    const submit = button(mock ? nextLabel() : '答え合わせ', () => {
      if (mock) move(1);
      else {
        grade(q, entry, key, sameAnswers(entry.selected ?? [], q.answer));
        showAnswer();
      }
    }, 'primary', !selected.length);
    const controls = [];
    for (const [i, text] of q.options.entries()) {
      let option;
      if (!multiple) {
        option = button(text, () => {
          entry.selected = [i];
          controls.forEach((control, j) => control.setAttribute('aria-pressed', j === i));
          submit.disabled = false;
          saveSession();
        }, 'choice preserve', entry.revealed);
        option.setAttribute('aria-pressed', selected.includes(i));
        controls.push(option);
      } else {
        const toggle = el('input');
        toggle.type = 'checkbox';
        toggle.checked = selected.includes(i);
        toggle.disabled = entry.revealed;
        option = region('label', 'choice', toggle, el('span', text, 'preserve'));
        toggle.onchange = () => {
          const saved = entry.selected ?? [];
          entry.selected = toggle.checked ? [...saved, i] : saved.filter(value => value !== i);
          submit.disabled = !entry.selected.length;
          saveSession();
        };
      }
      if (entry.revealed && q.answer.includes(i)) option.classList.add('right-choice');
      if (entry.revealed && selected.includes(i) && !q.answer.includes(i)) option.classList.add('wrong-choice');
      list.append(option);
    }
    options.append(list);
    const body = entry.revealed ? region('div', 'response-content', feedback(q, entry, entry.correct), options) : options;
    return {body, actions: entry.revealed ? [] : [submit]};
  }

  function showAnswer() {
    const heading = renderQuestion();
    focusHeading(activity.querySelector('.feedback h2') ?? heading);
  }

  const clozeAnswer = q => q.answers.map((answers, i) => (i + 1) + '　' + answers.join(' ／ ')).join('\n');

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
      form.append(feedback(q, entry, entry.correct));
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
    if (q.checks?.length) {
      const list = region('fieldset', 'checks', el('legend', '採点の要点'));
      for (const [i, text] of q.checks.entries()) {
        const check = el('input');
        check.type = 'checkbox';
        check.checked = Boolean(entry.checks?.includes(i));
        check.onchange = () => {
          const checked = entry.checks ?? [];
          entry.checks = check.checked ? [...checked, i] : checked.filter(value => value !== i);
          saveSession();
        };
        list.append(region('label', 'check-row', check, el('span', text)));
      }
      box.append(list);
    }
    if (entry.correct === undefined) {
      box.append(region('div', 'actions',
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

  function contextFor(q) {
    if (!q.context) return {};
    const bank = q.options && '\n語群\n' + q.options.join(', ');
    const wordBank = Boolean(bank && q.context.endsWith(bank));
    const text = wordBank ? q.context.slice(0, -bank.length) : q.context;
    const markers = passages.get(passageKey(group, q));
    const responses = new Map();
    if (markers) {
      const indices = new Map(session.ids.map((id, index) => [id, index]));
      for (const [marker, item] of markers) {
        const index = indices.get(item.id);
        const entry = session.entries[index];
        const saved = state.results[group + ':' + item.id]?.response;
        // A fresh attempt starts with empty blanks for the questions it contains.
        const response = entry ? (entry.revealed || group === 'mock' ? entry.selected ?? entry.inputs : undefined) : saved;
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
    return {context, wordBank, passage, active, key: passageKey(group, q)};
  }

  function questionTitle(q, index = session.index) {
    return q.label ?? q.no ?? ('問' + (index + 1));
  }

  function nextLabel() {
    return session.index === session.ids.length - 1 ? '結果を見る' : '次へ';
  }

  function renderQuestion() {
    document.body.dataset.mode = 'question';
    const {q, entry, key} = current();
    const view = contextFor(q);
    const {context, wordBank, passage, active} = view;
    const bookmark = button('☆', () => {
      save('marks', key, !state.marks[key]);
      markLabel();
    }, 'icon-button bookmark');
    bookmark.setAttribute('aria-label', 'ブックマーク');
    function markLabel() {
      bookmark.textContent = state.marks[key] ? '★' : '☆';
      bookmark.setAttribute('aria-pressed', Boolean(state.marks[key]));
    }
    markLabel();
    const close = button('×', () => focusHeading(setup()), 'icon-button close');
    close.setAttribute('aria-label', '閉じる');
    const title = el('h1', questionTitle(q), 'question-title');
    const count = el('span', (session.index + 1) + ' / ' + session.ids.length, 'question-count');
    count.id = 'question-position';
    title.setAttribute('aria-describedby', count.id);
    const controls = region('div', 'question-top',
      region('div', 'question-toolbar', close, region('div', 'question-heading', title, count), bookmark),
      meter('問題番号', session.index + 1, session.ids.length));
    const meta = [q.setTitle, q.unit].filter((value, index, all) => value && value !== title.textContent && all.indexOf(value) === index);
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
    let content;
    if (context) {
      const answer = region('div', 'question-response', ...(active ? [] : [stem]), response.body);
      content = region('div', shortWordBank(q) ? 'question-split word-bank-layout' : 'question-split',
        region('div', 'question-reading', prompt, context), answer);
    } else {
      content = region('div', 'question-single', prompt, response.body);
    }

    const previous = button('前へ', () => move(-1), undefined, session.index === 0);
    if (entry.correct !== undefined && group !== 'mock') response.actions.push(button(nextLabel(), () => move(1), 'primary'));
    const footer = region('div', 'question-footer',
      region('div', 'question-nav', previous, region('div', 'question-actions', ...response.actions)));
    const scroll = region('div', 'question-scroll', content);
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', '問題と解答');
    const samePassage = context && view.key === passageView?.key;
    const scrollTop = samePassage ? passageView.passage.scrollTop : 0;
    if (samePassage && (!active || q.stem === passageView.marker)) context.open = passageView.context.open;
    passageView = context ? {...view, marker: q.stem} : undefined;
    activity.replaceChildren(region('div', 'question-shell', controls, scroll, footer));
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
      if (group === 'mock') {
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
      const q = questions[group].get(id);
      return {q, entry, title: questionTitle(q, i)};
    });
    function reviewList(title, entries) {
      return region('section', 'result-list', el('h2', title), ...entries.map(({q, entry, title}) =>
        region('details', 'result-item',
          el('summary', [q.setTitle, title].filter((value, index, all) => all.indexOf(value) === index).join(' · ')),
          ...(q.context ? [el('p', q.context, 'preserve')] : []),
          el('p', q.stem, 'preserve'), feedback(q, entry, entry.correct, true))));
    }
    const body = [region('div', 'result-score', el('span', '正答率'),
      el('p', Math.round(100 * correct / total) + '%', 'score'),
      el('p', correct + ' / ' + total + '問', 'muted'),
      meter('正答率', correct, total)), buttons];
    if (missed.length) body.push(reviewList('間違えた問題', entries.filter(({entry}) => !entry.correct)));
    if (group === 'mock' && correct) body.push(reviewList('正解した問題', entries.filter(({entry}) => entry.correct)));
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
    if (lessonIndex < 0) {
      const items = data.lessons.map((unit, i) => {
        const done = unit.cards.filter(card => state.cards[i + ':' + card.title]).length;
        return button(unit.title + '　' + done + ' / ' + unit.cards.length + '枚', () => {
          lessonIndex = i;
          focusHeading(lessons());
        }, 'unit-choice');
      });
      const refs = sources(data.refs);
      return panel('要点カード', region('div', 'unit-list', ...items), ...[refs].filter(Boolean));
    }
    const unit = data.lessons[lessonIndex];
    const cards = unit.cards.map(card => {
      const body = [el('p', card.body, 'preserve')];
      if (card.image) {
        const image = el('img');
        image.alt = card.artAlt ?? card.title;
        image.src = '../' + card.image;
        image.loading = 'lazy';
        body.push(region('figure', 'lesson-figure', image, el('figcaption', card.artCaption)));
      }
      if (card.diagram) {
        const list = el(card.diagram.kind === 'flow' ? 'ol' : 'ul');
        for (const node of card.diagram.nodes) list.append(el('li', node.label + (node.detail ? '　' + node.detail : '')));
        body.push(region('figure', 'card-visual', el('figcaption', card.diagram.caption), list));
      }
      if (card.visual) {
        const visual = el('div');
        visual.innerHTML = renderCardVisual(card.visual);
        body.push(visual);
      }
      if (card.flow) body.push(region('ul', 'card-points', ...card.flow.map(point => el('li', point))));
      if (card.contrast) body.push(el('p', card.contrast, 'card-note preserve'));
      const key = lessonIndex + ':' + card.title;
      const check = el('input');
      check.type = 'checkbox';
      check.checked = Boolean(state.cards[key]);
      check.onchange = () => {
        save('cards', key, check.checked);
      };
      return region('article', 'lesson-card', el('h3', card.title), ...body,
        region('label', 'check-row', check, el('span', '確認済み')));
    });
    const refs = sources(unit.refs, unit.source);
    return panel(unit.title, button('単元一覧へ', () => {
      lessonIndex = -1;
      focusHeading(lessons());
    }, 'quiet'), ...[unit.summary && el('p', unit.summary), refs].filter(Boolean), ...cards);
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
  if (params.get('resume') === '1' && savedSession()) {
    session = savedSession();
    saveSession();
    focusHeading(renderQuestion());
  }
})();
