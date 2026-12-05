// The bedroom: click the closet to add an outfit worth remembering. The newest outfits hang in the closet,
// the mannequin wears one, and the closet holds the full archive with dates and notes.
import { isConfigured, listOutfits, addOutfit, outfitUrl } from "./outfits.js";

// Positions on the bedroom artwork (rooms/bedroom.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const CLOSET = "1900,400 2150,332 2240,322 2320,352 2560,400 2560,1440 2440,1440 2300,1180 1900,1112"; // clickable wardrobe
const MANNEQUIN = "540,480 740,480 740,1215 540,1215";                                                 // clickable mannequin
const FORM = { x: 540, y: 470, w: 220, h: 380 };    // rooms/bedroom-mannequin.png: the dress form's shape
// The five hangers on the rail: [x, y] of the bottom middle of each hanger. The newest outfits hang here.
const HANGERS = [[2225, 531], [2276, 545], [2322, 557], [2382, 570], [2440, 586]];
const CARD = { w: 128, h: 172 };

const pct = (x, y, w, h) => `left:${x / ART.w * 100}%;top:${y / ART.h * 100}%;width:${w / ART.w * 100}%;height:${h / ART.h * 100}%`;
const fmtDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const css = `
  .bed-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .bed-svg polygon{pointer-events:all;cursor:pointer;fill:#fff;fill-opacity:0;stroke:#fff;stroke-opacity:0;stroke-width:6;
    stroke-dasharray:16 12;transition:fill-opacity .25s,stroke-opacity .25s;outline:none}
  .bed-svg polygon:hover,.bed-svg polygon:focus-visible{fill-opacity:.12;stroke-opacity:.9}

  .mq{position:absolute;pointer-events:none;opacity:0;transition:opacity .6s}
  .mq.on{opacity:1}
  .mq img{position:absolute;inset:0;width:100%;height:100%}
  .mq .photo{object-fit:cover;object-position:50% 30%;
    -webkit-mask:url(rooms/bedroom-mannequin.png) center/100% 100% no-repeat;mask:url(rooms/bedroom-mannequin.png) center/100% 100% no-repeat}
  .mq .shade{mix-blend-mode:multiply;opacity:.85}

  .hang{position:absolute;padding:0;border:0;background:#fffdf7;cursor:zoom-in;transform-origin:50% 0;
    transform:rotate(var(--r));box-shadow:0 .3vw .8vw #0006;transition:transform .25s}
  .hang img{display:block;width:100%;height:100%;padding:6%;object-fit:cover;pointer-events:none}
  .hang::before{content:"";position:absolute;left:50%;top:-6%;width:16%;height:9%;transform:translateX(-50%);
    background:#c9c9cf;border-radius:2px;box-shadow:0 1px 2px #0005}
  .hang:hover,.hang:focus-visible{transform:rotate(0) scale(1.15);z-index:9;outline:none}
  .hang.new{animation:swing 1.2s ease-out}
  @keyframes swing{0%{transform:rotate(18deg)}35%{transform:rotate(-10deg)}65%{transform:rotate(5deg)}100%{transform:rotate(var(--r))}}

  .bed-hint{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);font-weight:600;z-index:5;white-space:nowrap}

  dialog.popup.closet{width:min(820px,calc(100vw - 24px));max-height:88vh}
  .closet .head{display:flex;gap:10px;align-items:center}
  .closet .head h2{margin:0 auto 0 0}
  .closet .lead{margin:4px 0 14px}
  .closet .add-form{background:#fff6fa;border-radius:16px;padding:16px;margin-bottom:10px}
  .closet .add-form .drop{min-height:190px}
  .closet h3{margin:20px 0 10px;font-size:1rem}
  .closet .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}
  .closet .item{padding:0;border:0;background:#fff;border-radius:14px;overflow:hidden;text-align:left;cursor:zoom-in;
    box-shadow:0 4px 14px #5c1f1f1f;color:inherit;font:inherit}
  .closet .item img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;background:#f6d3e2}
  .closet .item span{display:block;padding:8px 10px 10px;font-size:.85rem;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
  .closet .item small{display:block;font-weight:500;opacity:.7}
  .closet .empty{padding:24px 0;font-weight:600;text-align:center}

  dialog.popup.outfit{width:min(520px,calc(100vw - 24px));text-align:center}
  .outfit img{display:block;width:100%;max-height:62vh;object-fit:contain;background:#fff6fa;border-radius:14px}
  .outfit h2{margin:14px 0 4px;font-size:1.15rem;overflow-wrap:anywhere}
  .outfit p{margin:0}
  .outfit .row{justify-content:center}
`;

