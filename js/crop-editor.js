/* Редактор участка: рамка на картине в форме клетки (ratio). Отдаёт участок {x,y,w,h} в долях картины. */
(function () {
  window.CropEditor = function (box, work, { ratio: R, crop, onStart, onChange, label }) {
    const RI = work.width / work.height, MW = Math.min(RI, R), MIN = 0.2 * Math.min(MW, MW / R);
    let s, act = null;
    s = { x: crop.x * RI, y: crop.y, w: crop.w * RI, h: crop.h };
    box.innerHTML = '<div class="cropclip"><img alt="" draggable="false"><div class="shade"></div></div><div class="cropsel" tabindex="0" role="group"></div>';
    box.style.aspectRatio = RI;
    box.style.width = `min(100%, ${Math.round(340 * RI)}px)`;
    const sel = box.querySelector('.cropsel'), shade = box.querySelector('.shade');
    box.querySelector('img').src = work.src; sel.setAttribute('aria-label', label);

    const pos = e => { const q = box.getBoundingClientRect(); return [Math.min(RI, Math.max(0, (e.clientX - q.left) / q.width * RI)), Math.min(1, Math.max(0, (e.clientY - q.top) / q.height))]; };
    const start = (e, a) => { e.stopPropagation(); e.preventDefault(); a.p = pos(e); a.s = { ...s }; act = a; box.setPointerCapture(e.pointerId); };
    const touch = () => { if (act && !act.began) { act.began = true; onStart(); } };

    for (const c of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const h = document.createElement('div'); h.className = 'handle';
      h.style.cssText = `left:${c[0] * 100}%;top:${c[1] * 100}%;cursor:${c[0] === c[1] ? 'nwse' : 'nesw'}-resize`;
      h.onpointerdown = e => start(e, { t: 'size', ax: s.x + (1 - c[0]) * s.w, ay: s.y + (1 - c[1]) * s.h });
      sel.append(h);
    }
    const whole = () => s.w > RI * .995 && s.h > .995;
    sel.onpointerdown = e => {
      sel.focus({ preventScroll: true });
      const p = pos(e);                       // если выделено всё, тянем новую рамку
      start(e, whole() ? { t: 'new', ax: p[0], ay: p[1] } : { t: 'move' });
    };
    box.onpointerdown = e => { const p = pos(e); start(e, { t: 'new', ax: p[0], ay: p[1] }); };
    box.onpointermove = e => {
      if (!act) return;
      const q = pos(e);
      if (act.t === 'move') { touch(); s.x = act.s.x + q[0] - act.p[0]; s.y = act.s.y + q[1] - act.p[1]; return draw(true); }
      if (act.t === 'new' && Math.abs(q[0] - act.ax) + Math.abs(q[1] - act.ay) < .04) return;
      act.t = 'size'; touch(); size(act.ax, act.ay, q); draw(true);
    };
    box.onpointerup = box.onpointercancel = () => { act = null; };

    function size(ax, ay, q) {
      const dx = q[0] >= ax, dy = q[1] >= ay, mw = dx ? RI - ax : ax, mh = dy ? 1 - ay : ay;
      let w = Math.max(MIN, Math.abs(q[0] - ax)), h = Math.max(MIN, Math.abs(q[1] - ay));
      w = Math.min(Math.max(w, h * R), mw, mh * R); h = w / R;
      if (w < MIN / 2 || h < MIN / 2) return;
      s = { x: dx ? ax : ax - w, y: dy ? ay : ay - h, w, h };
    }
    function draw(emit) {
      s.x = Math.min(RI - s.w, Math.max(0, s.x)); s.y = Math.min(1 - s.h, Math.max(0, s.y));
      const c = { x: s.x / RI, y: s.y, w: s.w / RI, h: s.h };
      for (const e of [sel, shade]) { e.style.left = c.x * 100 + '%'; e.style.top = c.y * 100 + '%'; e.style.width = c.w * 100 + '%'; e.style.height = c.h * 100 + '%'; }
      if (emit) onChange(c);
    }
    sel.onkeydown = e => {
      const m = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key];
      if (m && !whole()) { e.preventDefault(); if (!e.repeat) onStart(); s.x += m[0]; s.y += m[1]; draw(true); }
    };
    draw();
    return {
      update(c) { s = { x: c.x * RI, y: c.y, w: c.w * RI, h: c.h }; draw(); }
    };
  };
})();
