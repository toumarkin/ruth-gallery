/* Связывает сайт и режим правки. Вид задаёт адрес: #admin открывает правку. */
(async function () {
  const $ = s => document.querySelector(s), site = $('#site'), preview = $('#preview'), frame = $('#frame'), stage = $('#stage');
  let filter = '', lightIds = [], lightAt = 0; const device = 1440;  // редактор всегда в виде компьютера

  const t = k => Admin.t(k), isAdmin = () => location.hash === '#admin';
  for (const [s, k] of [['[data-view=site]', 'site'], ['[data-view=admin]', 'admin'], ['#demo', 'demo'], ['#undo', 'undo'], ['#redo', 'redo'], ['#suggest', 'suggest'], ['#add', 'add']]) $(s).textContent = t(k);
  $('#grip').title = t('resize');
  $('#lclose').ariaLabel = t('close'); $('#lnext').ariaLabel = t('next'); $('#lprev').ariaLabel = t('prev');

  const unit = () => Math.min(1440, site.clientWidth || 1440) / 1440;
  function drawSite(fresh) {
    if (fresh || !site.firstChild) site.innerHTML = Site.shell(Store.state, filter);
    Site.paint(site.querySelector('.gallery'), Site.geometry(Store.state, filter, unit()), false);
  }
  function drawPreview(shown) {
    if (!preview.firstChild) preview.innerHTML = Site.shell(Store.state, '');
    Site.paint(preview.querySelector('.gallery'), Site.geometry(shown || Store.state, ''), true, Admin.selected);
    fit();
  }
  function fit() {
    const k = Math.min(1, frame.clientWidth / device);
    preview.style.width = device + 'px'; preview.style.transform = `scale(${k})`;
    preview.style.marginLeft = Math.max(0, (frame.clientWidth - device * k) / 2) + 'px';
    frame.style.height = preview.offsetHeight * k + 'px';
    Admin.tools();
  }
  Admin.paint = s => { preview.querySelector('.gallery') && drawPreview(s); preview.classList.toggle('cropping', Admin.mode === 'crop'); };
  Admin.device = () => device;
  const scroller = () => getComputedStyle(stage).overflowY === 'auto' ? stage : document.scrollingElement;
  Admin.scroller = scroller;
  stage.addEventListener('scroll', () => Admin.tools(), { passive: true }); addEventListener('scroll', () => { if (isAdmin()) Admin.tools(); }, { passive: true });
  Admin.sideBySide = () => scroller() === stage;
  Admin.reveal = (id, quiet) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const e = preview.querySelector(`.item[data-id="${CSS.escape(id)}"]`); if (!e) return;
    const r = e.getBoundingClientRect();
    if (stage !== scroller() && Admin.mode !== 'page') { scrollBy({ top: r.top - 230, behavior: 'instant' }); return; }   // снизу открыта панель: картина нужна над ней
    if (r.top < 180 || r.bottom > innerHeight - 20) scroller().scrollBy({ top: (r.top + r.bottom) / 2 - innerHeight / 2 - 40, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    if (!quiet) { e.classList.add('new'); setTimeout(() => e.classList.remove('new'), 900); }
  }));
  function route() {
    const a = isAdmin();
    site.hidden = a; $('#admin').hidden = !a;
    document.querySelectorAll('[data-view]').forEach(b => { b.ariaPressed = String((b.dataset.view === 'admin') === a); });
    if (a) { Admin.render(); drawPreview(); } else drawSite(true);
    scrollTo(0, 0);
  }
  let queued = false;
  const draw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; isAdmin() ? drawPreview() : drawSite(); }); };
  Store.onChange(draw);

  // если размеры файла записаны неверно, берём настоящие: пропорции всегда от самой картины
  document.addEventListener('load', e => {
    const im = e.target, w = im.tagName === 'IMG' && im.naturalWidth && Store.state.works.find(x => x.src === im.getAttribute('src'));
    if (w && Math.abs(im.naturalWidth / im.naturalHeight / (w.width / w.height) - 1) > .01) { w.width = im.naturalWidth; w.height = im.naturalHeight; Store.emit(); }
  }, true);

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.view) { location.hash = d.view === 'admin' ? 'admin' : 'site'; return; }
    if (!site.contains(b)) return;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
    if (d.work) { if (LIGHTBOX) openLight(d.work); }
    else if (d.cat) { filter = filter === d.cat ? '' : d.cat; drawSite(true); site.querySelector(`[data-cat="${CSS.escape(d.cat)}"]`).focus({ preventScroll: true }); }
    else if (d.go === 'home' || d.go === 'gallery') { filter = d.go === 'home' ? '' : '*'; drawSite(true); scrollTo({ top: 0, behavior: calm }); }
    else if (d.go === 'contact') site.querySelector('footer').scrollIntoView({ behavior: calm });
    else if (d.go) site.querySelector(`[data-tile=${d.go}]`).scrollIntoView({ behavior: calm, block: 'center' });
  });

  // просмотр картины целиком. Пока выключен; чтобы включить, поставьте true
  const LIGHTBOX = false;
  const light = $('#light');
  function showLight() { const w = Store.state.works.find(x => x.id === lightIds[lightAt]); $('#limg').src = w.src; $('#limg').alt = w.title; $('#lcap').textContent = w.title; }
  function openLight(id) { lightIds = Site.geometry(Store.state, filter).items.filter(i => i.work).map(i => i.work); lightAt = lightIds.indexOf(id); showLight(); light.showModal(); }
  const step = n => { lightAt = (lightAt + n + lightIds.length) % lightIds.length; showLight(); };
  $('#lnext').onclick = () => step(1); $('#lprev').onclick = () => step(-1); $('#lclose').onclick = () => light.close();
  light.onclick = e => { if (e.target === light) light.close(); };
  light.onkeydown = e => { if (e.key === 'ArrowLeft') step(1); if (e.key === 'ArrowRight') step(-1); };

  addEventListener('hashchange', route);
  new ResizeObserver(() => { if (isAdmin()) fit(); }).observe(frame);
  addEventListener('resize', () => { if (!isAdmin()) draw(); });
  document.fonts?.ready.then(draw);
  await Store.load(); route();
})();
