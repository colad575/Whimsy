// The studio: click the easel to draw something whimsical; drawings get pinned to the board on the wall.
import { isConfigured, listDoodles, addDoodle, doodleUrl } from "./doodles.js";

// Positions on the studio artwork (rooms/studio.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const EASEL = "2150,600 2425,600 2425,1180 2350,1400 2160,1330 2148,1050";   // clickable outline of the easel
const CARD = 132;                                                              // size of a pinned doodle
// Where doodles get pinned: around the edges of the board, so your own drawings stay visible.
// [centre x, centre y, tilt in degrees]. Add or move spots here.
const SLOTS = [
  [760, 318, -6], [930, 300, 4], [1545, 300, -3], [1775, 318, 5], [1880, 470, -4],
  [905, 918, 3], [1060, 928, -4], [1215, 916, 5], [1375, 928, -2], [1515, 912, 4], [1740, 930, -5],
];
const IDEAS = ["silly", "mysterious", "magical", "full of curiosity", "girly", "playful", "absurd",
  "full of joy", "girly & fun", "childlike", "that brings you joy"];
const COLORS = ["#2f3f86", "#e05d97", "#e0583a", "#d9a62b", "#6fbf3a", "#4c9bd6", "#8a3fc8", "#5c1f1f"];
const SIZES = [6, 14, 28];

