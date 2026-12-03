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
    case "bell":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 3.5c-3.6 0-6 2.8-6 6.3v4.5L4 17.5h16l-2-3.2V9.8c0-3.5-2.4-6.3-6-6.3z"
            style={fill}
          />
          <circle cx="12" cy="19.6" r="2" style={fill} />
          <path
            d="M9 7.5c.6-1 1.6-1.5 2.6-1.6"
            fill="none"
            stroke="rgb(255 255 255 / .5)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      );
    case "tree":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 2.5 6.5 9.5h3L5 15.5h4L4.5 20.5h15L15 15.5h4l-4.5-6h3z" style={fill} />
          <rect x="10.5" y="20" width="3" height="2.5" rx=".5" fill="rgb(0 0 0 / .35)" />
        </svg>
      );
    case "holly":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M11 13C8 13 5 11 3 7c2 .2 3-.6 3.6-1.8.6 1.2 1.6 1.9 3 1.6-.4 1.4.2 2.6 1.4 3.2zM13 13c3 0 6-2 8-6-2 .2-3-.6-3.6-1.8-.6 1.2-1.6 1.9-3 1.6.4 1.4-.2 2.6-1.4 3.2z"
            style={{ fill: "var(--color-pine)" }}
          />
          <circle cx="10" cy="16" r="2.6" style={fill} />
          <circle cx="14.2" cy="16.4" r="2.6" style={fill} />
          <circle cx="12" cy="13" r="2.6" style={fill} />
        </svg>
      );
    case "crescent":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A7 7 0 0 1 15.5 3.5z" style={fill} />
          <path
            d="m18 6 .7 1.6 1.7.2-1.3 1.1.4 1.7-1.5-.9-1.5.9.4-1.7-1.3-1.1 1.7-.2z"
            style={{ fill: "var(--color-mustard)" }}
          />
        </svg>
      );
    case "diya":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 3c1.8 2.4 2.2 4.2 1.2 5.5-.6.8-1.8.8-2.4 0-1-1.3-.6-3.1 1.2-5.5z"
            style={{ fill: "var(--color-mustard)" }}
          />
          <path d="M3 12h18c-.6 4.4-4.4 7.5-9 7.5S3.6 16.4 3 12z" style={fill} />
          <path
            d="M6 15h12"
            fill="none"
            stroke="rgb(255 255 255 / .45)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "coin":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" style={fill} />
          <circle
            cx="12"
            cy="12"
            r="6.8"
            fill="none"
            stroke="rgb(255 255 255 / .4)"
            strokeWidth="1"
          />
          <rect x="9.6" y="9.6" width="4.8" height="4.8" rx=".6" fill="rgb(0 0 0 / .3)" />
        </svg>
      );
    case "pumpkin":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12.5 5.5c.3-1.5 1.2-2.5 2.6-2.8"
            fill="none"
            style={{ stroke: "var(--color-pine)" }}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <ellipse cx="12" cy="13.5" rx="9" ry="7.5" style={fill} />
          <path
            d="M12 6.5v14M8 7.5c-1.6 3.5-1.6 8.5 0 12M16 7.5c1.6 3.5 1.6 8.5 0 12"
            fill="none"
            stroke="rgb(0 0 0 / .2)"
            strokeWidth="1.2"
          />
        </svg>
      );
    case "balloon":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="9.5" rx="6.5" ry="7.5" style={fill} />
          <path d="M11 17h2l-1 1.6z" style={fill} />
          <path
            d="M12 18.5c-1.5 1.5 1.5 2.5 0 4"
            fill="none"
            stroke="rgb(0 0 0 / .35)"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <ellipse cx="9.5" cy="6.8" rx="1.4" ry="2.2" fill="rgb(255 255 255 / .45)" />
        </svg>
      );
    case "firework":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <g style={stroke} strokeWidth="2" strokeLinecap="round">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <path key={a} d="M12 5.5V2.5" transform={`rotate(${a} 12 12)`} />
            ))}
          </g>
          <circle cx="12" cy="12" r="2.6" style={{ fill: "var(--color-mustard)" }} />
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
