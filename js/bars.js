// Safari colours its bars like whatever is fixed to the edges of the page. It only looks when something new arrives there, and then it remembers.
let strips = [], late = 0;
const clear = () => { for (const e of strips) e.remove(); strips = []; };
/** c: the colour up to the edges of the phone, nothing: back to rest, the colour of the page itself. top: another colour above */
export const bars = (c, rest, top = c) => {
  clearTimeout(late); clear(); document.documentElement.style.background = document.body.style.background = c; document.querySelector('meta[name="theme-color"]').content = top || rest;
  strips = ["top", "bottom"].map(s => { const e = document.createElement("i"); e.style.cssText = `position:fixed;left:0;right:0;${s}:0;height:6px;pointer-events:none;background:${(s === "top" ? top : c) || rest}`; document.body.append(e); return e; }); late = setTimeout(clear, 400);
};
