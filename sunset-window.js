// The library window: today's sunsets show through the glass, and clicking the window opens "Add your sunset".
import { isConfigured, listSunsets, addSunset, photoUrl, startOfToday, fmtTime } from "./sunsets.js";

// Positions on the library artwork (rooms/library.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const VIEW = { x: 630, y: 100, w: 1315, h: 800 };            // area behind both windows where photos show
const GLASS = { x: 590, y: 60, w: 1400, h: 900 };            // rooms/library-window.webp: the room with see-through glass
const PANES = [[634, 100, 1096, 898], [1472, 100, 1938, 898]]; // clickable window panes: x1, y1, x2, y2

const pct = (r) => `left:${r.x / ART.w * 100}%;top:${r.y / ART.h * 100}%;width:${r.w / ART.w * 100}%;height:${r.h / ART.h * 100}%`;

const css = `
  .sun-view{position:absolute;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;cursor:pointer}
  .sun-view::-webkit-scrollbar{display:none}
  .sun-view img{flex:none;width:100%;height:100%;object-fit:cover;scroll-snap-align:start;user-select:none;-webkit-user-drag:none}
  .sun-glass{position:absolute;pointer-events:none}
  .sun-bar{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;z-index:5;
    max-width:calc(100vw - 32px)}
  .sun-bar .pill{white-space:nowrap}
  .sun-bar .caption{overflow:hidden;text-overflow:ellipsis;font-weight:600;cursor:default}
  .sun-bar .caption:hover{background:#fff}
  dialog.sun{border:0;border-radius:22px;padding:26px;width:min(420px,calc(100vw - 32px));color:#5c1f1f;
    font-family:inherit;box-shadow:0 20px 60px #0004}
  dialog.sun::backdrop{background:#5c1f1f55}
  dialog.sun h2{margin:0 0 6px;font-size:1.35rem}
  dialog.sun p{margin:0 0 16px;line-height:1.45;font-size:.95rem}
  dialog.sun label{display:block;font-weight:700;font-size:.9rem;margin:12px 0 6px}
  dialog.sun input[type=text]{width:100%;font:inherit;padding:10px 12px;border:2px solid #f0c7d8;border-radius:12px;color:inherit}
  dialog.sun input[type=text]:focus{outline:none;border-color:#e27aa6}
  dialog.sun .drop{display:grid;place-items:center;min-height:150px;border:2px dashed #f0c7d8;border-radius:14px;
    background:#fff6fa center/cover no-repeat;cursor:pointer;font-weight:600;text-align:center;padding:12px}
  dialog.sun .drop.has{color:transparent;border-style:solid}
  dialog.sun .row{display:flex;gap:10px;justify-content:flex-end;align-items:center;margin-top:18px}
  dialog.sun .row a{margin-right:auto;color:inherit;font-size:.9rem;font-weight:600}
  dialog.sun button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:10px 18px;cursor:pointer}
  dialog.sun .go{background:#e27aa6;color:#fff}
  dialog.sun .go:disabled{opacity:.5;cursor:default}
  dialog.sun .cancel{background:#fbe6f0;color:inherit}
  dialog.sun .status{min-height:1.3em;margin:12px 0 0;font-size:.9rem;font-weight:600}
  dialog.sun .status.err{color:#c0392b}
`;

