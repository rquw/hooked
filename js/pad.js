// Somebody who joined with a phone, a tablet or another computer.
import { World, Timeline, RATE, NAMES, LOBBY, rule } from "./world.js"; import { View, COLORS, PAPER } from "./view.js"; import { Button } from "./button.js"; import { Player } from "./rooms.js"; import { words } from "./letters.js";
const $ = (s, r = document) => r.querySelector(s), WHY = { none: "There is no game with this code.", full: "This room is full.", kicked: "The host took you out.", left: "The host has left." };
export class Pad {
  constructor(root, sound, { code, name, base, leave, retry }) {
    Object.assign(this, { root, sound, leave, name, me: null, down: false, fingers: new Set(), seq: Math.floor(Date.now() / 1000) % 100000 * 100, at: performance.now(), off: null });
    root.innerHTML = `<canvas class="field"></canvas><canvas class="touch"></canvas><p class="line" role="status">Connecting</p><div class="vote"></div><button class="go" hidden><i></i><b></b></button><button class="again" hidden>Try again</button><button class="exit" aria-label="Leave"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button><button class="mute" aria-label="Sound" hidden></button><label class="buzz" aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>`;
    this.button = new Button($(".touch", root)); this.view = new View($(".field", root), sound); this.view.most = 1920; this.abort = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.abort.signal, ...o }), area = $(".touch", root);
    on(area, "pointerdown", e => { e.preventDefault(); this.fingers.add(e.pointerId); this.press(true, e); }, { passive: false }); for (const x of ["pointerup", "pointercancel"]) on(window, x, e => { if (this.fingers.delete(e.pointerId) && !this.fingers.size) this.press(false, e); }); on(area, "touchstart", e => e.preventDefault(), { passive: false }); on(window, "contextmenu", e => e.preventDefault());
    on(window, "keydown", e => { if (e.metaKey || e.repeat || /^(Escape|F\d+|Tab)$/.test(e.code)) return; e.preventDefault(); this.fingers.add("key"); this.press(true, e, true); }); on(window, "keyup", e => { if (this.fingers.delete("key") && !this.fingers.size) this.press(false, e); }); on(window, "blur", () => { this.fingers.clear(); this.press(false); });
    on(document, "visibilitychange", () => { if (document.hidden) { this.fingers.clear(); this.press(false); } else { this.room.wake(); this.awake(); } }); on($(".exit", root), "click", leave); on($(".again", root), "click", () => retry(this.why)); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.mute(); });
    const go = $(".go", root); on(go, "pointerdown", e => { e.preventDefault(); go.classList.add("on"); this.hold = setTimeout(() => { go.classList.remove("on"); this.room.send("go"); navigator.vibrate?.(30); }, 550); }); for (const x of ["pointerup", "pointercancel", "pointerleave"]) on(go, x, () => { go.classList.remove("on"); clearTimeout(this.hold); }); on(go, "keydown", e => { if (e.code === "Enter") this.room.send("go"); });
    on($(".vote", root), "click", e => { const b = e.target.closest("button"); if (!b) return; for (const o of b.parentNode.children) o.setAttribute("aria-pressed", o === b); this.room.send("v|" + b.dataset.k); });
    this.room = new Player("hooked", code, { base, on: { open: () => this.hello(), back: () => this.hello(), away: () => { this.say("Waiting for the host"); $(".go", root).hidden = true; }, message: d => this.message(d), closed: (why, extra) => this.closed(why, extra) } }); this.mute(); this.loop = requestAnimationFrame(t => this.frame(t));
  }
  destroy() { this.over = true; this.me = null; this.paint(); cancelAnimationFrame(this.loop); this.abort.abort(); this.room.close(); this.lock?.release?.(); this.sound.roll(0); this.root.innerHTML = ""; this.root.className = ""; }
  hello() { this.room.send("hi|" + this.name); }
  say(t) { const l = $(".line", this.root); if (l.textContent !== t) l.textContent = t; }
  mute() { $(".mute", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; }
  async awake() { try { this.lock = await navigator.wakeLock?.request("screen"); } catch {} }
  closed(why, extra) { const other = why === "game" && /^[a-z]{1,20}$/.test(extra) && extra; if (other) location.replace(`https://rquw.github.io/${other}/#${this.room.code}`); this.dead = true; this.me = null; this.paint(); this.root.className = "dead"; this.say(other ? `This code is for ${other.toUpperCase()}.` : WHY[why] || "The line is gone."); this.why = why; $(".again", this.root).hidden = !!other || why === "kicked"; }

  press(down, e, key) {
    if (down === this.down) return; this.down = down; const t = this.room.now(e?.timeStamp), seq = ++this.seq; this.room.send(`d|${seq}|${down ? 1 : 0}|${t.toFixed(1)}`); if (this.tl && this.mine >= 0) this.tl.press(this.mine, seq, this.tl.tickAt(t), down);
    if (down) { const r = $(".touch", this.root).getBoundingClientRect(); key ? this.button.press(r.width / 2, r.height * 0.62) : this.button.press(e.clientX - r.left, e.clientY - r.top); if (navigator.vibrate) navigator.vibrate(8); else $(".buzz", this.root).click(); if (!this.woke) { this.woke = true; this.awake(); if (this.me?.on) this.sound.start(); } } else this.button.release();
  }
  message(d) {
    if (typeof d !== "string") { if (!this.tl) return; const f = new Float32Array(d); if (f[0] !== this.rid) return; this.tl.correct(f[1], f.subarray(1)); this.ready = true; return; }
    const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = d.slice(i + 1);
    if (what === "who") this.hello(); else if (what === "bye") { this.room.close(); this.closed("left"); } else if (what === "move") { this.room.close(); /^\d{5}$/.test(rest) ? location.hash = rest : /^https?:\/\/[\w.:/#-]+$/.test(rest) && (location.href = rest); } else if (what === "me") { const old = this.me; this.me = JSON.parse(rest); this.status(old); }
    else if (what === "R") { const r = JSON.parse(rest), w = new World(r.g, r.p.length, r.m, r.s); w.hold = r.h; r.p.forEach((p, i) => { w.balls[i].down = p.d; w.balls[i].seq = p.q; }); this.rid = r.i; this.game = r.g; this.tl = new Timeline(w, r.t, e => this.view.hear(e)); this.mine = r.p.findIndex(p => p.u === this.room.n); this.ready = r.g !== LOBBY && this.room.now() - r.t < 1500; if (this.ready && r.g !== LOBBY) this.sound.play("start", 0.5); this.view.round(this.tl, r.p.map(p => ({ c: p.c, l: p.l, a: p.a })), { me: this.mine, title: r.z, names: true }); this.title = r.z; this.count = r.p.length; }
    else if (what === "i") { const [r, p, seq, tick, down] = rest.split("|").map(Number); if (r === this.rid && this.tl) this.tl.press(p, seq, tick, down, 120); }
    else if (what === "t") { const [r, t] = rest.split("|").map(Number); if (r === this.rid && this.tl) this.tl.t0 = t; }
    else if (what === "T" && this.tl) this.view.standings(JSON.parse(rest));
  }
  status(old) {
    const m = this.me, R = this.root; R.className = "on" + (m.on ? " online" : "") + (m.q ? " waiting" : "") + (m.o ? " out" : ""); $(".mute", R).hidden = !m.on; this.button.set(m.c, m.l); this.button.bare = false; this.paint(); if (m.on && this.woke) this.sound.start(); if (!m.on) this.tl = null;
    this.say(m.q ? `${m.q === 1 ? "You are next" : "You are number " + m.q}` : m.p === "lobby" ? "Hold to swing" : m.p === "play" ? (m.o ? "Out" : "") : m.r ? "The crown is yours" : ""); const go = $(".go", R); go.hidden = !(m.s && m.p !== "play"); $("b", go).textContent = m.p === "table" ? "Hold for the next one" : "Hold to start";
    const v = $(".vote", R), key = m.v ? m.v.join() : ""; if (v.dataset.o !== key) { v.dataset.o = key; v.innerHTML = m.v ? m.v.map((g, k) => `<button data-k="${k}" aria-pressed="false" data-word="${NAMES[g]}"></button>`).join("") : ""; words(v); }
    if (old && m.o && !old.o) navigator.vibrate?.([60, 40, 120]); if (old && m.w > old.w) navigator.vibrate?.([40, 40, 40, 40, 240]);
  }
  /** the bars of the browser take the colour of the player */
  paint() { const c = !this.me || this.me.on || this.me.q ? "" : COLORS[this.me.c] ?? ""; if (c === this.tint) return; this.tint = c; document.documentElement.style.background = document.body.style.background = c; document.querySelector('meta[name="theme-color"]').content = c || PAPER; }
  frame() {
    if (this.over) return; this.loop = requestAnimationFrame(t => this.frame(t)); const now = performance.now(), d = Math.min(0.05, (now - this.at) / 1000); this.at = now; const wide = this.me?.on && innerWidth > innerHeight; if (this.button.bare !== !!wide) this.button.bare = !!wide; this.button.draw(d);
    if (!this.me?.on || !this.tl) return; const o = this.room.offset ?? 0; this.off = this.off === null || Math.abs(this.off - o) > 60 ? o : this.off + Math.max(-0.5, Math.min(0.5, o - this.off)); const exact = (performance.timeOrigin + performance.now() + this.off - this.tl.t0) * RATE / 1000; if (this.ready) this.tl.advance(Math.min(Math.floor(exact), this.tl.w.now + 480)); this.view.draw(d, Math.max(0, exact - Math.floor(exact)));
    const w = this.tl.w; if (!this.me.q && !this.me.o && this.me.p === "play") this.say(w.hold / RATE > this.title ? rule(this.game, this.count) : "");
  }
}
