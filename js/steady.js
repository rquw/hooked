// Two things a host needs that a normal page does not.

/** Calls draw whenever the screen wants a picture. When another window covers the game the browser stops asking.
    Then a clock in the background takes over, so nobody who plays from somewhere else has to wait. */
export function steady(draw, needed = () => false) {
  let id = 0, last = performance.now(), w = null; const f = t => { id = requestAnimationFrame(f); last = performance.now(); draw(t); }; id = requestAnimationFrame(f);
  try { const u = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 33)"], { type: "text/javascript" })); w = new Worker(u); w.onmessage = () => { if (performance.now() - last > (document.hidden ? 100 : 1000) && needed()) draw(performance.now()); }; } catch {}
  return () => { cancelAnimationFrame(id); w?.terminate(); };
}

/** Keeps the screen on. When everybody plays with a phone, nobody touches the computer. */
export function awake(signal) {
  let lock = null, asked = false; const ask = async () => { if (asked || document.hidden || signal.aborted || lock && !lock.released) return; asked = true; try { lock = await navigator.wakeLock.request("screen"); if (signal.aborted) lock.release(); } catch {} asked = false; };
  ask(); for (const e of ["visibilitychange", "pointerdown", "keydown"]) document.addEventListener(e, ask, { signal }); signal.addEventListener("abort", () => lock?.release().catch(() => {}));
}
