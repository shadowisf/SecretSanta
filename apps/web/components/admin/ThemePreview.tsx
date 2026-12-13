"use client";

import { useEffect, useRef, useState } from "react";
import type { Look } from "@santa/shared";
import { LookContext, lookStyle } from "@/lib/look";
import { Bullet } from "../Bullet";
import { PaperCard, TapeLabel } from "../Craft";
import { GiftTag } from "../GiftTag";
import { ParcelArt } from "../ParcelArt";
import { Snowfall } from "../Snowfall";

/**
 * A small page in a theme: its gifts, name card, a taped card with a gift idea, and buttons. Styled
 * only inside this box. Used by the theme editor and the round forms.
 */
export function ThemePreview({
  look,
  title,
  styled = true,
}: {
  look: Look | null;
  /** The big line on the card (defaults to the theme's gift-ideas heading). */
  title?: string;
  /** False while the theme's colors aren't valid yet (the editor). */
  styled?: boolean;
}) {
  // The preview only ever grows while it's on screen: if hovering a shorter theme shrank it, the
  // form (and the open dropdown with it) would jump, putting a different option under the mouse.
  const content = useRef<HTMLDivElement>(null);
  const [tallest, setTallest] = useState(0);
  useEffect(() => {
    const el = content.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setTallest((t) => Math.max(t, el.offsetHeight)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="self-start md:sticky md:top-6" style={{ minHeight: tallest || undefined }}>
      <div ref={content}>
        <p className="label">Preview</p>
        {!look ? (
          <div className="grid min-h-[30rem] place-items-center rounded-2xl bg-well/50 p-4 text-center text-sm text-ink-soft">
            Choose a theme to see it here.
          </div>
        ) : (
          <LookContext.Provider value={look}>
            <div
              className="relative overflow-hidden rounded-2xl bg-kraft p-4 text-ink"
              style={styled ? lookStyle(look) : {}}
            >
              <Snowfall contained />
              <div className="mx-auto grid w-40 grid-cols-2 gap-1">
                {[0, 1, 2, 3].map((v) => (
                  <div
                    key={v}
                    style={{ rotate: look.touches.giftTilt ? `${[-4, 3, -2, 5][v]}deg` : "0deg" }}
                  >
                    <ParcelArt variant={v} />
                  </div>
                ))}
              </div>
              <div className="mx-auto mt-3 w-36">
                <GiftTag name="Les" color={null} />
              </div>
              <PaperCard
                as="div"
                className="mt-6 px-4 pt-6 pb-4 text-center"
                tape="var(--color-berry)"
                tilt={-1}
              >
                <TapeLabel>Secret Santa</TapeLabel>
                <p className="font-hand mt-2 text-2xl leading-tight font-bold text-berry">
                  {title || look.ideasTitle || look.name || "Your theme"}
                </p>
                <p className="mt-1 font-body text-sm text-ink-soft">
                  {look.ideasIntro || "One holds your giftee's name."}
                </p>
                <p className="mt-3 flex items-start gap-2 rounded-lg border-2 [border-style:var(--stitch)] border-ink/20 bg-well/50 px-3 py-2 text-left text-sm font-semibold">
                  <Bullet color="var(--color-berry)" className="h-5 w-5 shrink-0" />
                  {look.ideas[0] ?? "A gift idea"}
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <span className="rounded-lg bg-berry px-3 py-1 text-sm font-bold text-on-accent">
                    Join
                  </span>
                  <span className="rounded-lg bg-pine px-3 py-1 text-sm font-bold text-on-accent">
                    Skip
                  </span>
                </div>
              </PaperCard>
            </div>
          </LookContext.Provider>
        )}
      </div>
    </div>
  );
}
