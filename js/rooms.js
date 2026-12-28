// Rooms: one host, many players, a five digit code.
// Both ends speak the same language whether the server sits on the internet or inside the downloaded app.
export const SERVER = "wss://party-rooms.pages.dev";
export const clock = () => performance.timeOrigin + performance.now();
const store = { get(k) { try { return localStorage.getItem("party." + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("party." + k, v); } catch {} } };
export function whoami() { let id = store.get("id"); if (!/^[a-z0-9]{12,24}$/.test(id || "")) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(""); store.set("id", id); } return id; }
const direct = typeof RTCPeerConnection !== "undefined";
// Only addresses inside the same network are offered, so a direct line never leaves the house.
const line = () => new RTCPeerConnection({ iceServers: [] });

export class Host {
  /** on: { open(code), join(n, id), leave(n), message(n, data), lost(), back() } */
  constructor(game, { base = SERVER, p2p = false, on = {}, code = null, key = null } = {}) { Object.assign(this, { game, base, p2p, on, players: new Map(), code, key, tries: 0, over: false, opened: false }); this.connect(); }
  connect() {
    const w = this.ws = new WebSocket(`${this.base}/host?game=${this.game}${this.code ? `&code=${this.code}&key=${this.key}` : ""}`); w.binaryType = "arraybuffer";
    w.onmessage = e => typeof e.data === "string" ? this.text(e.data) : this.data(new DataView(e.data).getUint16(0), e.data.slice(2));
    w.onclose = e => { if (this.over || w !== this.ws) return; if (e.code === 4001 || e.code === 4004) { this.code = this.key = null; this.opened = false; } if (e.code === 4009) { this.over = true; this.on.lost?.("moved"); return; } this.on.lost?.(); setTimeout(() => this.connect(), Math.min(4000, 300 * 2 ** this.tries++)); };
    clearInterval(this.beat); this.beat = setInterval(() => w.readyState === 1 && w.send("0|."), 20000);
  }
  /** after a break the server names everybody again, whoever is missing then has left meanwhile */
  text(t) {
    const i = t.indexOf("|"), a = t.slice(0, i), b = t.slice(i + 1);
    if (a === "room") { const [code, key] = b.split("|"), again = this.opened && this.code === code; this.code = code; this.opened = true; this.key = key; this.tries = 0; if (again) { const l = this.old = new Set(this.players.keys()); setTimeout(() => { if (this.old === l && !this.over) for (const n of l) this.left(n); }, 1500); this.on.back?.(code); } else { for (const n of [...this.players.keys()]) this.drop(n); this.on.open?.(code); } return; }
    if (a === "+") { const [n, id] = b.split("|"); this.old?.delete(+n); this.add(+n, id); return; } if (a === "-") { this.left(+b); return; }
    this.data(+a, b);
  }
  add(n, id) { if (this.players.has(n)) return; const p = { n, id, seen: new Set(), rtt: 0, line: null, wire: null }; this.players.set(n, p); this.on.join?.(n, id); if (this.p2p && direct) this.offer(p); }
  /** the server has lost somebody. For them the game goes on as long as the direct line holds, and a second longer, because a phone that comes back starts a new one */
  left(n) { const p = this.players.get(n); if (p?.wire?.readyState === "open") p.alone = true; else this.drop(n); }
  drop(n) { const p = this.players.get(n); if (!p) return; p.line?.close(); this.players.delete(n); this.on.leave?.(n); }
  data(n, d) {
    const p = this.players.get(n); if (!p) return; if (typeof d !== "string") { this.on.message?.(n, d); return; }
    if (d[0] === "?") { this.send(n, "=" + d.slice(1) + "|" + clock().toFixed(2)); return; }                      // clock
    if (d[0] === "#") { const i = d.indexOf("|"), s = d.slice(1, i); if (p.seen.has(s)) return; p.seen.add(s); if (p.seen.size > 400) p.seen = new Set([...p.seen].slice(-200)); d = d.slice(i + 1); }      // the same message may arrive over both lines, the first one counts
    else if (d[0] === "~") { this.answer(p, d.slice(1)); return; }
    this.on.message?.(n, d);
  }
  send(n, d) { const p = this.players.get(n); if (typeof d === "string") { if (p?.wire?.readyState === "open") { p.wire.send(d); return; } if (this.ws.readyState === 1) this.ws.send(n + "|" + d); return; } const o = new Uint8Array(d.byteLength + 2); new DataView(o.buffer).setUint16(0, n); o.set(new Uint8Array(d.buffer ?? d, d.byteOffset ?? 0, d.byteLength), 2); if (this.ws.readyState === 1) this.ws.send(o); }
  all(d) { this.send(0, d); }
  /** twin: not thrown out, the same phone has the game open a second time and hears that first */
  kick(n, twin) { const out = () => this.ws.readyState === 1 && this.ws.send("!kick|" + n); if (twin && this.ws.readyState === 1) { this.ws.send(n + "|twin"); setTimeout(out, 300); } else out(); this.drop(n); }
  lock(on) { if (this.ws.readyState === 1) this.ws.send("!lock|" + (on ? 1 : 0)); }
  close() { this.over = true; clearInterval(this.beat); for (const p of this.players.values()) p.line?.close(); this.ws.close(); }
  async offer(p) {
    try { const l = p.line = line(), w = p.wire = l.createDataChannel("t", { ordered: false }); w.onmessage = e => typeof e.data === "string" && this.data(p.n, e.data); const end = () => p.alone && setTimeout(() => this.drop(p.n), 1000); w.onclose = () => { if (p.wire === w) p.wire = null; end(); }; l.onconnectionstatechange = () => l.connectionState !== "connected" && end();
      l.onicecandidate = e => e.candidate && this.relay(p.n, "~c" + JSON.stringify(e.candidate)); await l.setLocalDescription(await l.createOffer()); this.relay(p.n, "~s" + JSON.stringify(l.localDescription)); } catch { p.line = p.wire = null; }
  }
  relay(n, d) { if (this.ws.readyState === 1) this.ws.send(n + "|" + d); }
  async answer(p, d) { try { const x = JSON.parse(d.slice(1)); d[0] === "s" ? await p.line.setRemoteDescription(x) : await p.line.addIceCandidate(x); } catch {} }
}

