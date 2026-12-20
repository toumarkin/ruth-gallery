/* Правка главной. Всё основное делается прямо на картине: выбрать, перенести, изменить размер, подвинуть внутри клетки.
   Сбоку две вкладки: картины на странице и галерея. */
(function () {
  const T = { site: 'האתר', admin: 'עריכה', demo: 'אב טיפוס · השינויים נשמרים עד לרענון העמוד',
    add: 'הוספת ציורים', undo: 'ביטול פעולה', redo: 'שחזור', suggest: 'הצעת סידור', suggested: 'זו הצעה אחת. לחצו שוב כדי לראות סידור אחר.', saved: 'נשמר', saving: 'שומר…', desk: 'מחשב', phone: 'טלפון',
    nosave: 'הדפדפן לא מאפשר שמירה. השינויים יימחקו בסגירת העמוד.',
    tabPage: n => `בעמוד (${n})`, tabGal: 'הגלריה', tip: 'לחצו על ציור בעמוד כדי לערוך אותו. גררו אותו על ציור אחר כדי להחליף ביניהם, או אל הרווח שבין הציורים כדי להעביר אותו לשם.',
    galTip: 'לחצו על ציור כדי להוסיף אותו לעמוד, ולחצו שוב כדי להסיר אותו. אפשר גם לגרור אותו ישר למקום הרצוי.', repTip: n => `בחרו ציור שיבוא במקום "${n}".`, all: 'הכול', search: 'חיפוש לפי שם', on: 'בעמוד', none: 'לא נמצאו ציורים.',
    quote: 'ציטוט', reset: 'חזרה לתוכן ההתחלתי', empty: 'מקום ריק', S: 'קטן', M: 'בינוני', L: 'גדול', size: 'גודל', crop: 'חיתוך', replace: 'החלפה', choose: 'בחירת ציור', remove: 'הסרה', done: 'סיום', zoom: 'קירוב', resize: 'משכו בעיגול כדי להגדיל או להקטין',
    cropTitle: 'איזה חלק מהציור להציג?', cropTip: 'גררו את הציור בתוך המסגרת בעמוד, או סמנו כאן את החלק הרצוי.', shape: 'צורת המסגרת', pic: 'הציור כולו', sq: 'ריבוע', v: 'לאורך', h: 'לרוחב', pan: 'פנורמה',
    low: 'הקובץ קטן מדי לחלק הזה, והוא עלול להיראות מטושטש.', removed: 'הציור הוסר מהעמוד ונשאר בגלריה.', replaced: 'הציור הוחלף. הציור הקודם נשאר בגלריה.', added: 'הציור נוסף לסוף העמוד.', doSwap: 'החלפה', doMove: 'העברה לכאן', doPut: 'הוספה כאן', doReplace: 'במקום הציור הזה',
    close: 'סגירה', next: 'הבאה', prev: 'הקודמת' };
  const t = k => T[k], { esc } = Site, G = Gallery, $ = s => document.querySelector(s);
  const panel = $('#panel'), canvas = $('#canvas'), tools = $('#tools'), grip = $('#grip'), mark = $('#mark'), preview = $('#preview');
  const Admin = window.Admin = { selected: null, mode: 'page', t, start, paint: () => {} };   // mode: page | gallery | crop
  const S = () => Store.state, find = id => S().works.find(w => w.id === id), cell = id => S().slots.find(c => c.id === id), quote = () => S().quote.trim();
  const geo = s => Site.geometry(s || S(), ''), onPage = () => new Map(S().slots.filter(c => c.work).map(c => [c.work, c.id]));
  const SIZES = ['S', 'M', 'L'], SHAPES = [['pic', 0], ['sq', 1], ['v', .75], ['h', 4 / 3], ['pan', 2]];
  let editor = null, replacing = null, cat = '', find4 = '', order = null;   // order: что было на странице при открытии галереи

  function say(m, undo) {
    const l = $('#live'); l.textContent = m;
    if (undo) { const b = document.createElement('button'); b.textContent = t('undo'); b.dataset.act = 'undo'; l.append(' ', b); }
    l.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => l.classList.remove('on'), 6000);
  }

  // ---- действия ----
  // правка одной картины. Если она стоит в паре, соседняя сохраняет свою ширину, а эта занимает не больше оставшегося места.
  // tight: ширина подогнана под пару; при переносе картины в другое место она сбрасывается
  function alone(s, id, edit) {
    const c = s.slots.find(c => c.id === id), by = s.home.left.find(r => r.includes(id))?.find(x => x !== id), mate = by && s.slots.find(c => c.id === by);
    const w = mate && geo(s).items.find(i => i.id === by).w;
    edit(c); delete c.w; delete c.tight;                        // дальше ширину считает сетка
    if (!mate) return;
    mate.w = w; mate.tight = true; if (c.size === 'L') return;
    const room = G.LEFT_W - G.GAP - w;
    c.w = Math.min(G.widthOf(c.size, c.ratio), c.size === 'S' ? room * .7 : room); c.tight = true;
  }
  function setSize(s, id, size) {
    if (s.slots.find(c => c.id === id).size !== size) alone(s, id, c => { c.size = size; });
    const row = s.home.left.find(r => r.includes(id));
    if (size === 'L' && row && row.length > 1) s.home = G.place(s.home, id, { col: 'left', before: row.find(x => x !== id) }); // большая стоит отдельно
  }
  function swap(slots, a, b) {       // картины меняются местами вместе со своим участком, клетки не двигаются
    const x = slots.find(c => c.id === a), y = slots.find(c => c.id === b);
    for (const k of ['work', 'fx', 'fy', 'zoom']) [x[k], y[k]] = [y[k], x[k]];
  }
  const putIn = (c, work) => Object.assign(c, { work, fx: .5, fy: .5, zoom: 1 });
  function newCell(s, work) {
    const w = find(work), c = putIn({ id: 'c' + Date.now().toString(36) + s.slots.length, size: 'M', ratio: Math.min(2.4, Math.max(.5, w.width / w.height)) }, work);
    s.slots.push(c); return c;
  }
  function drop(id) { Store.change(s => { s.home = G.remove(s.home, id); s.slots = s.slots.filter(c => c.id !== id); }); select(null); say(t('removed'), true); }
  function addWork(work) {
    let id;
    Store.change(s => {
      const free = s.slots.find(c => !c.work);
      if (free) { putIn(free, work); id = free.id; }
      else { const c = newCell(s, work); id = c.id; s.home = G.append(s.home, c, Site.cells(s.slots), quote()); }
    });
    Admin.selected = id; render(); if (Admin.sideBySide()) Admin.reveal(id); else say(t('added'), true);
  }
  function nudge(id, dir) {          // стрелки на клавиатуре: обмен с ближайшей клеткой
    const items = geo().items.filter(i => !i.quote), me = items.find(i => i.id === id), mid = i => [i.x + i.w / 2, i.y + i.h / 2], [mx, my] = mid(me);
    const best = items.filter(i => i !== me).map(i => { const [x, y] = mid(i), dx = x - mx, dy = y - my, [go, off] = { ArrowUp: [-dy, dx], ArrowDown: [dy, dx], ArrowLeft: [-dx, dy], ArrowRight: [dx, dy] }[dir]; return { i, go, score: go + 2 * Math.abs(off) }; })
      .filter(x => x.go > 30).sort((a, b) => a.score - b.score)[0];
    if (best) { Store.change(s => swap(s.slots, id, best.i.id)); select(best.i.id); Admin.reveal(best.i.id, true); }
  }
  function suggest() {
    const list = Site.cells(S().slots).map((c, i) => { const k = S().slots[i], w = k.work && find(k.work); return { ...c, px: w ? w.width * Site.cropOf(k, w).w : 0 }; });
    const { home, sizes } = G.suggest(list, quote(), S().home);
    Store.change(s => { s.home = home; s.slots.forEach(c => { c.size = sizes[c.id]; delete c.w; delete c.gap; delete c.tight; }); });
    select(null); say(t('suggested'), true);
  }

  // ---- выбор ----
  function select(id) {
    Admin.selected = id; replacing = null;
    if (Admin.mode === 'crop') Admin.mode = 'page';
    render(); Admin.paint();
    if (id) { const li = panel.querySelector(`[data-row="${CSS.escape(id)}"]`); if (li && Admin.sideBySide()) li.scrollIntoView({ block: 'nearest' }); }
  }
  function cropMode(id) { if (!cell(id)?.work) return; Admin.selected = id; Admin.mode = 'crop'; render(); Admin.paint(); Admin.reveal(id, true); }
  function galleryFor(id) { replacing = id; Admin.mode = 'gallery'; render(); Admin.paint(); Admin.reveal(id, true); }

  // ---- боковая панель ----
  const seg = c => `<div class="seg" role="group" aria-label="${t('size')}">${SIZES.map(z => `<button data-act="size" data-size="${z}" aria-label="${t(z)}" title="${t(z)}" aria-pressed="${c.size === z}">${t(z)}</button>`).join('')}</div>`;
  const tabs = () => `<div class="tabs" role="tablist"><button role="tab" data-act="page" aria-selected="${Admin.mode === 'page'}">${t('tabPage')(onPage().size)}</button><button role="tab" data-act="gallery" aria-selected="${Admin.mode === 'gallery'}">${t('tabGal')}</button><button data-act="page" class="plain sheetclose">${t('done')}</button></div>`;
  const line = c => { const w = find(c.work); return `<li data-row="${esc(c.id)}" class="${c.id === Admin.selected ? 'cur' : ''}">
    <button class="open" data-act="pick" ${w ? `data-drag="${esc(c.id)}"` : ''}><span class="thumb">${w ? `<img src="${esc(w.src)}" alt="" loading="lazy" draggable="false">` : '+'}</span><span><b>${esc(w ? w.title : t('empty'))}</b><small>${esc(w ? w.cat : t('choose'))}</small></span></button>
    ${seg(c)}<button data-act="remove" class="off" aria-label="${t('remove')}: ${esc(w ? w.title : t('empty'))}" title="${t('remove')}">×</button></li>`; };

  function render() {
    const c = Admin.selected && cell(Admin.selected);
    if (!c) { Admin.selected = null; if (Admin.mode === 'crop') Admin.mode = 'page'; }
    if (replacing && !cell(replacing)) replacing = null;
    const y = panel.dataset.mode === Admin.mode ? panel.scrollTop : 0;
    panel.dataset.mode = Admin.mode; editor = null; if (Admin.mode !== 'gallery') order = null;
    if (Admin.mode === 'crop') renderCrop(c);
    else if (Admin.mode === 'gallery') renderGallery();
    else panel.innerHTML = `${tabs()}<p class="tip">${t('tip')}</p><ol id="list">${S().slots.map(line).join('')}</ol>
      <label class="field">${t('quote')}<textarea id="quote" rows="6">${esc(S().quote)}</textarea></label><button data-act="reset" class="link">${t('reset')}</button>`;
    panel.scrollTop = y; status();
  }
  function renderGallery() {
    const r = replacing && find(cell(replacing).work), cats = S().categories.filter(c => S().works.some(w => w.cat === c));
    panel.innerHTML = `${tabs()}<p class="tip">${replacing ? (r ? t('repTip')(esc(r.title)) : t('choose')) : t('galTip')}</p>
      <input id="psearch" type="search" aria-label="${t('search')}" placeholder="${t('search')}" value="${esc(find4)}">
      <div id="pcats">${['', ...cats].map(c => `<button data-act="cat" data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c || t('all'))}</button>`).join('')}</div><div id="pgrid"></div>`;
    drawGrid();
  }
  function drawGrid() {
    const on = onPage(), q = find4.trim().toLowerCase(); order ||= on;   // порядок не меняется, пока галерея открыта: картина не убегает из-под курсора
    $('#pgrid').classList.toggle('pick', !!replacing);
    $('#pgrid').innerHTML = S().works.filter(w => (!cat || w.cat === cat) && (!q || w.title.toLowerCase().includes(q))).sort((a, b) => order.has(a.id) - order.has(b.id))
      .map(w => `<button data-act="work" data-work="${esc(w.id)}" class="${on.has(w.id) ? 'on' : ''}" ${replacing ? '' : `aria-pressed="${on.has(w.id)}"`}><span class="pic"><img src="${esc(w.src)}" alt="" loading="lazy" draggable="false"></span><b>${esc(w.title)}</b><small>${on.has(w.id) ? t('on') : esc(w.cat)}</small></button>`).join('') || `<p>${t('none')}</p>`;
  }
  function renderCrop(c) {
    const w = find(c.work), own = w.width / w.height, at = SHAPES.findIndex(([, r]) => Math.abs((r || own) / c.ratio - 1) < .01);
    panel.innerHTML = `<div class="phead"><h1>${esc(w.title)}</h1><button data-act="done" class="primary">${t('done')}</button></div>
      <h2>${t('cropTitle')}</h2><p class="note">${t('cropTip')}</p><div id="crop" dir="ltr"></div>
      <p class="warn" id="low" hidden>${t('low')}</p>
      <h2>${t('shape')}</h2><div class="shapes">${SHAPES.map(([k, r], i) => { const v = r || own, on = i === at; return `<button data-act="shape" data-ratio="${v}" aria-pressed="${on}"><i style="aspect-ratio:${v};${v > 1 ? 'width:34px' : 'height:34px'}"></i>${t(k)}</button>`; }).join('')}</div>`;
    editor = CropEditor($('#crop'), w, { ratio: c.ratio, crop: Site.cropOf(c, w), label: t('cropTitle'), onStart: () => Store.snapshot(), onChange: k => setCrop(c.id, k) });
  }
  function setCrop(id, k) {
    const c = cell(id), w = find(c.work);
    c.fx = k.x + k.w / 2; c.fy = k.y + k.h / 2; c.zoom = Math.max(1, Math.min(1, c.ratio / (w.width / w.height)) / k.w); Store.emit();
  }
  function status() {
    $('#state').textContent = Store.canSave ? '' : t('nosave');   // «נשמר» пока не показываем, только предупреждение, что сохранить нельзя
    for (const [k, can] of [['undo', Store.canUndo], ['redo', Store.canRedo]]) can ? $('#' + k).removeAttribute('aria-disabled') : $('#' + k).setAttribute('aria-disabled', 'true');
    const c = Admin.mode === 'crop' && cell(Admin.selected);
    if (c && $('#low')) { const it = geo().items.find(i => i.id === c.id); $('#low').hidden = !(find(c.work).width * it.crop.w < it.w * .8); }
    const z = $('#zoom'); if (z && c && document.activeElement !== z) z.value = c.zoom;
  }
  Store.onChange(status);

  // ---- панель у самой картины и уголок размера ----
  const scale = () => preview.querySelector('.gallery').getBoundingClientRect();
  function spot(it) {                // место картины в координатах холста; цель анимации, а не текущий кадр
    const g = scale(), c = canvas.getBoundingClientRect();
    if (Admin.device() !== 1440) { const r = preview.querySelector(`.item[data-id="${CSS.escape(it.id)}"]`).getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
    const k = g.width / 1440; return { x: g.left - c.left + it.x * k, y: g.top - c.top + it.y * k, w: it.w * k, h: it.h * k };
  }
  let toolKey = '';
  Admin.tools = () => {
    const c = Admin.selected && cell(Admin.selected), busy = document.body.classList.contains('dragging');
    const it = c && geo().items.find(i => i.id === c.id);
    tools.hidden = !it || busy; grip.hidden = !it || busy || Admin.mode === 'crop' || Admin.device() !== 1440;
    if (!it || busy) return;
    const key = [c.id, c.size, c.work, Admin.mode === 'crop'].join();
    if (key !== toolKey) {
      toolKey = key;
      tools.innerHTML = Admin.mode === 'crop'
        ? `<label>${t('zoom')} <input id="zoom" type="range" min="1" max="5" step="0.05" value="${c.zoom}"></label><button data-act="done" class="strong">${t('done')}</button>`
        : `${seg(c)}${c.work ? `<button data-act="crop">${t('crop')}</button><button data-act="replace">${t('replace')}</button>` : `<button data-act="replace">${t('choose')}</button>`}<button data-act="remove">${t('remove')}</button>`;
    }
    const p = spot(it), H = tools.offsetHeight + 12, W = tools.offsetWidth, bar = $('.stagebar').getBoundingClientRect(), top = canvas.getBoundingClientRect().top;
    const visible = bar.bottom + 6 - top;       // ниже липкой полосы кнопок
    tools.style.top = Math.max(visible, Math.min(Math.max(p.y - H, visible), p.y + p.h - H)) + 'px';
    if (p.y - H < visible && p.h < 140) tools.style.top = p.y + p.h + 12 + 'px';
    tools.style.left = Math.max(0, Math.min(canvas.clientWidth - W, p.x + p.w / 2 - W / 2)) + 'px';
    const out = it.col === 'left'; grip.style.left = p.x + (out ? 0 : p.w) + 'px'; grip.style.top = p.y + p.h + 'px'; grip.style.cursor = out ? 'nesw-resize' : 'nwse-resize';
  };
  grip.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId);
    const id = Admin.selected, was = cell(id).size, k = scale().width / 1440;
    const tries = SIZES.map(z => { const s = Store.copy(); setSize(s, id, z); const it = geo(s).items.find(i => i.id === id); return { z, s, w: it.w }; });
    const it0 = geo().items.find(i => i.id === id), dir = it0.col === 'left' ? -1 : 1, x0 = e.clientX; let now = was;
    tools.hidden = true;
    grip.onpointermove = ev => {
      const want = it0.w + dir * (ev.clientX - x0) / k, best = tries.reduce((a, b) => Math.abs(b.w - want) < Math.abs(a.w - want) ? b : a);
      if (best.z !== now) { now = best.z; Admin.paint(best.s); }
      grip.dataset.size = t(now); const r = canvas.getBoundingClientRect(); grip.style.left = ev.clientX - r.left + 'px'; grip.style.top = ev.clientY - r.top + 'px';
    };
    grip.onpointerup = grip.onpointercancel = ev => {
      grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; delete grip.dataset.size;
      if (ev.type === 'pointerup' && now !== was) { Store.change(s => setSize(s, id, now)); render(); }
      Admin.paint();
    };
  });

  document.addEventListener('pointerdown', e => { if (!e.target.closest('#live')) $('#live').classList.remove('on'); }, true);

  // ---- нажатия ----
  const ACT = {
    undo() { if (Store.canUndo) { Store.undo(); $('#live').classList.remove('on'); render(); } },
    redo() { if (Store.canRedo) { Store.redo(); render(); } },
    suggest, page() { replacing = null; Admin.mode = 'page'; render(); }, gallery() { replacing = null; Admin.mode = 'gallery'; render(); },
    reset() { Store.reset(); select(null); },
    pick(b, id) { const c = cell(id); select(id); Admin.reveal(id); if (!c.work) galleryFor(id); },
    size(b, id) { Store.change(s => setSize(s, id, b.dataset.size)); Admin.selected = id; render(); if (b.closest('#panel') && Admin.sideBySide()) Admin.reveal(id); },
    remove(b, id) { drop(id); }, crop(b, id) { cropMode(id); }, replace(b, id) { galleryFor(id); }, done() { const id = Admin.selected; Admin.mode = 'page'; render(); select(id); },
    shape(b, id) { Store.change(s => alone(s, id, c => { c.ratio = +b.dataset.ratio; c.zoom = 1; })); render(); },
    cat(b) { cat = b.dataset.cat; render(); },
    work(b) {
      const w = b.dataset.work, at = onPage().get(w);
      if (replacing && at !== replacing) {
        const to = replacing, had = cell(to).work; Store.change(s => at ? swap(s.slots, to, at) : putIn(cell(to), w));
        replacing = null; Admin.mode = 'page'; select(to); Admin.reveal(to); if (had && !at) say(t('replaced'), true);
      } else if (replacing) { Admin.mode = 'page'; select(at); Admin.reveal(at); }   // выбрана та же картина: менять нечего
      else { at ? drop(at) : addWork(w); panel.querySelector(`[data-work="${CSS.escape(w)}"]`)?.focus({ preventScroll: true }); }
    }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    ACT[b.dataset.act](b, b.closest('[data-row]')?.dataset.row || Admin.selected);
  });
  panel.addEventListener('focusin', e => { if (e.target.id === 'quote') e.target.fresh = true; });
  panel.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'psearch') { find4 = el.value; drawGrid(); }
    if (el.id !== 'quote') return;
    if (el.fresh) { Store.snapshot(); el.fresh = false; }
    S().quote = el.value;
    if (el.value.trim() && !G.ids(S().home).includes(G.QUOTE)) S().home = G.place(S().home, G.QUOTE, { col: 'mid', before: null });
    Store.emit();
  });
  tools.addEventListener('pointerdown', e => { if (e.target.id === 'zoom') Store.snapshot(); });
  tools.addEventListener('input', e => { if (e.target.id === 'zoom') zoomTo(+e.target.value); });
  function zoomTo(z) { const c = cell(Admin.selected); c.zoom = Math.min(5, Math.max(1, z)); const k = Site.cropOf(c, find(c.work)); c.fx = k.x + k.w / 2; c.fy = k.y + k.h / 2; editor?.update(k); Store.emit(); }

  // колесо над картиной в режиме участка приближает её
  let wheelAt = 0;
  preview.addEventListener('wheel', e => {
    if (Admin.mode !== 'crop' || e.target.closest('.item')?.dataset.id !== Admin.selected) return;
    e.preventDefault(); if (e.timeStamp - wheelAt > 600) Store.snapshot(); wheelAt = e.timeStamp;
    zoomTo(cell(Admin.selected).zoom * Math.exp(-e.deltaY / 400));
  }, { passive: false });
  document.addEventListener('keydown', e => {
    if ($('#admin').hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return;
    const id = Admin.selected, z = (e.ctrlKey || e.metaKey) && e.code === 'KeyZ';
    if (z) { e.preventDefault(); e.shiftKey ? ACT.redo() : ACT.undo(); }
    else if (e.key === 'Escape') Admin.mode === 'crop' ? ACT.done() : select(null);
    else if (!id || e.target.type === 'range' || e.target.closest('#crop')) return;
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(id); }
    else if (/^Arrow/.test(e.key) && Admin.mode === 'page' && !e.target.closest('#panel, #tools')) { e.preventDefault(); nudge(id, e.key); }
  });

  // ---- нажатие на картину на странице ----
  preview.addEventListener('pointerdown', e => {
    const el = e.target.closest('.gallery .item'); if (!el || e.button) return;
    const id = el.dataset.id;
    if (Admin.mode === 'crop' && id === Admin.selected) return pan(e, el);
    if (id === G.QUOTE) start(e, { quote: true, el, rect: el.getBoundingClientRect() });
    else if (el.dataset.work) start(e, { cell: id, el, rect: el.getBoundingClientRect() });
  });
  preview.addEventListener('click', e => {
    const el = e.target.closest('.gallery .item'), id = el?.dataset.id;
    if (id === G.QUOTE) { select(null); Admin.mode = 'page'; render(); $('#quote').focus(); }
    else if (Admin.mode === 'crop' && id === Admin.selected) return;
    else if (replacing && el?.dataset.work) { const to = replacing; Store.change(s => swap(s.slots, to, id)); Admin.mode = 'page'; select(to); }
    else { select(id || null); if (id && !el.dataset.work) galleryFor(id); }
  });
  preview.addEventListener('dblclick', e => { const el = e.target.closest('.gallery button.item'); if (el?.dataset.work) cropMode(el.dataset.id); });
  preview.addEventListener('contextmenu', e => { if (e.target.closest('.item')) e.preventDefault(); });
  // из списка и из галереи картину тоже можно нести на страницу
  panel.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-drag], #pgrid [data-work]'); if (!b || e.button) return;
    const rect = b.querySelector('img').getBoundingClientRect(), on = b.dataset.work && onPage().get(b.dataset.work);
    start(e, b.dataset.drag || on ? { cell: b.dataset.drag || on, el: b, rect } : { work: b.dataset.work, el: b, rect });
  });
  function pan(e, el) {              // двигаем картину внутри её клетки
    e.preventDefault(); let x = e.clientX, y = e.clientY, began = false; const r = el.getBoundingClientRect();
    const block = ev => ev.preventDefault();
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return; if (!began) { began = true; Store.snapshot(); }
      const c = cell(el.dataset.id), k = Site.cropOf(c, find(c.work));
      c.fx = k.x + k.w / 2 - (ev.clientX - x) / r.width * k.w; c.fy = k.y + k.h / 2 - (ev.clientY - y) / r.height * k.h; x = ev.clientX; y = ev.clientY;
      const n = Site.cropOf(c, find(c.work)); c.fx = n.x + n.w / 2; c.fy = n.y + n.h / 2; editor?.update(n); Store.emit();
    };
    const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); removeEventListener('touchmove', block); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('touchmove', block, { passive: false });
  }

  // ---- перенос: на картину = обмен, между картинами = встать туда ----
  function start(e, src) {
    const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType === 'touch', id = src.quote ? G.QUOTE : src.cell;
    const from = Store.state, g0 = geo(), me = src.quote ? { quote: true } : src.work ? { size: 'M' } : cell(id), gallery = preview.querySelector('.gallery'), scroller = Admin.scroller();
    let on = false, ghost, label, raf, px = x0, py = y0, key = '', target = null, dx, dy, timer;
    if (!touch) e.preventDefault();
    const begin = () => {
      on = true; const r = src.rect, k = Math.min(1, 170 / Math.max(r.width, r.height)); dx = Math.min(1, Math.max(0, (x0 - r.left) / r.width)) * r.width * k; dy = Math.min(1, Math.max(0, (y0 - r.top) / r.height)) * r.height * k;
      ghost = document.createElement('div'); ghost.className = 'ghost'; const box = document.createElement('div'); box.className = 'gbox'; box.style.cssText = `width:${r.width * k}px;height:${r.height * k}px`;
      if (src.quote) box.textContent = t('quote'); else { const im = src.el.querySelector('img').cloneNode(); if (src.el.closest('#panel')) im.style.cssText = 'width:100%;height:100%;left:0;top:0'; box.append(im); }
      label = document.createElement('b'); ghost.append(box, label); document.body.append(ghost);
      document.body.classList.add('dragging'); gallery.classList.add('choosing');
      if (id) gallery.querySelector(`[data-id="${CSS.escape(id)}"]`)?.classList.add('from'); Admin.tools(); tick();
    };
    function beside(hit) {           // цитата над картиной: встаёт выше или ниже неё, смотря к какому краю ближе
      const at = hit.dataset.id, { col } = g0.items.find(i => i.id === at), rows = G.remove(from.home, id)[col], n = rows.findIndex(r => r.includes(at));
      const r = hit.getBoundingClientRect(), low = py > r.top + r.height / 2;
      // если цитата уже стоит с этой стороны, берём другую
      const to = [low, !low].map(after => ({ col, before: rows[n + after]?.[0] || null })).find(v => JSON.stringify(G.place(from.home, id, v)) !== JSON.stringify(from.home));
      return to ? { to } : null;
    }
    function aim() {                 // что произойдёт, если отпустить здесь
      const view = $('#stage').getBoundingClientRect(); if (px < view.left || px > view.right || py < view.top || document.elementFromPoint(px, py)?.closest('#panel')) return null;
      const g = scale(), k = g.width / 1440;
      const hit = [...gallery.querySelectorAll('button.item')].find(c => { const r = c.getBoundingClientRect(); return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom; });
      if (hit && src.quote) return beside(hit);
      if (hit) return hit.dataset.id === id ? null : { over: hit.dataset.id };
      if (Admin.device() !== 1440) return null;
      const x = (px - g.left) / k, y = (py - g.top) / k; if (y < -60 || y > g0.height + 300 || x < 60 || x > 1380) return null;
      const to = G.targetAt(g0, me, x, y);
      if (to.pair === id && id) return null;
      if (to.before === id && id) { const row = from.home[to.col].find(r => r.includes(id)); to.before = row.find(v => v !== id) || null; if (!to.before) return null; }
      if (id && JSON.stringify(G.place(from.home, id, to)) === JSON.stringify(from.home)) return null;
      return { to };
    }
    function show(a) {
      gallery.querySelector('.over')?.classList.remove('over'); mark.hidden = true; label.textContent = '';
      let s = from;
      if (a?.over) {
        gallery.querySelector(`[data-id="${CSS.escape(a.over)}"]`).classList.add('over');
        s = { ...from, slots: from.slots.map(c => ({ ...c })) }; apply(s, a); label.textContent = src.work ? t('doReplace') : t('doSwap');
      } else if (a) {
        const { to } = a, g = scale(), c = canvas.getBoundingClientRect(), k = g.width / 1440, X = { left: [327, 300], mid: [675, 217], right: [940, 225] }[to.col]; let x = X[0], y, w = X[1], h = 8;
        if (to.pair) { const p = g0.items.find(i => i.id === to.pair); x = to.first ? p.x + p.w + 20 : p.x - 28; y = p.y; w = 8; h = p.h; }
        else if (to.before) y = g0.items.find(i => i.id === to.before).y - 28;
        else y = Math.max({ left: 0, mid: 85, right: 47 }[to.col] - 28, ...g0.items.filter(i => i.col === to.col).map(i => i.y + i.h + 20));
        mark.style.cssText = `left:${g.left - c.left + x * k}px;top:${g.top - c.top + y * k}px;width:${Math.max(5, w * k)}px;height:${Math.max(5, h * k)}px`; mark.hidden = false;
        label.textContent = src.work ? t('doPut') : t('doMove');
      }
      Admin.paint(s);
    }
    function apply(s, a) {
      if (a.over) return src.work ? putIn(s.slots.find(c => c.id === a.over), src.work) : swap(s.slots, id, a.over);
      const who = src.work ? newCell(s, src.work).id : id, c = s.slots.find(c => c.id === who); if (c?.tight) { delete c.w; delete c.tight; }
      s.home = G.place(s.home, who, a.to); return who;
    }
    const tick = () => {
      ghost.style.transform = `translate(${px - dx}px,${py - dy}px)`;
      const top = Math.max(56, scroller === document.scrollingElement ? 56 : scroller.getBoundingClientRect().top) + 70, bottom = innerHeight - 60;
      if (py < top) scroller.scrollTop -= (top - py) / 5; else if (py > bottom) scroller.scrollTop += (py - bottom) / 5;
      const a = aim(), nk = JSON.stringify(a); if (nk !== key) { key = nk; target = a; show(a); }
      raf = requestAnimationFrame(tick);
    };
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return; px = ev.clientX; py = ev.clientY; if (on) return;
      const far = Math.hypot(px - x0, py - y0) > 6; if (far && touch) end(false); else if (far) begin();   // на сенсоре движение до удержания означает прокрутку
    };
    const end = keep => {
      clearTimeout(timer); cancelAnimationFrame(raf);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('keydown', esck, true); removeEventListener('touchmove', block);
      if (!on) return;
      ghost.remove(); mark.hidden = true; document.body.classList.remove('dragging'); gallery.classList.remove('choosing'); gallery.querySelectorAll('.from, .over').forEach(x => x.classList.remove('from', 'over'));
      addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50);
      if (!keep || !target) return Admin.paint();
      let who; const lost = src.work && target.over && cell(target.over).work; Store.change(s => { who = apply(s, target); });
      Admin.selected = src.quote ? null : target.over || who; if (Admin.mode === 'crop') Admin.mode = 'page'; render(); Admin.paint(); if (lost) say(t('replaced'), true);
    };
    const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
    const up = ev => { if (ev.pointerId === e.pointerId) end(true); }, cancel = () => end(false), esck = ev => { if (ev.key === 'Escape' && on) { ev.stopPropagation(); end(false); } };
    const block = ev => { if (on) ev.preventDefault(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('keydown', esck, true); addEventListener('touchmove', block, { passive: false });
    if (touch) timer = setTimeout(begin, 300);
  }
  Admin.render = render;
})();
