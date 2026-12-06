// The library bookshelves: click them to add a book you've read with a star rating and/or a short review.
// Every book's title gets written on one of the spines, and all reviews are kept in the shared book archive.
import { isConfigured, listBooks, addBook, stars, fmtDay } from "./books.js";
import { PENCIL_DEFS } from "./sketch.js";
import { addHint } from "./ui.js";

// Positions on the library artwork (rooms/library.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const SHELVES = [   // clickable outlines of the two bookcases
  "6,6 404,6 404,1106 64,1434 6,1434",
  "2160,6 2554,6 2554,1434 2474,1434 2168,1136",
];
// Front-facing book spines that titles get written on: [x, y, width, height]. Add or move spines here.
// (Spines hidden behind the House button and the arrows in the top corners are left out.)
const LEFT = [
  [252, 24, 52, 96], [32, 176, 64, 116], [140, 326, 54, 124], [228, 150, 56, 130], [300, 304, 62, 134],
  [98, 160, 54, 128], [200, 314, 60, 124], [308, 32, 40, 86], [34, 350, 58, 124], [192, 166, 32, 114],
  [154, 190, 34, 96], [84, 322, 40, 136],
];
const RIGHT = [
  [2257, 22, 52, 98], [2277, 150, 56, 128], [2192, 302, 62, 124], [2467, 174, 60, 118], [2356, 326, 60, 126],
  [2412, 162, 52, 126], [2292, 312, 60, 126], [2333, 50, 50, 72], [2470, 350, 56, 116], [2212, 32, 40, 88],
  [2368, 190, 38, 96], [2442, 322, 34, 140], [2337, 165, 32, 112],
];
// Alternate between the two bookcases so new books spread across both
const SPINES = [...RIGHT.keys()].flatMap(i => [LEFT[i], RIGHT[i]]).filter(Boolean);

const pct = (x, y, w, h) => `left:${x / ART.w * 100}%;top:${y / ART.h * 100}%;width:${w / ART.w * 100}%;height:${h / ART.h * 100}%`;

const css = `
  .book-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .spines{position:absolute;inset:0;container-type:inline-size;pointer-events:none}
  .spine{position:absolute;pointer-events:auto;padding:0;border:0;background:none;cursor:pointer;border-radius:2px;
    display:flex;align-items:center;justify-content:center;overflow:hidden;color:#4a1626;outline:none;font:inherit}
  .spine span{writing-mode:vertical-rl;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-height:88%;
    font-size:calc(var(--fs) * 100cqw / ${ART.w});line-height:1;text-shadow:0 0 .25em #fff9}
  .spine:hover,.spine:focus-visible{background:#fff5;box-shadow:0 0 0 2px #ffc4da}
  .spine.new span{animation:ink 1.6s ease-out}
  @keyframes ink{from{opacity:0;filter:blur(3px)}}

  dialog.popup.shelf{width:min(560px,calc(100vw - 24px))}
  .shelf [hidden]{display:none!important}
  .shelf .top{display:flex;align-items:center;gap:10px;margin-bottom:6px}
  .shelf .top h2{margin:0;flex:1}
  .shelf .add{background:#e27aa6;color:#fff}
  .shelf .back{background:#fbe6f0;color:inherit}
  .shelf .list{max-height:min(55vh,480px);overflow-y:auto;margin:10px -6px 0;padding:0 6px}
  .shelf .entry{padding:12px 0;border-top:2px dashed #f6d3e2}
  .shelf .entry b{font-size:1.02rem}
  .shelf .entry .by{opacity:.8}
  .shelf .entry .meta{font-size:.82rem;font-weight:600;opacity:.7;margin-top:2px}
  .shelf .entry p{margin:6px 0 0;font-size:.92rem;overflow-wrap:anywhere}
  .shelf .entry.hi{background:#fff3f8;border-radius:12px;padding:12px;border-top-color:transparent}
  .shelf .entry.hi + .entry{border-top-color:transparent}
  .stars-line{color:#e0a92b;letter-spacing:.1em}
  .rate{display:flex;flex-direction:row-reverse;justify-content:flex-end;gap:2px;margin:0}
  .rate input{position:absolute;opacity:0;pointer-events:none}
  .rate label{margin:0;font-size:1.9rem;line-height:1;color:#f0c7d8;cursor:pointer;font-weight:400}
  .rate label:hover,.rate label:hover ~ label,.rate input:checked ~ label{color:#e0a92b}
  .rate input:focus-visible + label{outline:2px solid #e27aa6;border-radius:4px}
  .rate-row{display:flex;align-items:center;gap:12px}
  .rate-row .none{padding:4px 10px;background:#fbe6f0;color:inherit;font-size:.8rem}
  .shelf textarea{resize:vertical;min-height:84px}
  .shelf .count{font-size:.8rem;font-weight:600;opacity:.65;text-align:right;margin-top:2px}
`;