export class Player {
  /** on: { open(n), message(data), away(), back(), closed(why, extra) }, why: "none" | "full" | "kicked" | "left" | "game" */
  constructor(game, code, { base = SERVER, on = {} } = {}) { Object.assign(this, { game, code, base, on, id: whoami(), n: 0, tries: 0, over: false, offset: null, best: 1e9, rtt: 0, seq: 0, wire: null, samples: [] }); this.connect(); }
  get direct() { return this.wire?.readyState === "open"; }
  connect() {
    const w = this.ws = new WebSocket(`${this.base}/join/${this.code}?game=${this.game}&id=${this.id}`); w.binaryType = "arraybuffer";
    w.onmessage = e => this.data(e.data);
    w.onclose = e => { if (this.over || w !== this.ws) return; const why = { 4002: "kicked", 4003: "full", 4004: "none", 4005: "left", 4010: "game" }[e.code]; if (why) { this.close(); this.on.closed?.(why, e.reason); return; } this.on.away?.(); setTimeout(() => this.connect(), Math.min(3000, 250 * 2 ** this.tries++)); };
    clearInterval(this.beat); this.beat = setInterval(() => this.ping(), 2500);
  }
  data(d) {
    this.heard = clock(); if (typeof d !== "string") { this.on.message?.(d); return; } if (d === ".") return;
    if (d.startsWith("in|")) { const again = this.n; this.n = +d.slice(3); this.tries = 0; this.peer?.close(); this.peer = this.wire = null; this.samples = []; again ? this.on.back?.() : this.on.open?.(this.n); for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 130); return; }
    if (d === "away") { this.on.away?.(); return; }
    if (d[0] === "=") { const [t, h] = d.slice(1).split("|").map(Number), now = clock(), r = now - t; this.rtt = r; this.samples.push([r, h - (t + now) / 2]); if (this.samples.length > 12) this.samples.shift(); this.offset = this.samples.reduce((a, b) => b[0] < a[0] ? b : a)[1]; return; }      // the quickest round trip tells the time best
    if (d[0] === "~") { this.signal(d.slice(1)); return; } this.on.message?.(d);
  }
  ping() { const m = "?" + clock().toFixed(2); if (this.direct) this.wire.send(m); else if (this.ws.readyState === 1) this.ws.send(m); }
  /** the host's clock, right now, or at the time of an input event */
  now(stamp) { return clock() + (this.offset ?? 0) - (stamp ? Math.max(0, Math.min(80, performance.now() - stamp)) : 0); }
  send(d) { if (typeof d !== "string") { if (this.ws.readyState === 1) this.ws.send(d); return; } const m = "#" + this.n + "." + this.seq++ + "|" + d; if (this.direct) this.wire.send(m); if (this.ws.readyState === 1) this.ws.send(m); }
  /** after the phone slept: is the line still there? If not it takes a new one at once, a browser may wait long for the old one to say goodbye */
  wake() { if (this.over || this.ws.readyState > 1) return; const t = this.heard, w = this.ws; this.ping(); setTimeout(() => { if (this.over || this.heard !== t || this.ws !== w) return; w.close(); this.on.away?.(); this.connect(); }, 1800); }
  close() { this.over = true; clearInterval(this.beat); this.peer?.close(); this.ws.close(); }
  async signal(d) {
    if (!direct) return; try { const x = JSON.parse(d.slice(1)); if (d[0] === "s") { this.peer?.close(); const l = this.peer = line(); l.ondatachannel = e => { const w = e.channel; w.onmessage = m => this.data(m.data); w.onopen = () => { this.wire = w; this.samples = []; for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 60); }; if (w.readyState === "open") w.onopen(); w.onclose = () => { if (this.wire === w) this.wire = null; }; }; l.onicecandidate = e => e.candidate && this.ws.readyState === 1 && this.ws.send("~c" + JSON.stringify(e.candidate)); await l.setRemoteDescription(x); await l.setLocalDescription(await l.createAnswer()); this.ws.send("~s" + JSON.stringify(l.localDescription)); for (const c of this.early || []) await l.addIceCandidate(c); this.early = null; } else if (this.peer?.remoteDescription) await this.peer.addIceCandidate(x); else (this.early ||= []).push(x); } catch {}
  }
}
/** Running inside the downloaded app? Then it tells its address in the wifi, otherwise null. */
export async function home() { if (location.protocol !== "http:") return null; try { const r = await fetch("/lan", { signal: AbortSignal.timeout(1200) }); return r.ok ? await r.json() : null; } catch { return null; } }