const pct = (x, y, w, h) => `left:${x / ART.w * 100}%;top:${y / ART.h * 100}%;width:${w / ART.w * 100}%;height:${h / ART.h * 100}%`;
const fmtWhen = iso => new Date(iso).toLocaleString([], { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

const css = `
  .studio-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .studio-svg polygon{pointer-events:all;cursor:pointer;fill:#fff;fill-opacity:0;stroke:#fff;stroke-opacity:0;stroke-width:6;
    stroke-dasharray:16 12;transition:fill-opacity .25s,stroke-opacity .25s;outline:none}
  .studio-svg polygon:hover,.studio-svg polygon:focus-visible{fill-opacity:.18;stroke-opacity:.95}
  .doodle-card{position:absolute;padding:0;border:0;background:#fffdf7;cursor:zoom-in;transform:rotate(var(--r));
    box-shadow:0 .15vw .5vw #5c1f1f33;transition:transform .2s}
  .doodle-card:hover,.doodle-card:focus-visible{transform:rotate(var(--r)) scale(1.12);z-index:2;outline:none}
  .doodle-card img{display:block;width:100%;height:100%;padding:8%;object-fit:contain;pointer-events:none}
  .doodle-card::before{content:"";position:absolute;left:30%;top:-9%;width:40%;height:18%;background:var(--tape);opacity:.75}
  .doodle-card.new{animation:pin .6s cubic-bezier(.3,1.6,.5,1)}
  @keyframes pin{from{transform:rotate(calc(var(--r) - 25deg)) scale(2.2);opacity:0}}
  .studio-hint{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);font-weight:600;z-index:5;white-space:nowrap}

  dialog.popup.draw{width:min(470px,calc(100vw - 24px));padding:22px}
  .draw .idea{display:flex;gap:8px;align-items:center;margin:0 0 12px}
  .draw .idea button{flex:none;padding:4px 10px;background:#fbe6f0;font-size:.8rem;white-space:nowrap}
  .draw .pad{position:relative;width:min(100%,calc(100vh - 340px));min-width:220px;margin:0 auto;aspect-ratio:1;
    border:2px solid #f0c7d8;border-radius:14px;overflow:hidden;background:#fffdf7}
  .draw canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}
  .draw .tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}
  .draw .swatch{width:26px;height:26px;padding:0;border-radius:50%;background:var(--c);border:3px solid #fff;box-shadow:0 0 0 2px #f0c7d8}
  .draw .swatch[aria-pressed=true]{box-shadow:0 0 0 3px #5c1f1f}
  .draw .tools .sep{flex:1}
  .draw .tool{padding:5px 10px;background:#fbe6f0;color:inherit;font-size:.82rem}
  .draw .tool[aria-pressed=true]{background:#5c1f1f;color:#fff}
  .draw .tool .dot{display:inline-block;border-radius:50%;background:currentColor;vertical-align:middle}

  dialog.popup.viewer{width:min(560px,calc(100vw - 24px));text-align:center}
  .viewer img{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#fffdf7;border-radius:14px}
  .viewer h2{margin:14px 0 2px}
  .viewer p{margin:0 0 6px}
`;

export function initStudioBoard(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  // Clickable easel
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ART.w} ${ART.h}`);
  svg.setAttribute("class", "studio-svg");
  svg.innerHTML = `<polygon points="${EASEL}" tabindex="0" role="button" aria-label="Easel: draw something whimsical"/>`;
  const easel = svg.querySelector("polygon");
  easel.addEventListener("click", openDraw);
  easel.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDraw(); } });

  // Pinned doodles sit above the artwork, below the easel outline
  const board = document.createElement("div");
  board.setAttribute("aria-label", "Visitors' doodles");
  canvas.append(board, svg);

  // The hint also opens the drawing pop-up (on narrow phone screens the easel can be off-screen)
  const hint = document.createElement("button");
  hint.className = "pill studio-hint";
  hint.textContent = "Click the easel to draw something whimsical";
  hint.addEventListener("click", () => openDraw());
  document.body.append(hint);

  // ---- Showing doodles on the board
  let shown = "";
  function render(doodles, newId) {
    // Each doodle keeps its own spot (by its number); a newer doodle in the same spot replaces an older one
    const bySlot = new Map();
    for (const d of doodles) { const s = d.id % SLOTS.length; if (!bySlot.has(s)) bySlot.set(s, d); }
    const key = [...bySlot.values()].map(d => d.id).join();
    if (key === shown) return;
    shown = key;
    const tapes = ["#f6b5cf", "#bfe3f0", "#f7e08a", "#c9e6b8", "#d9c4f2"];
    board.replaceChildren(...[...bySlot].sort((a, b) => a[1].id - b[1].id).map(([s, d]) => {
      const [x, y, r] = SLOTS[s];
      const b = document.createElement("button");
      b.className = "doodle-card" + (d.id === newId ? " new" : "");
      b.style.cssText = pct(x - CARD / 2, y - CARD / 2, CARD, CARD) + `;--r:${r}deg;--tape:${tapes[d.id % tapes.length]}`;
      b.setAttribute("aria-label", `Doodle: ${d.title || "untitled"}`);
      const img = new Image(); img.src = doodleUrl(d.path); img.alt = "";
      b.append(img);
      b.onclick = () => openViewer(d);
      return b;
    }));
  }
  async function refresh(newId) {
    if (!isConfigured) return;
    try { render(await listDoodles(), newId); } catch (e) { console.warn("Couldn't load doodles:", e); }
  }

  // ---- Drawing pop-up
  const dlg = document.createElement("dialog");
  dlg.className = "popup draw";
  dlg.innerHTML = `
    <form>
      <h2>Draw something whimsical!</h2>
      <p class="idea"><span>Need an idea? Try something <b></b>.</span><button type="button" class="another">another idea</button></p>
      <div class="pad"><canvas width="800" height="800" aria-label="Drawing area"></canvas></div>
      <div class="tools">
        ${COLORS.map((c, i) => `<button type="button" class="swatch" style="--c:${c}" data-color="${c}" aria-label="Colour ${i + 1}" aria-pressed="${i === 0}"></button>`).join("")}
        <span class="sep"></span>
        ${SIZES.map((s, i) => `<button type="button" class="tool" data-size="${s}" aria-label="${["Thin", "Medium", "Thick"][i]} pen" aria-pressed="${i === 0}"><span class="dot" style="width:${4 + i * 4}px;height:${4 + i * 4}px"></span></button>`).join("")}
        <button type="button" class="tool" data-eraser aria-pressed="false">eraser</button>
        <button type="button" class="tool" data-undo>undo</button>
        <button type="button" class="tool" data-clear>clear</button>
      </div>
      <label for="doodle-title">Name your doodle <span style="font-weight:500">(optional)</span></label>
      <input id="doodle-title" type="text" maxlength="40" placeholder="e.g. Party Bear" autocomplete="off">
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="cancel">Cancel</button>
        <button type="submit" class="go">Pin it to the board</button>
      </div>
    </form>`;
  document.body.append(dlg);
  const $ = s => dlg.querySelector(s);
  const pad = $("canvas"), ctx = pad.getContext("2d");
  const status = $(".status"), go = $(".go"), title = $("#doodle-title");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };

  let strokes = [], current = null, color = COLORS[0], size = SIZES[0], erasing = false;
  const newIdea = () => { $(".idea b").textContent = IDEAS[Math.floor(Math.random() * IDEAS.length)]; };
  $(".another").onclick = newIdea;

  function drawStroke(s) {
    ctx.save();
    ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = s.size; ctx.lineCap = ctx.lineJoin = "round";
    const p = s.points;
    if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], s.size / 2, 0, Math.PI * 2); ctx.fill(); }
    else {
      ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) {                       // smooth curve through the points
        ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      }
      ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke();
    }
    ctx.restore();
  }
  const redraw = () => { ctx.clearRect(0, 0, pad.width, pad.height); strokes.forEach(drawStroke); };
  const point = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * pad.width, (e.clientY - r.top) / r.height * pad.height]; };

  pad.addEventListener("pointerdown", e => {
    e.preventDefault(); pad.setPointerCapture(e.pointerId);
    current = { color, size: erasing ? size * 2 : size, erase: erasing, points: [point(e)] };
    strokes.push(current); redraw(); say("");
  });
  pad.addEventListener("pointermove", e => { if (!current) return; current.points.push(point(e)); redraw(); });
  const end = () => { current = null; };
  pad.addEventListener("pointerup", end); pad.addEventListener("pointercancel", end);

  const press = (sel, btn) => dlg.querySelectorAll(sel).forEach(b => b.setAttribute("aria-pressed", b === btn));
  dlg.querySelectorAll(".swatch").forEach(b => b.onclick = () => {
    color = b.dataset.color; erasing = false; press(".swatch", b); $("[data-eraser]").setAttribute("aria-pressed", false);
  });
  dlg.querySelectorAll("[data-size]").forEach(b => b.onclick = () => { size = Number(b.dataset.size); press("[data-size]", b); });
  $("[data-eraser]").onclick = e => { erasing = !erasing; e.currentTarget.setAttribute("aria-pressed", erasing); };
  $("[data-undo]").onclick = () => { strokes.pop(); redraw(); };
  $("[data-clear]").onclick = () => { strokes = []; redraw(); };

  function openDraw() {
    newIdea(); go.disabled = !isConfigured;
    say(isConfigured ? "" : "Pinning to the board isn't connected yet — check back soon!", !isConfigured);
    dlg.showModal();
  }
  $(".cancel").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

  $("form").addEventListener("submit", async e => {
    e.preventDefault();
    if (!strokes.some(s => !s.erase)) { say("Draw something first!", true); return; }
    go.disabled = true; say("Pinning your doodle…");
    try {
      const out = document.createElement("canvas"); out.width = out.height = 600;   // transparent PNG of the strokes
      out.getContext("2d").drawImage(pad, 0, 0, 600, 600);
      const blob = await new Promise(res => out.toBlob(res, "image/png"));
      const row = await addDoodle(blob, title.value.trim());
      strokes = []; redraw(); title.value = "";
      dlg.close();
      await refresh(row.id);
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { go.disabled = !isConfigured; }
  });

  // ---- Looking at a doodle up close
  const viewer = document.createElement("dialog");
  viewer.className = "popup viewer";
  viewer.innerHTML = `<img alt=""><h2></h2><p></p><div class="row"><button type="button" class="cancel">Close</button></div>`;
  document.body.append(viewer);
  viewer.querySelector(".cancel").onclick = () => viewer.close();
  viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });
  function openViewer(d) {
    viewer.querySelector("img").src = doodleUrl(d.path);
    viewer.querySelector("img").alt = d.title || "Untitled doodle";
    viewer.querySelector("h2").textContent = d.title || "Untitled doodle";
    viewer.querySelector("p").textContent = "Pinned on " + fmtWhen(d.created_at);
    viewer.showModal();
  }

  refresh();
  setInterval(refresh, 120000);   // pick up other visitors' doodles every 2 minutes
}
