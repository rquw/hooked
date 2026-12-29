// Somebody who joined with a phone, a tablet or another computer.
import { World, Timeline, RATE, LOBBY, VERSION, rule } from "./world.js"; import { View, PAPER } from "./view.js"; import { Button } from "./button.js"; import { Player } from "./rooms.js"; import { words, setWord } from "./letters.js"; import { bars } from "./bars.js";
const $ = (s, r = document) => r.querySelector(s), WHY = { none: "There is no game with this code.", full: "This room is full.", kicked: "The host took you out.", left: "The host has left.", twin: "The game is open in another tab.", old: "The host still has the old version open. Reload the page there." }, PLACE = ["", "1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH"], touch = matchMedia("(pointer: coarse)").matches;
export class Pad {
  constructor(root, sound, { code, name, base, leave, retry }) {
    Object.assign(this, { root, sound, leave, name, me: null, down: false, presses: 0, since: 0, fingers: new Set(), seq: Math.floor(Date.now() / 1000) % 100000 * 100, at: performance.now(), off: null });
    root.innerHTML = `<canvas class="field"></canvas><div class="top"><button class="exit" aria-label="Leave"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button><b class="name"></b><button class="mute" aria-label="Sound" hidden></button></div><div class="face"><canvas class="touch"></canvas><p class="line" role="status">Connecting</p></div><button class="go" hidden><span data-word="START"></span></button><button class="again" hidden>Try again</button><label class="buzz" aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>`;
    this.button = new Button($(".touch", root)); this.view = new View($(".field", root), sound); this.view.most = 1920; this.abort = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.abort.signal, ...o }), area = $(".touch", root);
    on(area, "pointerdown", e => { e.preventDefault(); this.fingers.add(e.pointerId); this.press(true, e); }, { passive: false }); for (const x of ["pointerup", "pointercancel"]) on(window, x, e => { if (this.fingers.delete(e.pointerId) && !this.fingers.size) this.press(false, e); }); on(area, "touchstart", e => e.preventDefault(), { passive: false }); on(window, "contextmenu", e => e.preventDefault());
    on(window, "keydown", e => { if (e.metaKey || e.repeat || /^(Escape|F\d+|Tab)$/.test(e.code) || e.code === "Enter" && e.target.closest?.("button")) return; e.preventDefault(); this.fingers.add("key"); this.press(true, e, true); }); on(window, "keyup", e => { if (this.fingers.delete("key") && !this.fingers.size) this.press(false, e); }); on(window, "blur", () => { this.fingers.clear(); this.press(false); });
    on(document, "visibilitychange", () => { if (document.hidden) { this.fingers.clear(); this.press(false); } else { this.room.wake(); this.awake(); } }); on($(".exit", root), "click", leave); on($(".again", root), "click", () => retry(this.why)); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.mute(); });
    on($(".go", root), "click", () => { if (performance.now() - this.since > 700) { this.room.send("go"); navigator.vibrate?.(30); } });      // not with the last tap of a round
    this.room = new Player("hooked", code, { base, on: { open: () => this.hello(), back: () => this.hello(), away: () => this.lost(), message: d => this.message(d), closed: (why, extra) => this.closed(why, extra) } }); this.mute(); this.loop = requestAnimationFrame(t => this.frame(t));
  }
  destroy() { this.over = true; this.me = null; this.paint(); cancelAnimationFrame(this.loop); this.abort.abort(); this.room.close(); this.lock?.release?.(); this.sound.roll(0); this.root.innerHTML = ""; this.root.className = ""; }
  /** the name, and after a break whether the finger is still down */
  hello() { this.room.send(`hi|${this.name}|${VERSION}`); if (this.presses) this.room.send(`d|${this.seq += 2}|${this.down ? 1 : 0}|${this.room.now().toFixed(1)}`); }
  /** the line broke. Only when there is no word from the host over any other line either, the phone says so */
  lost() { this.deaf = this.room.heard; this.room.ping(); this.wait ||= setTimeout(() => { this.wait = 0; if (this.room.over || this.room.heard !== this.deaf) return; if (this.me) { this.button.set(this.me.c, "WAIT", { flat: true }); this.root.classList.remove("lobby"); this.root.classList.add("flat"); } this.say(this.me ? "The host is away for a moment" : "Waiting for the host"); $(".go", this.root).hidden = true; }, 1200); }
  say(t) { const l = $(".line", this.root); if (l.textContent !== t) l.textContent = t; }
  mute() { $(".mute", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; }
  async awake() { try { this.lock = await navigator.wakeLock?.request("screen"); } catch {} }
  closed(why, extra) { const other = why === "game" && /^[a-z]{1,20}$/.test(extra) && extra; if (other) location.replace(`https://rquw.github.io/${other}/#${this.room.code}`); this.dead = true; this.me = null; this.paint(); this.root.className = "dead"; this.say(other ? `This code is for ${other.toUpperCase()}.` : WHY[why] || "The line is gone."); this.why = why; const b = $(".again", this.root); b.hidden = !!other || why === "kicked"; b.textContent = why === "twin" ? "Play here" : "Try again"; }

  press(down, e, key) {
    if (down === this.down) return; this.down = down; const t = this.room.now(e?.timeStamp), seq = ++this.seq; this.room.send(`d|${seq}|${down ? 1 : 0}|${t.toFixed(1)}`); if (this.tl && this.mine >= 0) this.tl.press(this.mine, seq, this.tl.tickAt(t), down);
    if (down) { if (++this.presses > 5 && this.me?.p === "play") this.button.quiet = true; const r = $(".touch", this.root).getBoundingClientRect(); key ? this.button.press(r.width / 2, r.height / 2) : this.button.press(e.clientX - r.left, e.clientY - r.top); if (navigator.vibrate) navigator.vibrate(8); else $(".buzz", this.root).click(); if (!this.woke) { this.woke = true; this.awake(); if (this.me?.on) this.sound.start(); } } else this.button.release();
  }
  message(d) {
    if (typeof d !== "string") { if (!this.tl) return; const f = new Float32Array(d); if (f[0] !== this.rid) return; this.tl.correct(f[1], f.subarray(1)); this.ready = true; return; }
    const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = d.slice(i + 1);
    if (what === "who") this.hello(); else if (what === "bye" || what === "twin") { this.room.close(); this.closed(what === "bye" ? "left" : what); } else if (what === "move") { this.room.close(); /^\d{5}$/.test(rest) ? location.hash = rest : /^https?:\/\/[\w.:/#-]+$/.test(rest) && (location.href = rest); } else if (what === "me") { const old = this.me; this.me = JSON.parse(rest); this.status(old); }
    else if (what === "R") { const r = JSON.parse(rest); if (r.v !== VERSION) { this.room.close(); this.closed("old"); return; } const w = new World(r.g, r.p.length, r.m, r.s); w.hold = r.h; r.p.forEach((p, i) => { w.balls[i].down = p.d; w.balls[i].seq = p.q; }); this.rid = r.i; this.game = r.g; this.tl = new Timeline(w, r.t, e => this.view.hear(e)); this.mine = r.p.findIndex(p => p.u === this.room.n); this.ready = r.g !== LOBBY && this.room.now() - r.t < 1500; if (this.ready && r.g !== LOBBY) this.sound.play("start", 0.5); this.view.round(this.tl, r.p.map(p => ({ c: p.c, l: p.l, a: p.a })), { me: this.mine, title: r.z, names: true }); this.title = r.z; this.count = r.p.length; }
    else if (what === "i") { const [r, p, seq, tick, down] = rest.split("|").map(Number); if (r === this.rid && this.tl) this.tl.press(p, seq, tick, down, 120); }
    else if (what === "t") { const [r, t] = rest.split("|").map(Number); if (r === this.rid && this.tl) this.tl.t0 = t; }
    else if (what === "T" && this.tl) this.view.standings(JSON.parse(rest));
  }
  status(old) {
    const m = this.me, R = this.root, table = m.p === "table"; R.className = "on" + (m.on ? " online" : "") + (m.q ? " wait" : m.p === "lobby" ? " lobby" : ""); $(".mute", R).hidden = !m.on; $(".name", R).textContent = m.q ? "" : this.name || (m.l || ""); if (m.on && this.woke) this.sound.start(); if (!m.on) this.tl = null;
    // one word on the button and at most one line below it
    const [word, how] = m.q ? ["WAIT", { flat: true }] : table ? [m.r ? "YOU WIN" : PLACE[m.z] ?? "", { flat: true, gold: !!m.r }] : ["HOLD", { held: "LET GO", quiet: m.p === "play" && this.presses > 5 }]; this.button.set(m.q ? -1 : m.c, word, how); R.classList.toggle("flat", !!how.flat); this.button.bare = this.wide; this.paint();
    this.say(m.q ? m.q === 1 ? "You are next" : `${m.q - 1} before you` : m.o === 2 ? "You are a ghost now. Get in their way." : m.o ? "You are a ghost now. Catch the heart to come back." : m.p !== "lobby" ? "" : m.on ? touch ? "Hold anywhere to swing" : "Hold any key or the mouse to swing" : "Your ball is on the big screen"); const go = $(".go", R), was = go.hidden; go.hidden = !(m.s && m.p !== "play"); if (was && !go.hidden) this.since = performance.now(); setWord($("span", go), table ? m.k ? "AGAIN" : "NEXT" : "START"); words(go);
    if (old && m.o && !old.o) navigator.vibrate?.([60, 40, 120]); if (old && m.w > old.w) navigator.vibrate?.([40, 40, 40, 40, 240]);
  }
  /** around the button, up to the bars of the browser, it is a darker shade of the player's colour */
  paint() { const c = !this.me ? "" : this.wide ? PAPER : this.button.ground; const top = this.me?.on ? PAPER : c; if (c + top === this.tint) return; this.tint = c + top; bars(c, PAPER, top); }
  /** held sideways and online the game fills the screen and there is no button to see */
  get wide() { return !!this.me?.on && innerWidth > innerHeight; }
  frame() {
    if (this.over) return; this.loop = requestAnimationFrame(t => this.frame(t)); const now = performance.now(), d = Math.min(0.05, (now - this.at) / 1000); this.at = now; if (this.button.bare !== this.wide) { this.button.bare = this.wide; this.button.stale = true; this.paint(); } this.button.draw(d);
    if (!this.me?.on || !this.tl) return; const o = this.room.offset ?? 0; this.off = this.off === null || Math.abs(this.off - o) > 60 ? o : this.off + Math.max(-0.5, Math.min(0.5, o - this.off)); const exact = (performance.timeOrigin + performance.now() + this.off - this.tl.t0) * RATE / 1000; if (this.ready) this.tl.advance(Math.min(Math.floor(exact), this.tl.w.now + 480)); this.view.draw(d, Math.max(0, exact - Math.floor(exact)));
    const w = this.tl.w; if (!this.me.q && !this.me.o && this.me.p === "play") this.say(w.hold / RATE > this.title ? rule(this.game, this.count) : "");
  }
}
