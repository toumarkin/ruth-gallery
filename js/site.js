/* Отрисовка сайта. Используется и для самой страницы, и для страницы в режиме правки. */
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n = v => +v.toFixed(4);
  // положение картины внутри блока: виден только выбранный участок
  const cropStyle = c => c
    ? `width:${n(100 / c.w)}%;height:${n(100 / c.h)}%;left:${n(-c.x / c.w * 100)}%;top:${n(-c.y / c.h * 100)}%`
    : 'width:100%;height:100%;left:0;top:0';

  // точная высота цитаты: замеряем настоящий текст тем же шрифтом
  const ruler = document.createElement('div'), known = new Map();
  ruler.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;direction:rtl;line-height:1.47;font-family:Heebo,Arial,sans-serif';
  document.fonts?.ready.then(() => known.clear());
  Gallery.quoteHeight = (text, u, w = 217) => {
    const key = u + '/' + w + text;
    if (!known.has(key)) {
      if (known.size > 200) known.clear();
      ruler.style.width = w * u + 'px'; ruler.style.fontSize = Math.max(11, 18 * u) + 'px'; ruler.textContent = text;
      document.body.append(ruler); known.set(key, ruler.offsetHeight / u); ruler.remove();
    }
    return known.get(key);
  };

  // участок картины, который виден в клетке: заполняет её целиком и сохраняет пропорции
  function cropOf(slot, w) {
    const ri = w.width / w.height, cw = Math.min(1, slot.ratio / ri) / slot.zoom, ch = Math.min(1, ri / slot.ratio) / slot.zoom;
    const at = (c, s) => Math.min(1 - s, Math.max(0, c - s / 2));
    return { x: at(slot.fx, cw), y: at(slot.fy, ch), w: cw, h: ch };
  }
  // главная: сетка из клеток, в которых стоят картины. Категории и галерея: автоматически, картины целиком
  const cells = slots => slots.map(c => ({ id: c.id, size: c.size, width: c.ratio, height: 1, fix: c.w, gap: c.gap }));
  function geometry(state, filter, u = 1) {
    if (!filter) {
      const geo = Gallery.measure(state.home, cells(state.slots), state.quote.trim(), u);
      const slots = new Map(state.slots.map(c => [c.id, c])), works = new Map(state.works.map(w => [w.id, w]));
      for (const it of geo.items) {
        const c = slots.get(it.id), w = c && works.get(c.work);
        if (w) Object.assign(it, { work: w.id, src: w.src, title: w.title, crop: cropOf(c, w) });
      }
      return geo;
    }
    const list = state.works.filter(w => filter === '*' || w.cat === filter).map(w => ({ ...w, crop: null }));
    const geo = Gallery.measure(Gallery.arrange(list), list, '', u);
    geo.items.forEach(it => { it.work = it.id; });
    return geo;
  }
  // обновляет галерею на месте. edit: в режиме правки видны и пустые клетки
  function paint(el, geo, edit, selected) {
    const old = new Map([...el.children].map(e => [e.dataset.id, e]));
    geo.items.forEach((it, i) => {
      if (!it.quote && !it.work && !edit) return;
      let e = old.get(it.id); old.delete(it.id);
      if (!e) {
        e = document.createElement(it.quote ? 'blockquote' : 'button'); e.dataset.id = it.id; e.className = 'item';
        if (!it.quote) { const im = document.createElement('img'); im.alt = ''; im.draggable = false; e.append(im); }
        el.append(e);
      }
      const s = e.style;
      s.setProperty('--x', n(it.x)); s.setProperty('--y', n(it.y)); s.setProperty('--w', n(it.w)); s.order = i;
      if (it.quote) { if (e.textContent !== it.quote) e.textContent = it.quote; return; }
      s.setProperty('--r', n(it.ratio)); e.classList.toggle('sel', it.id === selected); e.classList.toggle('empty', !it.work);
      e.dataset.work = it.work || ''; e.ariaLabel = it.title || 'משבצת ריקה';
      const im = e.firstChild; im.hidden = !it.work;
      if (it.work) { if (im.getAttribute('src') !== it.src) im.src = it.src; im.style.cssText = cropStyle(it.crop); }
    });
    old.forEach(e => e.remove());
    el.style.setProperty('--h', n(geo.height));
    el.classList.toggle('none', !edit && !geo.items.some(i => i.work || i.quote));
  }
  const NAV = [['about', 'אודות רות'], ['gallery', 'גלריית עבודות'], ['publications', 'פרסומים'], ['contact', 'יצירת קשר']];
  const nav = about => NAV.map(([k, t]) => `<button data-go="${k}">${k === 'about' ? about : t}</button>`).join('');

  // меню категорий. Пока только видно; чтобы нажатия снова работали, поставьте true
  const CATS = false;
  function shell(state, filter) {
    return `<div class="page" dir="rtl" lang="he">
      <header><button data-go="home" aria-label="רות באומן, עמוד הבית"><img class="logo" src="images/logo.png" alt=""></button><nav>${nav('אודות רות')}</nav></header>
      <main><div class="cats">${state.categories.map(c => `<button data-cat="${esc(c)}" ${CATS ? `aria-pressed="${c === filter}"` : 'disabled'}>${esc(c)}</button>`).join('')}</div>
      <div class="gallery"></div></main>
      <hr>
      <section class="tiles">${[['about', 'קצת עלי'], ['gallery', 'גלריית עבודות'], ['publications', 'פרסומים']].map(([k, t]) =>
        `<button data-go="${k}" data-tile="${k}"><img src="images/full/tile_${k}.jpg" alt=""><span>${t}</span></button>`).join('')}</section>
      <footer><address>רות באומן<br><bdi>054-6202802</bdi><br><bdi>dbowman@bgu.ac.il</bdi></address><nav>${nav('אודות האמנית')}</nav><img class="social" src="images/social.png" alt="Facebook, YouTube"></footer>
    </div>`;
  }
  window.Site = { shell, paint, geometry, cells, cropOf, esc };
})();
