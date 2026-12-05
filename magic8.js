// The living room: click the magic 8 ball on the shelf for a whimsical fortune to go and do.

// Position on the living room artwork (rooms/living.jpg is 2560 × 1440)
const ART = { w: 2560, h: 1440 };
const BALL = { cx: 1179, cy: 366, r: 54 };

// The fortunes. Add, remove or change any line.
const FORTUNES = [
  "Go to the park and find the most interesting leaf.",
  "Write a tiny poem and leave it somewhere for a stranger.",
  "Wear something sparkly today, for no reason at all.",
  "Have a picnic, even if it's on your bedroom floor.",
  "Draw a doodle of your breakfast.",
  "Say hello to a dog (ask their human first).",
  "Take the long way home.",
  "Dance to the next song you hear, wherever you are.",
  "Buy yourself flowers.",
  "Find a cloud shaped like an animal and give it a name.",
  "Call someone you love just to say hi.",
  "Make a wish on the next dandelion you see.",
  "Eat dessert first.",
  "Write a letter to your future self.",
  "Wear mismatched socks on purpose.",
  "Learn the name of a tree near you.",
  "Watch the sunset, then add it to the library window.",
  "Have a tea party with your plushies.",
  "Compliment a stranger's outfit.",
  "Rearrange one shelf until it makes you smile.",
  "Draw something whimsical on the easel in the studio.",
  "Skip instead of walking for ten steps.",
  "Find a café you've never been to and order something new.",
  "Press a flower in your favourite book.",
  "Make up a new word and use it three times today.",
  "Leave a kind note on a sticky note somewhere.",
  "Sit by a window and read for twenty minutes.",
  "Look up at the stars tonight and pick a favourite.",
  "Bake something, even if it's toast with a smiley face.",
  "Wear your favourite outfit, then hang it in the closet.",
  "Hum a song from your childhood.",
  "Take a photo of something pink.",
  "Go to a bookshop and read the first page of a random book.",
  "Fold a paper boat and float it in a puddle.",
  "Blow bubbles.",
  "Feed the birds (seeds, not bread).",
  "Spend an hour without your phone.",
  "Send a postcard to a friend.",
  "Spot five different shades of blue today.",
  "Lie on the grass and listen for three different sounds.",
];

const css = `
  .lr-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  .lr-svg circle{pointer-events:all;cursor:pointer;fill:#fff;fill-opacity:0;stroke:#fff;stroke-opacity:0;stroke-width:5;
    stroke-dasharray:12 9;transition:fill-opacity .25s,stroke-opacity .25s;outline:none}
  .lr-svg circle:hover,.lr-svg circle:focus-visible{fill-opacity:.15;stroke-opacity:.95}
  .lr-hint{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);font-weight:600;z-index:5;white-space:nowrap}

  dialog.popup.eight{background:transparent;box-shadow:none;padding:10px;width:auto;overflow:visible;text-align:center}
  dialog.popup.eight::backdrop{background:#2a1030aa}
  .eight .ball{position:relative;width:min(360px,80vw,62vh);aspect-ratio:1;margin:0 auto;border-radius:50%;
    background:radial-gradient(circle at 34% 28%,#6b6b82 0,#2b2b3a 22%,#0d0d14 62%,#000 100%);
    box-shadow:0 30px 60px #0007,inset -12px -18px 40px #000a;display:grid;place-items:center}
  .eight .ball::after{content:"";position:absolute;left:20%;top:12%;width:26%;height:16%;border-radius:50%;
    background:radial-gradient(#ffffff55,#fff0 70%);transform:rotate(-25deg)}
  .eight .window{width:64%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;
    background:radial-gradient(circle,#1c2266 0,#0a0c35 60%,#04051a 100%);box-shadow:inset 0 0 0 6px #23243a,inset 0 8px 24px #000c}
  .eight .tri{position:relative;width:90%;aspect-ratio:1.08;
    background:linear-gradient(#3e5fe0,#2a3fb4);clip-path:polygon(0 0,100% 0,50% 100%);
    transition:opacity .6s,transform .8s cubic-bezier(.2,.8,.2,1)}
  /* the words sit in the wide top part of the triangle and shrink to fit */
  .eight .msg{position:absolute;left:22%;right:22%;top:5%;height:42%;display:flex;align-items:center;justify-content:center;
    text-align:center;color:#e8efff;font-weight:800;line-height:1.18;text-transform:uppercase;letter-spacing:.02em;overflow:hidden}
  .eight .tri.hide{opacity:0;transform:translateY(18%) scale(.85)}
  .eight .ball.shake{animation:shake .7s cubic-bezier(.36,.07,.19,.97)}
  @keyframes shake{10%,90%{transform:translate(-4px,2px) rotate(-3deg)}20%,80%{transform:translate(7px,-3px) rotate(4deg)}
    30%,50%,70%{transform:translate(-11px,4px) rotate(-6deg)}40%,60%{transform:translate(11px,-4px) rotate(6deg)}}
  @media (prefers-reduced-motion: reduce){.eight .ball.shake{animation:none}.eight .tri{transition:opacity .3s}}
  .eight .label{margin:18px 0 0;color:#fff;font-weight:700;font-size:1rem;text-shadow:0 2px 8px #0008}
  dialog.popup.eight .row{justify-content:center;margin-top:14px}
  .eight .cancel{background:#fff}
`;

