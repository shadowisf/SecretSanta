"use client";

import type { BulletStyle } from "@santa/shared";
import { useCurrentLook } from "@/lib/look";
import { Button } from "./Craft";

const STAR = "M12 2.5l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 16.9 6.3 20l1.2-6.4-4.7-4.4 6.4-.8z";

/** A small decorative marker for list items, in the round look's style (see BULLET_STYLES). */
export function Bullet({
  color,
  className = "h-6 w-6 shrink-0",
}: {
  color: string;
  className?: string;
}) {
  const style: BulletStyle = useCurrentLook()?.bullet ?? "dot";
  // Colors go in `style`: SVG attributes don't reliably take CSS variables.
  const fill = { fill: color };
  const stroke = { stroke: color };
  switch (style) {
    case "button":
      return <Button className={className} color={color} />;
    case "star":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d={STAR} style={fill} strokeLinejoin="round" />
        </svg>
      );
    case "snowflake":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g style={stroke} strokeWidth="2" strokeLinecap="round" fill="none">
            {[0, 60, 120].map((a) => (
              <g key={a} transform={`rotate(${a} 12 12)`}>
                <path d="M12 2.5v19" />
                <path d="M9 5l3 3 3-3M9 19l3-3 3 3" />
              </g>
            ))}
          </g>
        </svg>
      );
    case "bauble":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect
            x="9.5"
            y="2.5"
            width="5"
            height="4"
            rx="1"
            style={{ fill: "var(--color-mustard)" }}
          />
          <circle cx="12" cy="14" r="8" style={fill} />
          <circle cx="9" cy="11" r="2" fill="rgb(255 255 255 / .45)" />
        </svg>
      );
    case "peppermint":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#ffffff" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <path
              key={a}
              d="M12 12 L12 2 A10 10 0 0 1 17 3.3 Z"
              transform={`rotate(${a} 12 12)`}
              style={fill}
            />
          ))}
          <circle cx="12" cy="12" r="10" fill="none" stroke="rgb(0 0 0 / .12)" />
        </svg>
      );
    case "heart":
      return (
        <svg viewBox="0 0 22 22" className={className} aria-hidden="true">
          <path
            d="M11 18s-7-4.4-7-9.2A3.8 3.8 0 0 1 11 6.6a3.8 3.8 0 0 1 7 2.2C18 13.6 11 18 11 18z"
            style={fill}
          />
        </svg>
      );
    case "gem":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6 4h12l4 5-10 12L2 9z" style={fill} />
          <path
            d="M2 9h20M8.5 4L12 21l3.5-17M6 4l2.5 5h7L18 4"
            fill="none"
            stroke="rgb(255 255 255 / .4)"
            strokeWidth="1"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="5.5" style={fill} />
        </svg>
      );
  }
}
