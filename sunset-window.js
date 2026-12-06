// The library window: today's sunsets show through the glass, and clicking the window opens "Add your sunset".
// Each visitor can also move/zoom a photo, bring back sunsets from the archive, or take photos off the window
// so the blue sky shows again. Those changes are saved in their own browser only (see loadMyWindow in sunsets.js).
import { isConfigured, listSunsets, addSunset, photoUrl, fullPhotoUrl, startOfToday, fmtTime, fmtDate,
  loadMyWindow, saveMyWindow, addToMyWindow } from "./sunsets.js";
import { prepareUpload } from "./supabase.js";

// Positions on the library artwork (rooms/library.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const VIEW = { x: 630, y: 100, w: 1315, h: 800 };            // area behind both windows where photos show
const GLASS = { x: 590, y: 60, w: 1400, h: 900 };            // rooms/library-window.webp: the room with see-through glass
const PANES = [[634, 100, 1096, 898], [1472, 100, 1938, 898]]; // clickable window panes: x1, y1, x2, y2

const OUT_W = 1920, OUT_H = Math.round(OUT_W * VIEW.h / VIEW.w);   // size of the framed photo that gets uploaded
const ZOOM_MAX = 3;

const pct = (r) => `left:${r.x / ART.w * 100}%;top:${r.y / ART.h * 100}%;width:${r.w / ART.w * 100}%;height:${r.h / ART.h * 100}%`;

const css = `
  .sun-view{position:absolute;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;cursor:pointer}
  .sun-view::-webkit-scrollbar{display:none}
  .sun-view .slide{flex:none;position:relative;width:100%;height:100%;overflow:hidden;scroll-snap-align:start}
  .sun-view img{position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;object-fit:cover;
    user-select:none;-webkit-user-drag:none}
  .sun-glass{position:absolute;pointer-events:none}
  .sun-bar{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;
    gap:8px;align-items:center;z-index:5;width:max-content;max-width:calc(100vw - 24px)}
  .sun-bar .pill{white-space:nowrap}
  .sun-bar .caption{overflow:hidden;text-overflow:ellipsis;max-width:min(420px,calc(100vw - 140px));font-weight:600;cursor:default}
  .sun-bar .caption:hover{background:#fff}
  dialog.sunset{width:min(520px,calc(100vw - 32px))}
  dialog.sunset [hidden]{display:none!important}
  .sun-frame{position:relative;aspect-ratio:${VIEW.w}/${VIEW.h};overflow:hidden;border-radius:14px;background:#8fdfff;
    cursor:grab;touch-action:none;user-select:none;outline:none}
  .sun-frame:active{cursor:grabbing}
  .sun-frame:focus-visible{box-shadow:0 0 0 3px #e27aa6}
  .sun-frame .photo{position:absolute;max-width:none;pointer-events:none}
  .sun-frame .over{position:absolute;pointer-events:none;
    left:${(GLASS.x - VIEW.x) / VIEW.w * 100}%;top:${(GLASS.y - VIEW.y) / VIEW.h * 100}%;
    width:${GLASS.w / VIEW.w * 100}%;height:${GLASS.h / VIEW.h * 100}%}
  .sun-tools{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:.85rem;font-weight:600}
  .sun-tools input[type=range]{flex:1;accent-color:#e27aa6}
  .sun-tools span{font-size:1.2rem;line-height:1;width:.8em;text-align:center}
  dialog.popup .small{padding:6px 12px;background:#fbe6f0;color:inherit;font-size:.85rem}
  dialog.popup p.hint{margin:6px 0 0;font-size:.85rem}
  .pick-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;max-height:min(52vh,460px);
    overflow-y:auto;padding:2px;margin:4px 0 0}
  .pick-grid h3{grid-column:1/-1;margin:8px 0 0;font-size:.95rem}
  .pick{display:block;width:100%;padding:0!important;border-radius:14px!important;overflow:hidden;background:#fff6fa;text-align:left;
    box-shadow:0 3px 10px #5c1f1f1a;font-weight:600!important}
  .pick img{display:block;width:100%;aspect-ratio:${VIEW.w}/${VIEW.h};object-fit:cover}
  .pick span{display:block;padding:7px 10px 9px;font-size:.82rem;line-height:1.3;overflow-wrap:anywhere}
  .pick small{display:block;opacity:.7}
  .pick.on{outline:3px solid #e27aa6}
  .pick:hover,.pick:focus-visible{outline:3px solid #f0c7d8}
  .pick.on:hover{outline-color:#e27aa6}
  dialog.popup .row.split{justify-content:space-between;flex-wrap:wrap}
`;

