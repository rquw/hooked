// The rules of all nine games. The field is 1600 x 900, y points up, 240 ticks a second.
// Same seed and same presses give the same round, so everything can be saved, rewound and played again.
// VERSION goes up whenever a phone with the old rules could no longer follow a round.
export const VERSION = 2, W = 1600, H = 900, R = 30, BIG = 62, COIN = 25, RATE = 240, DT = 1 / RATE, CROWN_TIME = 20, MAX = 8;
export const LOBBY = -1, CROWN = 0, BOMB = 1, LAVA = 2, CUT = 3, GOAL = 4, COINS = 5, TAIL = 6, SMASH = 7, HOLE = 8;
export const NAMES = ["CROWN", "BOMB", "LAVA", "CUT", "GOAL", "COINS", "TAIL", "SMASH", "HOLE"];
/** how many points win: cuts, goals, coins, falls */
export const need = (game, n) => game === GOAL ? 3 : game === COINS ? 10 : [3, 3, 3, 4, 5, 6][Math.min(5, n)];
export const rule = (game, n) => ["Hold the crown for 20 seconds.", "Touch someone to pass it on. Red means soon.", "Don't fall in. Red pegs are about to break.", `Fly through their ropes. ${need(CUT, n)} cuts win.`, "Any goal counts for whoever touched the ball last.", "Ten coins win. Ram someone and they drop theirs.", "Stay off everybody else's tail.", `Ram the others off the edge. ${need(SMASH, n)} wins it.`, "The hole pulls you in. Keep getting away."][game];

const BALL = { x: 0, y: 0, vx: 0, vy: 0, hook: -1, rope: 0, holding: 0, time: 0, lock: 0, blocked: 0, safe: 0, lives: 1, out: -1, points: 0, held: 0, stun: 0, by: -1, len: 0, back: 0, down: 0, seq: 0 };
const PEG = { x: 0, y: 0, mx: 0, my: 0, ax: 0, ay: 0, period: 1, owner: -1, strength: 1, gone: 0, fall: 0 };
const REST = { now: 0, seed: 1, hold: 0, acc: 0, slow: 0, time: 0, crown: -1, crownX: 800, crownY: 558, winner: -1, carrier: -1, victim: -1, fuse: 0, fuseLen: 1, wait: 0, boom: 9, boomX: 0, boomY: 0, lava: -999, hole: 0, left: 0, cut: 9, cutAX: 0, cutAY: 0, cutBX: 0, cutBY: 0, cutCX: 0, cutCY: 0, ballX: 800, ballY: 640, ballVX: 0, ballVY: 0, touch: -1, pause: 0, passes: 0, heart: 0, heartX: 0, heartY: 0 };
const BK = Object.keys(BALL), PK = Object.keys(PEG), RK = Object.keys(REST), SEED = RK.indexOf("seed"), TAU = Math.PI * 2, sqrt = Math.sqrt;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

// x, y, swing x, swing y, seconds
const MAPS = [
  [[260, 640], [620, 760], [800, 520], [980, 760], [1340, 640]], [[300, 700], [800, 700], [1300, 700], [550, 440], [1050, 440]],
  [[800, 600, 520, 0, 7], [800, 780, -520, 0, 9], [200, 520], [1400, 520]], [[800, 640], [420, 640, 0, 170, 5], [1180, 640, 0, -170, 5], [130, 780], [1470, 780]],
  [[240, 780], [520, 660], [800, 560], [1080, 660], [1360, 780], [800, 800]], [[500, 600, 150, 150, 6], [1100, 600, -150, 150, 6], [800, 790], [120, 640], [1480, 640]]];
const LOBBY_PEGS = [[190, 640], [400, 400], [1200, 400], [1410, 640], [800, 800]], STAGE_PEGS = [[800, 730], [600, 660], [1000, 660], [700, 490], [900, 490]];
/** on the host's screen the lobby is a tub between the two ways in, the start button is its floor */
export const STAGE = [454, 1146, 322];
const LAVA_PEGS = [[200, 620], [470, 760], [800, 560], [1130, 760], [1400, 620], [330, 420], [1270, 420], [800, 800], [620, 380], [980, 380]];
const GOAL_PEGS = [[260, 700], [560, 560], [800, 800], [1040, 560], [1340, 700]];
const SMASH_PEGS = [[800, 700], [470, 760], [1130, 760], [210, 610], [1390, 610]];
/** the top of the platform in SMASH, the middle of the hole, coins there can be, points of a tail and how many of them a second */
export const FLOOR = 190, MID = [800, 450], SLOTS = 16, TP = 44, TAIL_RATE = 20;
const peg = ([x, y, ax = 0, ay = 0, period = 1]) => ({ ...PEG, x, y, mx: x, my: y, ax, ay, period });

