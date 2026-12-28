import { World, Timeline, LOBBY, RATE } from "./world.js"; import { Bot } from "./bots.js"; import { View } from "./view.js"; import { Sound } from "./sound.js"; import { words } from "./letters.js"; import { home, clock } from "./rooms.js"; import { HostGame } from "./host.js"; import { Pad } from "./pad.js"; import { DOWNLOADS } from "./downloads.js";
const $ = (s, r = document) => r.querySelector(s), sound = new Sound(), app = await home(), here = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), guest = app && !here, phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
if (app) app.base = `ws://${location.host}`; const store = { get(k) { try { return localStorage.getItem("party." + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("party." + k, v); } catch {} } }; let now = null;
const show = id => { document.body.dataset.page = id; words($("#" + id)); }, go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };

// three balls that play with each other behind the front page
let demo = null; function front() {
  const view = new View($("#home .back")), w = new World(LOBBY, 4, 0, 5), tl = new Timeline(w, clock()), bots = w.balls.map(() => new Bot(-1)), seq = [0, 0, 0, 0]; view.round(tl, w.balls.map((_, i) => ({ c: i, l: "" }))); let at = performance.now(), id = 0;
  const step = () => { id = requestAnimationFrame(step); const n = performance.now(), gap = n - at; at = n; if (gap > 400) tl.t0 += gap; w.balls.forEach((b, i) => { const d = bots[i].think(w, i, gap / 1000); if (d !== !!b.down) tl.press(i, ++seq[i], w.now, d); }); const e = (clock() - tl.t0) * RATE / 1000; tl.advance(Math.floor(e)); view.draw(Math.min(0.05, gap / 1000), e % 1); }; step(); return () => cancelAnimationFrame(id);
}
function route() {
  const h = location.hash.slice(1); now?.destroy(); now = null; demo?.(); demo = null; const base = guest ? app.base : undefined;
  if (h === "host" && !guest) { show("host"); now = new HostGame($("#host"), sound, app, () => go("")); return; }
  if (h === "join" || /^\d{5}$/.test(h) || guest || phone) {      // whoever opens this on a phone wants to join
    const code = guest ? app.code : /^\d{5}$/.test(h) ? h : ""; if (code && store.get("name") !== null) { enter(code, store.get("name"), base); return; } const first = phone && !guest && !h; $("#join").classList.toggle("first", first); show("join"); const f = $("#join form"); f.code.value = code; f.code.closest("label").hidden = !!code; f.name.value = store.get("name") || ""; (code ? f.name : f.code).focus(); return; }
  show("home"); demo = front();
}
function enter(code, name, base) { show("pad"); now = new Pad($("#pad"), sound, { code, name, base, leave: () => { guest ? location.reload() : go(""); }, retry: why => { guest ? location.reload() : go(why === "none" ? "join" : code); } }); }
$("#home .host").onclick = () => { sound.start(); go("host"); }; $("#home .join").onclick = () => go("join"); $("#join .back").onclick = () => go(""); $("#join .other").onclick = $("#home .host").onclick;
$("#join form").onsubmit = e => { e.preventDefault(); const f = e.target, code = f.code.value.replace(/\D/g, ""); if (code.length !== 5) { f.code.focus(); f.classList.remove("no"); f.offsetWidth; f.classList.add("no"); return; } store.set("name", f.name.value.trim()); sound.start(); if (guest || location.hash.slice(1) === code) route(); else location.hash = code; };
$("#join form").code.oninput = e => { const v = e.target.value = e.target.value.replace(/\D/g, "").slice(0, 5); if (v.length === 5) $("#join form").name.focus(); };
addEventListener("hashchange", route); addEventListener("gesturestart", e => e.preventDefault()); document.addEventListener("dblclick", e => e.preventDefault());
const os = navigator.maxTouchPoints > 1 ? "" : /Mac/.test(navigator.platform) ? "mac" : /Win/.test(navigator.platform) ? "win" : "", file = !app && DOWNLOADS[os]; if (file) { const a = $("#home .get"); a.href = file.url; a.innerHTML = `Download for ${os === "mac" ? "Mac" : "Windows"} <small>${file.mb} MB</small>`; a.hidden = false; }
route();
