/* Хранилище прототипа: состояние лежит в браузере посетителя (IndexedDB).
   В WordPress этот файл заменяется запросами к базе сайта, интерфейс остаётся тем же. */
(function () {
  // Для демо: после обновления страницы всегда начальный вид по макету Figma, правки живут до обновления.
  // Чтобы правки снова сохранялись в браузере, поставьте true (и верните текст demo в admin.js)
  const KEEP = false;
  const KEY = 'state-v2';   // v2: начальная страница по макету Figma. Прежние правки остались в браузере под 'state-v1'
  const clone = s => ({ ...s, works: s.works.map(w => ({ ...w })), home: Gallery.copy(s.home), slots: s.slots.map(c => ({ ...c })) });
  // Клетка сетки: { id, size, ratio, work, fx, fy, zoom }. work: id картины или null.
  // fx, fy, zoom: какая точка картины стоит в центре клетки и насколько она приближена.
  function toSlots(v) {
    const byId = new Map(v.works.map(w => [w.id, w])); v.slots = [];
    for (const c of Gallery.COLNAMES) v.home[c] = v.home[c].map(r => r.filter(id => id === Gallery.QUOTE || byId.has(id)).map(id => {
      if (id === Gallery.QUOTE) return id;
      const w = byId.get(id), ratio = Gallery.ratioOf(w), k = w.crop, full = Math.min(1, ratio / (w.width / w.height)), slot = 'c' + (v.slots.length + 1);
      const f = v.frames?.[id];
      if (f) { v.slots.push({ id: slot, size: w.size, ratio: f.w / f.h, work: id, fx: f.fx ?? .5, fy: f.fy ?? .5, zoom: f.zoom ?? 1, w: f.w, gap: f.gap }); return slot; }
      v.slots.push({ id: slot, size: w.size, ratio, work: id, fx: k ? k.x + k.w / 2 : .5, fy: k ? k.y + k.h / 2 : .5, zoom: k ? full / k.w : 1 });
      return slot;
    })).filter(r => r.length);
    v.works.forEach(w => { w.crop = null; }); delete v.frames;
    return v;
  }
  const seed = () => toSlots({ ...SEED, works: SEED.works.map(w => ({ ...w })), home: Gallery.copy(SEED.home) });
  // сохранённое прежними версиями прототипа
  function upgrade(v) {
    if (v.slots) return v;
    const have = new Set(v.works.map(w => w.id));
    if (!v.home) v.home = Gallery.arrange(v.works.filter(w => w.home), v.quote.trim());
    v.works.push(...SEED.works.filter(w => !have.has(w.id)).map(w => ({ ...w })));
    v.works.forEach(w => { delete w.home; });
    return toSlots(v);
  }
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('ruth-gallery', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const history = [], future = []; let timer, subs = [];
  const Store = window.Store = {
    state: seed(), saved: true, canSave: true,
    async load() {
      if (!KEEP) return;
      try {
        const d = await db();
        const v = await new Promise((ok, no) => { const q = d.transaction('kv').objectStore('kv').get(KEY); q.onsuccess = () => ok(q.result); q.onerror = no; });
        if (v && v.works) Store.state = upgrade(v);
      } catch (e) { Store.canSave = false; }
    },
    onChange(f) { subs.push(f); },
    copy: () => clone(Store.state),
    snapshot() { future.length = 0; history.push(clone(Store.state)); if (history.length > 50) history.shift(); },
    touch() { subs.forEach(f => f()); },
    emit() { Store.saved = false; subs.forEach(f => f()); clearTimeout(timer); timer = setTimeout(Store.save, 300); },
    change(fn) { Store.snapshot(); fn(Store.state); Store.emit(); },
    undo() { if (history.length) { future.push(Store.state); Store.state = history.pop(); Store.emit(); } },
    redo() { if (future.length) { history.push(Store.state); Store.state = future.pop(); Store.emit(); } },
    get canUndo() { return history.length > 0; }, get canRedo() { return future.length > 0; },
    reset() { Store.snapshot(); Store.state = seed(); Store.emit(); },
    async save() {
      if (!KEEP) { Store.saved = true; subs.forEach(f => f()); return; }
      try {
        const d = await db();
        await new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(clone(Store.state), KEY); t.oncomplete = ok; t.onerror = t.onabort = no; });
        Store.canSave = true;
      } catch (e) { Store.canSave = false; }
      Store.saved = true; subs.forEach(f => f());
    }
  };
})();
