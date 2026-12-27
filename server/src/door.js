// Finds the room for a request. Runs in front of the rooms.
const allowed = o => !o || o === "https://rquw.github.io" || /^https?:\/\/(([a-z0-9-]+\.)?localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(o);
export const refuse = (code, why) => { const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.close(code, why); return new Response(null, { status: 101, webSocket: a }); };

export async function handle(req, env) {
  const u = new URL(req.url), [what, code] = u.pathname.split("/").filter(Boolean);
  if (what === "ping") return new Response("pong", { headers: { "access-control-allow-origin": "*" } });
  if (req.headers.get("upgrade") !== "websocket") return new Response("HOOKED and CANNONBALL rooms", { status: what ? 426 : 200 });
  if (!allowed(req.headers.get("origin"))) return new Response("no", { status: 403 });
  const room = c => env.ROOM.get(env.ROOM.idFromName(c));
  if (what === "host") {
    const old = u.searchParams.get("code");
    if (/^\d{5}$/.test(old || "")) return room(old).fetch(req);
    for (let i = 0; i < 20; i++) {
      const c = String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000), key = crypto.randomUUID();
      if (!await room(c).claim(c, u.searchParams.get("game") || "", key)) continue;
      u.searchParams.set("code", c); u.searchParams.set("key", key); return room(c).fetch(new Request(u, req));
    }
    return refuse(4008, "busy");
  }
  if (what === "join" && /^\d{5}$/.test(code || "")) return room(code).fetch(req);
  return new Response("no", { status: 404 });
}
