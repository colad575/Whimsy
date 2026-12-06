// Small shared bits for the rooms.

// The bar along the bottom of a room. Hints and other buttons sit side by side and wrap on small screens.
export function dock() {
  let bar = document.querySelector(".hints");
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "hints";
    document.body.append(bar);
  }
  return bar;
}

// A hint button at the bottom of the screen ("Click the closet to…").
export function addHint(text, onClick) {
  const b = document.createElement("button");
  b.className = "pill";
  // On touch screens (phones, tablets) "Click the easel…" reads "Tap the easel…"
  b.textContent = matchMedia("(hover: none)").matches ? text.replace(/^Click\b/, "Tap") : text;
  b.addEventListener("click", onClick);
  dock().append(b);
  return b;
}
