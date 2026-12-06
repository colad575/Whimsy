// The bedroom closet and mannequin both open the Lookbook: every outfit visitors have added, gathered into
// one shared archive (newest first, with dates and notes). Outfits aren't shown in the room itself.
import { isConfigured, listOutfits, addOutfit, outfitUrl } from "./outfits.js";
import { PENCIL_DEFS } from "./sketch.js";
import { addHint } from "./ui.js";

// Positions on the bedroom artwork (rooms/bedroom.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const CLOSET = "1900,400 2150,332 2240,322 2320,352 2560,400 2560,1440 2440,1440 2300,1180 1900,1112"; // clickable wardrobe
const MANNEQUIN = "540,480 740,480 740,1215 540,1215";                                                 // clickable mannequin

const fmtDate = iso => new Date(iso).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
const fmtMonth = iso => new Date(iso).toLocaleDateString([], { month: "long", year: "numeric" });
const lookNo = n => `Look ${String(n).padStart(2, "0")}`;

const css = `
  .bed-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}

  dialog.popup.lookbook{width:min(900px,calc(100vw - 24px));max-height:90vh;padding:30px 30px 26px}
  .lookbook [hidden]{display:none!important}
  .lookbook .head{display:flex;gap:10px;align-items:flex-end;border-bottom:2px solid #5c1f1f;padding-bottom:12px}
  .lookbook .head h2{margin:0 auto 0 0;font-size:clamp(1.8rem,5vw,2.6rem);line-height:1;letter-spacing:.02em}
  .lookbook .head small{display:block;font-size:.85rem;font-weight:600;letter-spacing:.08em;opacity:.7;margin-top:6px}
  .lookbook .add-form{background:#fff6fa;border-radius:16px;padding:16px;margin:16px 0 6px}
  .lookbook .add-form .drop{min-height:190px;background-size:contain}
  .lookbook h3{margin:26px 0 12px;font-size:1rem;letter-spacing:.06em;display:flex;align-items:center;gap:12px}
  .lookbook h3::after{content:"";flex:1;border-top:1px solid #5c1f1f40}
  .lookbook .looks{columns:3 200px;column-gap:18px}
  .lookbook .look{display:block;width:100%;break-inside:avoid;margin:0 0 18px;padding:0;border:0;background:none;text-align:left;
    cursor:zoom-in;color:inherit;font:inherit}
  .lookbook .look img{display:block;width:100%;border-radius:4px;background:#f6d3e2;box-shadow:0 6px 18px #5c1f1f22;
    transition:transform .2s}
  .lookbook .look:hover img,.lookbook .look:focus-visible img{transform:translateY(-3px)}
  .lookbook .look b{display:block;margin-top:8px;font-size:.78rem;letter-spacing:.12em;opacity:.65}
  .lookbook .look span{display:block;font-size:.95rem;line-height:1.3;overflow-wrap:anywhere}
  .lookbook .empty{padding:30px 0;font-weight:600;text-align:center}

  dialog.popup.look-view{width:min(560px,calc(100vw - 24px));text-align:center}
  .look-view .frame{position:relative}
  .look-view img{display:block;width:100%;max-height:64vh;object-fit:contain;background:#fff6fa;border-radius:6px}
  .look-view .nav{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;padding:0;border-radius:50%;
    background:#fffe;color:inherit;box-shadow:0 3px 10px #0003;font-size:1.3rem}
  .look-view .prev{left:8px}.look-view .next{right:8px}
  .look-view b{display:block;margin-top:14px;font-size:.8rem;letter-spacing:.12em;opacity:.65}
  .look-view h2{margin:4px 0 4px;font-size:1.15rem;overflow-wrap:anywhere}
  .look-view p{margin:0}
  .look-view .row{justify-content:center}
`;