export function initLibraryWindow(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  // Layers: [room artwork] → photos → room with see-through glass on top
  const view = document.createElement("div");
  view.className = "sun-view"; view.style.cssText = pct(VIEW);
  view.setAttribute("aria-label", "Today's sunsets");
  const glass = new Image();
  glass.className = "sun-glass"; glass.style.cssText = pct(GLASS); glass.alt = "";
  glass.src = "rooms/library-window.webp";
  canvas.append(view, glass);

  // Bottom bar: caption + arrows + archive link
  const bar = document.createElement("div");
  bar.className = "sun-bar";
  bar.innerHTML = `
    <button class="pill" data-step="-1" aria-label="Previous sunset" hidden>‹</button>
    <span class="pill caption" aria-live="polite"></span>
    <button class="pill" data-step="1" aria-label="Next sunset" hidden>›</button>
    <a class="pill" href="archive.html">Sunset archive</a>`;
  document.body.append(bar);
  const caption = bar.querySelector(".caption");
  const arrows = bar.querySelectorAll("[data-step]");

  let sunsets = [];
  const index = () => Math.round(view.scrollLeft / view.clientWidth) || 0;
  const goTo = (i, smooth = true) => view.scrollTo({ left: i * view.clientWidth, behavior: smooth ? "smooth" : "auto" });

  function updateCaption() {
    if (!sunsets.length) { caption.textContent = "Click the window to add today's sunset"; return; }
    const s = sunsets[Math.min(index(), sunsets.length - 1)];
    caption.textContent = `${s.place} · ${fmtTime(s.created_at)}` + (sunsets.length > 1 ? ` · ${index() + 1} of ${sunsets.length}` : "");
  }

  function render(keepId) {
    view.replaceChildren(...sunsets.map(s => {
      const img = new Image();
      img.src = photoUrl(s.path); img.alt = `Sunset at ${s.place}, ${fmtTime(s.created_at)}`; img.draggable = false;
      return img;
    }));
    arrows.forEach(a => a.hidden = sunsets.length < 2);
    const i = keepId ? Math.max(0, sunsets.findIndex(s => s.id === keepId)) : 0;
    requestAnimationFrame(() => { goTo(i, false); updateCaption(); });
  }

  async function refresh(keepId) {
    if (!isConfigured) { updateCaption(); return; }
    try {
      const current = sunsets[index()]?.id;
      const fresh = await listSunsets({ since: startOfToday() });
      if (keepId || fresh.map(s => s.id).join() !== sunsets.map(s => s.id).join()) { sunsets = fresh; render(keepId ?? current); }
      else updateCaption();
    } catch (e) { console.warn("Couldn't load sunsets:", e); updateCaption(); }
  }

  view.addEventListener("scroll", () => requestAnimationFrame(updateCaption));
  arrows.forEach(a => a.onclick = () => goTo((index() + Number(a.dataset.step) + sunsets.length) % sunsets.length));
  // A mouse wheel moves one sunset at a time
  let wheelLock = 0;
  view.addEventListener("wheel", e => {
    if (sunsets.length < 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (Date.now() < wheelLock) return;
    wheelLock = Date.now() + 500;
    goTo(Math.min(sunsets.length - 1, Math.max(0, index() + Math.sign(e.deltaY))));
  }, { passive: false });
  addEventListener("resize", () => goTo(index(), false));

  // Clicking a window pane (not the wall between them) opens the pop-up
  view.addEventListener("click", e => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * ART.w, y = (e.clientY - r.top) / r.height * ART.h;
    if (PANES.some(([x1, y1, x2, y2]) => x >= x1 && x <= x2 && y >= y1 && y <= y2)) openDialog();
  });

  // ---- "Add your sunset" pop-up
  const dlg = document.createElement("dialog");
  dlg.className = "sun";
  dlg.innerHTML = `
    <form>
      <h2>Add your sunset</h2>
      <p>Share a photo of today's sunset. It will fill the library window for everyone visiting today,
         and be kept in the sunset archive with the date, time and place.</p>
      <label class="drop" tabindex="0">Choose a photo<input type="file" accept="image/*" hidden></label>
      <label for="sun-place">Where was it taken?</label>
      <input id="sun-place" type="text" maxlength="80" placeholder="e.g. Brooklyn Bridge, New York" required autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <a href="archive.html">Sunset archive</a>
        <button type="button" class="cancel">Cancel</button>
        <button type="submit" class="go">Add to window</button>
      </div>
    </form>`;
  document.body.append(dlg);
  const form = dlg.querySelector("form"), file = dlg.querySelector("input[type=file]"), place = dlg.querySelector("#sun-place");
  const drop = dlg.querySelector(".drop"), status = dlg.querySelector(".status"), go = dlg.querySelector(".go");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };
  let previewUrl;

  function openDialog() {
    form.reset(); drop.style.backgroundImage = ""; drop.classList.remove("has"); go.disabled = !isConfigured;
    say(isConfigured ? "" : "Sunset uploads aren't connected yet — check back soon!", !isConfigured);
    dlg.showModal();
  }
  drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } });
  file.addEventListener("change", () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const f = file.files[0];
    if (!f) return;
    previewUrl = URL.createObjectURL(f);
    drop.style.backgroundImage = `url("${previewUrl}")`; drop.classList.add("has");
    say("");
  });
  dlg.querySelector(".cancel").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });   // click outside the box
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!file.files[0]) { say("Please choose a photo first.", true); return; }
    if (file.files[0].size > 25 * 1024 * 1024) { say("That photo is too big (25 MB max).", true); return; }
    go.disabled = true; say("Adding your sunset…");
    try {
      const row = await addSunset(file.files[0], place.value.trim());
      say("Added! 🌅");
      await refresh(row.id);
      setTimeout(() => dlg.close(), 700);
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { go.disabled = !isConfigured; }
  });

  refresh();
  setInterval(refresh, 120000);   // pick up other visitors' sunsets every 2 minutes
}
