/* Раскладка галереи: чистые функции, не зависят от страницы.
   Расстановка (home) хранит только места: { left: [[id, id], [id]], mid: [[id]], right: [[id]] }.
   measure() превращает её в координаты с ровными отступами. Единицы макета, страница = 1440.
   Блок всегда получает пропорции своей картины (или выбранного участка), поэтому сжать её нельзя. */
(function (root) {
  const GAP = 48, QUOTE = '#quote', COLNAMES = ['left', 'mid', 'right'];
  const AREA = { S: 145, M: 240, L: 360 };           // сторона квадрата той же площади
  const EDGE = { left: 630, mid: 675, right: 940 };  // левая группа прижата правым краем, остальные левым
  const START = { left: 0, mid: 85, right: 47 };
  const QUOTE_W = { left: 217, mid: 255, right: 217 }, QUOTE_X = 22, QUOTE_TOP = 35, QUOTE_BOTTOM = 32;   // цитата в середине шире колонки
  const LEFT_W = 526, MID_W = 217, SMALL_MID_W = 150, WIDE_W = 420;
  const MENU_H = 500, BESIDE_MENU_W = 225;           // справа вверху стоит меню категорий

  const ratioOf = it => (it.width * (it.crop ? it.crop.w : 1)) / (it.height * (it.crop ? it.crop.h : 1));
  const quoteHeight = (text, u, w = MID_W) => {                 // оценка; на странице site.js подставляет точный замер
    const font = Math.max(11, 18 * u), perLine = w * u / (font * .475);
    return Math.ceil(text.length / perLine * 1.04) * font * 1.47 / u;
  };

  function measure(home, works, quote, u = 1) {
    const byId = new Map(works.map(w => [w.id, w])), out = [], y = { ...START }, tail = {};
    const get = id => id === QUOTE ? (quote ? { id, quote } : null) : byId.get(id) && { ...byId.get(id), ratio: ratioOf(byId.get(id)) };
    const rows = {}; for (const c of COLNAMES) rows[c] = home[c].map(r => r.map(get).filter(Boolean)).filter(r => r.length);
    const natural = it => it.fix || AREA[it.size] * Math.sqrt(it.ratio);   // fix: точная ширина из макета, пока размер не меняли
    const box = (it, w) => { it.w = w; it.h = w / it.ratio; };
    const put = (col, row) => {
      let x = EDGE[col] - (col === 'mid' && row[0].quote ? QUOTE_X : 0), h = 0; const last = tail[col];
      if (last) y[col] += (row[0].quote ? QUOTE_TOP : last.quote ? QUOTE_BOTTOM : row[0].gap || GAP) - GAP;
      tail[col] = row[0];
      for (const it of row) {
        if (col === 'left') x -= it.w;
        out.push(Object.assign(it, { col, x, y: y[col] })); h = Math.max(h, it.h);
        x += col === 'left' ? -GAP : it.w + GAP;
      }
      y[col] += h + GAP;
    };
    const asQuote = (it, col) => { it.w = QUOTE_W[col]; it.h = api.quoteHeight(it.quote, u, it.w); };

    for (const row of rows.left) {
      if (row[0].quote) asQuote(row[0], 'left');
      else if (row.length === 1) box(row[0], Math.min(LEFT_W, natural(row[0])));
      else if (row.every(x => x.fix) && row.reduce((s, x) => s + x.fix, GAP * (row.length - 1)) <= LEFT_W + .01) row.forEach(x => box(x, x.fix));   // пара точно по макету
      else {                                          // пара: общая высота, площадь сохраняется
        const sum = row.reduce((s, x) => s + x.ratio, 0);
        const h = Math.min(Math.sqrt(row.reduce((s, x) => s + AREA[x.size] ** 2, 0) / sum), (LEFT_W - GAP * (row.length - 1)) / sum);
        row.forEach(x => box(x, h * x.ratio));
      }
      put('left', row);
    }
    const placeRight = () => {
      const it = rows.right.shift()[0];
      if (it.quote) asQuote(it, 'right');
      else if (it.size === 'L') { y.right = Math.max(y.right, MENU_H); box(it, Math.min(WIDE_W, natural(it))); } // большая только ниже меню
      else box(it, Math.min(y.right < MENU_H ? BESIDE_MENU_W : WIDE_W, natural(it)));
      put('right', [it]);
    };
    for (const [it] of rows.mid) {
      if (it.quote) asQuote(it, 'mid');
      else if (it.size === 'L') {                     // большая в середине занимает и место справа
        while (rows.right.length && y.right < y.mid) placeRight();
        y.mid = Math.max(y.mid, y.right);
        box(it, Math.min(480, natural(it))); put('mid', [it]);
        y.right = y.mid; tail.right = it; continue;
      } else box(it, Math.min(MID_W, it.fix || (it.size === 'S' ? SMALL_MID_W : MID_W)));
      put('mid', [it]);
    }
    while (rows.right.length) placeRight();
    out.sort((a, b) => Math.abs(a.y - b.y) > 60 ? a.y - b.y : b.x - a.x);   // порядок чтения: сверху вниз, справа налево
    return { items: out, ends: y, height: out.reduce((m, i) => Math.max(m, i.y + i.h), 0) };
  }

  const copy = home => Object.fromEntries(COLNAMES.map(c => [c, home[c].map(r => [...r])]));
  const ids = home => COLNAMES.flatMap(c => home[c].flat());
  function remove(home, id) {
    const h = copy(home);
    for (const c of COLNAMES) h[c] = h[c].map(r => r.filter(x => x !== id)).filter(r => r.length);
    return h;
  }
  // место: { col, before: id первой работы ряда или null } либо { col: 'left', pair: id, first }
  function place(home, id, t) {
    const h = remove(home, id), rows = h[t.col];
    if (t.pair) { const r = rows.find(r => r.includes(t.pair)); t.first ? r.unshift(id) : r.push(id); return h; }
    const i = t.before ? rows.findIndex(r => r.includes(t.before)) : -1;
    rows.splice(i < 0 ? rows.length : i, 0, [id]);
    return h;
  }
  // куда попадёт работа, если отпустить её в точке (px, py). base: размеры страницы без этой работы
  function targetAt(base, work, px, py, col = px < 651 ? 'left' : px < 916 ? 'mid' : 'right') {
    const rows = [];
    for (const it of base.items.filter(i => i.col === col)) {
      const r = rows.find(r => r.y === it.y); r ? r.items.push(it) : rows.push({ y: it.y, items: [it] });
    }
    rows.sort((a, b) => a.y - b.y).forEach(r => { r.items.sort((a, b) => b.x - a.x); r.h = Math.max(...r.items.map(i => i.h)); });
    if (col === 'left' && !work.quote && work.size !== 'L') {
      const r = rows.find(r => r.items.length === 1 && !r.items[0].quote && r.items[0].size !== 'L' && py > r.y + r.h * .2 && py < r.y + r.h * .8);
      if (r) return { col, pair: r.items[0].id, first: px > r.items[0].x + r.items[0].w / 2 };
    }
    const next = rows.find(r => py < r.y + r.h / 2);
    return { col, before: next ? next.items[0].id : null };
  }
  // место для новой работы: конец самой короткой подходящей колонки
  function append(home, work, works, quote) {
    const { ends, items } = measure(home, works, quote);
    const ok = work.size === 'L' ? ['left'] : work.size === 'S' ? ['left', 'right'] : COLNAMES;
    const col = ok.reduce((a, b) => ends[b] < ends[a] ? b : a);
    if (col === 'left' && work.size === 'S') {
      const last = home.left.at(-1), it = last && last.length === 1 && items.find(i => i.id === last[0]);
      if (it && it.size === 'S') return place(home, work.id, { col, pair: it.id, first: false });
    }
    return place(home, work.id, { col, before: null });
  }
  // автоматическая расстановка списка (категории, общая галерея, кнопка «סידור אוטומטי»)
  function arrange(list, quote) {
    let home = { left: [], mid: [], right: [] }; const queue = [...list];
    for (let n = 0; queue.length; n++) {
      home = append(home, queue.shift(), list, quote);
      if (quote && n === 2) home = place(home, QUOTE, { col: home.mid.length ? 'mid' : 'right', before: null });
    }
    if (quote && !ids(home).includes(QUOTE)) home = place(home, QUOTE, { col: 'mid', before: null });
    return home;
  }
  // Насколько сетка неудачна: 0 = идеально. Меряем готовые координаты, поэтому правила видны глазами.
  function flaws(home, works, quote) {
    const { items, ends, height } = measure(home, works, quote), at = new Map(items.map(i => [i.id, i])), px = new Map(works.map(w => [w.id, w.px || Infinity]));
    const e = Object.values(ends); let bad = (Math.max(...e) - Math.min(...e)) * 3 + height * .1;      // ровный низ, без хвоста из одной колонки
    const count = { S: 0, M: 0, L: 0 };
    for (const it of items) {
      let floor = START[it.col] - GAP;
      for (const o of items) {
        if (o === it || o.x >= it.x + it.w - 1 || it.x >= o.x + o.w - 1) continue;                      // не друг над другом
        if (o.y < it.y + it.h - 1 && it.y < o.y + o.h - 1) bad += 5000;                                // наложение
        if (o.y < it.y) floor = Math.max(floor, o.y + o.h);
      }
      bad += Math.max(0, it.y - floor - GAP) * 2;                                                      // дыра над картиной
      if (it.quote) continue;
      count[it.size]++; bad += Math.max(0, it.w * .8 - px.get(it.id));                                 // маленький файл не растягиваем
    }
    const n = works.length; bad += Math.abs(count.L - n * .25) * 50 + Math.abs(count.S - n * .33) * 35; // крупные, средние и мелкие вперемешку
    for (const c of COLNAMES) {
      const rows = home[c].map(r => r.map(id => at.get(id)).filter(Boolean)).filter(r => r.length);
      rows.forEach((r, i) => {
        const up = rows[i - 1], wide = r.reduce((s, x) => s + x.w, 0);
        if (r[0].quote) { if (c === 'left') bad += 300; if (!i || i === rows.length - 1) bad += 150; return; }
        if (c === 'left' && wide < 300) bad += (300 - wide);                                           // одинокая мелкая слева
        if (!up || up[0].quote) return;
        if (c === 'left' && r.length === 1 && up.length === 1) bad += 160;                             // слева чередуем пары и одиночные
        if (r.length === 1 && up.length === 1 && Math.abs(up[0].w / r[0].w - 1) < .15) bad += 90;      // столбик одинаковой ширины
      });
    }
    return bad;
  }
  // другой вариант сетки: меняются и места, и размеры. Несколько случайных начал, каждое улучшаем мелкими правками.
  // Возвращает { home, sizes: { id: 'S' | 'M' | 'L' } }
  function suggest(list, quote, now) {
    list = list.map(w => ({ ...w, fix: 0, gap: 0 }));   // новая сетка не держится размеров из макета
    const pick = a => a[Math.floor(Math.random() * a.length)], was = JSON.stringify(now), all = [...list.map(w => w.id), ...(quote ? [QUOTE] : [])];
    const keep = { home: now, sizes: Object.fromEntries(list.map(w => [w.id, w.size])) };
    if (list.length < 2) return keep;
    const sized = z => list.map(w => ({ ...w, size: z[w.id] }));
    const fits = (h, z) => h.left.every(r => r.length < 2 || r.length === 2 && r.every(id => id !== QUOTE && z[id] !== 'L')) && h.mid.every(r => r.length < 2) && h.right.every(r => r.length < 2);
    const starts = list.length > 20 ? 2 : 8, steps = Math.max(700, Math.min(1500, Math.round(200000 / list.length ** 2))); let best = null, score = Infinity;
    for (let n = 0; n < starts; n++) {
      const mix = [...list]; for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; }
      let z = Object.fromEntries(mix.map((w, i) => [w.id, 'LSMS'[i % 4] === 'S' && i % 8 > 4 ? 'M' : 'LSMS'[i % 4]]));
      let h = arrange(mix.map(w => ({ ...w, size: z[w.id] })), quote), bad = flaws(h, sized(z), quote);
      for (let k = 0; k < steps; k++) {
        let h2 = h, z2 = z; const id = pick(all), how = Math.random();
        if (how < .35) { const other = pick(all); h2 = copy(h); for (const c of COLNAMES) h2[c] = h2[c].map(r => r.map(x => x === id ? other : x === other ? id : x)); }
        else if (how < .65) { if (id === QUOTE) continue; z2 = { ...z, [id]: pick(['S', 'M', 'L']) }; }
        else {
          const col = pick(COLNAMES), row = pick([...h[col], null]), mate = row && row.find(x => x !== id);
          h2 = place(h, id, col === 'left' && mate && Math.random() < .5 ? { col, pair: mate, first: Math.random() < .5 } : { col, before: mate || null });
        }
        if (!fits(h2, z2)) continue;
        const bad2 = flaws(h2, sized(z2), quote);
        if (bad2 < bad + 60 * Math.random() * (1 - k / steps) ** 2) { h = h2; z = z2; bad = bad2; }     // в начале пробуем смелее
      }
      if (bad < score && JSON.stringify(h) !== was) { score = bad; best = { home: h, sizes: z }; }
    }
    return best || keep;
  }
  const widthOf = (size, ratio) => AREA[size] * Math.sqrt(ratio);
  const api = { widthOf, LEFT_W, suggest, flaws, quoteHeight, measure, arrange, append, place, remove, targetAt, copy, ids, ratioOf, GAP, QUOTE, COLNAMES };
  if (typeof module !== 'undefined') module.exports = api; else root.Gallery = api;
})(typeof window !== 'undefined' ? window : globalThis);