// ---- Framing maths. A frame is { cx, cy, z }: the point of the photo (0–1 across, 0–1 down) at the middle
// of the window, and the zoom (1 = the photo just fills the window).
const ASPECT = VIEW.w / VIEW.h;
const DEFAULT = { cx: .5, cy: .5, z: 1 };
function visibleOf(w, h, z) {        // how much of the photo's width and height shows (fractions)
  const a = w / h;
  return a > ASPECT ? { fw: ASPECT / a / z, fh: 1 / z } : { fw: 1 / z, fh: a / ASPECT / z };
}
function clampFrame(f, w, h) {        // never let an edge of the photo show inside the window
  const z = Math.min(ZOOM_MAX, Math.max(1, f.z || 1)), { fw, fh } = visibleOf(w, h, z);
  return { z, cx: Math.min(1 - fw / 2, Math.max(fw / 2, f.cx)), cy: Math.min(1 - fh / 2, Math.max(fh / 2, f.cy)) };
}
function placeImg(img, f) {           // size and position an <img> inside its window-shaped box
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w) return f;
  f = clampFrame(f, w, h);
  const { fw, fh } = visibleOf(w, h, f.z);
  Object.assign(img.style, { width: `${100 / fw}%`, height: `${100 / fh}%`,
    left: `${(fw / 2 - f.cx) / fw * 100}%`, top: `${(fh / 2 - f.cy) / fh * 100}%` });
  return f;
}

// The drag-and-zoom preview used when adding and when adjusting a sunset
const framerHTML = `
  <div class="sun-frame" tabindex="0" aria-label="Your photo in the window. Drag, or use the arrow keys, to move it.">
    <img class="photo" alt="" draggable="false"><img class="over" src="rooms/library-window.webp" alt="">
  </div>
  <div class="sun-tools">
    <span aria-hidden="true">−</span>
    <input type="range" min="1" max="${ZOOM_MAX}" step="0.01" value="1" aria-label="Zoom">
    <span aria-hidden="true">+</span>
    <button type="button" class="small extra" hidden></button>
  </div>
  <p class="hint">Drag the photo to move it up, down or sideways. Slide to zoom in.</p>`;

