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

  function progress(label, count, total, suffix = '問') {
    const labelNode = el('span', label);
    const number = el('strong', count + ' / ' + total + suffix);
    const meter = el('progress');
    meter.max = total || 1;
    meter.value = count;
    meter.setAttribute('aria-label', label);
    return region('div', 'progress-block', region('div', 'progress-label', labelNode, number), meter);
  }

  const groupNames = {past: '過去問・問題集', practice: '予想問題', quiz: '4択', written: '記述', mock: '模試', lessons: '要点カード', parasites: '鑑別ナビ'};
  const groupOrder = ['past', 'practice', 'lessons', 'quiz', 'written', 'mock', 'parasites'];

  if (data.overview) {
    function overview() {
      for (const {subject, groups} of data.overview) {
        const state = load(subject);
        const hasPast = groups.past.length > 0;
        const other = [...groups.practice, ...groups.quiz, ...groups.written, ...groups.mock];
        const panels = [];
        if (hasPast) panels.push(progress('過去問・問題集', groups.past.filter(id => state.results[id]).length, groups.past.length));
        panels.push(progress(hasPast ? '予想・確認・模試' : '予想問題・4択・記述・模試', other.filter(id => state.results[id]).length, other.length));
        document.getElementById('progress-' + subject).replaceChildren(...panels);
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
    new Map(sets.flatMap(set => set.items.map(q => [q.id, {...q, setTitle: set.title}])))]));
  let state = load(subject);
  let group = sections[0];
  let lessonIndex = -1;
  let session;
  let chosenSet = '*';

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
    activity.replaceChildren(region('div', 'surface panel', title, ...body));
    return title;
  }

  function sidebar() {
    const menu = region('div', 'surface side-panel', el('h2', '学習メニュー'));
    for (const id of sections) {
      const tab = button(groupNames[id], () => open(id, true), 'menu-item');
      tab.setAttribute('aria-pressed', id === group);
      menu.append(tab);
    }
    const tracked = state.cards;
    const cardKeys = data.lessons.flatMap((unit, i) => unit.cards.map(card => i + ':' + card.title));
    side.replaceChildren(menu, region('div', 'surface side-panel',
      el('h2', '進み具合'),
      ...sections.filter(id => questions[id]).map(id => {
        const keys = [...questions[id].keys()].map(key => id + ':' + key);
        return progress(groupNames[id], keys.filter(key => state.results[key]).length, keys.length);
      }), progress('要点カード', cardKeys.filter(key => tracked[key]).length, cardKeys.length, '枚')));
  }

  function open(id, moveFocus = false) {
    group = id;
    lessonIndex = -1;
    chosenSet = '*';
    session = undefined;
    sidebar();
    let heading;
    if (group === 'lessons') heading = lessons();
    else if (group === 'parasites') heading = parasites();
    else heading = setup();
    if (moveFocus) focusHeading(heading);
    return heading;
  }

  function savedSession() {
    const saved = state.sessions[group];
    if (!saved?.ids?.length || !Array.isArray(saved.entries) || saved.complete) return undefined;
    if (saved.ids.some(id => !questions[group].has(id))) return undefined;
    if (!Number.isInteger(saved.index) || saved.index < 0 || saved.index >= saved.ids.length) return undefined;
    return saved;
  }

  function setup() {
    const sets = data.groups[group].filter(set => set.items.length);
    const total = questions[group].size;
    const options = [['*', 'すべて（' + total + '問）'], ...sets.map(set => [set.id, set.title + '（' + set.items.length + '問）'])];
    const scope = select(options, chosenSet);
    scope.onchange = () => { chosenSet = scope.value; };
    const filter = select([['all', 'すべて'], ['missed', '間違えた問題だけ'], ['marked', 'ブックマークだけ']]);
    const order = select([['ordered', '問題順'], ['shuffle', 'シャッフル']]);
    const message = el('p', '', 'inline-message');
    message.setAttribute('role', 'status');
    const inProgress = savedSession();
    const actions = region('div', 'actions');
    if (inProgress) actions.append(button('続きから（' + (inProgress.index + 1) + ' / ' + inProgress.ids.length + '）', () => {
      session = inProgress;
      focusHeading(renderQuestion());
    }, 'primary'));

    actions.append(button(inProgress ? '最初から解く' : group === 'mock' ? '模試を始める' : '演習を始める', () => {
      const selected = sets.filter(set => scope.value === '*' || scope.value === set.id);
      const ids = selected.flatMap(set => set.items.map(q => q.id)).filter(id => {
        const key = group + ':' + id;
        if (group === 'mock' || filter.value === 'all') return true;
        if (filter.value === 'missed') return state.results[key]?.correct === false;
        return state.marks[key];
      });
      if (!ids.length) {
        message.textContent = '条件に合う問題がありません。';
        return;
      }
      if (order.value === 'shuffle') {
        for (let i = ids.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ids[i], ids[j]] = [ids[j], ids[i]];
        }
      }
      start(ids);
    }, inProgress ? undefined : 'primary'));

    const inputs = region('div', 'setup-fields',
      field('セット', scope), field('出題範囲', filter), field('出題順', order));
    const details = group === 'mock' ? [el('p', total + '問。最後にまとめて答え合わせします。', 'muted')]
      : [inputs];
    return panel(groupNames[group], ...details, actions, message);
  }

  function start(ids) {
    session = {ids, entries: ids.map(() => ({})), index: 0, complete: false};
    save('sessions', group, session);
    focusHeading(renderQuestion());
  }

  function current() {
    const id = session.ids[session.index];
    return {q: questions[group].get(id), entry: session.entries[session.index], key: group + ':' + id};
  }

  function grade(entry, key, correct) {
    entry.correct = correct;
    entry.revealed = true;
    save('results', key, {correct});
    save('sessions', group, session);
    sidebar();
  }

  function sameAnswers(a, b) {
    return a.length === b.length && b.every(value => a.includes(value));
  }

  function feedback(q, entry, correct, review = false) {
    const title = el('h3', correct ? '正解' : '不正解');
    title.setAttribute('role', 'status');
    const box = region('section', 'feedback ' + (correct ? 'correct' : 'incorrect'), title);
    if (q.type === 'choice') {
      if (review) box.append(el('p', '解答　' + entry.selected.map(i => q.options[i]).join(' ／ '), 'preserve'));
      box.append(el('p', '正答　' + q.answer.map(i => q.options[i]).join(' ／ '), 'preserve'));
    }
    if (q.type === 'cloze') {
      box.append(el('p', q.answers.map((answers, i) => (i + 1) + '　' + answers.join(' ／ ')).join('\n'), 'preserve'));
    }
    if (q.explanation) box.append(el('p', q.explanation, 'preserve'));
    return box;
  }

  function choices(q, entry, key) {
    const multiple = q.answer.length > 1;
    const mock = group === 'mock';
    const selected = entry.selected ?? [];
    const options = region('fieldset', 'choices', el('legend', multiple ? '当てはまるものを選ぶ' : '1つ選ぶ'));
    const submit = button('答え合わせ', () => {
      grade(entry, key, sameAnswers(entry.selected, q.answer));
      showAnswer();
    }, 'primary', !selected.length);
    for (const [i, text] of q.options.entries()) {
      let option;
      if (!multiple) {
        option = button(text, () => {
          entry.selected = [i];
          if (mock) {
            save('sessions', group, session);
            move(1);
          } else {
            grade(entry, key, sameAnswers(entry.selected, q.answer));
            showAnswer();
          }
        }, 'choice preserve', entry.revealed);
        if (entry.revealed && q.answer.includes(i)) option.classList.add('right-choice');
        if (entry.revealed && selected.includes(i) && !q.answer.includes(i)) option.classList.add('wrong-choice');
        if (selected.includes(i)) option.setAttribute('aria-pressed', 'true');
      } else {
        const toggle = el('input');
        toggle.type = 'checkbox';
        toggle.checked = selected.includes(i);
        toggle.disabled = entry.revealed;
        option = region('label', 'choice', toggle, el('span', text, 'preserve'));
        toggle.onchange = () => {
          entry.selected = toggle.checked ? [...(entry.selected ?? []), i] : entry.selected.filter(value => value !== i);
          save('sessions', group, session);
          submit.disabled = !entry.selected.length;
        };
        if (entry.revealed && q.answer.includes(i)) option.classList.add('right-choice');
        if (entry.revealed && selected.includes(i) && !q.answer.includes(i)) option.classList.add('wrong-choice');
      }
      options.append(option);
    }
    if (entry.revealed) options.append(feedback(q, entry, entry.correct));
    else if (multiple) options.append(submit);
    return options;
  }

  function showAnswer() {
    const heading = renderQuestion();
    focusHeading(activity.querySelector('.feedback h3') ?? heading);
  }

  function cloze(q, entry, key) {
    const form = el('form');
    const fields = q.answers.map((_, i) => {
      const input = el('input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.required = true;
      input.value = entry.inputs?.[i] ?? '';
      input.disabled = Boolean(entry.revealed);
      form.append(field('空欄 ' + (i + 1), input));
      input.oninput = () => {
        entry.inputs = fields.map(field => field.value);
        save('sessions', group, session);
      };
      return input;
    });
    if (!entry.revealed) {
      const submit = button('答え合わせ', undefined, 'primary');
      submit.type = 'submit';
      form.onsubmit = event => {
        event.preventDefault();
        const answers = fields.map(field => norm(field.value));
        if (answers.some(answer => !answer)) {
          fields[answers.indexOf('')].focus();
          return;
        }
        grade(entry, key, q.answers.every((accepted, i) => accepted.some(text => norm(text) === answers[i])));
        showAnswer();
      };
      form.append(region('div', 'actions', submit, reveal(entry)));
    } else if (entry.correct === undefined || entry.self) {
      form.append(model(q, entry, key, '答え', q.answers.map((answers, i) =>
        (i + 1) + '　' + answers.join(' ／ ')).join('\n')));
    } else {
      form.append(feedback(q, entry, entry.correct));
    }
    return form;
  }

  function reveal(entry, text = '答えを見る') {
    return button(text, () => {
      entry.revealed = true;
      save('sessions', group, session);
      showAnswer();
    });
  }

  function model(q, entry, key, label, answer) {
    const box = region('section', 'feedback', el('h3', label), el('p', answer, 'preserve'));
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
          save('sessions', group, session);
        };
        list.append(region('label', 'check-row', check, el('span', text)));
      }
      box.append(list);
    }
    if (entry.correct === undefined) {
      box.append(region('div', 'actions',
        button('できた', () => rate(true), 'primary'), button('できなかった', () => rate(false))));
    } else {
      const rating = el('p', entry.correct ? '自己採点　できた' : '自己採点　できなかった', 'rating');
      rating.setAttribute('role', 'status');
      box.append(rating);
    }
    function rate(correct) {
      entry.self = true;
      grade(entry, key, correct);
      renderQuestion();
      focusHeading(activity.querySelector('.rating'));
    }
    return box;
  }

  function writtenResponse(q, entry, key) {
    const box = el('div');
    if (q.type === 'written') {
      const input = el('textarea');
      input.rows = 5;
      input.value = state.drafts[key] ?? '';
      input.oninput = () => save('drafts', key, input.value);
      box.append(field('解答欄', input));
    }
    const label = q.type === 'written' ? '解答例' : '答え';
    if (entry.revealed) box.append(model(q, entry, key, label, q.model));
    else box.append(region('div', 'actions', reveal(entry, label + 'を見る')));
    return box;
  }

  function renderQuestion() {
    const {q, entry, key} = current();
    const title = q.label ?? q.no ?? (group === 'mock' ? '模試' : q.unit ?? groupNames[group]);
    const meter = progress(q.setTitle, session.index + 1, session.ids.length);
    const meta = q.unit && q.unit !== title ? el('p', q.unit, 'muted') : undefined;
    const context = q.context ? region('details', 'context',
      el('summary', '共通文・語群'), el('p', q.context, 'preserve')) : undefined;
    if (context) context.open = true;
    const bookmark = button('', () => {
      save('marks', key, !state.marks[key]);
      markLabel();
    }, 'quiet bookmark');
    function markLabel() {
      bookmark.textContent = state.marks[key] ? '★ ブックマーク済み' : '☆ ブックマーク';
      bookmark.setAttribute('aria-pressed', Boolean(state.marks[key]));
    }
    markLabel();
    const controls = region('div', 'question-toolbar', button('演習一覧', () => focusHeading(setup()), 'quiet'), bookmark);
    const body = [meter, controls, meta, context, el('p', q.stem, 'stem preserve')].filter(Boolean);
    if (q.type === 'choice') body.push(choices(q, entry, key));
    else if (q.type === 'cloze') body.push(cloze(q, entry, key));
    else body.push(writtenResponse(q, entry, key));

    const last = session.index === session.ids.length - 1;
    const previous = button('前の問題', () => move(-1), undefined, session.index === 0);
    const next = group === 'mock' || entry.correct === undefined ? [] :
      [button(last ? '結果を見る' : '次の問題', () => move(1), 'primary')];
    body.push(region('div', 'actions question-nav', previous, ...next));
    return panel(title, ...body);
  }

  function move(by) {
    if (session.index + by === session.ids.length) {
      session.complete = true;
      if (group === 'mock') {
        session.ids.forEach((id, i) => {
          const q = questions[group].get(id);
          const entry = session.entries[i];
          entry.correct = sameAnswers(entry.selected, q.answer);
          save('results', group + ':' + id, {correct: entry.correct});
        });
      }
      save('sessions', group, session);
      sidebar();
      focusHeading(summary());
      return;
    }
    session.index += by;
    save('sessions', group, session);
    focusHeading(renderQuestion());
  }

  function summary() {
    const correct = session.entries.filter(entry => entry.correct).length;
    const missed = session.ids.filter((_, i) => session.entries[i].correct === false);
    const buttons = region('div', 'actions', button('演習一覧へ', () => focusHeading(setup()), 'primary'));
    if (missed.length) buttons.append(button('間違えた問題を解き直す', () => start(missed)));
    const list = group === 'mock' ? session.ids.map((id, i) => {
      const entry = session.entries[i];
      const q = questions[group].get(id);
      return region('details', 'result-item', el('summary', '問' + (i + 1) + '　' + (entry.correct ? '正解' : '不正解')),
        el('p', q.stem, 'preserve'), feedback(q, entry, entry.correct, true));
    }) : [];
    return panel('結果', el('p', correct + ' / ' + session.ids.length + '問', 'score'), buttons, ...list);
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
        sidebar();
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
})();
