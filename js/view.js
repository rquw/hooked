// Draws a round. Everything is flat colour, thick ink and letters that stretch.
import { W, H, R, BIG, RATE, DT, LOBBY, CROWN, BOMB, LAVA, RACE, CUT, TURF, GOAL, NAMES, STAGE } from "./world.js";
import { letter, word } from "./letters.js";
export const COLORS = ["#E8402A", "#2F62F4", "#17A673", "#F08BB4", "#F07F13", "#8C5BD8", "#35B8E0", "#9A6233"], INK = "#14120F", PAPER = "#F2EDE3", GOLD = "#FFCB1F", MOUSE = "mouse";
const TITLE = [GOLD, INK, COLORS[0], COLORS[1], COLORS[3], COLORS[2], COLORS[5]], TAU = Math.PI * 2, exp = Math.exp, FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const shape = p => { const s = new Path2D(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, disc = r => { const p = new Path2D(); p.arc(0, 0, r, 0, TAU); return p; }, star = (n, f) => shape(Array.from({ length: n }, (_, i) => { const a = i * TAU / n, r = f(i); return [Math.cos(a) * r, Math.sin(a) * r]; }));
const CROWN_SHAPE = shape([[-30, 0], [-36, 40], [-17, 22], [0, 50], [17, 22], [36, 40], [30, 0]]), BALL_SHAPE = disc(R - 3), RING = disc(R - 9), DOT = disc(13), BURST = star(22, i => i % 2 ? 58 : 100 + i * 7 % 5 * 9), SPARK = star(12, i => i % 2 ? 7 : 15), BODY = disc(24), YOU = shape([[-13, 20], [13, 20], [0, 0]]), MICE = (() => { const p = new Path2D(); p.arc(0, 6, 10, 0, TAU / 2); p.lineTo(-10, -6); p.arc(0, -6, 10, TAU / 2, TAU); p.closePath(); p.moveTo(0, 16); p.lineTo(0, 7); return p; })();
const BIGBALL = disc(BIG - 3), SEAMS = (() => { const p = new Path2D(), r = BIG - 3; for (let q = 0; q < 3; q++) { const a = q * TAU / 3; p.moveTo(0, 0); p.lineTo(Math.cos(a) * r, Math.sin(a) * r); } p.moveTo(17, 0); p.arc(0, 0, 17, 0, TAU); return p; })(), FUSE = (() => { const p = new Path2D(); p.moveTo(8, 22); p.quadraticCurveTo(10, 44, 30, 44); return p; })();
const SAW = (() => { const p = new Path2D(); p.moveTo(-60, -30); for (let i = 0; i <= 20; i++) { p.lineTo(10, i * 45); p.lineTo(44, i * 45 + 22.5); } p.lineTo(-60, 945); p.closePath(); return p; })();

export class View {
  /** quiet leaves out the letters on the balls, for the picture behind the front page */
  constructor(canvas, sound) { this.c = canvas; this.g = canvas.getContext("2d", { alpha: false, desynchronized: true }); this.sound = sound; this.t = 0; this.shake = 0; this.calm = matchMedia?.("(prefers-reduced-motion: reduce)").matches; this.table = null; this.back = PAPER; this.most = 2560; }
  /** players: [{ c: colour number, l: letter }], me: which of them holds this device, title: seconds the field is shown before it starts */
  round(timeline, players, { me = -1, title = 1, names = false } = {}) {
    const same = this.r && this.r.game === LOBBY && timeline.w.game === LOBBY; this.tl = timeline; this.r = { game: timeline.w.game, players, me, title, names }; const n = players.length; this.table = null; this.wide = Array(n).fill(1); this.pull = Array(n).fill(0); this.tight = 150; this.mid = 0; this.lift = 0; this.pulse = 0; this.size = 1; this.count = null; if (!same || this.trail.length !== n) this.trail = players.map(() => []); if (!same) this.crown = null;
  }
  /** from and to: points before and after, target: points for the crown of the evening, champion: who got it */
  standings(t) { this.table = { ...t, t0: this.t, last: t.from.join() }; this.count = [...t.from]; }
  fit() { const c = this.c, k = Math.min(devicePixelRatio || 1, this.most / Math.max(1, c.clientWidth)), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.s = Math.min(w / W, h / H); this.ox = (w - W * this.s) / 2; this.oy = (h - H * this.s) / 2; }
  hear(e) {
    const s = this.sound, x = (e.x - (this.tl?.w.cam || 0)) / W, v = e.power, play = (n, l) => s?.play(n, l, x), shake = a => this.shake = Math.max(this.shake, a);
    switch (e.what) {
      case "grab": play("grab", 0.3); break; case "go": if (v > 500) play("go", Math.min(0.35, v / 4200)); break; case "wall": if (v > 300) play("wall", Math.min(0.55, v / 2400)); break; case "bump": play("bump", Math.min(1, 0.15 + v / 1100)); shake(Math.min(16, v / 60)); break;
      case "crown": play("crown", 0.75); shake(9); break; case "win": play("win", 0.8); shake(22); break; case "pass": play("pass", 0.8); shake(7); this.pulse = 0; break; case "boom": play("boom", 1); shake(30); break; case "out": play("out", 0.6); break;
      case "hiss": play("hiss", 0.7); shake(8); break; case "snap": play("snap", 0.45); break; case "cut": play("cut", 0.9); shake(8); break; case "paint": play("paint", 0.4); break; case "kick": play("kick", Math.min(1, 0.2 + v / 1200)); shake(Math.min(9, v / 120)); break; case "goal": play("goal", 1); shake(24);
    }
  }
  draw(d, ahead = 0) {
    this.t += d; this.fit(); const { g, tl, r, t, s } = this; if (!tl) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = this.back; g.fillRect(0, 0, this.c.width, this.c.height); return; }
    const w = tl.w, P = r.players, n = P.length, lobby = r.game === LOBBY, ended = w.winner >= 0, table = this.table, intro = !lobby && !table && w.hold / RATE > r.title, champ = this.tally(); tl.relax(d); this.shake *= exp(-9 * d);
    const sx = this.calm ? 0 : this.shake * Math.sin(t * 71), sy = this.calm ? 0 : this.shake * Math.cos(t * 83); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = champ >= 0 ? COLORS[P[champ].c] : this.back; g.fillRect(0, 0, this.c.width, this.c.height);
    g.setTransform(s, 0, 0, -s, this.ox + sx * s, this.oy + H * s - sy * s); g.save(); g.beginPath(); g.rect(-20, -20, W + 40, H + 40); g.clip(); g.lineJoin = g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 6; if (lobby && r.names && w.map) { g.translate(W / 2, 40); g.scale(1.45, 1.45); g.translate(-W / 2, -STAGE[2]); }      // on a phone only the middle, bigger
    this.numbers(d, w, champ, intro); if (intro) { g.fillStyle = TITLE[r.game]; const p = new Path2D(); word(p, NAMES[r.game], 60, 330, W - 120, 400, 0.175); g.fill(p); } else if (!table) this.field(d, w, ahead); else if (champ >= 0) this.champion();
    if (!lobby && !table && !intro && !ended && (r.game === CUT || r.game === TURF)) { g.fillStyle = INK; const l = (W - 68) * (w.hold > 0 ? 1 : w.left / (r.game === TURF ? 40 : 60)); g.fillRect((W - l) / 2, 879, l, 10); } g.restore();
    this.sound?.roll(r.game === CROWN && w.crown >= 0 && !ended ? Math.max(0, w.balls[w.crown].time - 14) / 6 * 0.55 : 0);
  }
  /** after a round the points are counted up one by one, then somebody may get the crown of the evening */
  tally() {
    const T = this.table; if (!T) return -1; const q = this.t - T.t0 - 0.7, k = Math.max(0, Math.floor(q / 0.16) + 1); this.count = T.from.map((a, i) => Math.min(T.to[i], a + k)); const now = this.count.join(); if (now !== T.last) { T.last = now; this.sound?.play("join", 0.7); }
    if (T.champion < 0 || q < 0 || this.count.some((c, i) => c < T.to[i]) || q < 0.16 * Math.max(...T.to.map((b, i) => b - T.from[i])) + 0.5) return -1; if (!T.crowned) { T.crowned = this.t; this.sound?.play("win", 1); this.sound?.play("crown", 0.9); this.shake = 24; } return T.champion;
  }
  champion() { const { g } = this, q = this.t - this.table.crowned; g.save(); g.translate(W / 2, 540 + 520 * exp(-7 * q) * Math.abs(Math.cos(q * 7.5))); g.rotate(0.1 * exp(-2.5 * q) * Math.sin(q * 14) - 0.06); g.scale(4.6, 4.6); g.lineWidth = 3; g.fillStyle = GOLD; g.fill(CROWN_SHAPE); g.stroke(CROWN_SHAPE); g.restore(); }
  numbers(d, w, champ, intro) {
    const { g, r, table } = this, n = r.players.length, ended = w.winner >= 0, single = r.game !== RACE && r.game !== GOAL; if (r.game === LOBBY && !table || !n) return; const gains = ended && !table ? w.balls.map((_, i) => w.gain(i)) : null, high = gains ? Math.max(...gains) : 0, target = table?.target || 1;
    const want = i => { const k = w.balls[i]; if (table) return champ >= 0 ? (champ === i ? 60 : 0) : 1 + this.count[i] * 4 / target; if (ended) return gains[i] === high ? 60 : 0; if (r.game === CROWN) return 1 + k.time * 0.42; if (r.game === BOMB || r.game === LAVA) return k.out >= 0 ? 0 : 1 + k.lives * 0.4; return 1 + k.points * 0.6; };
    const show = i => { const k = w.balls[i]; if (table) return this.count[i]; switch (r.game) { case CROWN: return Math.min(20, Math.floor(k.time)); case BOMB: case LAVA: return Math.max(0, k.lives); case RACE: return Math.floor(w.cam / 100); case GOAL: return k.team ? w.score1 : w.score0; default: return k.points; } };
    const f = Math.min(1, d * 9), alone = ended && !table || champ >= 0; for (let i = 0, left = Math.min(d, 0.05); i < n; i++) { const z = want(i); for (let a = left; a > 0; a -= 0.008) { const e = Math.min(a, 0.008); this.pull[i] += ((z - this.wide[i]) * 60 - this.pull[i] * 13) * e; this.wide[i] = Math.max(0, this.wide[i] + this.pull[i] * e); } }
    this.tight += ((alone ? 0 : 150) - this.tight) * f; this.mid += ((ended || table ? 1 : 0) - this.mid) * f; this.lift += ((table ? 1 : 0) - this.lift) * f; if (intro) return;
    if (!single && !ended && !table) { g.fillStyle = "#DDD4C4"; const p = new Path2D(); if (r.game === RACE) { word(p, "" + Math.floor(w.cam / 100), 90, 90, W - 180, 720); g.fill(p); return; } for (const t of [0, 1]) { g.fillStyle = t ? "#FFFFFF" : "#C9BFAE"; const q = new Path2D(); word(q, "" + (t ? w.score1 : w.score0), t ? 960 : 170, 90, 470, 720); g.fill(q); } return; }
    const edge = 34, gap = 22, wide = W - 2 * edge, low = Math.max(edge + 30 * this.mid + 88 * this.lift, r.game === LAVA && !table ? Math.min(560, w.lava + 34) : 0), top = edge + 78 * this.mid, sum = Math.max(0.001, this.wide.reduce((a, b) => a + b, 0)), m = this.wide.map(a => this.tight * Math.min(1, a)), free = wide - m.reduce((a, b) => a + b, 0) - gap * Math.max(0, n - 1); let x = edge;
    for (let i = 0; i < n; i++) { const b = m[i] + free * this.wide[i] / sum, z = "" + show(i), v = Math.min(74, b / (z.length * 2.45)), e = v * 0.3, one = (b - e * (z.length - 1)) / z.length; if (b > 24) { const p = new Path2D(); [...z].forEach((c, q) => letter(p, c, x + q * (one + e), low, one, H - top - low, v, v * 0.84)); g.fillStyle = champ >= 0 ? PAPER : COLORS[r.players[i].c]; g.fill(p); const a = r.players[i].a; if (r.names && a && this.lift > 0.5) { g.save(); g.translate(x + b / 2, low - 52); g.scale(1, -1); g.globalAlpha = this.lift * 2 - 1; g.fillStyle = champ >= 0 ? PAPER : INK; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `500 42px ${FONT}`; g.fillText(a, 0, 0, b + gap - 8); g.restore(); } } x += b + gap; }
  }
  field(d, w, ahead) {
    const { g, r, t, tl } = this, P = r.players, B = w.balls, ended = w.winner >= 0, go = w.hold > 0 || ended ? 0 : DT * Math.min(1.99, w.acc + ahead * (w.slow > 0 ? 0.3 : 1)), at = i => { const k = B[i], h = tl.shift[i]; return [k.x + k.vx * go + h.x, k.y + k.vy * go + h.y]; }, spots = B.map((_, i) => at(i)); g.save();
    if (r.game === GOAL) for (const q of [0, 1]) { const [a, b] = w.opening(q); g.fillStyle = q ? "#FFFFFF" : INK; g.fillRect(q ? W - 26 : -20, a, 46, b - a); g.strokeRect(q ? W - 26 : -20, a, 46, b - a); }
    if (r.game === LOBBY && w.map) { const [a, b, c] = STAGE; g.beginPath(); g.moveTo(a - 3, c - 3); g.lineTo(b + 3, c - 3); g.stroke(); }
    g.save(); g.translate(-w.cam - (r.game === RACE && go ? w.speed * go : 0), 0);
    // trails
    g.fillStyle = INK; g.globalAlpha = 0.16; B.forEach((k, i) => { const T = this.trail[i]; T.push([t, ...spots[i]]); while (T.length && t - T[0][0] > 0.21) T.shift(); if (T.length < 4 || k.out >= 0 && k.y < -300) return; g.beginPath(); const l = []; for (let j = 1; j < T.length; j++) { const dx = T[j][1] - T[j - 1][1], dy = T[j][2] - T[j - 1][2], m = Math.max(0.01, Math.hypot(dx, dy)), b = 24 * j / T.length, nx = -dy / m * b, ny = dx / m * b; j === 1 ? g.moveTo(T[j][1] + nx, T[j][2] + ny) : g.lineTo(T[j][1] + nx, T[j][2] + ny); l.push([T[j][1] - nx, T[j][2] - ny]); } for (const [x, y] of l.reverse()) g.lineTo(x, y); g.closePath(); g.fill(); }); g.globalAlpha = 1;
    // ropes
    B.forEach((k, i) => { if (k.hook < 0) return; const a = w.pegs[k.hook], [x, y] = spots[i], slack = Math.max(0, k.rope - Math.hypot(x - a.x, y - a.y)) * 0.7; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + x) / 2, (a.y + y) / 2 - slack, x, y); g.stroke(); });
    if (w.cut < 0.4) { const q = w.cut / 0.4, f = 500 * w.cut * w.cut; g.beginPath(); for (const [ux, uy, fall] of [[w.cutAX, w.cutAY, 0], [w.cutCX, w.cutCY, f]]) { g.moveTo(ux, uy - fall); g.lineTo(ux + (w.cutBX - ux) * (1 - q), uy + (w.cutBY - uy) * (1 - q) - f); } g.stroke(); }
    // pegs
    w.pegs.forEach((p, j) => { const held = B.some(k => k.hook === j); let e = held ? 1.35 : 1, x = p.x; if (r.game === TURF) e = held ? 2.2 : 1.75; else if (r.game === LAVA) { e *= 0.55 + 0.75 * Math.max(0, p.strength); if (p.strength < 0.55 && p.gone <= 0) x += 4 * Math.sin(t * 60); } g.save(); g.translate(x, p.y); g.scale(e, e); g.fillStyle = r.game === TURF ? P[p.owner] ? COLORS[P[p.owner].c] : PAPER : INK; g.fill(DOT); if (r.game === TURF) { g.lineWidth = 3.4; g.stroke(DOT); } g.restore(); });
    if (r.game === GOAL) { const e = w.pause > 0 && !ended ? 1 - 0.5 * w.pause / 0.7 : 1, f = w.pause > 0 ? 0 : go, x = w.ballX + w.ballVX * f; g.save(); g.translate(x, w.ballY + w.ballVY * f); g.rotate(-x / BIG); g.scale(e, e); g.fillStyle = "#FFFFFF"; g.fill(BIGBALL); g.stroke(BIGBALL); g.stroke(SEAMS); g.restore(); }
    if (w.boom < 0.42) { const q = w.boom / 0.42, e = Math.max(0.01, (r.game === BOMB ? 2.6 : 2.2) * (0.5 + 0.9 * (1 - (1 - q) ** 3)) * (q > 0.6 ? 1 - (q - 0.6) / 0.4 : 1)); g.save(); g.translate(w.boomX, w.boomY); g.rotate(0.5 * q); g.scale(e, e); g.lineWidth = 6 / Math.max(0.3, e); g.fillStyle = GOLD; g.fill(BURST); g.stroke(BURST); g.restore(); }
    // balls
    g.textAlign = "center"; g.textBaseline = "middle";
    B.forEach((k, i) => {
      if (k.out >= 0 && (k.y < -300 || k.x < w.cam - 90)) return; const [x, y] = spots[i], v = Math.hypot(k.vx, k.vy), e = ended ? 0 : Math.min(0.24, v / 6500), a = Math.atan2(k.vy, k.vx); g.save(); g.translate(x, y); if (r.game === LAVA && k.safe > 0 && !ended && Math.sin(t * 40) > 0) g.globalAlpha = 0.35;
      g.save(); g.rotate(a); g.scale(1 + e, 1 - e * 0.8); g.rotate(-a); g.fillStyle = COLORS[P[i].c]; g.fill(BALL_SHAPE); g.stroke(BALL_SHAPE); if (r.game === GOAL) { g.lineWidth = 9; g.strokeStyle = k.team ? "#FFFFFF" : INK; g.stroke(RING); } g.restore(); g.globalAlpha = 1;
      const l = P[i].l; if (l === MOUSE) { g.save(); g.lineWidth = 4; g.strokeStyle = "#FFFFFF"; g.stroke(MICE); g.restore(); } else if (l) { g.scale(1, -1); g.fillStyle = "#FFFFFF"; g.font = `500 ${l.length > 1 ? 18 : 32}px ${FONT}`; g.fillText(l, 0, l.length > 1 ? 0 : 2); g.scale(1, -1); }
      if (i === r.me) { g.translate(0, (w.crown === i ? 96 : w.carrier === i ? 118 : 44) + 4 * Math.sin(t * 6)); g.fillStyle = COLORS[P[i].c]; g.lineWidth = 5; g.stroke(YOU); g.fill(YOU); } g.restore();
    });
    if (r.game === CROWN) {      // the crown grows with the time of its owner
      const c = w.crown, goal = c >= 0 ? 0.85 + 1.05 * w.weight(c) : 1.15, [x, y] = c >= 0 ? [spots[c][0], spots[c][1] + R - 5] : [w.crownX, w.crownY]; this.size += (goal - this.size) * Math.min(1, d * 10); const f = Math.min(1, d * (c < 0 ? 14 : 34)); this.crown = this.crown ? [this.crown[0] + (x - this.crown[0]) * f, this.crown[1] + (y - this.crown[1]) * f] : [x, y];
      g.save(); g.translate(...this.crown); g.rotate(c >= 0 ? Math.max(-0.5, Math.min(0.5, -B[c].vx / 2600)) : 0.08 * Math.sin(t * 2.4)); g.scale(this.size, this.size); g.fillStyle = GOLD; g.fill(CROWN_SHAPE); g.stroke(CROWN_SHAPE); g.restore();
    }
    if (w.carrier >= 0 && !ended) {      // ticks faster and faster
      const k = B[w.carrier], [x, y] = spots[w.carrier], was = this.pulse; if (w.hold <= 0) this.pulse += d * (1.6 + 7.5 * (1 - Math.max(0, w.fuse) / w.fuseLen) ** 2); if (Math.floor(was) !== Math.floor(this.pulse)) this.sound?.play("tick", 0.55, x / W); const e = 1.15 + 0.35 * exp(-6 * (this.pulse % 1));
      g.save(); g.translate(x, y + 52); g.rotate(Math.max(-0.5, Math.min(0.5, -k.vx / 2600))); g.scale(e, e); g.stroke(FUSE); g.fillStyle = INK; g.save(); g.translate(0, 3); g.rotate(-0.3); g.fillRect(-2, 16, 18, 12); g.restore(); g.fill(BODY); g.translate(32, 46); g.rotate(t * 9); g.fillStyle = GOLD; g.lineWidth = 4; g.fill(SPARK); g.stroke(SPARK); g.restore();
    }
    g.restore();
    if (r.game === LAVA) { const y = w.lava; g.beginPath(); g.moveTo(-30, -40); for (let i = 0; i <= 55; i++) { const x = i * 30 - 25; g.lineTo(x, y + 9 * Math.sin(x / 74 + t * 2.1) + 6 * Math.sin(x / 41 - t * 3.3) - 6); } g.lineTo(1635, -40); g.closePath(); g.fillStyle = "#FF6A1A"; g.fill(); g.stroke(); }
    if (r.game === RACE) { g.fillStyle = INK; g.fill(SAW); } g.restore();
  }
}
