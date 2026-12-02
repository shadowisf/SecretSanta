const COLORS = ["#C8414B", "#2F5D50", "#E2A73B", "#FDF6EC", "#D9B98C"];
const HEART =
  "M167 72c19-38 37-56 75-56 42 0 76 33 76 75 0 76-76 151-151 227-76-76-151-151-151-227 0-42 33-75 75-75 38 0 57 18 76 56z";

/** A burst of paper hearts and confetti in the palette colours. Does nothing for reduced motion. */
export async function celebrate() {
  const { default: confetti } = await import("canvas-confetti");
  const heart = confetti.shapeFromPath({ path: HEART });
  const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 60 };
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
