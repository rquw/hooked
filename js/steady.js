// Two things a host needs that a normal page does not.

/** Calls draw whenever the screen wants a picture. When another window covers the game the browser stops asking,
    or asks once a second. Then a clock in the background takes over, so nobody who plays from somewhere else has to wait.
    Those pictures come with a second argument, they say nothing about how fast the machine is. */
export function steady(draw, needed = () => false) {
  let id = 0, asked = performance.now(), done = asked, lazy = false, w = null;
  const f = t => { id = requestAnimationFrame(f); const n = performance.now(); lazy = n - asked > 700; asked = n; draw(t); done = performance.now(); }; id = requestAnimationFrame(f);
  try { const u = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 33)"], { type: "text/javascript" })); w = new Worker(u); w.onmessage = () => { const n = performance.now(); if (n - asked > (document.hidden || lazy ? 60 : 700) && n - done > 20 && needed()) { draw(n, true); done = performance.now(); } }; } catch {}
  return () => { cancelAnimationFrame(id); w?.terminate(); };
}

/** Keeps the screen on. When everybody plays with a phone, nobody touches the computer. */
export function awake(signal) {
  let lock = null, asked = false; const ask = async () => { if (asked || document.hidden || signal.aborted || lock && !lock.released) return; asked = true; try { lock = await navigator.wakeLock.request("screen"); if (signal.aborted) lock.release(); } catch {} asked = false; };
  ask(); for (const e of ["visibilitychange", "pointerdown", "keydown"]) document.addEventListener(e, ask, { signal }); signal.addEventListener("abort", () => lock?.release().catch(() => {}));
}
