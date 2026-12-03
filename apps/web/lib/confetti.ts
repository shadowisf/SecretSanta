const COLORS = ["#C8414B", "#2F5D50", "#E2A73B", "#FDF6EC", "#D9B98C"];
const HEART =
  "M167 72c19-38 37-56 75-56 42 0 76 33 76 75 0 76-76 151-151 227-76-76-151-151-151-227 0-42 33-75 75-75 38 0 57 18 76 56z";

type Confetti = typeof import("canvas-confetti");
type Fire = ReturnType<Confetti["create"]>;
let ready: Promise<{ confetti: Fire; heart: ReturnType<Confetti["shapeFromPath"]> }> | null = null;

/**
 * Gets the burst ready ahead of time: loads the library, builds the heart shape, and sets up a
 * full-screen canvas that's drawn by a Web Worker. Doing that work at the moment of the burst (and
 * drawing on the main thread) stalled whatever was animating, so call this early, e.g. on pick.
 */
export function prepareCelebration() {
  ready ??= import("canvas-confetti").then(({ default: lib }) => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "60",
    });
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    return {
      confetti: lib.create(canvas, {
        resize: true,
        useWorker: true,
        disableForReducedMotion: true,
      }),
      heart: lib.shapeFromPath({ path: HEART }),
    };
  });
  return ready;
}

/** A burst of paper hearts and confetti in the palette colors. Does nothing for reduced motion. */
export async function celebrate() {
  const { confetti, heart } = await prepareCelebration();
  const base = { colors: COLORS };
  void confetti({
    ...base,
    particleCount: 45,
    spread: 80,
    scalar: 1.8,
    shapes: [heart],
    origin: { y: 0.5 },
    gravity: 0.8,
  });
  void confetti({
    ...base,
    particleCount: 110,
    spread: 120,
    startVelocity: 42,
    origin: { y: 0.55 },
  });
  setTimeout(() => {
    void confetti({
      ...base,
      particleCount: 30,
      angle: 60,
      spread: 60,
      shapes: [heart],
      scalar: 1.4,
      origin: { x: 0, y: 0.7 },
    });
    void confetti({
      ...base,
      particleCount: 30,
      angle: 120,
      spread: 60,
      shapes: [heart],
      scalar: 1.4,
      origin: { x: 1, y: 0.7 },
    });
  }, 250);
}