export class World {
  constructor(game, count, map, seed) {
    Object.assign(this, REST, { game, map, seed: seed | 0, events: [], quiet: false, room: game === LOBBY && map ? [STAGE[0] + R, STAGE[1] - R, STAGE[2] + R] : [R, W - R, R] }); this.balls = Array.from({ length: count }, () => ({ ...BALL }));
    const places = this.shuffle(this.balls.map((_, i) => W * (i + 0.5) / count)); this.balls.forEach((b, i) => { b.x = places[i]; b.y = 90; b.vy = 820; });
    const list = game === LOBBY ? map ? STAGE_PEGS : LOBBY_PEGS : game === LAVA ? LAVA_PEGS : game === GOAL ? GOAL_PEGS : game === SMASH ? SMASH_PEGS : MAPS[map % MAPS.length]; this.pegs = game === HOLE ? Array.from({ length: 9 }, () => peg([0, 0])) : list.map(peg);
    this.mem = new Float64Array(game === COINS ? SLOTS * 6 : game === TAIL ? count * TP * 2 : 0); this.setup(count);
  }
  rnd() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  between(a, b) { return a + (b - a) * this.rnd(); }
  shuffle(l) { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  say(what, power, x, who = -1) { if (!this.quiet) this.events.push({ what, power, x, who }); }

  // ---- saving and loading
  get size() { return RK.length + this.balls.length * BK.length + this.pegs.length * PK.length + this.mem.length; }
  save(o = new Float64Array(this.size)) { let i = 0; for (const f of RK) o[i++] = this[f]; for (const b of this.balls) for (const f of BK) o[i++] = b[f]; for (const p of this.pegs) for (const f of PK) o[i++] = p[f]; o.set(this.mem, i); return o; }
  load(o) { let i = 0; for (const f of RK) this[f] = o[i++]; for (const b of this.balls) for (const f of BK) b[f] = o[i++]; for (const p of this.pegs) for (const f of PK) p[f] = o[i++]; this.mem.set(o.subarray(i, i + this.mem.length)); return this; }
  /** for the wire: half the size, the seed travels in two halves because it needs every bit */
  pack() { const o = this.save(), f = new Float32Array(o.length + 1); f.set(o); f[SEED] = this.seed >>> 16; f[o.length] = this.seed & 65535; return f; }
  unpack(f) { const o = Float64Array.from(f.subarray(0, f.length - 1)); o[SEED] = (f[SEED] << 16 | f[f.length - 1]) | 0; return this.load(o); }
  copy(w) { for (const f of RK) this[f] = w[f]; this.game = w.game; this.room = w.room; this.mem = w.mem; w.balls.forEach((b, i) => Object.assign(this.balls[i] ||= {}, b)); this.balls.length = w.balls.length; w.pegs.forEach((p, i) => Object.assign(this.pegs[i] ||= {}, p)); this.pegs.length = w.pegs.length; return this; }

  // ---- how each game begins
  setup(n) {
    switch (this.game) {
      case LOBBY: this.crownX = this.crownY = -999; if (this.map) this.balls.forEach((b, i) => { b.x = 500 + 600 * (i + 0.5) / n; b.y = this.room[2]; }); break;
      case BOMB: for (const b of this.balls) b.lives = [0, 1, 3, 2, 1, 1][Math.min(5, n)]; this.newBomb(-1); break;
      case LAVA: for (const b of this.balls) b.lives = 3; this.lava = -40; break;
      case CUT: this.left = 60; break;
      case GOAL: this.kickoff(); break;
      case COINS: this.left = 60; for (let q = 0; q < n + 2; q++) this.mint(); break;
      case TAIL: for (const b of this.balls) b.lives = 3; break;
      case SMASH: this.left = 60; { const [a, b] = this.edge; this.balls.forEach((k, i) => { k.x = a + 60 + (b - a - 120) * (i + 0.5) / n; k.y = FLOOR + R; }); } break;
      case HOLE: for (const b of this.balls) b.lives = 3; this.hole = 60; this.pegs.forEach((p, q) => { p.mx = q * 2.4; p.my = 400 - 26 * q; this.orbit(p); });
    }
  }
  get alive() { const l = []; this.balls.forEach((b, i) => b.out < 0 && l.push(i)); return l; }
  get grip() { return 1.5 * Math.max(0.8, 2.6 - this.time * 0.035); }                                   // LAVA and TAIL: how long a peg holds
  get edge() { const h = Math.max(230, 560 - this.time * 5.5); return [W / 2 - h, W / 2 + h]; }         // SMASH: the platform gets shorter
  get reach() { return Math.min(TP, Math.floor((0.6 + this.time * 0.045) * (this.balls.length > 4 ? 0.7 : 1) * TAIL_RATE)); }      // TAIL: it gets longer
  /** GOAL: from where to where the goals are open, wider when nobody gets one in */
  get opening() { const h = Math.min(720, 360 + Math.max(0, this.time - 30) * 6) / 2; return [Math.max(8, 400 - h), Math.min(H - 8, 400 + h)]; }
  weight(i) { return Math.min(1, this.balls[i].time / CROWN_TIME); }                                    // the crown gets heavier the closer you are

  // ---- one tick of real time, slow motion included
  tick() {
    this.now++; this.boom += DT; this.cut += DT; if (this.slow > 0) this.slow--; if (this.hold > 0) { this.hold--; return; }
    this.acc += this.slow > 0 ? 0.3 : this.winner >= 0 ? 0.35 : 1; if (this.acc >= 1) { this.acc -= 1; this.step(); }
  }
  /** away from where everything falls */
  up(k) { if (this.game !== HOLE) return [0, 1]; const x = k.x - MID[0], y = k.y - MID[1], l = Math.max(1, sqrt(x * x + y * y)); return [x / l, y / l]; }
  /** The peg a ball would grab right now: the closest one, seen from where the ball is a blink later. One that is below counts as a little further away. */
  nearest(i) {
    const k = this.balls[i], P = this.pegs, [ux, uy] = this.up(k), x = k.x + k.vx * 0.07, y = k.y + k.vy * 0.07; let best = 0, low = 1e18;
    for (let j = 0; j < P.length; j++) { const n = P[j]; if (n.gone > 0) continue; const dx = n.x - x, dy = n.y - y, g = sqrt(dx * dx + dy * dy) * (dx * ux + dy * uy < -20 ? 1.2 : 1); if (g < low) { low = g; best = j; } }
    return best;
  }
  step() {
    const B = this.balls, P = this.pegs, game = this.game;
    if (this.winner >= 0) return; this.time += DT;
    for (const q of P) if (q.ax || q.ay) { const w = this.time / q.period * TAU; q.x = q.mx + q.ax * Math.sin(w); q.y = q.my + q.ay * (q.ax === 0 ? Math.sin(w) : Math.cos(w)); }
    const [wall, end, low] = this.room, left = game === SMASH ? -1e9 : wall, right = game === SMASH ? 1e9 : end, [from, to] = this.edge; if (game === HOLE) this.suck();
    for (let i = 0; i < B.length; i++) {
      const k = B[i], ghost = k.out >= 0; if (!k.down) k.blocked = 0; k.safe = Math.max(0, k.safe - DT); k.stun = Math.max(0, k.stun - DT); const want = k.down && !k.blocked && k.stun === 0, was = k.y;
      if (want && !k.holding) { const n = this.nearest(i), q = P[n]; if (q.gone <= 0) { const dx = k.x - q.x, dy = k.y - q.y; k.hook = n; k.rope = Math.max(70, sqrt(dx * dx + dy * dy)); this.say("grab", 1, k.x, i); k.held = 0; if (game === CUT && k.lock === 0) { k.safe = Math.max(k.safe, 0.12); k.lock = 1; } } }
      else if (!want && k.hook >= 0) { const f = 1 + 0.06 * Math.min(1, k.held / 0.35); k.hook = -1; k.vx *= f; k.vy *= f; this.say("go", sqrt(k.vx * k.vx + k.vy * k.vy), k.x, i); }
      k.holding = want && k.hook >= 0 ? 1 : 0; k.held += DT; if (game === HOLE) { const [ux, uy] = this.up(k); k.vx -= ux * 1250 * DT; k.vy -= uy * 1250 * DT; } else k.vy -= 1500 * DT;
      if (k.hook >= 0) {      // the rope pulls in a little and pushes along, the crown makes you slower
        k.rope = Math.max(game === CUT ? 190 : 105, k.rope - (game === CUT ? 50 : 95) * DT); const q = P[k.hook], dx = k.x - q.x, dy = k.y - q.y, l = Math.max(1, sqrt(dx * dx + dy * dy)), ex = dx / l, ey = dy / l, s = k.vx * -ey + k.vy * ex, push = (s >= 0 ? 1 : -1) * (this.crown === i ? 480 - 330 * this.weight(i) : this.carrier === i ? 760 : 560) * DT;
        k.vx -= ey * push; k.vy += ex * push; if (l > k.rope) { const a = k.vx * ex + k.vy * ey; if (a > 0) { k.vx -= ex * a; k.vy -= ey * a; } const m = l + (k.rope - l) * 0.35; k.x = q.x + ex * m; k.y = q.y + ey * m; }
      }
      const l = sqrt(k.vx * k.vx + k.vy * k.vy), m = k.stun > 0 ? 2100 : this.crown === i ? 1240 - 420 * this.weight(i) : this.carrier === i ? 1500 : 1300; let f = l > m ? 1 - (1 - m / l) * 0.08 : 1; f *= 1 - 0.05 * DT; k.vx *= f; k.vy *= f; k.x += k.vx * DT; k.y += k.vy * DT;
      if (k.x < left) { if (k.vx < -60) this.say("wall", -k.vx, k.x, i); k.x = left; k.vx = Math.abs(k.vx) * 0.86; } else if (k.x > right) { if (k.vx > 60) this.say("wall", k.vx, k.x, i); k.x = right; k.vx = -Math.abs(k.vx) * 0.86; }
      if (game === LAVA && k.y < this.lava + 8) {      // burnt: one life gone, and up you go
        k.y = this.lava + 8; k.vy = 1080; if (k.safe === 0 && !ghost) { k.safe = 1.3; k.lives--; this.say("hiss", 1, k.x, i); if (k.lives <= 0) { this.lose(i); continue; } } if (k.hook >= 0) this.drop(i);
      }
      if (game === HOLE) {      // swallowed: one life gone, and it spits you out
        const [ux, uy] = this.up(k), edge = this.hole + 12, d = (k.x - MID[0]) * ux + (k.y - MID[1]) * uy;
        if (d < edge) { k.x = MID[0] + ux * edge; k.y = MID[1] + uy * edge; k.vx = ux * 1100; k.vy = uy * 1100; if (k.safe === 0 && !ghost) { k.safe = 1.3; k.lives--; this.say("suck", 1, k.x, i); if (k.lives <= 0) { this.lose(i); continue; } } if (k.hook >= 0) this.drop(i); }
        if (k.y < low) { if (k.vy < -90) this.say("wall", -k.vy, k.x, i); k.y = low; k.vy = Math.abs(k.vy) * 0.86; }
      } else if (game === SMASH) {      // the platform holds from above only, everything around it is air
        if (k.y < FLOOR + R && was >= FLOOR + R - 1 && k.x > from - 12 && k.x < to + 12) { if (k.vy < -90) this.say("wall", -k.vy, k.x, i); k.y = FLOOR + R; k.vy = Math.max(520, Math.abs(k.vy) * 0.8); }
        if (k.y < -80 || k.x < -130 || k.x > W + 130) { this.fell(i); continue; }
      }
      if (game !== HOLE && game !== SMASH && k.y < low) { if (k.vy < -90) this.say("wall", -k.vy, k.x, i); k.y = low; k.vy = Math.max(520, Math.abs(k.vy) * 0.8); } else if (k.y > H - R && was <= H - R + 1) { if (k.vy > 60) this.say("wall", k.vy, k.x, i); k.y = H - R; k.vy = -Math.abs(k.vy) * 0.7; }
      k.lock = Math.max(0, k.lock - DT);
    }
    this.collide(left, right);
    if (game === CROWN) {
      if (this.crown >= 0) { const k = B[this.crown]; k.time += DT; this.crownX = k.x; this.crownY = k.y; if (k.time >= CROWN_TIME) this.win(this.crown); }
      else { this.crownX = W / 2; this.crownY = H * 0.4 + 14 * Math.sin(this.time * 3); let who = -1, near = R + 28; B.forEach((k, i) => { const l = sqrt((k.x - this.crownX) ** 2 + (k.y - this.crownY) ** 2); if (l < near) { near = l; who = i; } }); if (who >= 0) this.take(who, 0, 0); }
    } else if (game !== LOBBY) this.rules();
  }
  collide(left, right) {
    const B = this.balls, rams = this.game === SMASH || this.game === COINS;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, l = sqrt(dx * dx + dy * dy); if (l >= 2 * R) continue;
      const ex = l > 0.01 ? dx / l : 1, ey = l > 0.01 ? dy / l : 0, u = (2 * R - l) / 2, va = a.vx * ex + a.vy * ey, vb = -(b.vx * ex + b.vy * ey); a.x -= ex * u; a.y -= ey * u; b.x += ex * u; b.y += ey * u;
      const s = (a.vx - b.vx) * ex + (a.vy - b.vy) * ey; if (s > 0) { a.vx -= ex * s * 0.95; a.vy -= ey * s * 0.95; b.vx += ex * s * 0.95; b.vy += ey * s * 0.95; if (s > 80) this.say("bump", s, a.x, i); }
      if (rams && s > 80 && a.safe === 0 && b.safe === 0) { if (va > 240 && va > vb * 0.7) this.ram(i, j, ex, ey, va); if (vb > 240 && vb > va * 0.7) this.ram(j, i, -ex, -ey, vb); }
      if (this.game !== SMASH) for (const q of [a, b]) { q.x = clamp(q.x, left, right); q.y = clamp(q.y, this.room[2], H - R); }
      const t = this.carrier, n = t === i ? j : i; if ((t === i || t === j) && B[t].lock === 0 && B[n].out < 0 && B[n].safe === 0) { this.carrier = n; B[n].lock = 0.5; B[t].safe = 1.4; this.fuse = Math.max(this.fuse, Math.max(1.4, 3.4 - 0.25 * this.passes++)); this.say("pass", 1, B[n].x, n); }      // no giving it straight back, and always a moment to get rid of it
      const c = this.crown; if ((c === i || c === j) && B[c].lock === 0) { const f = c === i ? -1 : 1; this.take(c === i ? j : i, ex * f, ey * f); }
    }
  }
  /** the crown changes heads, the loser gets a shove */
  take(i, ex, ey) { if (this.crown >= 0) { const a = this.balls[this.crown]; a.vx += ex * 260; a.vy += ey * 260; } this.crown = i; this.balls[i].lock = 0.8; this.slow = 12; this.say("crown", 1, this.balls[i].x, i); }

