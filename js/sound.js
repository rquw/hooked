// Recorded sounds. Every one exists several times and is played a little higher or lower each time.
const PITCH = [0.9, 0.96, 1, 1.05, 1.12];
export class Sound {
  constructor() { this.data = {}; this.last = {}; this.level = 0; try { this.off = localStorage.getItem("party.mute") === "1"; } catch { this.off = false; } }
  /** has to be called from a click or a key press, browsers insist on that */
  start() {
    if (this.a) { if (this.a.state !== "running") this.a.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const a = this.a = new A({ latencyHint: "interactive" }), g = this.out = a.createGain(); g.gain.value = this.off ? 0 : 0.9; g.connect(a.destination); a.resume();
    fetch(new URL("../sounds.pack", import.meta.url)).then(r => r.arrayBuffer()).then(b => { const n = new DataView(b).getUint32(0, true); let at = 4 + n; for (const [name, size] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) { a.decodeAudioData(b.slice(at, at += size)).then(d => { (this.data[name] ||= []).push(d); if (name === "roll") this.loop(d); }).catch(() => {}); } }).catch(() => {});
    document.addEventListener("visibilitychange", () => { if (!document.hidden && a.state !== "running") a.resume(); });
  }
  mute(off) { this.off = off; try { localStorage.setItem("party.mute", off ? "1" : "0"); } catch {} if (this.out) this.out.gain.setTargetAtTime(off ? 0 : 0.9, this.a.currentTime, 0.02); }
  play(name, loud = 1, x = 0.5) {
    const l = this.data[name], a = this.a; if (!l || !a || a.state !== "running" || this.off) return; const t = a.currentTime, p = this.last[name] || [-1, -1]; if (t - p[1] < 0.03) return;
    let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === p[0]) i = (i + 1) % l.length; this.last[name] = [i, t];
    const s = a.createBufferSource(), g = a.createGain(); s.buffer = l[i]; s.playbackRate.value = PITCH[Math.floor(Math.random() * 5)]; g.gain.value = Math.min(1, loud); s.connect(g); let end = g; if (a.createStereoPanner) { end = a.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, (x - 0.5) * 1.1)); g.connect(end); } end.connect(this.out); s.start();
  }
  loop(b) { const s = this.a.createBufferSource(), g = this.drum = this.a.createGain(); g.gain.value = 0; s.buffer = b; s.loop = true; s.connect(g); g.connect(this.out); s.start(); }
  /** a drum roll while somebody is close to winning */
  roll(v) { if (!this.drum || Math.abs(v - this.level) < 0.02 && (v || !this.level)) return; this.level = v; this.drum.gain.setTargetAtTime(v, this.a.currentTime, 0.05); }
}
