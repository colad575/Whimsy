// The bedroom wall: click the papers to pin a memory (postcard, ticket, keepsake…). Visitors upload the front and
// (optionally) the back, crop each side, and choose which side faces out on the wall. The newest memories are pinned
// onto the paper collage, and the Memory Wall pop-up keeps them all with their dates and notes.
import { isConfigured, listMemories, addMemory, memoryUrl } from "./memories.js";
import { PENCIL_DEFS } from "./sketch.js";
import { addHint } from "./ui.js";
import { makeDraggable, savedLayout } from "./drag.js";

// Positions on the bedroom artwork (rooms/bedroom.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
// Clickable paper collage (the mannequin is left out, so clicking it still shows its outfit)
const COLLAGE = "425,95 1000,95 1000,370 800,440 790,780 742,780 742,478 538,478 538,780 425,780";
const SIZE = 124;   // how big a pinned memory is (artwork pixels; a long ticket gets longer and thinner)
// Where memories get pinned on the collage: [centre x, centre y, tilt in degrees]. Add or move spots here.
const SLOTS = [
  [470, 165, -5], [620, 135, 4], [770, 160, -3], [920, 130, 5], [975, 270, -4], [565, 300, 3],
  [720, 315, -2], [880, 305, 4], [468, 405, -4], [470, 565, 5], [470, 712, -3],
];
const MAX_SIDE = 1600;   // longest side of each uploaded (cropped) photo

const pctPos = (x, y, w, h) => `left:${x / ART.w * 100}%;top:${y / ART.h * 100}%;width:${w / ART.w * 100}%;height:${h / ART.h * 100}%`;
const fmtDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const css = `
  .mem-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  /* Memories sit on the wall as cropped: no frame, pin or tape, just a soft shadow */
  .memory{position:absolute;padding:0;border:0;background:none;cursor:zoom-in;transform:translate(-50%,-50%) rotate(var(--r));
    transition:transform .2s}
  .memory img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 .12vw .3vw #5c1f1f5c);pointer-events:none}
  .memory:hover,.memory:focus-visible{transform:translate(-50%,-50%) rotate(0) scale(1.25);z-index:9;outline:none}
  .memory.dragging{transform:translate(-50%,-50%) rotate(var(--r)) scale(1.12)}
  .memwall .lead button{margin-left:6px;padding:3px 10px;background:#fbe6f0;color:inherit;font-size:.8rem}
  .memory.new{animation:stick .7s cubic-bezier(.3,1.5,.5,1)}
  @keyframes stick{from{transform:translate(-50%,-50%) rotate(calc(var(--r) + 20deg)) scale(2);opacity:0}}

  dialog.popup.memwall{width:min(820px,calc(100vw - 24px));max-height:90vh}
  .memwall [hidden]{display:none!important}
  .memwall .head{display:flex;gap:10px;align-items:center}
  .memwall .head h2{margin:0 auto 0 0}
  .memwall .lead{margin:4px 0 14px}
  .memwall .add-form{background:#fff6fa;border-radius:16px;padding:16px;margin-bottom:10px}
  .memwall .sides{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
  .memwall .side h4{margin:0 0 8px;font-size:.95rem;display:flex;align-items:center;gap:8px}
  .memwall .side h4 small{font-weight:500;opacity:.75}
  .memwall .side .drop{min-height:170px}
  .memwall .cropper{text-align:center;background:#f3dce6;border-radius:12px;padding:18px;overflow:hidden}
  .memwall .crop-stage{position:relative;margin:0 auto;width:min(100%,calc(260px * var(--a,1)));aspect-ratio:var(--a,1);touch-action:none;user-select:none}
  .memwall .crop-stage img{display:block;width:100%;height:100%;pointer-events:none}
  .memwall .shade-clip{position:absolute;inset:0;overflow:hidden;pointer-events:none}
  .memwall .shade{position:absolute;box-shadow:0 0 0 9999px #5c1f1f8c}
  .memwall .crop{position:absolute;outline:2px solid #fff;cursor:move}
  .memwall .crop::before,.memwall .crop::after{content:"";position:absolute;inset:33.3% 0;border:1px solid #fff6;border-left:0;border-right:0;pointer-events:none}
  .memwall .crop::after{inset:0 33.3%;border:1px solid #fff6;border-top:0;border-bottom:0}
  .memwall .handle{position:absolute;box-sizing:border-box;width:22px;height:22px;margin:-11px;border-radius:50%;background:#fff;border:3px solid #e27aa6;z-index:1}
  .memwall .handle[data-h=nw]{left:0;top:0;cursor:nwse-resize}.memwall .handle[data-h=ne]{left:100%;top:0;cursor:nesw-resize}
  .memwall .handle[data-h=sw]{left:0;top:100%;cursor:nesw-resize}.memwall .handle[data-h=se]{left:100%;top:100%;cursor:nwse-resize}
  .memwall .tools{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px}
  dialog.popup.memwall .tools button{padding:5px 12px;background:#fbe6f0;color:inherit;font-size:.82rem}
  .memwall .facing{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:14px 0 0;font-weight:700;font-size:.9rem}
  .memwall .facing label{display:flex;gap:6px;align-items:center;margin:0;font-weight:600}
  .memwall .facing input{accent-color:#e27aa6;width:17px;height:17px;margin:0}
  .memwall h3{margin:20px 0 10px;font-size:1rem}
  .memwall .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px;align-items:start}
  .memwall .item{padding:0;border:0;background:#fff;border-radius:14px;overflow:hidden;text-align:left;cursor:zoom-in;
    box-shadow:0 4px 14px #5c1f1f1f;color:inherit;font:inherit}
  .memwall .item img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fbeef4}
  .memwall .item span{display:block;padding:8px 10px 10px;font-size:.85rem;line-height:1.3;overflow-wrap:anywhere}
  .memwall .item small{display:block;opacity:.7}
  .memwall .empty{padding:24px 0;text-align:center}

  dialog.popup.memview{width:min(560px,calc(100vw - 24px));text-align:center}
  .memview .card{perspective:1400px}
  .memview img{display:block;width:100%;max-height:62vh;object-fit:contain;background:#fff6fa;border-radius:14px;transition:transform .25s ease-in}
  .memview img.turning{transform:rotateY(90deg)}
  .memview h2{margin:14px 0 4px;font-size:1.15rem;overflow-wrap:anywhere}
  .memview p{margin:0}
  dialog.popup.memview .row{justify-content:center}
  dialog.popup.memview .flip{background:#fbe6f0;color:inherit}
`;

