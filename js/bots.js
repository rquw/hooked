// A player without a person: looks a moment ahead both ways and takes what looks better.
import { World, W, DT, LOBBY, CROWN, BOMB, LAVA, CUT, GOAL, COINS, TAIL, SMASH, HOLE, MID, SLOTS, TP } from "./world.js";
const SKILL = [[0.32, 0], [0.2, 0], [0.45, 0.005], [0.15, 0], [0.15, 0], [0.2, 0], [0.35, 0.004], [0.3, 0], [0.5, 0.006]], scratch = new World(LOBBY, 0, 0, 1), between = (a, b) => a + (b - a) * Math.random();
export class Bot {
  constructor(game, mood = 0) { const [s, tired] = SKILL[game] ?? [0.4, 0]; this.skill = s + mood; this.tired = tired; this.down = false; this.wait = 0; }
  think(w, i, dt = DT) {
    this.wait -= dt; if (this.wait > 0) return this.down; const skill = this.skill - this.tired * w.time; this.wait = between(0.09, 0.17) * (2.1 - skill); if (Math.random() > skill + 0.35) return this.down;
    const yes = Math.max(this.value(w, i, true, 0.85), this.value(w, i, true, 0.3)), no = Math.max(this.value(w, i, false, 0.85), this.value(w, i, false, 0.3)); return this.down = yes + between(-30, 30) * (1.4 - skill) > no;
  }
  value(w, i, press, long) {
    const q = scratch.copy(w), a = w.balls.map(b => b.hook >= 0), me = q.balls[i], others = w.balls.map((_, j) => j).filter(j => j !== i), dist = j => Math.hypot(q.balls[j].x - me.x, q.balls[j].y - me.y); let s = 0, t = 0, n = 0, got = false;
    while (t < 0.85) {
      a[i] = t < long ? press : !press; const hung = me.hook; q.rough(a, i); t += 1 / 60; n++;
      if (w.balls[i].out >= 0) { s -= w.heart > 0 && !w.balls[i].back ? Math.hypot(w.heartX - me.x, w.heartY - me.y) : Math.abs(me.x - 800) * 0.2 - Math.min(me.y, 500); continue; }      // a ghost wants the heart
      switch (w.game) {
        case CROWN: if (w.crown === i) { let m = 1e9; for (const j of others) m = Math.min(m, dist(j)); s += m < 75 ? -900 : Math.min(m, 700); } else { const l = w.crown >= 0 ? dist(w.crown) : Math.hypot(w.crownX - me.x, w.crownY - me.y); s -= l * 0.5; if (l < 66) return (s + 3000 * (1 - t)) / n; } break;
        case BOMB: if (w.carrier === i) { let l = 1e9; for (const j of others) if (w.balls[j].out < 0) l = Math.min(l, dist(j)); s -= l * 0.5; if (l < 66) return (s + 3000 * (1 - t)) / n; } else if (w.carrier >= 0) { const l = dist(w.carrier); s += l < 85 ? -1200 : Math.min(l, 600); } break;
        case LAVA: { const h = me.y - w.lava - 14 * t; if (h < 34) return s / n - 9000 * (1.2 - t); s += Math.min(h, 420) - Math.abs(me.x - 800) * 0.08; break; }
        case CUT: { let near = 700; const across = (x, y) => { const b = q.balls[x], c = q.balls[y]; if (b.hook < 0) return 999; const o = q.pegs[b.hook], ex = b.x - o.x, ey = b.y - o.y, l = Math.max(1, Math.hypot(ex, ey)), zx = c.x - o.x, zy = c.y - o.y, u = (zx * ex + zy * ey) / l; return u > 35 && u < l - 62 ? Math.abs(zx * ey - zy * ex) / l : 999; };
          for (const j of others) { const m = across(j, i); near = Math.min(near, m); if (m < 34) return (s + 3500 * (1 - t)) / n; if (across(i, j) < 48) s -= 900 * (1 - t); } s -= near * 0.5; break; }
        case GOAL: { const f = q.ballX > W / 2 ? 1 : -1; if (q.touch === i) s += Math.abs(q.ballX - 800) * 0.9 + f * q.ballVX * 0.3 + 200; s -= Math.hypot(q.ballX - f * 80 - me.x, q.ballY - 10 - me.y) * 0.45; break; }
        case COINS: { let m = 900; for (let o = 0; o < SLOTS * 6; o += 6) if (q.mem[o]) m = Math.min(m, Math.hypot(q.mem[o + 1] - me.x, q.mem[o + 2] - me.y)); if (m < 50) return (s + 2600 * (1 - t)) / n; s -= m * 0.5; for (const j of others) if (w.balls[j].points > 2 && dist(j) < 70 && w.balls[j].safe === 0) s += 500 * (1 - t); break; }
        case TAIL: { s += Math.min(me.y, 500) * 0.3 - Math.abs(me.x - 800) * 0.05; for (const j of others) { if (w.balls[j].out >= 0) continue; for (let p = 1; p < w.balls[j].len; p += 2) { const o = (j * TP + p) * 2, l = Math.hypot(w.mem[o] - me.x, w.mem[o + 1] - me.y); if (l < 48) return s / n - 5000 * (1.2 - t); if (l < 130) s -= (130 - l) * 1.5; } } break; }
        case SMASH: { const [a, b] = w.edge, over = Math.max(0, a - me.x, me.x - b); if (me.y < 120 && over > 0) return s / n - 7000 * (1.2 - t); s -= over * 0.7 + (over > 0 ? Math.max(0, 420 - me.y) : 0) * 1.2; let m = 900; for (const j of others) m = Math.min(m, dist(j)); s -= m * 0.45; if (m < 70) s += Math.hypot(me.vx, me.vy) * 0.8 * (1 - t); break; }
        case HOLE: { const l = Math.hypot(me.x - MID[0], me.y - MID[1]) - w.hole - 3 * t; if (l < 34) return s / n - 9000 * (1.2 - t); s += Math.min(l, 330); break; }
        default: s += Math.min(me.y, 600) + Math.hypot(me.vx, me.vy) * 0.2 - Math.abs(me.x - 800) * 0.1;
      }
    }
    return s / n;
  }
}
