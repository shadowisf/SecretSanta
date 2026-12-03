import type { ReactNode } from "react";

/** A cream paper card held down by a strip (or two) of washi tape. Colors follow the round's look. */
export function PaperCard({
  children,
  className = "",
  tape = "var(--color-mustard)",
  tilt = 0,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  tape?: string | null;
  tilt?: number;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag
      className={`paper-card ${className}`}
      style={tilt ? { rotate: `calc(${tilt}deg * var(--tilt))` } : undefined}
    >
      {tape && (
        <span
          aria-hidden="true"
          className="washi -top-3 left-1/2 -translate-x-1/2 rotate-[calc(-3deg*var(--tilt))]"
          style={{ backgroundColor: tape }}
        />
      )}
      <div className="relative">{children}</div>
    </Tag>
  );
}

export function Heart({
  className = "",
  color = "var(--color-berry)",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 22 22" className={className} aria-hidden="true">
      <path
        d="M11 18s-7-4.4-7-9.2A3.8 3.8 0 0 1 11 6.6a3.8 3.8 0 0 1 7 2.2C18 13.6 11 18 11 18z"
        fill={color}
      />
    </svg>
  );
}

/** A little sewing button, for decoration. */
export function Button({
  className = "",
  color = "var(--color-pine)",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill={color} />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="rgb(255 255 255 / .35)" strokeWidth="1" />
      {[
        [9, 9],
        [15, 9],
        [9, 15],
        [15, 15],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="rgb(0 0 0 / .35)" />
      ))}
    </svg>
  );
}

/** Small hand-made label, like a strip of tape with writing on it. */
export function TapeLabel({
  children,
  color = "var(--color-mustard)",
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <span
      className="inline-block rotate-[calc(-2deg*var(--tilt))] px-3 py-1 text-xs font-extrabold tracking-[0.18em] text-on-highlight uppercase shadow-[0_1px_2px_rgb(var(--shadow-tint)/0.25)]"
      style={{ backgroundColor: color }}
    >
      {children}
    </span>
  );
}