export function initBedroomCloset(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ART.w} ${ART.h}`);
  svg.setAttribute("class", "bed-svg");
  svg.innerHTML = `${PENCIL_DEFS}
    <polygon class="hotspot closet-spot" points="${CLOSET}" tabindex="0" role="button" aria-label="Closet: open the lookbook"/>
    <polygon class="hotspot mq-spot" points="${MANNEQUIN}" tabindex="0" role="button" aria-label="Mannequin: open the lookbook"/>`;
  const onActivate = (el, fn) => {
    el.addEventListener("click", fn);
    el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
  };
  canvas.append(svg);

  let outfits = [];   // newest first

  async function refresh() {
    if (!isConfigured) return;
    try {
      const fresh = await listOutfits();
      const changed = fresh.map(o => o.id).join() !== outfits.map(o => o.id).join();
      outfits = fresh;
      if (changed) renderLooks();
    } catch (e) { console.warn("Couldn't load outfits:", e); }
  }

  // ---- The Lookbook: every outfit + "Add a look"
  const book = document.createElement("dialog");
  book.className = "popup lookbook";
  book.innerHTML = `
    <div class="head">
      <h2>The Lookbook<small class="count"></small></h2>
      <button type="button" class="go add">+ Add a look</button>
      <button type="button" class="cancel shut">Close</button>
    </div>
    <form class="add-form" hidden>
      <label class="drop" tabindex="0">Choose a photo of the outfit<input type="file" accept="image/*" hidden></label>
      <label for="outfit-note">What do you want to remember? <span style="font-weight:500">(optional)</span></label>
      <input id="outfit-note" type="text" maxlength="100" placeholder="e.g. My favourite skirt, first day of term" autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="cancel back">Cancel</button>
        <button type="submit" class="go save">Add it to the lookbook</button>
      </div>
    </form>
    <div class="archive"></div>`;
  document.body.append(book);
  const q = s => book.querySelector(s);
  const form = q(".add-form"), file = q("input[type=file]"), note = q("#outfit-note"), drop = q(".drop");
  const status = q(".status"), save = q(".save"), archive = q(".archive"), count = q(".count");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };
  let previewUrl;

  // Looks are numbered in the order they were added (Look 01 is the first ever), shown newest first, by month
  const numberOf = o => outfits.length - outfits.indexOf(o);
  function renderLooks(highlight) {
    count.textContent = outfits.length ? `${outfits.length} ${outfits.length === 1 ? "LOOK" : "LOOKS"}` : "";
    if (!isConfigured) { archive.innerHTML = `<p class="empty">The lookbook isn't connected yet — check back soon!</p>`; return; }
    if (!outfits.length) { archive.innerHTML = `<p class="empty">The lookbook is empty. Add the first look!</p>`; return; }
    const months = new Map();
    for (const o of outfits) { const m = fmtMonth(o.created_at); if (!months.has(m)) months.set(m, []); months.get(m).push(o); }
    archive.replaceChildren(...[...months].flatMap(([month, items]) => {
      const h = document.createElement("h3"); h.textContent = month.toUpperCase();
      const grid = document.createElement("div"); grid.className = "looks";
      grid.append(...items.map(o => {
        const b = document.createElement("button"); b.className = "look";
        const img = new Image(); img.src = outfitUrl(o.path); img.alt = o.note || "Outfit"; img.loading = "lazy";
        const n = document.createElement("b"); n.textContent = `${lookNo(numberOf(o)).toUpperCase()} · ${fmtDate(o.created_at)}`;
        b.append(img, n);
        if (o.note) { const t = document.createElement("span"); t.textContent = o.note; b.append(t); }
        b.onclick = () => openLook(o);
        if (o.id === highlight) requestAnimationFrame(() => b.scrollIntoView({ block: "nearest" }));
        return b;
      }));
      return [h, grid];
    }));
  }

  function showForm(show) {
    form.hidden = !show; q(".add").hidden = show;
    if (show) {
      form.reset(); drop.style.backgroundImage = ""; drop.classList.remove("has"); save.disabled = !isConfigured;
      say(isConfigured ? "" : "The lookbook isn't connected yet — check back soon!", !isConfigured);
      drop.focus();
    }
  }
  function openBook(addNew = false) { renderLooks(); showForm(addNew); if (!book.open) book.showModal(); refresh(); }

  q(".add").onclick = () => showForm(true);
  q(".back").onclick = () => showForm(false);
  q(".shut").onclick = () => book.close();
  book.addEventListener("click", e => { if (e.target === book) book.close(); });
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
    save.disabled = true; say("Adding it to the lookbook…");
    try {
      const row = await addOutfit(file.files[0], note.value.trim());
      outfits = [row, ...outfits.filter(o => o.id !== row.id)];
      showForm(false); renderLooks(row.id);
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { save.disabled = !isConfigured; }
  });

  // ---- One look up close, with ‹ › to flip through the lookbook
  const view = document.createElement("dialog");
  view.className = "popup look-view";
  view.innerHTML = `<div class="frame"><img alt="">
      <button type="button" class="nav prev" aria-label="Previous look">‹</button>
      <button type="button" class="nav next" aria-label="Next look">›</button></div>
    <b></b><h2></h2><p></p>
    <div class="row"><button type="button" class="cancel">Back to the lookbook</button></div>`;
  document.body.append(view);
  let viewing = null;
  view.querySelector(".cancel").onclick = () => view.close();
  view.addEventListener("click", e => { if (e.target === view) view.close(); });
  const step = d => {
    const i = outfits.indexOf(viewing);
    if (i >= 0 && outfits.length > 1) openLook(outfits[(i + d + outfits.length) % outfits.length]);
  };
  view.querySelector(".prev").onclick = () => step(-1);
  view.querySelector(".next").onclick = () => step(1);
  view.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
  });
  function openLook(o) {
    viewing = o;
    view.querySelector("img").src = outfitUrl(o.path);
    view.querySelector("img").alt = o.note || "Outfit";
    view.querySelector("b").textContent = `${lookNo(numberOf(o)).toUpperCase()} · ${fmtDate(o.created_at)}`;
    view.querySelector("h2").textContent = o.note || "An outfit to remember";
    view.querySelector("h2").hidden = false;
    view.querySelector("p").textContent = "";
    view.querySelectorAll(".nav").forEach(n => n.hidden = outfits.length < 2);
    if (!view.open) view.showModal();
  }

  onActivate(svg.querySelector(".closet-spot"), () => openBook());
  onActivate(svg.querySelector(".mq-spot"), () => openBook());
  addHint("Click the closet or mannequin for the lookbook", () => openBook());

  refresh();
  setInterval(refresh, 120000);   // pick up other visitors' outfits every 2 minutes
}
