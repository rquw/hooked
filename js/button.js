// The phone as one big button. It grabs a peg while the finger is down, and it does so before the next frame.
import { COLORS, INK, PAPER } from "./view.js";
const mix = (a, b, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
export class Button {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext("2d", { desynchronized: true }); this.down = false; this.rings = []; this.flood = 0; this.side = 1; this.at = [0, 0]; this.x = this.y = this.vx = this.vy = 0; this.rope = 0; this.look = 0; this.set(0, ""); this.bare = false; this.hop = 0; }
  set(colour, letter) { this.colour = COLORS[colour] ?? COLORS[0]; this.dark = mix(this.colour, INK, 0.26); this.letter = letter; }
  fit() { const c = this.c, k = Math.min(devicePixelRatio || 1, 3), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); this.x = w / 2; this.y = h * 0.62; this.vx = this.vy = 0; } this.k = k; this.w = w; this.h = h; this.m = Math.min(w, h); this.r = Math.min(this.m * 0.17, h * 0.15); this.peg = [w / 2, h * 0.15]; this.floor = h * 0.62; }
  press(x, y) { this.fit(); this.down = true; this.at = [x, y]; this.flood = 0.12; this.rings.push({ x, y, t: 0 }); this.rope = Math.hypot(this.x - this.peg[0], this.y - this.peg[1]); this.side = -this.side; this.vx += this.side * this.h * 0.55; this.draw(0.012); }
  release() { if (!this.down) return; this.down = false; this.vx *= 0.7; this.vy = Math.min(this.vy, 0) - this.h * 0.75; this.draw(0.004); }
  move(d) {
    const h = this.h, [px, py] = this.peg; for (let n = Math.max(1, Math.ceil(d * 240)), e = d / n; n > 0; n--) {
      this.vy += 2.6 * h * e;
      if (this.down) { const L = h * 0.32; this.rope += (L - this.rope) * (1 - Math.exp(-11 * e)); const dx = this.x - px, dy = this.y - py, l = Math.max(1, Math.hypot(dx, dy)), ex = dx / l, ey = dy / l, s = this.vx * -ey + this.vy * ex; if (Math.abs(ex) < 0.62) { const f = (s >= 0 ? 1 : -1) * 0.8 * h * e; this.vx -= ey * f; this.vy += ex * f; } if (l > this.rope) { const a = this.vx * ex + this.vy * ey; if (a > 0) { this.vx -= ex * a; this.vy -= ey * a; } this.x = px + ex * this.rope; this.y = py + ey * this.rope; } }
      else { this.vx += ((this.w / 2 - this.x) * 26 - this.vx * 5) * e; if (this.y > this.floor) { this.y = this.floor; this.vy = this.vy > h * 0.12 ? -this.vy * 0.5 : 0; } }
      this.x += this.vx * e; this.y += this.vy * e; const r = this.r; if (this.x < r) { this.x = r; this.vx = Math.abs(this.vx) * 0.8; } else if (this.x > this.w - r) { this.x = this.w - r; this.vx = -Math.abs(this.vx) * 0.8; } if (this.y < r) { this.y = r; this.vy = Math.abs(this.vy) * 0.6; }
    }
  }
  draw(d) {
    this.fit(); const { g, k, w, h, r } = this, T = Math.PI * 2; if (!this.bare) this.move(d); this.flood = this.down ? Math.min(1, this.flood + d / 0.15) : Math.max(0, this.flood - d / 0.2); for (const q of this.rings) q.t += d; while (this.rings.length && this.rings[0].t > 0.45) this.rings.shift();
    g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = "round"; if (this.bare) g.clearRect(0, 0, w, h); else { g.fillStyle = this.colour; g.fillRect(0, 0, w, h); if (this.flood > 0) { const [x, y] = this.at, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)), f = 1 - (1 - this.flood) ** 3; g.globalAlpha = this.down ? 1 : f; g.fillStyle = this.dark; g.beginPath(); g.arc(x, y, this.down ? Math.max(far * f, 60) : far, 0, T); g.fill(); g.globalAlpha = 1; } }
    for (const q of this.rings) { const f = 1 - (1 - q.t / 0.45) ** 3; g.globalAlpha = (1 - q.t / 0.45) * (this.bare ? 0.55 : 0.9); g.strokeStyle = this.bare ? this.colour : PAPER; for (const e of [1, 0.62]) { g.lineWidth = 7 * (1 - f) + 1.5; g.beginPath(); g.arc(q.x, q.y, 24 + this.m * 0.42 * f * e, 0, T); g.stroke(); } } g.globalAlpha = 1; if (this.bare) return;
    const [px, py] = this.peg, b = Math.max(4, r * 0.2); g.strokeStyle = g.fillStyle = INK; g.lineWidth = b; if (this.down) { g.beginPath(); g.moveTo(px, py); g.lineTo(this.x, this.y); g.stroke(); } g.beginPath(); g.arc(px, py, r * (this.down ? 0.34 : 0.25), 0, T); g.fill();
    const v = Math.hypot(this.vx, this.vy), e = Math.min(0.2, v / h / 9), a = Math.atan2(this.vy, this.vx), flat = !this.down && this.y >= this.floor - 1 ? 0 : e; g.save(); g.translate(this.x, this.y); g.rotate(a); g.scale(1 + flat, 1 - flat * 0.8); g.rotate(-a); g.beginPath(); g.arc(0, 0, r - b / 2, 0, T); g.fillStyle = this.colour; g.fill(); g.stroke(); g.restore();
    if (this.letter) { g.fillStyle = "#FFFFFF"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `500 ${r * 1.1}px "Helvetica Neue", Helvetica, Arial, sans-serif`; g.fillText(this.letter, this.x, this.y + r * 0.06); }
  }
}
