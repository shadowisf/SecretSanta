"use client";

import { useAnimate } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import type { Receiver } from "@santa/shared";
import { celebrate } from "@/lib/confetti";
import { GiftTag } from "../GiftTag";
import { RISE_START } from "../ParcelArt";

/**
 * How fast the card rises out of the box, in gift widths per second. Tied to the gift's width (the
 * same for every theme), not the card's height or width, so short cards like the ticket and the
 * smaller card from the gift bag rise at the same pace as the rest.
 */
const RISE_SPEED = 1.73;
/** How much of the card is still inside the box when the rise ends and the zoom takes over. */
const TUCKED = 0.35;

/**
 * Direct style writes on page elements, which have to land before the browser paints. They aren't
 * React state, so they live outside the component.
 */
function setStyles(el: HTMLElement, styles: Partial<CSSStyleDeclaration>) {
  Object.assign(el.style, styles);
}

/**
 * The name card's whole reveal as ONE element and ONE animation, so nothing is handed over or
 * re-rendered mid-motion (that's what made the earlier two-card version skip frames):
 *
 *   rises out of the box (clipped at the rim, so it comes from inside) → zooms into its final spot
 *
 * It floats above the page (position: fixed). Its final spot is read from `targetRef`, an
 * invisible copy of the card laid out exactly where the static reveal will show it, so when the
 * animation ends the page can swap to that layout with nothing moving.
 */
export function RisingCard({
  receiver,
  mouthRef,
  targetRef,
  tableRef,
  detailsRef,
  onDone,
}: {
  receiver: Receiver;
  /** The marker on the open box's rim (see ParcelArt). */
  mouthRef: React.RefObject<HTMLDivElement | null>;
  /** The invisible copy of the card at its final position. */
  targetRef: React.RefObject<HTMLDivElement | null>;
  /** The details card, already laid out below the final spot; it slides in as the box fades. */
  detailsRef: React.RefObject<HTMLElement | null>;
  /** The parcel table, which drops a little and fades as the zoom starts. */
  tableRef: React.RefObject<HTMLElement | null>;
  onDone: () => void;
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  // A full-screen layer around the card that hides everything below the box rim, along a flat
  // screen line, so no part of the card ever shows in front of the box as it comes out.
  const rimClip = useRef<HTMLDivElement>(null);
  // Latest callback without re-running the animation effect when the parent re-renders.
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });

  useLayoutEffect(() => {
    const el = scope.current;
    const layer = rimClip.current;
    const mouth = mouthRef.current?.getBoundingClientRect();
    const target = targetRef.current?.getBoundingClientRect();
    if (!el || !layer || !mouth || !target) return;

    // Sit at the final spot (the layer covers the viewport, so these are screen coordinates);
    // transforms move it from the box to there, around its centre.
    setStyles(el, {
      position: "absolute",
      left: `${target.left}px`,
      top: `${target.top}px`,
      width: `${target.width}px`,
      transformOrigin: "50% 50%",
    });

    // In the box the card is as wide as the rim marker; everything about it scales with width.
    const scale = mouth.width / target.width;
    const smallH = target.height * scale;
    const centreY = (top: number) => top + smallH / 2 - (target.top + target.height / 2);
    const dx = mouth.left + mouth.width / 2 - (target.left + target.width / 2);
    const dyHidden = centreY(mouth.top); // top at the rim: entirely inside the box
    // Where the rise ends: partly out, the rest still inside the box.
    const dyOut = centreY(mouth.top - (1 - TUCKED) * smallH);

    // Everything below the rim is hidden until the card has popped out, then the clip lets go.
    const belowRim = `inset(0px 0px ${Math.max(0, window.innerHeight - mouth.top)}px 0px)`;
    const noClip = "inset(0px 0px 0px 0px)";
    setStyles(layer, { clipPath: belowRim });
    setStyles(el, { transform: `translate(${dx}px, ${dyHidden}px) scale(${scale})` });

    // One motion with two beats: a steady rise out of the box, then a zoom that starts at exactly
    // the rise's speed (its curve's opening slope is set for that) and ends with a bouncy overshoot.
    // The zoom keeps the rise's pace: its length is set so it covers its distance at about that
    // speed (with room to ease to a stop at the end), and its curve starts at exactly it.
    // The rim marker sits inside the gift's drawing, which is as wide as the gift.
    const giftWidth = mouthRef.current?.parentElement?.getBoundingClientRect().width ?? mouth.width;
    const riseSpeed = RISE_SPEED * giftWidth;
    const RISE = Math.abs(dyHidden - dyOut) / riseSpeed;
    const zoomDistance = Math.max(1, Math.abs(dyOut));
    const ZOOM = Math.min(0.7, Math.max(0.35, (1.25 * zoomDistance) / riseSpeed));
    const total = RISE + ZOOM;
    // Movement: starts at exactly the rise's speed and only slows from there (no overshoot, which
    // would speed it up right after the hand-off).
    const slope = (riseSpeed * ZOOM) / zoomDistance;
    // With its second handle at x ≥ 1/slope the curve's speed only ever falls from there, so the
    // zoom never surges ahead of the rise mid-way.
    const moveEase = [
      0.25,
      0.25 * slope,
      Math.min(0.95, Math.max(0.6, 1 / slope + 0.02)),
      1,
    ] as const;
    const beats = { delay: RISE_START, duration: total, times: [0, RISE / total, 1] };
    animate(
      el,
      { x: [dx, dx, 0], y: [dyHidden, dyOut, 0] },
      { ...beats, ease: ["linear", moveEase] },
    );
    // The size grows straight to full and eases to a stop: no overshoot, so nothing shrinks back
    // at the end.
    animate(el, { scale: [scale, scale, 1] }, { ...beats, ease: ["linear", "easeOut"] });
    // The rim hides whatever is still below it during the rise. As the zoom starts and the box
    // drops away, the hidden region slides down off the screen at the box's pace, so the rest of
    // the card is revealed progressively (on screens where it ends up lower than the rim too)
    // instead of staying cut off and then popping in.
    const reveal = 0.55;
    animate(
      layer,
      { clipPath: [belowRim, belowRim, noClip] },
      {
        delay: RISE_START,
        duration: RISE + reveal,
        times: [0, RISE / (RISE + reveal), 1],
        ease: ["linear", [0.4, 0, 0.2, 1]],
      },
    );

    // As the zoom starts, in one step: the open box (with the table) drops a little and fades
    // away while the details card slides up into its place. Scheduled now with a delay, like the
    // card, so nothing extra has to start mid-motion.
    const swapStep = { delay: RISE_START + RISE, duration: 0.55, ease: [0.4, 0, 0.2, 1] } as const;
    if (tableRef.current) animate(tableRef.current, { y: [0, 70], opacity: [1, 0] }, swapStep);
    if (detailsRef.current) animate(detailsRef.current, { y: [80, 0], opacity: [0, 1] }, swapStep);

    // The confetti bursts as the zoom starts (it's drawn off the main thread; see lib/confetti).
    const timers = [
      setTimeout(() => void celebrate(), (RISE_START + RISE) * 1000),
      setTimeout(() => done.current(), (RISE_START + total) * 1000 + 20),
    ];
    return () => timers.forEach(clearTimeout);
  }, [animate, detailsRef, mouthRef, scope, tableRef, targetRef]);

  return (
    <div ref={rimClip} className="pointer-events-none fixed inset-0 z-50" aria-hidden="true">
      <div ref={scope} className="will-change-transform">
        <GiftTag name={receiver.name} color={receiver.color} />
      </div>
    </div>
  );
}
