// The screen everybody looks at: lobby, rounds, points.
import { World, Timeline, W, H, RATE, MAX, LOBBY, VERSION, NAMES, rule } from "./world.js";
import { Bot } from "./bots.js"; import { View, COLORS, MOUSE } from "./view.js"; import { Host, SERVER, clock } from "./rooms.js"; import { qr, path, copy } from "./qr.js"; import { words, setWord } from "./letters.js"; import { steady, awake } from "./steady.js";
export const PAGE = "rquw.github.io/hooked", $ = (s, r = document) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const KEYS = { Space: "␣", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Tab: "⇥", Backspace: "⌫", ShiftLeft: "⇧", ShiftRight: "⇧", ControlLeft: "⌃", ControlRight: "⌃", AltLeft: "⌥", AltRight: "⌥" };
// a little keyboard: whoever sees it knows what to do, and the keys that play keep their colour
const BOARD = ["Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0", "KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP", "KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL", "KeyZ KeyX KeyC KeyV KeyB KeyN KeyM", "Space"], TAPS = ["KeyF", "KeyO", "Digit3", "KeyL", "KeyX", "Space", "Digit8", "KeyA", "KeyT", "KeyM"], touch = matchMedia("(pointer: coarse)").matches;
const board = () => `<div class="board" aria-hidden="true">${BOARD.map(r => `<div>${r.split(" ").map(k => { const n = TAPS.indexOf(k); return `<i data-k="${k}"${n < 0 ? "" : ` class="tap" style="--c:${COLORS[n % 8]};--d:${n * 0.45}s"`}></i>`; }).join("")}</div>`).join("")}</div>`;
const store = { get(k) { try { return JSON.parse(localStorage.getItem("party." + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem("party." + k, JSON.stringify(v)); } catch {} } }, session = { get(k) { try { return JSON.parse(sessionStorage.getItem("party." + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem("party." + k, JSON.stringify(v)); } catch {} } };

export class HostGame {
  constructor(root, sound, app, leave) {
    Object.assign(this, { root, sound, app, leave, seats: [], line: [], banned: new Set(), fresh: new Set(), phase: "lobby", choice: 0, bag: [], last: null, seen: new Set(), map: 1 + Math.floor(Math.random() * 6), mood: -0.05, rid: 0, at: performance.now(), sent: 0, champion: -1, online: store.get("online") ?? false });
    root.innerHTML = `<canvas class="field"></canvas><div class="sheet"><div class="seats"></div>
      <div class="mode only-lobby" role="radiogroup" aria-label="Where"><button data-m="0" role="radio">LOCAL</button><button data-m="1" role="radio">ONLINE</button></div><p class="where only-lobby"></p>
      <div class="card scan only-lobby"></div><button class="card keys only-lobby" aria-label="Play on this computer"><span class="head" data-word="${touch ? "TAP THE SCREEN" : "PRESS ANY KEY"}"></span><small>You can play here too</small>${touch ? '<div class="glass" aria-hidden="true"><i></i><i></i></div>' : board() + "<small>Every key is one player</small>"}</button>
      <button class="start only-idle"><span data-word="START"></span><i></i></button><p class="target only-table"></p>
      <div class="tiles only-idle" role="radiogroup" aria-label="Game">${["ALL", ...NAMES].map((n, i) => `<button role="radio" data-g="${i}" data-word="${n}"></button>`).join("")}</div><p class="say"></p><p class="tag"></p>
      <div class="tools"><button class="mute" aria-label="Sound"></button><button class="full" aria-label="Full screen"></button><button class="exit" aria-label="Leave"></button></div></div>`;
    this.sheet = $(".sheet", root); this.view = new View($(".field", root), sound); this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o });
    on(window, "keydown", e => this.key(e)); on(window, "keyup", e => this.release(e.code)); on(window, "blur", () => this.seats.forEach(s => s.key && this.press(s, false, clock()))); on(window, "resize", () => this.size()); on(window, "pagehide", () => this.room?.close());
    on($(".field", root), "pointerdown", e => { if (e.pointerType === "mouse" && !this.seats.some(s => s.key === "mouse")) return; e.preventDefault(); this.touch(true, e); }, { passive: false }); for (const e of ["pointerup", "pointercancel"]) on(window, e, x => this.touch(false, x));
    on($(".scan", root), "click", e => { const b = e.target.closest("button"); if (!b) return; b.blur(); copy(`https://${PAGE}/#${this.code}`); b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy link", 1600); });
    on($(".keys", root), "click", e => { e.currentTarget.blur(); this.sound.start(); this.here(e.pointerType === "touch" ? "touch" : "mouse"); });
    on($(".seats", root), "click", e => { const b = e.target.closest("[data-i]"); if (b) this.remove(this.seats.filter(s => !s.bot)[+b.dataset.i], true); }); on($(".tiles", root), "click", e => { const b = e.target.closest("[data-g]"); if (b) this.choose(+b.dataset.g); }); on($(".mode", root), "click", e => { const b = e.target.closest("[data-m]"); if (b) this.where(b.dataset.m === "1"); });
    on($(".start", root), "click", e => { e.currentTarget.blur(); this.start(e.pointerType === "touch" ? "touch" : "mouse"); }); on($(".exit", root), "click", () => this.back()); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.tools(); }); on($(".full", root), "click", () => this.app ? fetch("/full", { method: "POST" }) : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()); on(document, "fullscreenchange", () => this.tools());
    words(root); if (!this.app && !document.documentElement.requestFullscreen) $(".full", root).hidden = true; this.where(this.online, true); this.lobby(); this.size(); this.halt = steady(t => this.frame(t), () => this.online && this.room.players.size > 0); awake(this.off.signal);
  }
  destroy() { this.over = true; this.halt(); clearTimeout(this.timer); this.off.abort(); const r = this.room; if (r) { r.on = {}; r.all("bye"); setTimeout(() => r.close(), 400); } this.sound.roll(0); this.root.innerHTML = ""; }
  size() { const s = Math.min(innerWidth / W, innerHeight / H); this.sheet.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`; }
  back() { if (this.phase === "lobby") this.leave(); else this.lobby(); }

  // ---- the room
  where(online, first) {
    if (!first && online === this.online) return; const before = this.room, wasOwn = !!this.app && !this.online; this.online = online; store.set("online", online); if (before) before.on = {}; this.seats = this.seats.filter(s => s.key); this.line = []; const own = !!this.app && !online, base = own ? this.app.base : SERVER, kept = first && session.get("room" + own);
    this.code = null; this.room = new Host("hooked", { base, p2p: !online && !own, code: kept?.code, key: kept?.key, on: { open: c => { if (before && !before.over) { before.all("move|" + (own ? `http://${this.app.ip}:${this.app.port}/` : wasOwn ? `https://${PAGE}/#${c}` : c)); setTimeout(() => before.close(), 1200); } this.code = c; session.set("room" + own, { code: c, key: this.room.key }); this.card(); }, back: () => { this.card(); this.room.all("who"); }, lost: () => this.card(), join: n => this.room.send(n, "who"), leave: n => this.gone(n), message: (n, d) => this.message(n, d) } });
    for (const b of this.root.querySelectorAll(".mode button")) b.setAttribute("aria-checked", (b.dataset.m === "1") === online); if (!first) this.lobby(); this.card();
  }
  card() {
    const c = $(".scan", this.root), own = !!this.app && !this.online, link = !this.code ? "" : own ? `http://${this.app.ip}:${this.app.port}/` : `https://${PAGE}/#${this.code}`, ok = this.code && (!own || this.app.ip), code = !link ? "" : (() => { const m = qr(link), n = m.length; return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code"><path d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z" fill="#fff"/><path d="${path(m)}" fill="#14120F"/></svg>`; })();
    const at = own ? `${this.app.ip}:${this.app.port}` : PAGE; c.classList.toggle("own", own); c.classList.toggle("far", this.online && !!ok); c.innerHTML = `<span class="head" data-word="SCAN TO JOIN"></span>` + (!ok ? `<div class="qr wait"></div><p>${this.app && own ? "No wifi" : "Connecting"}</p>` : `${code}<p>${own ? "or in the same wifi open" : "or go to"}<b>${at}</b></p>${own ? "" : `<div class="code" data-word="${this.code}"></div>`}${this.online ? "<button>Copy link</button>" : ""}`);
    words(c); $(".where", this.root).textContent = this.online ? "Everybody sees it on their own screen" : "Everybody looks at this screen"; $(".tag", this.root).innerHTML = ok ? `Join: ${at}${own ? "" : ` <b>${this.code}</b>`}` : "";
  }
  message(n, d) {
    if (typeof d !== "string") return; const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = d.slice(i + 1), s = this.seats.find(s => s.n === n);
    if (what === "d" && s) { const [seq, down, t] = rest.split("|").map(Number); this.press(s, !!down, t, seq); } else if (what === "hi") this.admit(n, rest); else if (what === "go" && s) { if (this.phase !== "play") this.start(); }
  }
  admit(n, name) {
    const id = this.room.players.get(n)?.id || "n" + n; if (this.banned.has(id)) { this.room.kick(n); return; }
    // a phone that still has the old game open gets the new one, once
    const [called, version] = name.split("|"); name = called; if (this.online && +version !== VERSION && !this.fresh.has(id)) { this.fresh.add(id); this.room.send(n, `move|https://${PAGE}/index.html#${this.code}`); return; } name = [...name.replace(/[\u0000-\u001f<>|]/g, "").trim()].slice(0, 10).join(""); const old = this.seats.find(s => s.id === id) || this.line.find(s => s.id === id);
    if (old?.n > n) { this.room.kick(n, true); return; }      // of two tabs on the same phone the newer one counts
    if (old) { const was = old.n; old.n = n; if (was && was !== n) this.room.kick(was, true); old.name = name; old.left = 0; old.told = null; } else { const p = { id, n, name, wins: 0, points: 0, down: false, seq: 0 }; if (this.phase !== "play" && this.seats.filter(s => !s.bot).length < MAX) this.sit(p); else this.line.push(p); }
    if (this.online) this.catchUp(n); this.tell(); this.people();
  }
  /** a new seat: next free colour, letter from the name or the next free number */
  sit(p) {
    this.seats = this.seats.filter(s => !s.bot); const free = COLORS.findIndex((_, c) => !this.seats.some(s => s.c === c)); if (free < 0) return false; p.c = free; p.l ||= p.name ? [...p.name][0].toUpperCase() : String(free + 1); p.points = Math.min(...this.seats.map(s => s.points), 1e9); if (p.points === 1e9) p.points = 0; this.seats.push(p); this.sound.play("join", 0.8); if (this.phase === "lobby") this.lobby(true); return true;
  }
  gone(n) { const s = this.seats.find(s => s.n === n), q = this.line.findIndex(s => s.n === n); if (q >= 0) this.line.splice(q, 1); if (!s) { this.tell(); return; } this.press(s, false, clock()); s.n = 0; s.left = performance.now(); }
  /** ban: the host clicked on somebody */
  remove(s, ban) {
    if (!s) return; if (s.n && ban) { this.banned.add(s.id); this.room.kick(s.n); } this.press(s, false, clock()); this.seats = this.seats.filter(x => x !== s); this.sound.play("out", 0.6); if (this.phase === "lobby") this.lobby(true); else if (!this.seats.some(x => !x.bot) && this.phase === "table") this.lobby(); else { this.people(); this.tell(); }
  }
  /** what each phone needs to know, only when it changed */
  tell() {
    const w = this.tl?.w, table = this.phase === "table", rank = s => 1 + this.seats.filter(x => x.points > s.points).length; for (const p of [...this.seats, ...this.line]) { if (!p.n) continue; const i = this.playing?.indexOf(p) ?? -1, seat = this.seats.includes(p), m = JSON.stringify({ s: seat ? 1 : 0, c: p.c ?? 0, l: p.l || "", p: this.phase, on: this.online ? 1 : 0, o: this.phase === "play" && i >= 0 && w?.balls[i]?.out >= 0 ? w.balls[i].back || w.late && w.heart <= 0 ? 2 : 1 : 0, w: p.wins, q: seat ? 0 : this.line.indexOf(p) + 1, r: table && this.champion >= 0 && this.playing[this.champion] === p ? 1 : 0, z: table && seat && i >= 0 ? rank(p) : 0, k: table && this.champion >= 0 ? 1 : 0 }); if (m !== p.told || p.toldTo !== p.n) { p.told = m; p.toldTo = p.n; this.room.send(p.n, "me|" + m); } }
  }

  // ---- buttons
  press(s, down, t, seq) {
    if (seq === undefined) { if (s.down === down) return; seq = s.seq + 1; } if (seq > s.seq) { s.seq = seq; s.down = down; } const i = this.playing.indexOf(s); if (i < 0) return;
    const tick = this.tl.press(i, seq, this.tl.tickAt(t), down); if (this.online && this.room.players.size) this.room.all(`i|${this.rid}|${i}|${seq}|${tick}|${down ? 1 : 0}`);
  }
  key(e) {
    if (e.target.closest?.("input")) return; if (e.metaKey || e.repeat && e.code !== "Enter") { if (e.repeat && !e.metaKey) e.preventDefault(); return; } this.sound.start(); if (e.code === "Escape") { this.back(); return; } if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); if (e.repeat) return; if (this.phase === "play") this.hurry(); else this.start("Space"); return; } if (/^F\d/.test(e.code)) return; e.preventDefault(); const s = this.seats.find(s => s.key === e.code); if (s) { this.press(s, true, clock() - Math.max(0, Math.min(80, performance.now() - e.timeStamp))); return; }
    const l = KEYS[e.code] || (e.key.length === 1 ? e.key.toUpperCase() : ""); if (l) this.here(e.code, l);
  }
  /** one more player at this computer: a key, the mouse or a finger */
  here(key, l = key === "mouse" ? MOUSE : KEYS[key] || "●") { if (this.phase === "play" || this.seats.some(s => s.key === key) || this.seats.filter(s => !s.bot).length >= MAX) return; this.sit({ key, id: key, l, name: "", wins: 0, points: 0, down: false, seq: 0 }); this.tell(); this.people(); }
  release(code) { const s = this.seats.find(s => s.key === code); if (s) this.press(s, false, clock()); }
  touch(down, e) { const key = e.pointerType === "mouse" ? "mouse" : "touch", s = this.seats.find(s => s.key === key); if (down) this.sound.start(); if (s) { if (down) s.finger = e.pointerId; else if (s.finger !== e.pointerId) return; this.press(s, down, clock()); return; } if (down) this.here(key); }
  choose(i) { this.choice = i; this.sound.play("grab", 0.5); this.idle(); }
  hurry() { const w = this.tl.w, t = Math.round(this.title * RATE); if (w.hold > t + 2) { const cut = w.hold - t; this.tl.t0 -= cut * 1000 / RATE; if (this.online) this.room.all(`t|${this.rid}|${this.tl.t0}`); } }

  // ---- lobby, rounds, points
  /** keep: somebody came or went, everybody else swings on */
  lobby(keep) {
    // whoever waited sits down now, if need be on the seat of somebody whose phone is gone
    if (!keep) while (this.line.length) { const l = this.seats.filter(s => !s.bot); if (l.length >= MAX) { const gone = l.find(s => !s.key && !s.n); if (!gone) break; this.seats = l.filter(s => s !== gone); } if (!this.sit(this.line.shift())) break; }
    clearTimeout(this.timer); $(".start i", this.root).style.animation = "none"; const old = keep && this.phase === "lobby" && this.tl ? new Map(this.playing.map((s, i) => [s, this.tl.w.balls[i]])) : null; this.phase = "lobby"; this.champion = -1; if (!keep) { this.seats = this.seats.filter(s => !s.bot); for (const s of this.seats) s.points = 0; this.bag = []; this.last = null; }
    this.round(LOBBY, 0, w => { if (old) this.seats.forEach((s, i) => { const o = old.get(s); if (o) { Object.assign(w.balls[i], o, { seq: s.seq, down: s.down ? 1 : 0 }); } }); }); if (this.online) this.snapshot(); this.idle();
  }
  round(game, title, prepare) {
    this.playing = [...this.seats]; this.rid = this.rid % 9999 + 1; const seed = Math.floor(Math.random() * 2 ** 32) | 0, w = new World(game, this.playing.length, this.map, seed); this.playing.forEach((s, i) => { w.balls[i].down = s.down ? 1 : 0; w.balls[i].seq = s.seq; }); this.title = title; prepare?.(w); this.seed = seed; this.hold = w.hold; this.tl = new Timeline(w, clock(), e => this.view.hear(e)); this.ended = 0;
    this.view.round(this.tl, this.playing.map(s => ({ c: s.c, l: s.l })), { title }); this.outs = 0; if (this.online) this.room.all(this.roundMessage()); this.tell(); this.people();
  }
  roundMessage() { const w = this.tl.w; return "R|" + JSON.stringify({ v: VERSION, i: this.rid, g: w.game, m: this.map, s: this.seed, h: this.hold, z: this.title, t: this.tl.t0, p: this.playing.map(s => ({ c: s.c, l: s.l, a: s.name || "", d: s.down ? 1 : 0, q: s.seq, u: s.n || 0 })) }); }
  catchUp(n) { this.room.send(n, this.roundMessage()); if (this.phase === "table") this.room.send(n, "T|" + JSON.stringify(this.result)); this.snapshot(n); }
  snapshot(n = 0) { const f = this.tl.w.pack(), o = new Float32Array(f.length + 1); o[0] = this.rid; o.set(f, 1); this.room.send(n, o); }
  /** by: what the button was pressed with. Nobody there yet? Then whoever pressed it plays */
  start(by) {
    if (by && this.phase === "lobby" && !this.seats.length && !this.line.length) this.here(by); let people = this.seats.filter(s => !s.bot && !(s.id && !s.key && !s.n)); if (this.champion >= 0) for (const s of this.seats) s.points = 0; this.champion = -1; clearTimeout(this.timer);
    // whoever waits gets a seat: first the free ones, then those of the last ones in the round before
    if (this.line.length && this.phase === "table") { let out = Math.max(0, people.length + this.line.length - MAX); const pads = people.filter(s => s.n).sort((a, b) => this.playing.indexOf(b) < 0 ? 1 : this.tl.w.score(this.playing.indexOf(a)) - this.tl.w.score(this.playing.indexOf(b))); out = Math.min(out, Math.max(1, pads.length >> 1)); for (const s of pads.slice(0, out)) { people.splice(people.indexOf(s), 1); s.l = null; this.line.push(s); } }
    this.seats = people; while (this.line.length && this.seats.length < MAX) if (!this.sit(this.line.shift())) break; people = this.seats; if (!people.length) { if (this.phase === "table") this.lobby(); return; }
    const before = this.phase === "table" ? this.last : null; let game = this.choice - 1; if (game < 0) game = this.draw(); this.last = game;
    if (people.length === 1) { const free = COLORS.map((_, i) => i).filter(c => c !== people[0].c); this.seats = [people[0], ...[0, 1].map(i => ({ bot: new Bot(game, this.mood), c: free[i], l: "", name: "", wins: 0, points: people[0].points, down: false, seq: 0 }))]; }
    this.map++; this.phase = "play"; const title = 1, fresh = !this.seen.has(game); this.seen.add(game); this.round(game, title, w => w.hold = Math.round((title + (fresh ? 3.6 : game === before ? 0 : 2)) * RATE)); this.sound.play("start", 0.5); this.idle();
  }
  /** all of them in turn before one comes back */
  draw() { if (!this.bag.length) { this.bag = mix(NAMES.map((_, i) => i)); if (this.last === null) this.bag = [...this.bag.filter(g => g), 0]; else if (this.bag.at(-1) === this.last) this.bag.reverse(); } return this.bag.pop(); }
  finish() {
    const w = this.tl.w, P = this.playing, from = P.map(s => s.points); P.forEach((s, i) => s.points += w.gain(i)); const to = P.map(s => s.points), target = 5 * Math.max(1, P.length - 1), best = Math.max(...to), tops = to.filter(x => x === best).length; this.champion = best >= target && tops === 1 ? to.indexOf(best) : -1; if (this.champion >= 0) P[this.champion].wins++;
    if (P.some(s => s.bot)) { const mine = w.gain(0); this.mood = Math.min(0.1, Math.max(-0.35, this.mood + (mine === 2 ? 0.03 : mine === 0 ? -0.08 : 0))); }
    this.phase = "table"; const wait = this.online || this.line.length ? (this.champion >= 0 ? 14 : 9) + Math.max(...to.map((b, i) => b - from[i])) * 0.16 : 0; this.result = { from, to, target, champion: this.champion, next: wait ? clock() + wait * 1000 : 0 }; this.view.standings(this.result); if (wait) { this.timer = setTimeout(() => this.start(), wait * 1000); const i = $(".start i", this.root); i.style.animation = "none"; i.offsetWidth; i.style.animation = `fill ${wait}s linear forwards`; } else $(".start i", this.root).style.animation = "none";
    if (this.online) this.room.all("T|" + JSON.stringify(this.result)); this.tell(); this.idle(); this.people();
  }

  // ---- what is on the screen besides the game
  idle() { this.root.dataset.phase = this.phase; for (const b of this.root.querySelectorAll(".tiles button")) b.setAttribute("aria-checked", +b.dataset.g === this.choice); setWord($(".start span", this.root), this.phase === "table" ? this.champion >= 0 ? "AGAIN" : "NEXT" : "START"); $(".target", this.root).textContent = this.phase === "table" && this.champion < 0 ? "First to " + this.result?.target : ""; this.tools(); }
  tools() { const m = $(".mute", this.root); m.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; $(".full", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="${document.fullscreenElement ? "M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5" : "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"}"/></svg>`; $(".exit", this.root).innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>'; }
  people() {
    $(".seats", this.root).innerHTML = this.seats.filter(s => !s.bot).map((s, i) => `<button data-i="${i}" aria-label="Remove ${esc(s.name || s.l)}"${s.left ? ' class="away"' : ""}><span style="background:${COLORS[s.c]}">${s.l === MOUSE ? '<svg viewBox="-24 -24 48 48"><path d="M-9-5a9 9 0 0118 0V6a9 9 0 01-18 0zM0-14v8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>' : esc(s.l)}</span>${s.wins ? `<em>${s.wins}</em>` : ""}${s.name ? `<small>${esc(s.name)}</small>` : ""}<i></i></button>`).join("") + (this.line.length ? `<p>+${this.line.length}</p>` : ""); for (const k of this.root.querySelectorAll(".board i")) { const s = this.seats.find(s => s.key === k.dataset.k); k.classList.toggle("mine", !!s); if (s) k.style.background = COLORS[s.c]; else k.style.background = ""; } $(".keys", this.root).classList.toggle("calm", this.seats.length > 0);
  }
  frame(stamp) {
    if (this.over) return; const now = performance.now(), gap = now - this.at; this.at = now; const d = Math.min(0.05, gap / 1000), tl = this.tl, w = tl.w; if (gap > 400) { tl.t0 += gap - 16; if (this.online) this.room.all(`t|${this.rid}|${tl.t0}`); }      // the page was asleep, so nothing happened
    const exact = (clock() - tl.t0) * RATE / 1000; if (this.phase === "play" && w.hold < 1 && w.winner < 0) this.playing.forEach((s, i) => { if (!s.bot) return; const down = s.bot.think(w, i, d); if (down !== s.down) this.press(s, down, clock()); }); tl.advance(Math.floor(exact)); this.view.draw(d, exact - Math.floor(exact));
    if (this.phase === "play") { $(".say", this.root).textContent = w.hold / RATE > this.title ? rule(w.game, this.playing.length) : w.heart > 0 && w.winner < 0 && !this.hinted ? "Out? Catch the heart and you are back." : ""; if (w.heart > 0) this.hint ||= now; if (this.hint && now - this.hint > 5000) this.hinted = true; if (w.winner >= 0) { this.ended ||= now; if (now - this.ended > 1900) this.finish(); } else this.ended = 0; const outs = w.balls.reduce((a, b) => a + (b.out >= 0), w.late && w.heart <= 0 ? 100 : 0); if (outs !== this.outs) { this.outs = outs; this.tell(); } }
    if (this.online && this.room.players.size && this.phase !== "table" && now - this.sent > 66) { this.sent = now; this.snapshot(); } if (this.phase !== "play") for (const s of this.seats) if (s.left && now - s.left > (this.phase === "lobby" ? 5000 : 20000)) { this.remove(s); break; }
  }
}