export function initBookshelf(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  // Clickable bookcases (pencil outline on hover), with titled spines on top
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ART.w} ${ART.h}`);
  svg.setAttribute("class", "book-svg");
  svg.innerHTML = PENCIL_DEFS + SHELVES.map(p =>
    `<polygon class="hotspot" points="${p}" tabindex="0" role="button" aria-label="Bookshelf: add a book you've read"/>`).join("");
  svg.querySelectorAll("polygon").forEach(p => {
    p.addEventListener("click", () => openShelf());
    p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openShelf(); } });
  });
  const layer = document.createElement("div");
  layer.className = "spines"; layer.setAttribute("aria-label", "Books visitors have read");
  canvas.append(svg, layer);
  addHint("Click the bookshelves to add a book", () => openShelf());

  // ---- Titles on the spines. Each book keeps its own spine (by its number); a newer book takes over from an older one.
  let books = [], shownKey = "";
  function renderSpines(newId) {
    const bySpine = new Map();
    for (const b of books) { const s = b.id % SPINES.length; if (!bySpine.has(s)) bySpine.set(s, b); }
    const key = [...bySpine.values()].map(b => b.id).join();
    if (key === shownKey && newId == null) return;
    shownKey = key;
    layer.replaceChildren(...[...bySpine].map(([s, b]) => {
      const [x, y, w, h] = SPINES[s];
      const btn = document.createElement("button");
      btn.className = "spine" + (b.id === newId ? " new" : "");
      // Text size: as big as the spine is wide, smaller for long titles (in artwork pixels)
      const fs = Math.max(w * .3, Math.min(w * .5, 1.35 * h / b.title.length));
      btn.style.cssText = pct(x, y, w, h) + `;--fs:${fs.toFixed(1)}`;
      btn.setAttribute("aria-label", `${b.title}${b.author ? " by " + b.author : ""}`);
      btn.title = b.title;
      const t = document.createElement("span"); t.textContent = b.title;
      btn.append(t);
      btn.onclick = () => openShelf(b.id);
      return btn;
    }));
  }
  async function refresh(newId) {
    if (!isConfigured) return;
    try { books = await listBooks(); renderSpines(newId); } catch (e) { console.warn("Couldn't load books:", e); }
  }

  // ---- "The Bookshelf" pop-up: everyone's books + adding your own
  const dlg = document.createElement("dialog");
  dlg.className = "popup shelf";
  dlg.innerHTML = `
    <section class="browse">
      <div class="top"><h2>The Bookshelf</h2><button type="button" class="add">+ Add a book</button></div>
      <p style="margin:0">Books visitors have read, with their stars and reviews. Each title gets written on a spine.</p>
      <div class="list" aria-live="polite"></div>
      <div class="row"><a href="books.html">Book archive</a><button type="button" class="cancel">Close</button></div>
    </section>
    <form hidden>
      <h2>Add a book you've read</h2>
      <label for="book-title">Title</label>
      <input id="book-title" type="text" maxlength="80" required autocomplete="off" placeholder="e.g. The Secret Garden">
      <label for="book-author">Author <span style="font-weight:500">(optional)</span></label>
      <input id="book-author" type="text" maxlength="60" autocomplete="off" placeholder="e.g. Frances Hodgson Burnett">
      <label id="rate-label">Your rating</label>
      <div class="rate-row">
        <div class="rate" role="radiogroup" aria-labelledby="rate-label">
          ${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="rating" id="star${n}" value="${n}"><label for="star${n}" title="${n} star${n > 1 ? "s" : ""}" aria-label="${n} star${n > 1 ? "s" : ""}">★</label>`).join("")}
        </div>
        <button type="button" class="none" hidden>no rating</button>
      </div>
      <label for="book-review">A short review <span style="font-weight:500">(optional if you gave stars)</span></label>
      <textarea id="book-review" maxlength="280" placeholder="What did you love? What stayed with you?"></textarea>
      <div class="count">0 / 280</div>
      <p class="status" role="status"></p>
      <div class="row">
        <button type="button" class="back">Back</button>
        <button type="submit" class="go">Put it on the shelf</button>
      </div>
    </form>`;
  document.body.append(dlg);
  const $ = s => dlg.querySelector(s);
  const browse = $(".browse"), form = $("form"), list = $(".list"), status = $(".status"), go = $(".go");
  const review = $("#book-review"), count = $(".count"), noRating = $(".none");
  const say = (msg, err = false) => { status.textContent = msg; status.classList.toggle("err", err); };
  const rating = () => Number(form.querySelector("input[name=rating]:checked")?.value) || null;

  function entry(b) {
    const d = document.createElement("div");
    d.className = "entry"; d.dataset.id = b.id;
    const head = document.createElement("div");
    const t = document.createElement("b"); t.textContent = b.title;
    head.append(t);
    if (b.author) { const by = document.createElement("span"); by.className = "by"; by.textContent = ` by ${b.author}`; head.append(by); }
    const meta = document.createElement("div"); meta.className = "meta";
    if (b.rating) { const s = document.createElement("span"); s.className = "stars-line"; s.textContent = stars(b.rating);
      s.setAttribute("aria-label", `${b.rating} out of 5 stars`); meta.append(s, " · "); }
    meta.append(fmtDay(b.created_at));
    d.append(head, meta);
    if (b.review) { const p = document.createElement("p"); p.textContent = b.review; d.append(p); }
    return d;
  }
  function fillList(highlight) {
    if (!isConfigured) { list.innerHTML = `<p class="status err">The bookshelf isn't connected yet — check back soon!</p>`; return; }
    if (!books.length) { list.innerHTML = `<p style="margin:14px 0 0">No books yet. Be the first to add one!</p>`; return; }
    list.replaceChildren(...books.map(entry));
    const hi = highlight != null && list.querySelector(`[data-id="${highlight}"]`);
    if (hi) { hi.classList.add("hi"); requestAnimationFrame(() => hi.scrollIntoView({ block: "nearest" })); }
  }
  function show(which) { browse.hidden = which !== "browse"; form.hidden = which !== "form"; }
  async function openShelf(highlight) {
    show("browse"); fillList(highlight);
    if (!dlg.open) dlg.showModal();
    if (highlight == null) list.scrollTop = 0;
    if (isConfigured) { await refresh(); if (dlg.open && !browse.hidden) fillList(highlight); }
  }
  function openForm() {
    form.reset(); count.textContent = "0 / 280"; noRating.hidden = true; go.disabled = !isConfigured;
    say(isConfigured ? "" : "Adding books isn't connected yet — check back soon!", !isConfigured);
    show("form"); $("#book-title").focus();
  }
  $(".add").onclick = openForm;
  $(".back").onclick = () => { show("browse"); };
  $(".cancel").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  review.addEventListener("input", () => { count.textContent = `${review.value.length} / 280`; });
  form.addEventListener("change", e => { if (e.target.name === "rating") { noRating.hidden = false; say(""); } });
  noRating.onclick = () => { form.querySelectorAll("input[name=rating]").forEach(r => r.checked = false); noRating.hidden = true; };

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const title = $("#book-title").value.trim(), author = $("#book-author").value.trim(), text = review.value.trim();
    if (!title) { say("What's the book called?", true); return; }
    if (!rating() && !text) { say("Give it some stars or write a few words about it.", true); return; }
    go.disabled = true; say("Putting it on the shelf…");
    try {
      const row = await addBook({ title, author, rating: rating(), review: text });
      books = [row, ...books.filter(b => b.id !== row.id)];
      renderSpines(row.id);
      show("browse"); fillList(row.id);
    } catch (err) {
      console.error(err);
      say(err.message || "Something went wrong. Please try again.", true);
    } finally { go.disabled = !isConfigured; }
  });

  refresh();
  setInterval(() => refresh(), 120000);   // pick up other visitors' books every 2 minutes
}
