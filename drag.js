// Dragging things around a room (memories on the bedroom wall, doodles on the studio sheet).
// Each visitor's arrangement is saved in their own browser; nobody else's room changes.
//
//   const layout = savedLayout("studio-board-layout");       // { id: { x, y, z } } in artwork pixels
//   makeDraggable(el, { canvas, art, layout, id, onClick });
//
// The element must be positioned by its centre: style.left / style.top in % of the artwork.
// A quick click (no movement) still calls onClick; the arrow keys nudge a focused element.
// With resize: { setScale, min, max }, a corner handle (and the + / − keys) makes it bigger or smaller;
// the scale is saved as `s` and setScale(s) is called to apply it.

export function savedLayout(key) {
  let data;
  try { data = JSON.parse(localStorage.getItem(key)) || {}; } catch { data = {}; }
  return {
    get: id => data[id],
    all: () => data,
    set(id, pos) { data[id] = pos; this.save(); },
    clear() { data = {}; this.save(); },
    save() { try { localStorage.setItem(key, JSON.stringify(data)); } catch {} },
    top: () => Math.max(0, ...Object.values(data).map(p => p.z || 0)) + 1,
  };
}

const STYLE = `
  .draggable{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
  .draggable img{-webkit-user-drag:none;user-select:none}
  .draggable.dragging{cursor:grabbing;transition:none!important;will-change:left,top;z-index:10}
  .draggable.dragging img{filter:none!important}
  body.dragging-something{user-select:none;-webkit-user-select:none;cursor:grabbing}
  .resize-handle{position:absolute;right:4%;bottom:4%;width:18%;max-width:22px;aspect-ratio:1;border-radius:50%;
    background:#fff;border:2px solid #e27aa6;box-shadow:0 1px 4px #0004;cursor:nwse-resize;opacity:0;transition:opacity .15s;z-index:3}
  .draggable:hover .resize-handle,.draggable:focus-visible .resize-handle,.draggable.resizing .resize-handle{opacity:1}
  .draggable.resizing{transition:none!important;z-index:10}
  @media (hover:none){.resize-handle{opacity:.85}}
`;
let styled = false;

export function makeDraggable(el, { canvas, art, layout, id, onClick, margin = 40, resize }) {
  if (!styled) { document.head.insertAdjacentHTML("beforeend", `<style>${STYLE}</style>`); styled = true; }
  el.classList.add("draggable");
  const at = () => ({ x: parseFloat(el.style.left) / 100 * art.w, y: parseFloat(el.style.top) / 100 * art.h });
  const place = (x, y) => {
    x = Math.min(art.w - margin, Math.max(margin, x)); y = Math.min(art.h - margin, Math.max(margin, y));
    el.style.left = `${x / art.w * 100}%`; el.style.top = `${y / art.h * 100}%`;
    return { x: Math.round(x), y: Math.round(y) };
  };

  let drag = null, justMoved = false;
  el.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();                       // no text/image selection while dragging
    el.focus({ preventScroll: true });
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, r: canvas.getBoundingClientRect(), ...at() };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true; el.classList.add("dragging"); document.body.classList.add("dragging-something");
      getSelection()?.removeAllRanges();
    }
    place(drag.x + dx / drag.r.width * art.w, drag.y + dy / drag.r.height * art.h);
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved; drag = null;
    document.body.classList.remove("dragging-something");
    if (!moved) return;
    el.classList.remove("dragging");
    const p = at();
    layout.set(id, { ...(layout.get(id) || {}), x: Math.round(p.x), y: Math.round(p.y), z: layout.top() });
    el.parentNode.append(el);                 // the one moved last sits on top
    justMoved = true; setTimeout(() => justMoved = false, 0);   // the click that ends a drag doesn't open it
  };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  el.addEventListener("click", e => { if (justMoved) { e.stopImmediatePropagation(); return; } onClick?.(e); });
  el.addEventListener("keydown", e => {
    if (resize && (e.key === "+" || e.key === "=" || e.key === "-")) {
      e.preventDefault(); scaleTo((layout.get(id)?.s || 1) * (e.key === "-" ? 1 / 1.1 : 1.1)); save(); return;
    }
    const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!d) return;
    e.preventDefault();
    const p = at();
    layout.set(id, { ...(layout.get(id) || {}), ...place(p.x + d[0], p.y + d[1]) });
  });

  if (!resize) return;
  // ---- Resizing: drag the corner handle away from the middle to grow, towards it to shrink
  const { setScale, min = .6, max = 2.5 } = resize;
  let scale = layout.get(id)?.s || 1;
  const scaleTo = v => { scale = Math.min(max, Math.max(min, v)); setScale(scale); };
  const save = () => layout.set(id, { ...(layout.get(id) || {}), s: Math.round(scale * 100) / 100 });
  if (scale !== 1) setScale(scale);
  const handle = document.createElement("span");
  handle.className = "resize-handle"; handle.setAttribute("aria-hidden", "true");
  el.append(handle);
  let rs = null;
  handle.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    rs = { id: e.pointerId, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, s0: scale };
    handle.setPointerCapture(e.pointerId);
    el.classList.add("resizing"); document.body.classList.add("dragging-something");
  });
  handle.addEventListener("pointermove", e => {
    if (!rs || e.pointerId !== rs.id) return;
    scaleTo(rs.s0 * Math.hypot(e.clientX - rs.cx, e.clientY - rs.cy) / rs.d0);
  });
  const stop = e => {
    if (!rs || e.pointerId !== rs.id) return;
    rs = null; el.classList.remove("resizing"); document.body.classList.remove("dragging-something");
    save(); justMoved = true; setTimeout(() => justMoved = false, 0);
  };
  handle.addEventListener("pointerup", stop); handle.addEventListener("pointercancel", stop);
}
