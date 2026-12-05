// Small shared bits for the rooms.

// A hint button at the bottom of the screen ("Click the closet to…"). Several hints sit side by side.
export function addHint(text, onClick) {
  let bar = document.querySelector(".hints");
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "hints";
    document.body.append(bar);
  }
  const b = document.createElement("button");
  b.className = "pill";
  b.textContent = text;
  b.addEventListener("click", onClick);
  bar.append(b);
  return b;
}
