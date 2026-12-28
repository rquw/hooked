// Safari colours its bars like whatever is fixed to the edges of the page. It only looks when something new arrives there, and then it remembers.
let strips = [], turn = 0;
const clear = () => { for (const e of strips) e.remove(); strips = []; };
/** c: the colour up to the edges of the phone, nothing: back to rest, the colour of the page itself. top: another colour above */
export const bars = (c, rest, top = c) => {
  document.documentElement.style.background = document.body.style.background = c; document.querySelector('meta[name="theme-color"]').content = top || rest;
  const my = ++turn; let from = 0, n = 0, again = true;
  const put = () => { clear(); from = performance.now(); n = 0; strips = ["top", "bottom"].map(s => { const e = document.createElement("i"); e.style.cssText = `position:fixed;left:0;right:0;${s}:0;height:6px;pointer-events:none;background:${(s === "top" ? top : c) || rest}`; document.body.append(e); return e; }); };
  // long enough to be drawn a few times, even on a busy phone, and once more a second later in case Safari missed it
  const look = () => { if (my !== turn) return; const t = performance.now() - from; if (strips.length && ++n > 12 && t > 400) clear(); if (!strips.length && again && t > 1400) { again = false; put(); } if (strips.length || again) requestAnimationFrame(look); }; put(); requestAnimationFrame(look);
};