// ---- One side of a memory: choose a photo, then crop (drag the box or its corners) and rotate it
function makeSide(root) {
  const drop = root.querySelector(".drop"), file = root.querySelector("input[type=file]");
  const wrap = root.querySelector(".cropper"), stage = root.querySelector(".crop-stage"), img = stage.querySelector("img");
  const box = stage.querySelector(".crop"), shade = stage.querySelector(".shade");
  let source = null, rot = 0, crop = null, onChange = () => {};

  // The photo turned by `rot` quarter turns, at most 2400px
  function turned() {
    const s = Math.min(1, 2400 / Math.max(source.width, source.height));
    const w = Math.round(source.width * s), h = Math.round(source.height * s), side = rot % 2;
    const c = document.createElement("canvas"); c.width = side ? h : w; c.height = side ? w : h;
    const g = c.getContext("2d");
    g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 2); g.drawImage(source, -w / 2, -h / 2, w, h);
    return c;
  }
  let full = null;   // the turned photo
  function draw() {
    full = turned();
    const s = Math.min(1, 900 / Math.max(full.width, full.height));
    const p = document.createElement("canvas"); p.width = Math.round(full.width * s); p.height = Math.round(full.height * s);
    p.getContext("2d").drawImage(full, 0, 0, p.width, p.height);
    img.src = p.toDataURL("image/jpeg", .85);
    stage.style.setProperty("--a", full.width / full.height);
    place();
  }
  function place() {
    const at = { left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` };
    Object.assign(box.style, at); Object.assign(shade.style, at);
  }
  async function load(f) {
    try { source = await createImageBitmap(f, { imageOrientation: "from-image" }); }
    catch { return false; }
    rot = 0; crop = { x: 0, y: 0, w: 1, h: 1 };
    draw(); drop.hidden = true; wrap.hidden = false; onChange();
    return true;
  }
  function clear() { source = full = null; file.value = ""; drop.hidden = false; wrap.hidden = true; onChange(); }

  // Dragging the box moves it; dragging a corner resizes it (it always stays on the photo)
  let drag = null;
  const MIN = .08;
  stage.addEventListener("pointerdown", e => {
    if (!source || !(e.target === box || e.target.classList.contains("handle"))) return;
    e.preventDefault(); stage.setPointerCapture(e.pointerId);
    drag = { h: e.target.dataset.h || "move", x: e.clientX, y: e.clientY, start: { ...crop } };
  });
  stage.addEventListener("pointermove", e => {
    if (!drag) return;
    const r = stage.getBoundingClientRect(), dx = (e.clientX - drag.x) / r.width, dy = (e.clientY - drag.y) / r.height;
    const s = drag.start; let { x, y, w, h } = s;
    if (drag.h === "move") { x = Math.min(1 - w, Math.max(0, s.x + dx)); y = Math.min(1 - h, Math.max(0, s.y + dy)); }
    else {
      if (drag.h.includes("w")) { x = Math.min(s.x + s.w - MIN, Math.max(0, s.x + dx)); w = s.x + s.w - x; }
      if (drag.h.includes("e")) { w = Math.min(1 - s.x, Math.max(MIN, s.w + dx)); }
      if (drag.h.includes("n")) { y = Math.min(s.y + s.h - MIN, Math.max(0, s.y + dy)); h = s.y + s.h - y; }
      if (drag.h.includes("s")) { h = Math.min(1 - s.y, Math.max(MIN, s.h + dy)); }
    }
    crop = { x, y, w, h }; place();
  });
  const end = () => drag = null;
  stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);

  root.querySelector(".rotate").onclick = () => {
    // turn the crop box with the photo
    const c = crop; crop = { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w };
    rot = (rot + 1) % 4; draw();
  };
  root.querySelector(".reset").onclick = () => { crop = { x: 0, y: 0, w: 1, h: 1 }; place(); };
  root.querySelector(".change").onclick = () => file.click();
  const remove = root.querySelector(".remove");
  if (remove) remove.onclick = clear;
  drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } });

  return {
    file, load, clear,
    get chosen() { return !!source; },
    set onChange(fn) { onChange = fn; },
    // The cropped side as a JPEG (re-drawing also drops hidden photo data such as GPS)
    output() {
      const sx = crop.x * full.width, sy = crop.y * full.height, sw = crop.w * full.width, sh = crop.h * full.height;
      const s = Math.min(1, MAX_SIDE / Math.max(sw, sh));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
      g.drawImage(full, sx, sy, sw, sh, 0, 0, c.width, c.height);
      return new Promise(res => c.toBlob(res, "image/jpeg", .88));
    },
  };
}

const sideHTML = (name, optional) => `
  <div class="side ${name}">
    <h4>${name === "front" ? "Front" : "Back"} ${optional ? "<small>(optional)</small>" : ""}</h4>
    <label class="drop" tabindex="0">Choose a photo of the ${name}<input type="file" accept="image/*" hidden></label>
    <div class="cropper" hidden>
      <div class="crop-stage"><img alt=""><div class="shade-clip"><div class="shade"></div></div>
        <div class="crop">${["nw", "ne", "sw", "se"].map(h => `<span class="handle" data-h="${h}"></span>`).join("")}</div>
      </div>
      <div class="tools">
        <button type="button" class="rotate">Rotate</button>
        <button type="button" class="reset">Uncrop</button>
        <button type="button" class="change">Change photo</button>
        ${optional ? `<button type="button" class="remove">Remove</button>` : ""}
      </div>
    </div>
  </div>`;

export function initMemoryWall(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ART.w} ${ART.h}`);
  svg.setAttribute("class", "mem-svg");
  svg.innerHTML = `${PENCIL_DEFS}
    <polygon class="hotspot" points="${COLLAGE}" tabindex="0" role="button" aria-label="Memory wall: pin a memory"/>`;
  const spot = svg.querySelector("polygon");
  spot.addEventListener("click", () => openWall());
  spot.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openWall(); } });

  const wall = document.createElement("div");
  wall.setAttribute("aria-label", "Memories pinned to the wall");
  canvas.append(svg, wall);
  addHint("Click the papers to pin a memory", () => openWall());

  let memories = [], shown = "";

  // Where this visitor has moved memories to (saved in their own browser, see drag.js)
  const layout = savedLayout("memory-wall-layout");

  // Each memory keeps its own spot (by its number); a newer one in the same spot covers an older one
  function renderWall(newId) {
    const bySlot = new Map();
    for (const m of memories) { const s = m.id % SLOTS.length; if (!bySlot.has(s)) bySlot.set(s, m); }
    const key = [...bySlot.values()].map(m => m.id).join();
    if (key === shown && !newId) return;
    shown = key;
    const order = ([, m]) => layout.get(m.id)?.z || 0;   // memories moved last sit on top
    wall.replaceChildren(...[...bySlot].sort((a, b) => order(a) - order(b) || a[1].id - b[1].id).map(([s, m]) => {
      const [sx, sy, r] = SLOTS[s], x = layout.get(m.id)?.x ?? sx, y = layout.get(m.id)?.y ?? sy;
      const b = document.createElement("button");
      b.className = "memory" + (m.id === newId ? " new" : "");
      b.style.cssText = pctPos(x, y, SIZE, SIZE) + `;--r:${r}deg`;
      b.setAttribute("aria-label", (m.note ? `Memory: ${m.note}` : "Memory") + ". Drag, or use the arrow keys, to move it.");
      const img = new Image(); img.alt = "";
      // Keep the memory's own shape (a ticket stays long, a postcard stays wide), all about the same size
      img.onload = () => {
        const a = Math.min(3, Math.max(1 / 3, img.naturalWidth / img.naturalHeight));
        b.style.width = `${SIZE * Math.sqrt(a) / ART.w * 100}%`; b.style.height = `${SIZE / Math.sqrt(a) / ART.h * 100}%`;
      };
      img.src = memoryUrl(m.path);
      b.append(img);
      makeDraggable(b, { canvas, art: ART, layout, id: m.id, onClick: () => openMemory(m) });
      return b;
    }));
  }

  async function refresh(newId) {
    if (!isConfigured) return;
    try {
      const fresh = await listMemories();
      const changed = fresh.map(m => m.id).join() !== memories.map(m => m.id).join();
      memories = fresh;
      if (changed || newId) { renderWall(newId); renderArchive(); }
    } catch (e) { console.warn("Couldn't load memories:", e); }
  }

  // ---- The Memory Wall pop-up: archive + "Add a memory"
  const dlg = document.createElement("dialog");
  dlg.className = "popup memwall";
  dlg.innerHTML = `
    <div class="head">
      <h2>The Memory Wall</h2>
      <button type="button" class="go add">+ Add a memory</button>
      <button type="button" class="cancel shut">Close</button>
    </div>
    <p class="lead">Postcards, tickets and little keepsakes, newest first. Drag them around the wall to arrange them.
      <button type="button" class="tidy" hidden>Put them back</button></p>
    <form class="add-form" hidden>
      <div class="sides">${sideHTML("front", false)}${sideHTML("back", true)}</div>
      <div class="facing" hidden>
        <span>Show on the wall:</span>
        <label><input type="radio" name="facing" value="front" checked> Front</label>
        <label><input type="radio" name="facing" value="back"> Back</label>
      </div>
      <label for="memory-note">What's the memory? <span style="opacity:.75">(optional)</span></label>
      <input id="memory-note" type="text" maxlength="100" placeholder="e.g. Ticket from my first concert" autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="cancel back-btn">Cancel</button>
        <button type="submit" class="go save">Pin it to the wall</button>
      </div>
    </form>
    <div class="archive"></div>`;
  document.body.append(dlg);
  const q = s => dlg.querySelector(s);
  const form = q(".add-form"), note = q("#memory-note"), facing = q(".facing");
  const status = q(".status"), save = q(".save"), archive = q(".archive");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };
  const front = makeSide(q(".side.front")), back = makeSide(q(".side.back"));

  // "Show on the wall" only matters once there's a back
  const updateFacing = () => {
    facing.hidden = !(front.chosen && back.chosen);
    if (!back.chosen) form.querySelector("input[value=front]").checked = true;
  };
  front.onChange = updateFacing; back.onChange = updateFacing;
  for (const side of [front, back]) {
    side.file.addEventListener("change", async () => {
      const f = side.file.files[0]; if (!f) return;
      say((await side.load(f)) ? "" : "Couldn't read that image. Try a JPG or PNG photo.", !side.chosen);
    });
  }

  function renderArchive() {
    if (!isConfigured) { archive.innerHTML = `<p class="empty">The memory wall isn't connected yet — check back soon!</p>`; return; }
    if (!memories.length) { archive.innerHTML = `<p class="empty">No memories yet. Pin the first one!</p>`; return; }
    const days = new Map();
    for (const m of memories) { const d = fmtDate(m.created_at); if (!days.has(d)) days.set(d, []); days.get(d).push(m); }
    archive.replaceChildren(...[...days].flatMap(([day, items]) => {
      const h = document.createElement("h3"); h.textContent = day;
      const grid = document.createElement("div"); grid.className = "grid";
      grid.append(...items.map(m => {
        const b = document.createElement("button"); b.className = "item";
        const img = new Image(); img.src = memoryUrl(m.path); img.alt = m.note || "Memory"; img.loading = "lazy";
        const cap = document.createElement("span"); cap.textContent = m.note || "A little memory";
        const t = document.createElement("small"); t.textContent = fmtTime(m.created_at) + (m.back ? " · two sides" : ""); cap.append(t);
        b.append(img, cap);
        b.onclick = () => openMemory(m);
        return b;
      }));
      return [h, grid];
    }));
  }

  function showForm(show) {
    form.hidden = !show; q(".add").hidden = show;
    if (show) {
      form.reset(); front.clear(); back.clear(); save.disabled = !isConfigured;
      say(isConfigured ? "" : "The memory wall isn't connected yet — check back soon!", !isConfigured);
      q(".side.front .drop").focus();
    }
  }
  function openWall(addNew = false) {
    renderArchive(); showForm(addNew); q(".tidy").hidden = !Object.keys(layout.all()).length; dlg.showModal();
  }

  q(".add").onclick = () => showForm(true);
  q(".back-btn").onclick = () => showForm(false);
  q(".shut").onclick = () => dlg.close();
  q(".tidy").onclick = () => { layout.clear(); shown = ""; renderWall(); q(".tidy").hidden = true; };
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!front.chosen) { say("Please choose a photo of the front first.", true); return; }
    save.disabled = true; say("Pinning it up…");
    try {
      const f = await front.output(), b = back.chosen ? await back.output() : null;
      const showBack = b && form.querySelector("input[value=back]").checked;
      const row = await addMemory(showBack ? b : f, showBack ? f : b, note.value.trim());
      showForm(false);
      await refresh(row.id);
      dlg.close();
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { save.disabled = !isConfigured; }
  });

  // ---- One memory up close, with "Turn over" when it has two sides
  const view = document.createElement("dialog");
  view.className = "popup memview";
  view.innerHTML = `<div class="card"><img alt=""></div><h2></h2><p></p>
    <div class="row"><button type="button" class="flip">Turn over</button><button type="button" class="cancel">Close</button></div>`;
  document.body.append(view);
  const vImg = view.querySelector("img"), flip = view.querySelector(".flip");
  view.querySelector(".cancel").onclick = () => view.close();
  view.addEventListener("click", e => { if (e.target === view) view.close(); });
  let viewing = null, otherSide = false;
  flip.onclick = () => {
    otherSide = !otherSide;
    vImg.classList.add("turning");
    setTimeout(() => {
      vImg.src = memoryUrl(otherSide ? viewing.back : viewing.path);
      vImg.classList.remove("turning");
    }, 250);
  };
  function openMemory(m) {
    viewing = m; otherSide = false;
    vImg.src = memoryUrl(m.path); vImg.alt = m.note || "Memory";
    flip.hidden = !m.back;
    view.querySelector("h2").textContent = m.note || "A little memory";
    view.querySelector("p").textContent = `${fmtDate(m.created_at)} · ${fmtTime(m.created_at)}`;
    view.showModal();
  }

  refresh();
  setInterval(refresh, 120000);   // pick up other visitors' memories every 2 minutes
}
