// Rooms for HOOKED and CANNONBALL. One Durable Object per five digit code.
// It only passes messages on, it never stores what players send.
import { DurableObject } from "cloudflare:workers";
import { handle, refuse } from "./door.js";

const SEATED = 65535, MAX_PLAYERS = 250, MAX_FROM_PLAYER = 4096, MAX_PER_SECOND = 90, HOST_GONE = 45_000, GAME = /^[a-z]{1,20}$/;
export default { fetch: handle };

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(".", ".")); }
  host() { return this.ctx.getWebSockets("host").find(w => w.readyState === 1); }
  async claim(code, game, key) {
    const r = await this.ctx.storage.get("room"); if (this.host() || (r && Date.now() - r.seen < HOST_GONE)) return false;
    await this.ctx.storage.put("room", { code, game: GAME.test(game) ? game : "", key, seen: Date.now(), next: 1, locked: false }); return true;
  }
  async fetch(req) {
    const u = new URL(req.url), game = u.searchParams.get("game") || "", r = await this.ctx.storage.get("room"), hosting = u.pathname.startsWith("/host");
    if (!r) return refuse(4004, "no room");
    if (hosting) {
      if (r.key !== u.searchParams.get("key")) return refuse(4001, "key");
      for (const w of this.ctx.getWebSockets("host")) w.close(4009, "moved");
      // the same host with the other game: everybody follows, the code stays
      if (GAME.test(game) && r.game !== game) { r.game = game; r.locked = false; await this.ctx.storage.put("room", r); for (const w of this.ctx.getWebSockets("player")) try { w.close(4010, game); } catch {} }
      const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b, ["host"]);
      b.send("room|" + r.code + "|" + r.key); for (const w of this.ctx.getWebSockets("player")) if (w.readyState === 1) { const p = w.deserializeAttachment(); b.send("+|" + p.n + "|" + p.id); }
      return new Response(null, { status: 101, webSocket: a });
    }
    if (!this.host() && Date.now() - r.seen > HOST_GONE) return refuse(4004, "no room");
    if (game && r.game && game !== r.game) return refuse(4010, r.game);
    if (r.locked || this.ctx.getWebSockets("player").length >= MAX_PLAYERS) return refuse(4003, "full");
    const n = r.next++, id = (u.searchParams.get("id") || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 24); await this.ctx.storage.put("room", r);
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b, ["player", "n" + n]); b.serializeAttachment({ n, id }); b.send("in|" + n); const h = this.host(); h ? h.send("+|" + n + "|" + id) : b.send("away");
    return new Response(null, { status: 101, webSocket: a });
  }
  // host to players: "n|text" or two bytes n and data, n = 0 reaches everybody, n = 65535 everybody the host did not call quiet.
  // players to host: the same, with their own n in front.
  async webSocketMessage(w, m) {
    if (this.ctx.getTags(w).includes("host")) {
      const text = typeof m === "string", i = text ? m.indexOf("|") : 2, n = text ? +m.slice(0, i) : new DataView(m).getUint16(0), body = text ? m.slice(i + 1) : m.slice(2);
      if (text && m[0] === "!") { const [what, x] = m.slice(1).split("|"); if (what === "kick") for (const p of this.ctx.getWebSockets("n" + x)) p.close(4002, "kicked"); if (what === "quiet" || what === "loud") for (const p of this.ctx.getWebSockets("n" + x)) p.serializeAttachment({ ...p.deserializeAttachment(), quiet: what === "quiet" }); if (what === "lock") { const r = await this.ctx.storage.get("room"); r.locked = x === "1"; await this.ctx.storage.put("room", r); } return; }
      for (const p of this.ctx.getWebSockets(n && n !== SEATED ? "n" + n : "player")) try { if (n !== SEATED || !p.deserializeAttachment().quiet) p.send(body); } catch {}
      return;
    }
    const { n } = w.deserializeAttachment(), now = Date.now(), q = this.rate.get(n) || [now, 0]; if (now - q[0] > 1000) { q[0] = now; q[1] = 0; } this.rate.set(n, q);
    if (++q[1] > MAX_PER_SECOND || (m.length ?? m.byteLength) > MAX_FROM_PLAYER) return; const h = this.host(); if (!h) return;
    if (typeof m === "string") h.send(n + "|" + m); else { const o = new Uint8Array(m.byteLength + 2); new DataView(o.buffer).setUint16(0, n); o.set(new Uint8Array(m), 2); h.send(o); }
  }
  async webSocketClose(w, code) {
    try { w.close(code === 1005 || code === 1006 ? 1000 : code); } catch {}
    if (this.ctx.getTags(w).includes("host")) { if (this.host()) return; const r = await this.ctx.storage.get("room"); if (r) { r.seen = Date.now(); await this.ctx.storage.put("room", r); await this.ctx.storage.setAlarm(Date.now() + HOST_GONE + 1000); } for (const p of this.ctx.getWebSockets("player")) try { p.send("away"); } catch {} return; }
    const { n } = w.deserializeAttachment(); this.rate.delete(n); this.host()?.send("-|" + n);
  }
  async webSocketError(w) { await this.webSocketClose(w, 1011); }
  async alarm() { if (this.host()) return; for (const p of this.ctx.getWebSockets("player")) try { p.close(4005, "host left"); } catch {} await this.ctx.storage.deleteAll(); }
}