export function initBedroomCloset(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  // Mannequin "wearing" an outfit: the photo is cut to the dress form's shape, with the form's shading on top
  const mq = document.createElement("div");
  mq.className = "mq"; mq.style.cssText = pct(FORM.x, FORM.y, FORM.w, FORM.h);
  mq.innerHTML = `<img class="photo" alt=""><img class="shade" src="rooms/bedroom-mannequin.png" alt="">`;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ART.w} ${ART.h}`);
  svg.setAttribute("class", "bed-svg");
  svg.innerHTML = `
    <polygon class="closet-spot" points="${CLOSET}" tabindex="0" role="button" aria-label="Closet: outfits to remember"/>
    <polygon class="mq-spot" points="${MANNEQUIN}" tabindex="0" role="button" aria-label="Mannequin"/>`;
  const onActivate = (el, fn) => {
    el.addEventListener("click", fn);
    el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } });
  };

  const rack = document.createElement("div");
  rack.setAttribute("aria-label", "Newest outfits in the closet");
  canvas.append(mq, svg, rack);

  const hint = document.createElement("button");
  hint.className = "pill bed-hint";
  hint.textContent = "Click the closet to remember an outfit";
  document.body.append(hint);

  let outfits = [], wearing = null;

  function dress(o) {
    wearing = o;
    mq.classList.toggle("on", Boolean(o));
    if (o) { mq.querySelector(".photo").src = outfitUrl(o.path); }
  }

  function renderRack(newId) {
    const newest = outfits.slice(0, HANGERS.length);
    // Oldest of the five at the back (left), newest at the front (right), like clothes pushed along a rail
    rack.replaceChildren(...newest.slice().reverse().map((o, i) => {
      const [x, y] = HANGERS[i];
      const b = document.createElement("button");
      b.className = "hang" + (o.id === newId ? " new" : "");
      b.style.cssText = pct(x - CARD.w / 2, y - 4, CARD.w, CARD.h) + `;--r:${[-4, 3, -2, 4, -3][i]}deg`;
      b.setAttribute("aria-label", o.note ? `Outfit: ${o.note}` : "Outfit");
      const img = new Image(); img.src = outfitUrl(o.path); img.alt = "";
      b.append(img);
      b.onclick = () => openOutfit(o);
      return b;
    }));
  }

  async function refresh(newId) {
    if (!isConfigured) return;
    try {
      const fresh = await listOutfits();
      const changed = fresh.map(o => o.id).join() !== outfits.map(o => o.id).join();
      outfits = fresh;
      if (changed || newId) {
        renderRack(newId); renderArchive();
        if (newId || !wearing || !outfits.some(o => o.id === wearing.id)) dress(outfits[0] || null);
      }
    } catch (e) { console.warn("Couldn't load outfits:", e); }
  }

  // ---- The closet: archive + "Add an outfit"
  const closet = document.createElement("dialog");
  closet.className = "popup closet";
  closet.innerHTML = `
    <div class="head">
      <h2>The Closet</h2>
      <button type="button" class="go add">+ Add an outfit</button>
      <button type="button" class="cancel shut">Close</button>
    </div>
    <p class="lead">Outfits worth remembering, newest first.</p>
    <form class="add-form" hidden>
      <label class="drop" tabindex="0">Choose a photo of the outfit<input type="file" accept="image/*" hidden></label>
      <label for="outfit-note">What do you want to remember? <span style="font-weight:500">(optional)</span></label>
      <input id="outfit-note" type="text" maxlength="100" placeholder="e.g. My favourite skirt, first day of term" autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="cancel back">Cancel</button>
        <button type="submit" class="go save">Hang it in the closet</button>
      </div>
    </form>
    <div class="archive"></div>`;
  document.body.append(closet);
  const q = s => closet.querySelector(s);
  const form = q(".add-form"), file = q("input[type=file]"), note = q("#outfit-note"), drop = q(".drop");
  const status = q(".status"), save = q(".save"), archive = q(".archive");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };
  let previewUrl;

  function renderArchive() {
    if (!isConfigured) { archive.innerHTML = `<p class="empty">The closet isn't connected yet — check back soon!</p>`; return; }
    if (!outfits.length) { archive.innerHTML = `<p class="empty">The closet is empty. Add the first outfit!</p>`; return; }
    const days = new Map();
    for (const o of outfits) { const d = fmtDate(o.created_at); if (!days.has(d)) days.set(d, []); days.get(d).push(o); }
    archive.replaceChildren(...[...days].flatMap(([day, items]) => {
      const h = document.createElement("h3"); h.textContent = day;
      const grid = document.createElement("div"); grid.className = "grid";
      grid.append(...items.map(o => {
        const b = document.createElement("button"); b.className = "item";
        const img = new Image(); img.src = outfitUrl(o.path); img.alt = o.note || "Outfit"; img.loading = "lazy";
        const cap = document.createElement("span"); cap.textContent = o.note || "An outfit to remember";
        const t = document.createElement("small"); t.textContent = fmtTime(o.created_at); cap.append(t);
        b.append(img, cap);
        b.onclick = () => openOutfit(o);
        return b;
      }));
      return [h, grid];
    }));
  }

  function showForm(show) {
    form.hidden = !show; q(".add").hidden = show;
    if (show) {
      form.reset(); drop.style.backgroundImage = ""; drop.classList.remove("has"); save.disabled = !isConfigured;
      say(isConfigured ? "" : "The closet isn't connected yet — check back soon!", !isConfigured);
      drop.focus();
    }
  }
  function openCloset(addNew = false) { renderArchive(); showForm(addNew); closet.showModal(); }

  q(".add").onclick = () => showForm(true);
  q(".back").onclick = () => showForm(false);
  q(".shut").onclick = () => closet.close();
  closet.addEventListener("click", e => { if (e.target === closet) closet.close(); });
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
    save.disabled = true; say("Hanging it up…");
    try {
      const row = await addOutfit(file.files[0], note.value.trim());
      showForm(false);
      await refresh(row.id);
      closet.close();
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { save.disabled = !isConfigured; }
  });

  // ---- One outfit up close
  const view = document.createElement("dialog");
  view.className = "popup outfit";
  view.innerHTML = `<img alt=""><h2></h2><p></p>
    <div class="row"><button type="button" class="go wear">Put it on the mannequin</button><button type="button" class="cancel">Close</button></div>`;
  document.body.append(view);
  let viewing = null;
  view.querySelector(".cancel").onclick = () => view.close();
  view.querySelector(".wear").onclick = () => { dress(viewing); view.close(); closet.close(); };
  view.addEventListener("click", e => { if (e.target === view) view.close(); });
  function openOutfit(o) {
    viewing = o;
    view.querySelector("img").src = outfitUrl(o.path);
    view.querySelector("img").alt = o.note || "Outfit";
    view.querySelector("h2").textContent = o.note || "An outfit to remember";
    view.querySelector("p").textContent = `${fmtDate(o.created_at)} · ${fmtTime(o.created_at)}`;
    view.querySelector(".wear").hidden = wearing && wearing.id === o.id;
    view.showModal();
  }

  onActivate(svg.querySelector(".closet-spot"), () => openCloset());
  onActivate(svg.querySelector(".mq-spot"), () => wearing ? openOutfit(wearing) : openCloset(true));
  hint.addEventListener("click", () => openCloset());

  refresh();
  setInterval(refresh, 120000);   // pick up other visitors' outfits every 2 minutes
}