function makeFramer(root) {
  const frame = root.querySelector(".sun-frame"), photo = root.querySelector(".photo");
  const zoom = root.querySelector("input[type=range]");
  let f = { ...DEFAULT }, loaded = false;
  const show = () => { if (loaded) { f = placeImg(photo, f); zoom.value = f.z; } };
  function nudge(dx, dy) {            // move by a fraction of the window's size
    if (!loaded) return;
    const { fw, fh } = visibleOf(photo.naturalWidth, photo.naturalHeight, f.z);
    f = { ...f, cx: f.cx - dx * fw, cy: f.cy - dy * fh }; show();
  }
  const setZoom = z => { f = { ...f, z: Math.min(ZOOM_MAX, Math.max(1, z)) }; show(); };

  let drag = null;
  frame.addEventListener("pointerdown", e => {
    if (!loaded) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; frame.setPointerCapture(e.pointerId); frame.focus();
  });
  frame.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = frame.getBoundingClientRect();
    nudge((e.clientX - drag.x) / r.width, (e.clientY - drag.y) / r.height);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = () => drag = null;
  frame.addEventListener("pointerup", endDrag); frame.addEventListener("pointercancel", endDrag);
  frame.addEventListener("wheel", e => { if (loaded) { e.preventDefault(); setZoom(f.z * Math.exp(-e.deltaY / 400)); } }, { passive: false });
  frame.addEventListener("keydown", e => {
    const step = { ArrowUp: [0, .05], ArrowDown: [0, -.05], ArrowLeft: [.05, 0], ArrowRight: [-.05, 0] }[e.key];
    if (step) { e.preventDefault(); nudge(...step); }
    else if (e.key === "+" || e.key === "=") setZoom(f.z + .1);
    else if (e.key === "-") setZoom(f.z - .1);
  });
  zoom.addEventListener("input", () => setZoom(Number(zoom.value)));

  return {
    // Show the first of `sources` that loads ({ src, kind }); resolves with the kind used, or null if none did
    load(sources, start = DEFAULT) {
      f = { ...start }; loaded = false; photo.style.visibility = "hidden"; zoom.value = f.z;
      return new Promise(resolve => {
        const tryNext = i => {
          if (i >= sources.length) { resolve(null); return; }
          photo.onload = () => { loaded = true; photo.style.visibility = ""; show(); resolve(sources[i].kind); };
          photo.onerror = () => tryNext(i + 1);
          photo.src = sources[i].src;
        };
        tryNext(0);
      });
    },
    get frame() { return { ...f }; },
  };
}