export function initMagic8(canvas) {
  document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ART.w} ${ART.h}`);
  svg.setAttribute("class", "lr-svg");
  svg.innerHTML = `<circle cx="${BALL.cx}" cy="${BALL.cy}" r="${BALL.r}" tabindex="0" role="button" aria-label="Magic 8 ball: get a fortune"/>`;
  canvas.append(svg);
  const spot = svg.querySelector("circle");

  const hint = document.createElement("button");
  hint.className = "pill lr-hint";
  hint.textContent = "Click the magic 8 ball for a fortune";
  document.body.append(hint);

  const dlg = document.createElement("dialog");
  dlg.className = "popup eight";
  dlg.setAttribute("aria-label", "Magic 8 ball");
  dlg.innerHTML = `
    <div class="ball"><div class="window"><div class="tri hide"><div class="msg" aria-live="polite"></div></div></div></div>
    <p class="label">Your whimsical fortune</p>
    <div class="row">
      <button type="button" class="cancel again">Shake again</button>
      <button type="button" class="go done">I'll do it!</button>
    </div>`;
  document.body.append(dlg);
  const ball = dlg.querySelector(".ball"), tri = dlg.querySelector(".tri"), msg = dlg.querySelector(".msg");

  // Largest text size at which the fortune fits inside the triangle
  function fit() {
    let size = msg.clientHeight / 3.4;
    msg.style.fontSize = size + "px";
    while ((msg.scrollHeight > msg.clientHeight + 1 || msg.scrollWidth > msg.clientWidth + 1) && size > 7) {
      size *= 0.93; msg.style.fontSize = size + "px";
    }
  }

  // Draw fortunes from a shuffled pile so they don't repeat until all have been seen
  let pile = [];
  const next = () => {
    if (!pile.length) pile = FORTUNES.slice().sort(() => Math.random() - 0.5);
    return pile.pop();
  };

  let timer;
  function shake() {
    clearTimeout(timer);
    tri.classList.add("hide");
    ball.classList.remove("shake"); void ball.offsetWidth; ball.classList.add("shake");
    timer = setTimeout(() => { msg.textContent = next(); fit(); tri.classList.remove("hide"); }, 750);
  }
  function open() { if (!dlg.open) dlg.showModal(); shake(); }

  spot.addEventListener("click", open);
  spot.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  hint.addEventListener("click", open);
  dlg.querySelector(".again").onclick = shake;
  dlg.querySelector(".done").onclick = () => dlg.close();
  ball.addEventListener("click", shake);                                   // tap the big ball to shake it too
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
}
