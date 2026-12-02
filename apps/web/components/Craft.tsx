import type { ReactNode } from "react";

/** A cream paper card held down by a strip (or two) of washi tape. */
export function PaperCard({
  children,
  className = "",
  tape = "#E2A73B",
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
    <Tag className={`paper-card ${className}`} style={tilt ? { rotate: `${tilt}deg` } : undefined}>
      {tape && (
        <span
          aria-hidden="true"
          className="washi -top-3 left-1/2 -translate-x-1/2 -rotate-3"
          style={{ backgroundColor: tape }}
        />
      )}
      <div className="relative">{children}</div>
    </Tag>
  );
}

export function Heart({
  className = "",
  color = "#C8414B",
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
  color = "#2F5D50",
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
  color = "#E2A73B",
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <span
      className="inline-block -rotate-2 px-3 py-1 text-xs font-extrabold tracking-[0.18em] text-ink uppercase shadow-[0_1px_2px_rgb(59_47_42/0.25)]"
      style={{ backgroundColor: color }}
    >
      {children}
    </span>
  );
}