export function initLibraryWindow(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  // Layers: [room artwork] → photos → room with see-through glass on top
  const view = document.createElement("div");
  view.className = "sun-view"; view.style.cssText = pct(VIEW);
  view.setAttribute("aria-label", "Sunsets in the window");
  const glass = new Image();
  glass.className = "sun-glass"; glass.style.cssText = pct(GLASS); glass.alt = "";
  glass.src = "rooms/library-window.webp";
  canvas.append(view, glass);

  // Bottom bar: arrows + caption, then what you can do with the window
  const bar = document.createElement("div");
  bar.className = "sun-bar";
  bar.innerHTML = `
    <button class="pill" data-step="-1" aria-label="Previous sunset" hidden>‹</button>
    <span class="pill caption" aria-live="polite"></span>
    <button class="pill" data-step="1" aria-label="Next sunset" hidden>›</button>
    <button class="pill adjust" hidden>Adjust</button>
    <button class="pill remove" hidden>Remove</button>
    <button class="pill choose">Choose from archive</button>`;
  document.body.append(bar);
  const caption = bar.querySelector(".caption");
  const arrows = bar.querySelectorAll("[data-step]");
  const adjustBtn = bar.querySelector(".adjust"), removeBtn = bar.querySelector(".remove");

  let all = [];        // every sunset, newest first
  let shown = [];      // the ones in this visitor's window, in order
  const index = () => Math.min(shown.length - 1, Math.round(view.scrollLeft / (view.clientWidth || 1)) || 0);
  const current = () => shown[index()];
  const goTo = (i, smooth = true) => view.scrollTo({ left: i * view.clientWidth, behavior: smooth ? "smooth" : "auto" });

  // This visitor's window: their archive picks, then today's sunsets, minus the ones they removed
  function pickShown() {
    const me = loadMyWindow(), byId = new Map(all.map(s => [s.id, s])), since = startOfToday().toISOString();
    const picks = me.added.map(id => byId.get(id)).filter(Boolean);
    const todays = all.filter(s => s.created_at >= since && !me.added.includes(s.id));
    return [...picks, ...todays].filter(s => !me.removed.includes(s.id));
  }

  function updateBar() {
    const has = shown.length > 0;
    arrows.forEach(a => a.hidden = shown.length < 2);
    adjustBtn.hidden = removeBtn.hidden = !has;
    if (!has) { caption.textContent = "Click the window to add today's sunset"; return; }
    const s = current(), isToday = s.created_at >= startOfToday().toISOString();
    caption.textContent = `${s.place} · ${isToday ? fmtTime(s.created_at) : fmtDate(s.created_at)}`
      + (shown.length > 1 ? ` · ${index() + 1} of ${shown.length}` : "");
  }

  function slide(s, frames) {
    const d = document.createElement("div"); d.className = "slide";
    const img = new Image();
    img.alt = `Sunset at ${s.place}, ${fmtTime(s.created_at)}`; img.draggable = false;
    const f = frames[s.id];
    if (f) {   // this visitor moved/zoomed it
      img.onload = () => placeImg(img, f);
      img.src = f.src === "full" ? fullPhotoUrl(s.path) : photoUrl(s.path);
    } else img.src = photoUrl(s.path);
    d.append(img); return d;
  }

  function render(keepId) {
    const frames = loadMyWindow().frames;
    shown = pickShown();
    view.replaceChildren(...shown.map(s => slide(s, frames)));
    const i = keepId != null ? Math.max(0, shown.findIndex(s => s.id === keepId)) : 0;
    requestAnimationFrame(() => { goTo(i, false); updateBar(); });
  }

  let lastKey = "";
  async function refresh(keepId) {
    if (!isConfigured) { updateBar(); return; }
    try {
      all = await listSunsets({ limit: 1000 });
      const key = pickShown().map(s => s.id).join();
      if (keepId != null || key !== lastKey) { lastKey = key; render(keepId ?? current()?.id); }
      else updateBar();
    } catch (e) { console.warn("Couldn't load sunsets:", e); updateBar(); }
  }
  const rerender = keepId => { lastKey = pickShown().map(s => s.id).join(); render(keepId); };

  view.addEventListener("scroll", () => requestAnimationFrame(updateBar));
  arrows.forEach(a => a.onclick = () => goTo((index() + Number(a.dataset.step) + shown.length) % shown.length));
  // A mouse wheel moves one sunset at a time
  let wheelLock = 0;
  view.addEventListener("wheel", e => {
    if (shown.length < 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (Date.now() < wheelLock) return;
    wheelLock = Date.now() + 500;
    goTo(Math.min(shown.length - 1, Math.max(0, index() + Math.sign(e.deltaY))));
  }, { passive: false });
  addEventListener("resize", () => goTo(index(), false));

  // Clicking a window pane (not the wall between them) opens "Add your sunset"
  view.addEventListener("click", e => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * ART.w, y = (e.clientY - r.top) / r.height * ART.h;
    if (PANES.some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2)) openAdd();
  });

  function makeDialog(cls, html) {
    const d = document.createElement("dialog");
    d.className = `popup sunset ${cls}`; d.innerHTML = html;
    document.body.append(d);
    d.addEventListener("click", e => { if (e.target === d) d.close(); });   // click outside the box
    d.querySelectorAll(".cancel").forEach(b => b.onclick = () => d.close());
    return d;
  }

  // ---- "Add your sunset"
  const add = makeDialog("add", `
    <form>
      <h2>Add your sunset</h2>
      <p>Share a photo of today's sunset. It will fill the library window for everyone visiting today,
         and be kept in the sunset archive with the date, time and place.</p>
      <label class="drop" tabindex="0">Choose a photo<input type="file" accept="image/*" hidden></label>
      <div class="framing" hidden>${framerHTML}</div>
      <label for="sun-place">Where was it taken?</label>
      <input id="sun-place" type="text" maxlength="80" placeholder="e.g. Brooklyn Bridge, New York" required autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="small to-archive">Or pick from the archive</button>
        <button type="button" class="cancel">Cancel</button>
        <button type="submit" class="go">Add to window</button>
      </div>
    </form>`);
  const addForm = add.querySelector("form"), file = add.querySelector("input[type=file]"), placeInput = add.querySelector("#sun-place");
  const drop = add.querySelector(".drop"), framing = add.querySelector(".framing");
  const addStatus = add.querySelector(".status"), go = add.querySelector(".go");
  const addFramer = makeFramer(framing);
  const change = framing.querySelector(".extra");
  change.textContent = "Change photo"; change.hidden = false; change.onclick = () => file.click();
  add.querySelector(".to-archive").onclick = () => { add.close(); openChoose(); };
  const say = (el, msg, err = false) => { el.textContent = msg; el.classList.toggle("err", err); };
  let original = null, bitmap = null;

  function showFraming(on) { framing.hidden = !on; drop.hidden = on; }
  function openAdd() {
    addForm.reset(); bitmap?.close?.(); bitmap = null; original = null; showFraming(false); go.disabled = !isConfigured;
    say(addStatus, isConfigured ? "" : "Sunset uploads aren't connected yet — check back soon!", !isConfigured);
    add.showModal();
  }
  drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } });
  file.addEventListener("change", async () => {
    const f = file.files[0];
    if (!f) return;
    let bm;
    try { bm = await createImageBitmap(f, { imageOrientation: "from-image" }); }
    catch { say(addStatus, "Couldn't read that image. Try a JPG or PNG photo.", true); return; }
    bitmap?.close?.(); bitmap = bm; original = f;
    const c = document.createElement("canvas");            // small preview copy of the photo
    const s = Math.min(1, 1200 / Math.max(bm.width, bm.height));
    c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
    c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height);
    showFraming(true); say(addStatus, "");
    await addFramer.load([{ src: c.toDataURL("image/jpeg", .8), kind: "preview" }]);
  });

  // Cut out exactly what shows in the window, at OUT_W × OUT_H. Re-drawing also drops hidden photo data such as GPS.
  function framedPhoto(f) {
    const { fw, fh } = visibleOf(bitmap.width, bitmap.height, f.z);
    const sw = fw * bitmap.width, sh = fh * bitmap.height;
    const c = document.createElement("canvas"); c.width = OUT_W; c.height = OUT_H;
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    g.drawImage(bitmap, f.cx * bitmap.width - sw / 2, f.cy * bitmap.height - sh / 2, sw, sh, 0, 0, OUT_W, OUT_H);
    return new Promise(res => c.toBlob(res, "image/jpeg", 0.85));
  }

  addForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!bitmap) { say(addStatus, "Please choose a photo first.", true); return; }
    go.disabled = true; say(addStatus, "Adding your sunset…");
    try {
      const f = addFramer.frame;
      const full = await prepareUpload(original).catch(() => null);
      const row = await addSunset(await framedPhoto(f), full, placeInput.value.trim());
      // Remember how it was framed, so "Adjust" starts from the same view
      if (row.fullSaved) { const me = loadMyWindow(); me.frames[row.id] = { ...f, src: "full" }; saveMyWindow(me); }
      say(addStatus, "Added! 🌅");
      await refresh(row.id);
      setTimeout(() => add.close(), 700);
    } catch (err) {
      console.error(err);
      say(addStatus, err.message || "Something went wrong. Please try again.", true);
    } finally { go.disabled = !isConfigured; }
  });

  // ---- "Adjust this sunset" (only changes this visitor's window)
  const adj = makeDialog("adjust", `
    <form>
      <h2>Adjust this sunset</h2>
      <p>Move it up, down or sideways, or zoom in. This only changes the window for you.</p>
      ${framerHTML}
      <p class="status" role="status"></p>
      <div class="row split">
        <button type="button" class="small reset">Back to how it was</button>
        <span style="display:flex;gap:10px"><button type="button" class="cancel">Cancel</button>
        <button type="submit" class="go">Save</button></span>
      </div>
    </form>`);
  const adjFramer = makeFramer(adj), adjStatus = adj.querySelector(".status"), adjGo = adj.querySelector(".go");
  let adjusting = null, adjKind = null;
  adjustBtn.onclick = async () => {
    adjusting = current(); if (!adjusting) return;
    const f = loadMyWindow().frames[adjusting.id];
    const full = { src: fullPhotoUrl(adjusting.path), kind: "full" }, framed = { src: photoUrl(adjusting.path), kind: "framed" };
    say(adjStatus, "Loading…"); adjGo.disabled = true; adj.showModal();
    adjKind = await adjFramer.load(f?.src === "framed" ? [framed] : [full, framed], f || DEFAULT);
    adjGo.disabled = !adjKind;
    say(adjStatus, adjKind ? "" : "Couldn't load this photo.", !adjKind);
  };
  adj.querySelector("form").addEventListener("submit", e => {
    e.preventDefault();
    const me = loadMyWindow(); me.frames[adjusting.id] = { ...adjFramer.frame, src: adjKind }; saveMyWindow(me);
    adj.close(); rerender(adjusting.id);
  });
  adj.querySelector(".reset").onclick = () => {
    const me = loadMyWindow(); delete me.frames[adjusting.id]; saveMyWindow(me);
    adj.close(); rerender(adjusting.id);
  };

  // ---- Take the current sunset off this visitor's window (it stays in the archive)
  removeBtn.onclick = () => {
    const s = current(); if (!s) return;
    const i = index(), me = loadMyWindow();
    me.added = me.added.filter(id => id !== s.id);
    if (!me.removed.includes(s.id)) me.removed.push(s.id);
    saveMyWindow(me);
    const next = shown[i + 1] || shown[i - 1];
    rerender(next?.id);
  };

  // ---- "Choose from the archive"
  const choose = makeDialog("choose", `
    <h2>Choose from the archive</h2>
    <p>Pick any sunset to put in your window. This only changes the window for you.</p>
    <div class="pick-grid"></div>
    <p class="status" role="status"></p>
    <div class="row split">
      <a href="archive.html">Full archive</a>
      <span style="display:flex;gap:10px"><button type="button" class="small clear">Clear my window</button>
      <button type="button" class="cancel">Close</button></span>
    </div>`);
  const grid = choose.querySelector(".pick-grid"), chooseStatus = choose.querySelector(".status");
  const clearBtn = choose.querySelector(".clear");

  function fillGrid() {
    const on = new Set(shown.map(s => s.id)), out = [];
    let day = "";
    for (const s of all) {
      const d = fmtDate(s.created_at);
      if (d !== day) { day = d; const h = document.createElement("h3"); h.textContent = d; out.push(h); }
      const b = document.createElement("button");
      b.type = "button"; b.className = "pick" + (on.has(s.id) ? " on" : "");
      b.setAttribute("aria-pressed", on.has(s.id));
      const img = new Image(); img.src = photoUrl(s.path); img.alt = ""; img.loading = "lazy";
      const t = document.createElement("span"); t.textContent = s.place;
      const sm = document.createElement("small"); sm.textContent = on.has(s.id) ? `${fmtTime(s.created_at)} · in your window` : fmtTime(s.created_at);
      t.append(sm); b.append(img, t);
      b.onclick = () => { addToMyWindow(s.id); choose.close(); rerender(s.id); };
      out.push(b);
    }
    grid.replaceChildren(...out);
    clearBtn.hidden = !shown.length;
    say(chooseStatus, all.length ? "" : "No sunsets in the archive yet. Be the first: click the window!");
  }
  async function openChoose() {
    if (!isConfigured) { say(chooseStatus, "The sunset archive isn't connected yet — check back soon!", true); grid.replaceChildren(); clearBtn.hidden = true; choose.showModal(); return; }
    fillGrid(); choose.showModal();
    try { all = await listSunsets({ limit: 1000 }); fillGrid(); } catch (e) { console.warn(e); }
  }
  bar.querySelector(".choose").onclick = openChoose;
  clearBtn.onclick = () => {   // back to the painted blue sky
    const me = loadMyWindow();
    me.removed = [...new Set([...me.removed, ...shown.map(s => s.id)])]; me.added = [];
    saveMyWindow(me); choose.close(); rerender();
  };

  // Coming from the archive page's "Put in my window"
  const want = Number(new URLSearchParams(location.search).get("show")) || undefined;
  refresh(want);
  setInterval(refresh, 120000);   // pick up other visitors' sunsets every 2 minutes
}