  /** i runs into j with speed v. In SMASH that sends j flying, in COINS it costs a few of them */
  ram(i, j, ex, ey, v) {
    const k = this.balls[j];
    if (this.game === COINS) { if (k.lock > 0 || !k.points) return; k.lock = 0.9; this.spill(j, Math.min(3, Math.ceil(k.points / 3)), ex); this.say("hit", v, k.x, j); return; }
    const f = v * (0.35 + this.time * 0.008) + 330; k.vx += ex * f; k.vy += ey * f + 160; k.stun = Math.min(0.9, 0.26 + v / 4500 + this.time * 0.005); k.by = i; k.lock = 3.5; this.drop(j); this.slow = 10; this.say("hit", v, k.x, j);
  }

  // ---- the others
  rules() {
    const B = this.balls, P = this.pegs; if (this.game === BOMB || this.game === LAVA || this.game === TAIL || this.game === HOLE) this.spirits();
    switch (this.game) {
      case BOMB: {
        if (this.wait > 0) { this.wait -= DT; if (this.wait <= 0) this.newBomb(this.victim); }
        const t = this.carrier; if (t < 0) break; this.fuse -= DT; if (this.fuse > 0) break; const k = B[t];
        this.boom = 0; this.boomX = k.x; this.boomY = k.y; this.slow = 29; this.say("boom", 1, k.x, t); this.carrier = -1; this.victim = t; this.wait = 1;
        for (let i = 0; i < B.length; i++) if (i !== t) { const b = B[i], dx = b.x - k.x, dy = b.y - k.y, l = Math.max(60, sqrt(dx * dx + dy * dy)); if (l < 520) { const f = (520 - l) * 2.2 / l; b.vx += dx * f; b.vy += dy * f; this.drop(i); } }
        k.vx = 0; k.vy = 900; k.safe = 1.2; this.drop(t); k.lives--; if (k.lives <= 0) this.lose(t); break;
      }
      case LAVA: this.lava = Math.min(590, -40 + this.time * 11 + Math.max(0, this.time - 25) * 4); this.wear(); break;
      case CUT: {
        this.left = Math.max(0, 60 - this.time); if (this.left === 0 && this.lead()) return; const all = need(CUT, B.length), wide = R + 8 + Math.max(0, this.time - 60);
        for (let i = 0; i < B.length; i++) { const k = B[i]; if (k.hook < 0 || k.safe !== 0) continue; const a = P[k.hook], dx = k.x - a.x, dy = k.y - a.y, l = sqrt(dx * dx + dy * dy); if (l <= 105) continue; const ex = dx / l, ey = dy / l;
          for (let j = 0; j < B.length; j++) { if (j === i) continue; const qx = B[j].x - a.x, qy = B[j].y - a.y, u = qx * ex + qy * ey; if (u <= 35 || u >= l - 62 || Math.abs(qx * ey - qy * ex) >= wide) continue;
            B[j].points++; this.drop(i); k.safe = 1.3; Object.assign(this, { cut: 0, cutAX: a.x, cutAY: a.y, cutBX: a.x + ex * u, cutBY: a.y + ey * u, cutCX: k.x, cutCY: k.y, slow: 24 }); this.say("cut", 1, B[j].x, j); this.say("lost", 1, k.x, i); if (B[j].points >= all) this.win(j); break; } } break;
      }
      case GOAL: this.rollBall(); break;
      case SMASH: this.left = Math.max(0, 60 - this.time); if (this.left === 0) this.lead(); break;
      case COINS: this.left = Math.max(0, 60 - this.time); if (this.left === 0 && this.lead()) return; this.coins(); break;
      case TAIL: this.wear(); this.tails();
    }
  }
  lead() { let m = -1, who = -1, tie = false; this.balls.forEach((b, i) => { if (b.points > m) { m = b.points; who = i; tie = false; } else if (b.points === m) tie = true; }); if (tie) return false; this.win(who); return true; }
  win(i) { if (this.winner < 0) { this.winner = i; this.say("win", 1, W / 2, i); } }
  /** the rope is gone, and the button has to come up before it grabs again */
  drop(i) { const k = this.balls[i]; if (k.hook >= 0) { k.hook = -1; k.holding = 0; k.blocked = 1; } }
  lose(i) { const k = this.balls[i]; k.out = this.time; this.drop(i); k.len = 0; if (!k.back && this.heart <= 0) this.heart = -2; this.say("out", 1, k.x, i); const l = this.alive; if (l.length === 1) this.win(l[0]); else if (!l.length) this.win(i); }
  newBomb(not) { let l = this.alive; if (l.length > 1) l = l.filter(i => i !== not); if (!l.length) return; const most = Math.max(...l.map(i => this.balls[i].lives)); l = l.filter(i => this.balls[i].lives === most); const t = l[Math.floor(this.rnd() * l.length)]; this.carrier = t; this.passes = 0; this.balls[t].safe = 0; this.balls[t].lock = 0.6; this.fuse = this.fuseLen = this.between(9, 17) * Math.min(1, 4.5 / this.alive.length) - Math.min(5, this.time / 10); this.say("pass", 1, this.balls[t].x, t); }
  snap(j) { const p = this.pegs[j]; p.gone = 1.3; p.fall = 0; this.say("snap", 1, p.x, j); this.balls.forEach((b, i) => b.hook === j && this.drop(i)); }
  newPeg(j) { let best = null, far = -1; const low = Math.min(780, Math.max(420, this.lava + 200)); for (let t = 0; t < 14; t++) { const x = this.between(110, 1490), y = this.between(low, 835); let d = 999; this.pegs.forEach((q, i) => { if (i !== j && q.gone <= 0) d = Math.min(d, sqrt((q.x - x) ** 2 + (q.y - y) ** 2)); }); if (d > far) { far = d; best = [x, y]; } } Object.assign(this.pegs[j], peg(best)); }
  /** Nobody just watches: whoever is out flies on as a ghost, and a heart brings one of them back, everybody once a round */
  get late() { return this.game === BOMB && this.time > 78 - 6 * this.balls.length; }      // no more hearts, somebody has to win
  spirits() {
    const B = this.balls, G = B.filter(b => b.out >= 0 && !b.back); if (!G.length || this.alive.length < 2 || this.late && this.heart <= 0) { this.heart = 0; return; }
    if (this.heart <= 0) { this.heart += DT; if (this.heart < 0) return; let far = -1; for (let t = 0; t < 14; t++) { const x = this.between(150, W - 150), y = this.between(Math.min(760, Math.max(260, this.lava + 190)), 810), d = Math.min(this.game === HOLE ? 2 * (sqrt((x - MID[0]) ** 2 + (y - MID[1]) ** 2) - this.hole - 90) : 900, ...G.map(b => sqrt((b.x - x) ** 2 + (b.y - y) ** 2))); if (d > far) { far = d; this.heartX = x; this.heartY = y; } } this.heart = 9; this.say("heart", 1, this.heartX); return; }
    this.heart -= DT; if (this.heart <= 0 || this.heartY < this.lava + 40) { this.heart = -2; return; }
    for (const b of G) if ((b.x - this.heartX) ** 2 + (b.y - this.heartY) ** 2 < (R + 34) ** 2) { b.out = -1; b.back = 1; b.lives = 1; b.safe = 2; b.len = 0; this.heart = -5; this.say("back", 1, b.x, B.indexOf(b)); break; }
  }
  /** pegs that give way, those that are gone come back somewhere else */
  wear() {
    const P = this.pegs; for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.gone > 0) { p.gone -= DT; p.fall += 1500 * DT; p.y -= p.fall * DT; if (p.gone <= 0) this.newPeg(j); continue; } if (p.y < this.lava + 70) this.snap(j); }
    for (const i of this.alive) { const h = this.balls[i].hook; if (h >= 0) { P[h].strength -= DT / this.grip; if (P[h].strength <= 0) this.snap(h); } }
  }

  // ---- HOLE: the pegs circle around it and fall in, one after the other
  orbit(p) { p.x = MID[0] + Math.cos(p.mx) * p.my * 1.62; p.y = MID[1] + Math.sin(p.mx) * p.my; }
  suck() {
    this.hole = Math.min(250, 60 + this.time * 3.2); const P = this.pegs;
    P.forEach((p, j) => {
      if (p.gone > 0) { p.gone -= DT; if (p.gone > 0) return; let far = -1, best = 0; for (let t = 0; t < 8; t++) { const a = this.between(0, TAU); let d = 9; P.forEach((q, i) => { if (i !== j && q.gone <= 0 && q.my > 250) d = Math.min(d, 1 - Math.cos(q.mx - a)); }); if (d > far) { far = d; best = a; } } p.mx = best; p.my = 400; p.gone = 0; p.strength = 1; this.orbit(p); return; }
      p.mx += 0.24 * DT; p.my -= (36 + this.time * 0.9) * DT; this.orbit(p); const d = sqrt((p.x - MID[0]) ** 2 + (p.y - MID[1]) ** 2) - this.hole; p.strength = clamp(d / 230, 0, 1);
      if (d < 4) { p.gone = 0.7; this.say("snap", 1, p.x, j); this.balls.forEach((b, i) => b.hook === j && this.drop(i)); }
    });
  }

  // ---- SMASH: whoever pushed you last gets the point, and you come back from above
  fell(i) {
    const k = this.balls[i], who = k.lock > 0 ? k.by : -1; this.boom = 0; this.boomX = clamp(k.x, 0, W); this.boomY = clamp(k.y, 0, H); this.say("fall", who < 0 ? 0 : 1, this.boomX, i);
    Object.assign(k, { x: W / 2 + this.between(-190, 190), y: H + 640, vx: 0, vy: 0, stun: 0.9, safe: 2.2, by: -1, lock: 0 }); this.drop(i);
    if (who >= 0) { this.slow = 22; if (++this.balls[who].points >= need(SMASH, this.balls.length)) this.win(who); }
  }

  // ---- COINS: six numbers each. What it is (0 nothing, 1 hanging there, 2 dropped), x, y, speed, age
  mint() {
    const M = this.mem; let c = 0; while (c < SLOTS && M[c * 6]) c++; if (c === SLOTS) return; let best = null, far = -1;
    for (let t = 0; t < 12; t++) { const x = this.between(90, W - 90), y = this.between(150, 800); let d = 400; for (const b of this.balls) d = Math.min(d, sqrt((b.x - x) ** 2 + (b.y - y) ** 2)); for (const p of this.pegs) d = Math.min(d, 2 * sqrt((p.x - x) ** 2 + (p.y - y) ** 2)); for (let q = 0; q < SLOTS; q++) if (M[q * 6]) d = Math.min(d, sqrt((M[q * 6 + 1] - x) ** 2 + (M[q * 6 + 2] - y) ** 2)); if (d > far) { far = d; best = [x, y]; } }
    M.set([1, ...best, 0, 0, 0], c * 6);
  }
  spill(j, n, ex) { const k = this.balls[j], M = this.mem; for (let c = 0; c < SLOTS && n > 0; c++) if (!M[c * 6]) { n--; k.points--; M.set([2, k.x, k.y, ex * 200 + this.between(-430, 430), this.between(480, 900), 0], c * 6); } }
  coins() {
    const M = this.mem, B = this.balls, all = need(COINS, B.length); let hang = 0;
    for (let o = 0; o < SLOTS * 6; o += 6) {
      if (!M[o]) continue; M[o + 5] += DT; if (M[o] === 1) hang++;
      else { M[o + 4] -= 1500 * DT; M[o + 1] += M[o + 3] * DT; M[o + 2] += M[o + 4] * DT; if (M[o + 1] < COIN || M[o + 1] > W - COIN) { M[o + 1] = clamp(M[o + 1], COIN, W - COIN); M[o + 3] *= -0.7; } if (M[o + 2] < COIN) { M[o + 2] = COIN; M[o + 4] = Math.abs(M[o + 4]) * 0.62; M[o + 3] *= 0.8; } if (M[o + 5] > 6) { M[o] = 0; continue; } if (M[o + 5] < 0.3) continue; }
      for (let i = 0; i < B.length; i++) { const k = B[i]; if (k.lock > 0 && M[o] === 2 || (k.x - M[o + 1]) ** 2 + (k.y - M[o + 2]) ** 2 > (R + COIN + 6) ** 2) continue; M[o] = 0; k.points++; this.say("coin", 1, k.x, i); if (k.points >= all) this.win(i); break; }
    }
    if (hang < B.length + 2) { this.wait -= DT; if (this.wait <= 0) { this.wait = 0.7; this.mint(); } }
  }

  // ---- TAIL: the last places of every ball, the newest first
  tails() {
    const M = this.mem, B = this.balls; this.wait -= DT;
    if (this.wait <= 0) { this.wait += 1 / TAIL_RATE; const max = this.reach; B.forEach((k, i) => { if (k.out >= 0) return; const o = i * TP * 2; M.copyWithin(o + 2, o, o + TP * 2 - 2); M[o] = k.x; M[o + 1] = k.y; k.len = Math.min(max, k.len + 1); }); }
    for (let i = 0; i < B.length; i++) {
      const k = B[i]; if (k.out >= 0 || k.safe > 0) continue; let hit = -1;
      for (let j = 0; j < B.length && hit < 0; j++) { if (j === i || B[j].out >= 0) continue; for (let q = 1, o = (j * TP + 1) * 2; q < B[j].len - 1; q++, o += 2) {
        const ax = M[o], ay = M[o + 1]; if (Math.abs(ax - k.x) > 130 || Math.abs(ay - k.y) > 130) continue; const bx = M[o + 2] - ax, by = M[o + 3] - ay, t = clamp(((k.x - ax) * bx + (k.y - ay) * by) / Math.max(1, bx * bx + by * by), 0, 1); if ((ax + bx * t - k.x) ** 2 + (ay + by * t - k.y) ** 2 < 28 * 28) { hit = j; break; } } }
      if (hit < 0) continue; k.safe = 1.6; k.len = 0; k.lives--; k.vx *= 0.4; k.vy = 620; this.drop(i); this.slow = 14; this.say("sting", 1, k.x, i); if (k.lives <= 0) { this.lose(i); if (this.winner >= 0) return; }
    }
  }

  // ---- GOAL: one ball, two goals, nobody has a side
  kickoff() { this.touch = -1; this.ballX = W / 2; this.ballY = 640; this.ballVX = this.between(-60, 60); this.ballVY = 260; this.pause = 0.7; }
  rollBall() {
    if (this.pause > 0) { this.pause -= DT; return; } this.ballVY -= 820 * DT; let f = 1 - 0.1 * DT; const l = sqrt(this.ballVX ** 2 + this.ballVY ** 2) * f; if (l > 1350) f *= 1350 / l; this.ballVX *= f; this.ballVY *= f; this.ballX += this.ballVX * DT; this.ballY += this.ballVY * DT;
    this.balls.forEach((k, i) => { const dx = this.ballX - k.x, dy = this.ballY - k.y, l = sqrt(dx * dx + dy * dy); if (l >= BIG + R) return; this.touch = i; const ex = l > 0.01 ? dx / l : 0, ey = l > 0.01 ? dy / l : 1, u = BIG + R - l; this.ballX += ex * u * 0.8; this.ballY += ey * u * 0.8; k.x -= ex * u * 0.2; k.y -= ey * u * 0.2;
      const s = (k.vx - this.ballVX) * ex + (k.vy - this.ballVY) * ey; if (s > 0) { this.ballVX += ex * s * 1.25; this.ballVY += ey * s * 1.25; k.vx -= ex * s * 0.55; k.vy -= ey * s * 0.55; if (s > 90) this.say("kick", s, this.ballX, i); } });
    if (this.ballY < BIG) { this.ballY = BIG; if (this.ballVY < -200) this.say("wall", -this.ballVY, this.ballX); this.ballVY = Math.max(330, Math.abs(this.ballVY) * 0.78); } else if (this.ballY > H - BIG) { this.ballY = H - BIG; this.ballVY = -Math.abs(this.ballVY) * 0.7; }
    for (const t of [0, 1]) {
      const [a, b] = this.opening, inside = this.ballY > a + BIG * 0.55 && this.ballY < b - BIG * 0.55, deep = t ? this.ballX - (W - BIG) : BIG - this.ballX; if (deep <= 0) continue;
      if (!inside) { if (Math.abs(this.ballVX) > 200) this.say("wall", Math.abs(this.ballVX), this.ballX); this.ballX = t ? W - BIG : BIG; this.ballVX = (t ? -1 : 1) * Math.abs(this.ballVX) * 0.82; continue; }
      if (deep <= BIG * 1.5) continue; const who = this.touch; this.say("goal", 1, this.ballX, who); this.slow = 36; this.boom = 0; this.boomX = t ? W : 0; this.boomY = this.ballY; if (who >= 0 && ++this.balls[who].points >= need(GOAL, this.balls.length)) this.win(who); else this.kickoff(); return;
    }
  }

  // ---- points
  score(i) { const k = this.balls[i]; switch (this.game) { case CROWN: return this.winner === i ? 1e6 : k.time; case BOMB: case LAVA: case TAIL: case HOLE: return k.out < 0 ? 1e6 : k.out; case LOBBY: return 0; default: return this.winner === i ? 1e6 : k.points; } }
  /** one point for everybody you beat */
  gain(i) { const s = this.score(i) - 1e-6; let n = 0; for (let j = 0; j < this.balls.length; j++) if (this.score(j) < s) n++; return n; }

  /** a rough step for the bots to look ahead, without bumping into each other */
  rough(press, me) {
    const dt = 1 / 60, B = this.balls, P = this.pegs;
    if (this.game === GOAL && this.pause <= 0) { this.ballVY -= 820 * dt; this.ballX += this.ballVX * dt; this.ballY += this.ballVY * dt; const k = B[me], dx = this.ballX - k.x, dy = this.ballY - k.y, l = Math.max(1, sqrt(dx * dx + dy * dy)); if (l < BIG + R) { const ex = dx / l, ey = dy / l, s = (k.vx - this.ballVX) * ex + (k.vy - this.ballVY) * ey; if (s > 0) { this.ballVX += ex * s * 1.25; this.ballVY += ey * s * 1.25; } this.touch = me; this.ballX = k.x + ex * (BIG + R); this.ballY = k.y + ey * (BIG + R); } if (this.ballY < BIG) { this.ballY = BIG; this.ballVY = Math.abs(this.ballVY) * 0.78; } for (const t of [0, 1]) { const [a, b] = this.opening; if ((t ? this.ballX > W - BIG : this.ballX < BIG) && (this.ballY < a || this.ballY > b)) { this.ballVX *= -0.82; this.ballX = clamp(this.ballX, BIG, W - BIG); } } }
    const [wall, end, low] = this.room, air = this.game === SMASH, left = air ? -1e9 : wall, right = air ? 1e9 : end, grip = this.grip, [from, to] = this.edge;
    for (let i = 0; i < B.length; i++) {
      const k = B[i]; if ((this.game === LAVA || this.game === TAIL) && k.hook >= 0 && k.out < 0) { const p = P[k.hook]; p.strength -= dt / grip; if (p.strength <= 0) { p.gone = 9; k.hook = -1; k.blocked = 1; } } if (!press[i]) k.blocked = 0;
      k.stun = Math.max(0, k.stun - dt); if (press[i] && !k.blocked && k.stun === 0 && k.hook < 0) { const n = this.nearest(i), q = P[n]; if (q.gone <= 0) { k.hook = n; k.rope = Math.max(70, sqrt((k.x - q.x) ** 2 + (k.y - q.y) ** 2)); } } else if (!press[i]) k.hook = -1;
      if (this.game === HOLE) { const [ux, uy] = this.up(k); k.vx -= ux * 1250 * dt; k.vy -= uy * 1250 * dt; } else k.vy -= 1500 * dt; if (k.hook >= 0) { const q = P[k.hook], dx = k.x - q.x, dy = k.y - q.y, l = Math.max(1, sqrt(dx * dx + dy * dy)), ex = dx / l, ey = dy / l, f = (k.vx * -ey + k.vy * ex >= 0 ? 1 : -1) * 500 * dt; k.vx -= ey * f; k.vy += ex * f; if (l > k.rope) { const a = k.vx * ex + k.vy * ey; if (a > 0) { k.vx -= ex * a; k.vy -= ey * a; } k.x = q.x + ex * k.rope; k.y = q.y + ey * k.rope; } }
      const was = k.y; k.x += k.vx * dt; k.y += k.vy * dt; if (air) { if (k.y < FLOOR + R && was >= FLOOR + R && k.x > from && k.x < to) { k.y = FLOOR + R; k.vy = Math.max(520, Math.abs(k.vy) * 0.8); } } else if (k.x < left || k.x > right) { k.vx *= -0.86; k.x = clamp(k.x, left, right); } if (!air && k.y < low) { k.vy = this.game === HOLE ? Math.abs(k.vy) * 0.86 : Math.max(520, Math.abs(k.vy) * 0.8); k.y = low; } else if (k.y > H - R) { k.vy *= -0.7; k.y = H - R; }
    }
  }
}

