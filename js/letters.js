// Letters made of tubes and struts. Width and height are free, the stroke stays the same.
const ROUND = 0.58;
/** draws one letter with a pen (Path2D or anything with the same five calls), y points up */
export function letter(pen, z, X, Y, w, h, v, q) {
  w = Math.max(w, 1); h = Math.max(h, 1); v = Math.min(v, w); q = Math.min(q, h / 3.4);
  const poly = p => { p.forEach(([x, y], i) => i ? pen.lineTo(X + x, Y + y) : pen.moveTo(X + x, Y + y)); pen.closePath(); }, box = (x0, y0, x1, y1) => poly([[x0, y0], [x0, y1], [x1, y1], [x1, y0]]), slant = (dx, dy) => (v * dy + q * Math.abs(dx)) / dy;
  const tube = (p, r, closed = false) => {
    const n = p.length, dir = (a, b) => Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? [b[0] > a[0] ? 1 : -1, 0] : [0, b[1] > a[1] ? 1 : -1], half = d => d[0] === 0 ? v / 2 : q / 2, D = Array.from({ length: closed ? n : n - 1 }, (_, i) => dir(p[i], p[(i + 1) % n]));
    for (let i = 1; i < D.length; i++) if ((D[i][0] === 0) === (D[i - 1][0] === 0)) D[i] = D[i - 1][0] === 0 ? [1, 0] : [0, -1];
    const side = s => (closed ? [...Array(n).keys()] : [...Array(Math.max(0, n - 2)).keys()].map(i => i + 1)).map(i => {
      const a = D[(i + D.length - 1) % D.length], b = D[i % D.length], oa = half(a), ob = half(b), rr = r[closed ? i : i - 1], ex = p[i][0] - s * a[1] * oa - s * b[1] * ob, ey = p[i][1] + s * a[0] * oa + s * b[0] * ob, inner = (a[0] * b[1] - a[1] * b[0]) * s > 0, l1 = inner ? Math.max(0, rr - 2 * ob) : rr, l2 = inner ? Math.max(0, rr - 2 * oa) : rr;
      const c = [ex - a[0] * l1, ey - a[1] * l1], d = [ex + b[0] * l2, ey + b[1] * l2]; return [c, [c[0] + a[0] * l1 * ROUND, c[1] + a[1] * l1 * ROUND], [d[0] - b[0] * l2 * ROUND, d[1] - b[1] * l2 * ROUND], d];
    });
    const to = a => pen.lineTo(X + a[0], Y + a[1]), bend = (a, b, c) => pen.bezierCurveTo(X + a[0], Y + a[1], X + b[0], Y + b[1], X + c[0], Y + c[1]), start = a => pen.moveTo(X + a[0], Y + a[1]), l = side(1), m = side(-1);
    if (closed) { start(l[0][3]); for (let i = 1; i <= n; i++) { const e = l[i % n]; to(e[0]); bend(e[1], e[2], e[3]); } pen.closePath(); start(m[0][0]); for (let i = 1; i <= n; i++) { const e = m[(2 * n - i) % n]; to(e[3]); bend(e[2], e[1], e[0]); } pen.closePath(); return; }
    const end = (i, d, s) => [p[i][0] - s * d[1] * half(d), p[i][1] + s * d[0] * half(d)], last = D[D.length - 1]; start(end(0, D[0], 1)); for (const e of l) { to(e[0]); bend(e[1], e[2], e[3]); } to(end(n - 1, last, 1)); to(end(n - 1, last, -1)); for (const e of m.reverse()) { to(e[3]); bend(e[2], e[1], e[0]); } to(end(0, D[0], -1)); pen.closePath();
  };
  const vee = (x0, x1, y0, y1, top = false) => { const b = x1 - x0, f = Math.min(v * 0.98, b * 0.6), dx = (b - f) / 2, hh = y1 - y0, a = Math.min(slant(dx, hh), b / 2 - 0.5), m = b / 2, yc = hh - (m - a) * hh / Math.max(dx, 0.01), P = [[0, hh], [a, hh], [m, Math.max(0, yc)], [b - a, hh], [b, hh], [(b + f) / 2, 0], [(b - f) / 2, 0]]; poly(top ? P.reverse().map(([x, y]) => [x0 + x, y1 - y]) : P.map(([x, y]) => [x0 + x, y0 + y])); };
  const strut = (xu, y0, xo, y1, a) => poly([[xu, y0], [xo, y1], [xo + a, y1], [xu + a, y0]]), solve = (b, dy) => { let a = v; for (let i = 0; i < 8; i++) a = slant(Math.max(0, b - a), dy); return Math.min(a, b * 0.8); };
  const L = v / 2, R = w - v / 2, B = q / 2, T = h - q / 2, M = h * 0.5, r = Math.min(w, h) / 2, arm = h * 0.355, ra = Math.min(w / 2, arm), hb = h - M + q / 2, rb = Math.min(w / 2, hb / 2), min = Math.min, max = Math.max;
  switch (z) {
    case "A": { const y = h * 0.185, f = min(v * 0.98, w * 0.6), dx = (w - f) / 2, a = slant(dx, h), x = (y + q * 0.45) / h * dx + a / 2; vee(0, w, 0, h, true); box(x, y, w - x, y + q * 0.9); break; }
    case "B": { const p = min(rb, w * 0.42); box(0, 0, v, h); tube([[L, T], [R, T], [R, M], [L, M]], [p, p]); tube([[L, M], [R, M], [R, B], [L, B]], [p, p]); break; }
    case "C": tube([[R, h - arm], [R, T], [L, T], [L, B], [R, B], [R, arm]], [ra, r, r, ra]); break;
    case "D": { const p = min(w * 0.6, h / 2); box(0, 0, v, h); tube([[L, T], [R, T], [R, B], [L, B]], [p, p]); break; }
    case "E": box(0, 0, v, h); box(0, h - q, w, h); box(0, M - q / 2, w - min(v * 0.35, w * 0.12), M + q / 2); box(0, 0, w, q); break;
    case "F": box(0, 0, v, h); box(0, h - q, w, h); box(0, M - q * 0.6, w - min(v * 0.35, w * 0.12), M + q * 0.4); break;
    case "G": { const y = h * 0.44; tube([[R, h - arm], [R, T], [L, T], [L, B], [R, B], [R, y], [max(w * 0.52, v * 1.15), y]], [ra, r, r, min(w / 2, y), 0]); break; }
    case "H": box(0, 0, v, h); box(w - v, 0, w, h); box(0, M - q / 2, w, M + q / 2); break;
    case "I": { const x = (w - v) / 2, thin = w <= v * 1.02; box(x, 0, x + v, h); box(0, 0, w, thin ? h : q); box(0, thin ? 0 : h - q, w, h); break; }
    case "J": tube([[R, h], [R, B], [L, B], [L, arm]], [r, ra]); break;
    case "K": { const a = min(slant(w - v, M), w - v * 0.55), s = M / max(1, w - v); box(0, 0, v, h); poly([[L, M - L * s], [L, h - (w - a - L) * s], [w - a, h], [w, h]]); poly([[w, 0], [w - a, 0], [L, (w - a - L) * s], [L, M + L * s]]); break; }
    case "L": box(0, 0, v, h); box(0, 0, w, q); break;
    case "M": box(0, 0, v, h); box(w - v, 0, w, h); vee(0, w, 0, h); break;
    case "N": { const a = solve(w, h); box(0, 0, v, h); box(w - v, 0, w, h); poly([[0, h], [a, h], [w, 0], [w - a, 0]]); break; }
    case "O": case "0": tube([[L, B], [L, T], [R, T], [R, B]], [r, r, r, r], true); break;
    case "P": { const m = h * 0.43, p = min((h - m + q / 2) / 2, w * 0.45); box(0, 0, v, h); tube([[L, T], [R, T], [R, m], [L, m]], [p, p]); break; }
    case "Q": { tube([[L, B], [L, T], [R, T], [R, B]], [r, r, r, r], true); const d = min(w * 0.3, h * 0.28), a = slant(d, h * 0.34); poly([[w - a - d, h * 0.34], [w - d, h * 0.34], [w, 0], [w - a, 0]]); break; }
    case "R": { const m = h * 0.46, p = min((h - m + q / 2) / 2, w * 0.45); box(0, 0, v, h); tube([[L, T], [R, T], [R, m], [L, m]], [p, p]); tube([[L, m], [R, m], [R, 0]], [p]); break; }
    case "S": { const a = h * 0.30, s = min(rb, a); tube([[R, h - a], [R, T], [L, T], [L, M], [R, M], [R, B], [L, B], [L, a]], [s, rb, rb, rb, rb, s]); break; }
    case "T": box(0, h - q, w, h); box((w - v) / 2, 0, (w + v) / 2, h); break;
    case "U": tube([[L, h], [L, B], [R, B], [R, h]], [r, r]); break;
    case "V": vee(0, w, 0, h); break;
    case "W": { const o = min(slant(w / 4, h), w * 0.3), b = (w + o) / 2; vee(0, b, 0, h); vee(w - b, w, 0, h); break; }
    case "X": { const a = solve(w, h); poly([[0, 0], [w - a, h], [w, h], [a, 0]]); poly([[0, h], [a, h], [w, 0], [w - a, 0]]); break; }
    case "Y": { const y = h * 0.40, f = min(v * 0.98, w * 0.6); vee(0, w, y, h); box((w - f) / 2, 0, (w + f) / 2, y + 0.5); break; }
    case "Z": { const a = solve(w, h - 2 * q); box(0, h - q, w, h); box(0, 0, w, q); strut(0, q, w - a, h - q, a); break; }
    case "1": { const x = (w - v) * 0.56; box(x, 0, x + v, h); box(0, 0, w, q); box(w * 0.06, h - q, x + v, h); break; }
    case "2": { const a = h * 0.30, s = min(rb, a); tube([[L, h - a], [L, T], [R, T], [R, M], [L, M], [L, 0]], [s, rb, rb, rb]); box(0, 0, w, q); break; }
    case "3": { const a = h * 0.29, s = min(rb, a); tube([[L, h - a], [L, T], [R, T], [R, M], [w * 0.34, M]], [s, rb, rb]); tube([[w * 0.34, M], [R, M], [R, B], [L, B], [L, a]], [rb, rb, s]); break; }
    case "4": { const x = w - v - (w - v) * 0.16, y = h * 0.17, a = min(solve(x + v, h - y - q), x + v); box(x, 0, x + v, h); box(0, y, w, y + q); strut(0, y + q, x + v - a, h, a); break; }
    case "5": { const y = h * 0.57, a = h * 0.29, s = min(w / 2, a), p = min(w / 2, (y + q / 2) / 2); box(0, h - q, w * 0.95, h); box(0, y - q / 2, v, h); tube([[L, y], [R, y], [R, B], [L, B], [L, a]], [p, p, s]); break; }
    case "6": { const y = h * 0.56, a = h * 0.29, p = min(w / 2, (y + q / 2) / 2); tube([[R, h - a], [R, T], [L, T], [L, B], [R, B], [R, y], [L, y]], [min(w / 2, a), r, p, p, p]); break; }
    case "7": { const hh = h - q, x = (w - v) * 0.2, a = min(slant(w - v - x, hh), w - x); box(0, h - q, w, h); strut(x, 0, w - a, hh, a); break; }
    case "8": tube([[L, M], [L, T], [R, T], [R, M]], [rb, rb, rb, rb], true); tube([[L, B], [L, M], [R, M], [R, B]], [rb, rb, rb, rb], true); break;
    case "9": { const y = h * 0.44, a = h * 0.29, p = min(w / 2, (h - y + q / 2) / 2); tube([[L, a], [L, B], [R, B], [R, T], [L, T], [L, y], [R, y]], [min(w / 2, a), r, p, p, p]); break; }
    case ".": box(0, 0, w, q * 1.15); break; case "!": box(0, 0, w, q * 1.15); box(0, q * 1.15 + h * 0.09, w, h); break; case "-": box(0, M - q / 2, w, M + q / 2); break;
    case "/": { const a = solve(w, h); strut(0, 0, w - a, h, a); break; }
    case "?": { const a = h * 0.29, y = h * 0.52, p = min(w / 2, (h - y + q / 2) / 2); tube([[L, h - a], [L, T], [R, T], [R, y], [w / 2, y], [w / 2, q * 1.15 + h * 0.09]], [min(w / 2, a), p, p, 0]); box((w - v) / 2, 0, (w + v) / 2, q * 1.15); break; }
  }
}
const tight = (z, v) => "I.!".includes(z) ? v : "MW".includes(z) ? v * 3 + 10 : "1J-/".includes(z) ? v * 1.5 : "LFET".includes(z) ? v * 1.75 : z === "4" ? v * 2.5 : z === " " ? v * 0.6 : v * 2.2, greed = z => "I.!".includes(z) ? 0 : "MW".includes(z) ? 1.35 : "LFET1J-/".includes(z) ? 0.85 : z === " " ? 0.35 : 1;
/** a whole word that fills exactly the width it gets */
export function word(pen, text, x, y, width, height, most = 0.23) {
  const Z = [...text], v = Math.min(width / Z.length / 3.3, height * most), g = v * 0.5, e = Z.map(z => tight(z, v)), free = width - e.reduce((a, b) => a + b, 0) - g * (Z.length - 1), d = Z.map(greed), s = Math.max(0.01, d.reduce((a, b) => a + b, 0)); let at = x;
  Z.forEach((z, i) => { const w = e[i] + free * d[i] / s; letter(pen, z, at, y, w, height, v, v * 0.84); at += w + g; }); return pen;
}
/** the same as SVG, for buttons and headlines */
export function svg(text, w, h, most) {
  let d = ""; const n = x => +x.toFixed(1), pen = { moveTo: (x, y) => d += `M${n(x)} ${n(h - y)}`, lineTo: (x, y) => d += `L${n(x)} ${n(h - y)}`, bezierCurveTo: (a, b, c, e, f, g) => d += `C${n(a)} ${n(h - b)} ${n(c)} ${n(h - e)} ${n(f)} ${n(h - g)}`, closePath: () => d += "Z" };
  word(pen, text, 0, 0, w, h, most); return `<svg viewBox="0 0 ${n(w)} ${n(h)}" aria-hidden="true"><path d="${d}"/></svg>`;
}
/** every element with data-word gets its word in exactly its own size, also after a resize */
const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(l => l.forEach(e => paint(e.target)));
function paint(el) { const w = el.clientWidth, h = el.clientHeight, key = el.dataset.word + w + "x" + h; if (!w || !h || el.painted === key) return; el.painted = key; el.innerHTML = svg(el.dataset.word, w, h, +el.dataset.most || undefined); }
export function words(root = document) { for (const el of root.querySelectorAll("[data-word]")) { if (!el.hasAttribute("aria-label")) { el.setAttribute("role", "img"); el.setAttribute("aria-label", el.dataset.word); } watch.observe(el); paint(el); } }
export function setWord(el, text) { if (el.dataset.word === text) return; el.dataset.word = text; el.setAttribute("aria-label", text); watch.observe(el); paint(el); }
