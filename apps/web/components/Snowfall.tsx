/**
 * Snowflakes drifting down behind the page, for looks with the "Falling snow" touch. It's always
 * in the page and switched on or off by the look's `--snow` variable, so it follows theme changes
 * live. The flakes are placed by a fixed formula (not random), so the server and the browser draw
 * the same ones. Hidden for people who prefer reduced motion.
 */
const FLAKES = Array.from({ length: 42 }, (_, i) => {
  // A cheap, steady scatter: the same numbers every time.
  const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;
  return {
    left: `${(r(1) * 100).toFixed(2)}%`,
    size: 3 + r(2) * 6,
    fall: 9 + r(3) * 11,
    sway: 3 + r(4) * 4,
    delay: -r(5) * 20,
    opacity: 0.45 + r(6) * 0.5,
  };
});

export function Snowfall({ contained = false }: { contained?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`snowfall pointer-events-none overflow-hidden ${
        contained ? "absolute inset-0 rounded-[inherit]" : "fixed inset-0 -z-10"
      }`}
    >
      {(contained ? FLAKES.slice(0, 18) : FLAKES).map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: f.left,
            animationDuration: `${f.fall}s`,
            animationDelay: `${f.delay}s`,
          }}
        >
          <span
            style={{
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.sway}s`,
              animationDelay: `${f.delay}s`,
            }}
          />
        </span>
      ))}
    </div>
  );
}