/** A round on the clock. Presses may arrive late: it goes back to the moment of the touch and plays on from there. */
export class Timeline {
  constructor(world, t0, hear = () => {}) { Object.assign(this, { w: world, t0, hear, inputs: [], top: world.now, said: [] }); this.ring = Array.from({ length: 128 }, () => new Float64Array(world.size)); this.shift = world.balls.map(() => ({ x: 0, y: 0 })); }
  tickAt(t) { return Math.floor((t - this.t0) * RATE / 1000); }
  /** the host never goes back more than a quarter of a second */
  press(p, seq, tick, down, limit = 60) {
    const now = this.w.now, last = this.inputs.findLast?.(i => i.p === p); tick = clamp(Math.floor(tick), now - Math.min(limit, 120), now + 12); if (last && last.seq < seq) tick = Math.max(tick, last.tick); if (this.inputs.some(i => i.p === p && i.seq === seq)) return tick;
    this.inputs.push({ p, seq, tick, down: down ? 1 : 0 }); this.inputs.sort((a, b) => a.tick - b.tick || a.seq - b.seq); if (tick < now) this.again(tick, this.ring[tick & 127]); return tick;
  }
  /** what the host says is true: put it into the past and play on from there */
  correct(tick, f) { const now = this.w.now; if (tick > now) { this.w.unpack(f); this.top = tick; return; } const o = new World(this.w.game, this.w.balls.length, this.w.map, 1).unpack(f).save(); this.again(tick, o); }
  again(tick, state) {
    const w = this.w, now = w.now, was = w.balls.map(b => [b.x, b.y]); if (state[0] !== tick) return; w.load(state); this.advance(now);
    w.balls.forEach((b, i) => { const s = this.shift[i]; s.x += was[i][0] - b.x; s.y += was[i][1] - b.y; if (s.x * s.x + s.y * s.y > 48400) s.x = s.y = 0; });
  }
  advance(to) {
    const w = this.w, I = this.inputs;
    while (w.now < to) {
      w.save(this.ring[w.now & 127]); for (const i of I) { if (i.tick > w.now) break; const b = w.balls[i.p]; if (b && i.seq > b.seq) { b.seq = i.seq; b.down = i.down; } } w.tick();
      if (w.events.length) { for (const e of w.events) { const old = w.now <= this.top; if (old && (w.now < this.top - 60 || this.said.some(s => s.what === e.what && s.who === e.who && Math.abs(s.now - w.now) < 40))) continue; this.said.push({ what: e.what, who: e.who, now: w.now }); this.hear(e, w); } w.events.length = 0; }
      if (w.now > this.top) this.top = w.now;
    }
    if (this.said.length > 40) this.said.splice(0, this.said.length - 40); while (I.length && I[0].tick < w.now - 720) I.shift();
  }
  relax(d) { const f = Math.exp(-13 * d); for (const s of this.shift) { s.x *= f; s.y *= f; } }
}
