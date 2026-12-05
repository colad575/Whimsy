// The bedroom wall: click the papers to pin a memory (postcard, ticket, keepsake…). The newest ones are pinned
// onto the paper collage, and the Memory Wall pop-up keeps them all with their dates and notes.
import { isConfigured, listMemories, addMemory, memoryUrl } from "./memories.js";
import { PENCIL_DEFS } from "./sketch.js";
import { addHint } from "./ui.js";

// Positions on the bedroom artwork (rooms/bedroom.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
// Clickable paper collage (the mannequin is left out, so clicking it still shows its outfit)
const COLLAGE = "425,95 1000,95 1000,370 800,440 790,780 742,780 742,478 538,478 538,780 425,780";
const CARD_W = 118;
// Where memories get pinned on the collage: [centre x, centre y, tilt in degrees]. Add or move spots here.
const SLOTS = [
  [470, 165, -5], [620, 135, 4], [770, 160, -3], [920, 130, 5], [975, 270, -4], [565, 300, 3],
  [720, 315, -2], [880, 305, 4], [468, 405, -4], [470, 565, 5], [470, 712, -3],
];

const pctPos = (x, y, w) => `left:${x / ART.w * 100}%;top:${y / ART.h * 100}%;width:${w / ART.w * 100}%`;
const fmtDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const css = `
  .mem-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .memory{position:absolute;padding:0;border:0;background:#fffdf7;cursor:zoom-in;transform:translate(-50%,-50%) rotate(var(--r));
    box-shadow:0 .2vw .6vw #5c1f1f40;transition:transform .2s}
  .memory img{display:block;width:100%;aspect-ratio:1;object-fit:cover;padding:7% 7% 16%;pointer-events:none}
  .memory:hover,.memory:focus-visible{transform:translate(-50%,-50%) rotate(0) scale(1.25);z-index:9;outline:none}
  .memory.tape::before{content:"";position:absolute;left:32%;top:-7%;width:36%;height:12%;background:var(--tape);opacity:.8}
  .memory.pin::before{content:"";position:absolute;left:50%;top:3%;width:10%;aspect-ratio:1;border-radius:50%;
    transform:translateX(-50%);background:radial-gradient(circle at 35% 35%,#fff8,var(--tape) 45%,#0003);box-shadow:0 1px 2px #0005}
  .memory.new{animation:stick .7s cubic-bezier(.3,1.5,.5,1)}
  @keyframes stick{from{transform:translate(-50%,-50%) rotate(calc(var(--r) + 20deg)) scale(2);opacity:0}}

  dialog.popup.memwall{width:min(820px,calc(100vw - 24px));max-height:88vh}
  .memwall .head{display:flex;gap:10px;align-items:center}
  .memwall .head h2{margin:0 auto 0 0}
  .memwall .lead{margin:4px 0 14px}
  .memwall .add-form{background:#fff6fa;border-radius:16px;padding:16px;margin-bottom:10px}
  .memwall .add-form .drop{min-height:190px;background-size:contain}
  .memwall h3{margin:20px 0 10px;font-size:1rem}
  .memwall .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px;align-items:start}
  .memwall .item{padding:0;border:0;background:#fff;border-radius:14px;overflow:hidden;text-align:left;cursor:zoom-in;
    box-shadow:0 4px 14px #5c1f1f1f;color:inherit;font:inherit}
  .memwall .item img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#fbeef4}
  .memwall .item span{display:block;padding:8px 10px 10px;font-size:.85rem;line-height:1.3;overflow-wrap:anywhere}
  .memwall .item small{display:block;opacity:.7}
  .memwall .empty{padding:24px 0;text-align:center}

  dialog.popup.memview{width:min(560px,calc(100vw - 24px));text-align:center}
  .memview img{display:block;width:100%;max-height:62vh;object-fit:contain;background:#fff6fa;border-radius:14px}
  .memview h2{margin:14px 0 4px;font-size:1.15rem;overflow-wrap:anywhere}
  .memview p{margin:0}
  dialog.popup.memview .row{justify-content:center}
`;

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

  // Each memory keeps its own spot (by its number); a newer one in the same spot covers an older one
  function renderWall(newId) {
    const bySlot = new Map();
    for (const m of memories) { const s = m.id % SLOTS.length; if (!bySlot.has(s)) bySlot.set(s, m); }
    const key = [...bySlot.values()].map(m => m.id).join();
    if (key === shown && !newId) return;
    shown = key;
    const tapes = ["#f6b5cf", "#bfe3f0", "#f7e08a", "#c9e6b8", "#d9c4f2"];
    wall.replaceChildren(...[...bySlot].sort((a, b) => a[1].id - b[1].id).map(([s, m]) => {
      const [x, y, r] = SLOTS[s];
      const b = document.createElement("button");
      b.className = `memory ${m.id % 2 ? "pin" : "tape"}` + (m.id === newId ? " new" : "");
      b.style.cssText = pctPos(x, y, CARD_W) + `;--r:${r}deg;--tape:${tapes[m.id % tapes.length]}`;
      b.setAttribute("aria-label", m.note ? `Memory: ${m.note}` : "Memory");
      const img = new Image(); img.alt = "";
      // Keep roughly the photo's own shape (a ticket stays long, a postcard stays wide), within limits
      img.onload = () => { img.style.aspectRatio = Math.min(1.5, Math.max(0.7, img.naturalWidth / img.naturalHeight)); };
      img.src = memoryUrl(m.path);
      b.append(img);
      b.onclick = () => openMemory(m);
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
    <p class="lead">Postcards, tickets and little keepsakes, newest first.</p>
    <form class="add-form" hidden>
      <label class="drop" tabindex="0">Choose a photo of your postcard, ticket or keepsake<input type="file" accept="image/*" hidden></label>
      <label for="memory-note">What's the memory? <span style="opacity:.75">(optional)</span></label>
      <input id="memory-note" type="text" maxlength="100" placeholder="e.g. Ticket from my first concert" autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="cancel back">Cancel</button>
        <button type="submit" class="go save">Pin it to the wall</button>
      </div>
    </form>
    <div class="archive"></div>`;
  document.body.append(dlg);
  const q = s => dlg.querySelector(s);
  const form = q(".add-form"), file = q("input[type=file]"), note = q("#memory-note"), drop = q(".drop");
  const status = q(".status"), save = q(".save"), archive = q(".archive");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };
  let previewUrl;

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
        const t = document.createElement("small"); t.textContent = fmtTime(m.created_at); cap.append(t);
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
      form.reset(); drop.style.backgroundImage = ""; drop.classList.remove("has"); save.disabled = !isConfigured;
      say(isConfigured ? "" : "The memory wall isn't connected yet — check back soon!", !isConfigured);
      drop.focus();
    }
  }
  function openWall(addNew = false) { renderArchive(); showForm(addNew); dlg.showModal(); }

  q(".add").onclick = () => showForm(true);
  q(".back").onclick = () => showForm(false);
  q(".shut").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } });
  file.addEventListener("change", () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const f = file.files[0]; if (!f) return;
    previewUrl = URL.createObjectURL(f);
    drop.style.backgroundImage = `url("${previewUrl}")`; drop.classList.add("has"); say("");
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!file.files[0]) { say("Please choose a photo first.", true); return; }
    if (file.files[0].size > 25 * 1024 * 1024) { say("That photo is too big (25 MB max).", true); return; }
    save.disabled = true; say("Pinning it up…");
    try {
      const row = await addMemory(file.files[0], note.value.trim());
      showForm(false);
      await refresh(row.id);
      dlg.close();
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { save.disabled = !isConfigured; }
  });

  // ---- One memory up close
  const view = document.createElement("dialog");
  view.className = "popup memview";
  view.innerHTML = `<img alt=""><h2></h2><p></p><div class="row"><button type="button" class="cancel">Close</button></div>`;
  document.body.append(view);
  view.querySelector(".cancel").onclick = () => view.close();
  view.addEventListener("click", e => { if (e.target === view) view.close(); });
  function openMemory(m) {
    view.querySelector("img").src = memoryUrl(m.path);
    view.querySelector("img").alt = m.note || "Memory";
    view.querySelector("h2").textContent = m.note || "A little memory";
    view.querySelector("p").textContent = `${fmtDate(m.created_at)} · ${fmtTime(m.created_at)}`;
    view.showModal();
  }

  refresh();
  setInterval(refresh, 120000);   // pick up other visitors' memories every 2 minutes
}
