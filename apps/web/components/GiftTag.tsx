"use client";

import type { CardStyle } from "@santa/shared";
import { useCurrentLook } from "@/lib/look";

interface Props {
  name: string;
  color: string | null;
}

/**
 * The card with the giftee's name that rises out of the gift. Each look picks its own kind (a
 * luggage tag, a postcard, a sealed letter, an ornament…; see CARD_STYLES).
 *
 * Everything is sized in container-width units (cqw), so a card looks identical at any width: the
 * small one rising out of the parcel and the big reveal card are the same drawing, which lets the
 * reveal zoom from one to the other without a visible swap.
 */
export function GiftTag({ name, color }: Props) {
  const style: CardStyle = useCurrentLook()?.card ?? "card";
  const accent = color ?? "var(--color-pine)";
  // Unknown card styles fall back to the plain card rather than breaking the page.
  const Card = CARDS[style] ?? CARDS.card;
  return (
    // The container is this outer wrapper; everything inside (padding included) is sized in cqw
    // against it. An element's own padding can't use its own cqw, hence the extra wrapper.
    <div className="@container w-full">
      <Card name={name} accent={accent} />
    </div>
  );
}

type CardProps = { name: string; accent: string };

const SHADOW = "shadow-[0_10px_24px_-8px_rgb(0_0_0/0.45)]";
/** Drop shadows that follow clipped or masked shapes. */
const DROP = "drop-shadow-[0_8px_14px_rgb(0_0_0/0.3)]";

function Label({ className = "text-ink-soft", children = "You're gifting" }) {
  return (
    <p className={`text-[4.2cqw] font-bold tracking-[0.2em] uppercase ${className}`}>{children}</p>
  );
}

function Name({ name, className = "text-berry" }: { name: string; className?: string }) {
  return (
    <p
      className={`font-hand mt-[1cqw] text-[22cqw] leading-none font-bold break-words ${className}`}
    >
      {name}
    </p>
  );
}

function Squiggle({ color }: { color: string }) {
  return (
    <svg
      className="mx-auto mt-[2.5cqw] h-[4.5cqw] w-[32cqw]"
      viewBox="0 0 90 14"
      aria-hidden="true"
    >
      <path
        d="M2 8 C 14 2, 22 12, 34 6 S 56 2, 66 8 S 82 10, 88 5"
        fill="none"
        style={{ stroke: color }}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const CARDS: Record<CardStyle, (p: CardProps) => React.ReactNode> = {
  /** A clean, rounded card with a thin accent bar. */
  card: ({ name, accent }) => (
    <div
      className={`relative overflow-hidden rounded-[4cqw] bg-cream px-[6cqw] pt-[12cqw] pb-[11cqw] text-center ${SHADOW}`}
    >
      <span className="absolute inset-x-0 top-0 h-[2cqw]" style={{ background: accent }} />
      <Label />
      <Name name={name} />
    </div>
  ),

  /** A luggage-style gift tag with a ribbon loop through the hole. */
  tag: ({ name, accent }) => (
    <div className="relative pt-[9cqw]">
      {/* ribbon loop through the hole (inside the box so clip-paths don't cut it off) */}
      <svg
        className="absolute top-0 left-1/2 h-[19cqw] w-[16cqw] -translate-x-1/2"
        viewBox="0 0 40 36"
        aria-hidden="true"
      >
        <path
          d="M20 30 C 6 22, 6 4, 20 6 C 34 4, 34 22, 20 30"
          fill="none"
          style={{ stroke: accent }}
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <div
        className={`relative w-full bg-cream px-[6cqw] pt-[17cqw] pb-[9cqw] text-center ${SHADOW}`}
        style={{
          clipPath: "polygon(22% 0, 78% 0, 100% 16%, 100% 100%, 0 100%, 0 16%)",
          backgroundImage:
            "linear-gradient(transparent 0 calc(100% - 4cqw), color-mix(in srgb, var(--color-berry) 15%, transparent) 0)",
        }}
      >
        {/* reinforced hole */}
        <span
          className="absolute top-[4.5cqw] left-1/2 h-[8cqw] w-[8cqw] -translate-x-1/2 rounded-full border-[1.6cqw] bg-kraft"
          style={{ borderColor: accent }}
          aria-hidden="true"
        />
        <Label />
        <Name name={name} />
        <Squiggle color={accent} />
      </div>
    </div>
  ),

  /** A postcard with airmail edging, a stamp and a postmark. */
  postcard: ({ name, accent }) => (
    <div
      className={`rounded-[2cqw] p-[2.2cqw] ${SHADOW}`}
      style={{
        background:
          "repeating-linear-gradient(-45deg, var(--color-berry) 0 3cqw, var(--color-cream) 3cqw 5cqw, var(--color-pine) 5cqw 8cqw, var(--color-cream) 8cqw 10cqw)",
      }}
    >
      <div className="relative rounded-[1cqw] bg-cream px-[6cqw] pt-[23cqw] pb-[9cqw] text-center">
        {/* stamp, with a scalloped edge */}
        <span
          className="absolute top-[4cqw] right-[5cqw] grid h-[17cqw] w-[14cqw] place-items-center"
          style={{
            background: accent,
            mask: "radial-gradient(circle, transparent 0.9cqw, #000 1cqw) -1.2cqw -1.2cqw/2.4cqw 2.4cqw, linear-gradient(#000, #000) center/calc(100% - 2.4cqw) calc(100% - 2.4cqw) no-repeat",
          }}
          aria-hidden="true"
        >
          <span className="text-[8cqw] leading-none text-white/85">★</span>
        </span>
        {/* postmark */}
        <span
          className="absolute top-[6cqw] right-[15cqw] h-[13cqw] w-[13cqw] rounded-full border-[0.6cqw] border-ink/35"
          aria-hidden="true"
        >
          <span className="absolute inset-[2cqw] rounded-full border-[0.4cqw] border-ink/25" />
        </span>
        <span
          className="absolute top-[11.5cqw] right-[2cqw] h-[2cqw] w-[24cqw] border-y-[0.5cqw] border-ink/25"
          aria-hidden="true"
        />
        {/* handwritten greeting, under the stamp */}
        <p className="font-hand text-left text-[8.5cqw] leading-tight font-bold whitespace-nowrap text-ink">
          Dear Secret Santa,
        </p>
        <Label className="mt-[5cqw]" />
        <Name name={name} />
        <span className="mx-auto mt-[4cqw] block h-[0.5cqw] w-[60%] bg-ink/15" aria-hidden="true" />
      </div>
    </div>
  ),

  /** An envelope with its flap folded down and a wax seal. */
  letter: ({ name }) => (
    <div
      className={`relative overflow-hidden rounded-[2cqw] bg-cream px-[6cqw] pt-[36cqw] pb-[10cqw] text-center ${SHADOW}`}
    >
      <span
        className="absolute inset-x-0 top-0 h-[30cqw]"
        style={{
          clipPath: "polygon(0 0, 100% 0, 50% 100%)",
          background: "color-mix(in srgb, var(--color-ink) 9%, var(--color-cream))",
        }}
        aria-hidden="true"
      />
      {/* wax seal */}
      <span
        className="absolute top-[21cqw] left-1/2 grid h-[15cqw] w-[15cqw] -translate-x-1/2 place-items-center rounded-full bg-berry shadow-[0_0.6cqw_0_rgb(0_0_0/0.2)]"
        style={{ borderRadius: "48% 52% 46% 54% / 52% 46% 54% 48%" }}
        aria-hidden="true"
      >
        <span className="grid h-[10cqw] w-[10cqw] place-items-center rounded-full border-[0.6cqw] border-white/30 text-[6cqw] leading-none text-white/80">
          ♥
        </span>
      </span>
      <Label />
      <Name name={name} />
    </div>
  ),

  /** A glossy Christmas bauble on a hook. */
  ornament: ({ name }) => (
    <div className={`relative pt-[16cqw] ${DROP}`}>
      <svg
        className="absolute top-0 left-1/2 h-[11cqw] w-[10cqw] -translate-x-1/2"
        viewBox="0 0 20 22"
        aria-hidden="true"
      >
        <path
          d="M10 21 C 2 16, 4 2, 10 2 C 16 2, 17 9, 12 11"
          fill="none"
          style={{ stroke: "var(--color-ink)" }}
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity=".55"
        />
      </svg>
      {/* cap */}
      <span
        className="absolute top-[9cqw] left-1/2 h-[9cqw] w-[20cqw] -translate-x-1/2 rounded-t-[2cqw] rounded-b-[1cqw]"
        style={{
          background:
            "repeating-linear-gradient(90deg, var(--color-mustard) 0 2cqw, color-mix(in srgb, var(--color-mustard) 70%, #000) 2cqw 3cqw)",
        }}
        aria-hidden="true"
      />
      <div
        className="relative mx-auto grid aspect-square w-[92%] place-content-center rounded-full px-[10cqw] text-center"
        style={{
          background:
            "radial-gradient(circle at 32% 28%, rgb(255 255 255 / .55) 0 6%, transparent 24%), radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--color-berry) 80%, #fff), var(--color-berry) 60%, color-mix(in srgb, var(--color-berry) 70%, #000))",
        }}
      >
        <Label className="text-on-accent/80" />
        <Name name={name} className="text-on-accent" />
      </div>
    </div>
  ),

  /** An "admit one" ticket with notched sides and a perforated stub. */
  ticket: ({ name, accent }) => (
    <div className={DROP}>
      <div
        className="relative bg-cream px-[10cqw] pb-[9cqw] text-center"
        style={{
          mask: "radial-gradient(circle at 0 16cqw, transparent 4cqw, #000 4.2cqw) left/51% 100% no-repeat, radial-gradient(circle at 100% 16cqw, transparent 4cqw, #000 4.2cqw) right/51% 100% no-repeat",
        }}
      >
        <p
          className="-mx-[10cqw] mb-[8cqw] py-[3cqw] text-[4.5cqw] font-extrabold tracking-[0.3em] text-on-accent uppercase"
          style={{
            background: `repeating-linear-gradient(-45deg, ${accent} 0 4cqw, var(--color-berry) 4cqw 8cqw)`,
          }}
        >
          Admit one
        </p>
        <Label />
        <Name name={name} />
        <span
          className="absolute inset-x-[6cqw] top-[16cqw] border-t-[0.6cqw] border-dashed border-ink/20"
          aria-hidden="true"
        />
      </div>
    </div>
  ),

  /** A gingerbread cookie with dotted icing piped round the edge. */
  cookie: ({ name }) => (
    <div
      className={`relative rounded-[12cqw] px-[9cqw] pt-[14cqw] pb-[13cqw] text-center ${SHADOW}`}
      style={{
        background:
          "radial-gradient(circle at 30% 25%, rgb(255 255 255 / .12), transparent 50%), color-mix(in srgb, var(--color-kraft) 45%, #8a5228)",
      }}
    >
      <span
        className="absolute inset-[3.5cqw] rounded-[9cqw] border-[1.6cqw] border-dotted border-white/90"
        aria-hidden="true"
      />
      {/* gumdrop buttons */}
      <span
        className="absolute top-[6.5cqw] left-1/2 flex -translate-x-1/2 gap-[3cqw]"
        aria-hidden="true"
      >
        <span className="h-[3.5cqw] w-[3.5cqw] rounded-full bg-berry" />
        <span className="h-[3.5cqw] w-[3.5cqw] rounded-full bg-pine" />
        <span className="h-[3.5cqw] w-[3.5cqw] rounded-full bg-mustard" />
      </span>
      <Label className="text-white/85" />
      <Name name={name} className="text-white [text-shadow:0_0.6cqw_0_rgb(0_0_0/0.25)]" />
    </div>
  ),

  /** A frosted-glass card with snowflakes in the corners. */
  frosted: ({ name, accent }) => (
    <div
      className={`relative overflow-hidden rounded-[5cqw] border-[0.8cqw] border-white/70 px-[6cqw] pt-[13cqw] pb-[12cqw] text-center ${SHADOW}`}
      style={{
        background:
          "linear-gradient(160deg, color-mix(in srgb, var(--color-cream) 96%, #fff), color-mix(in srgb, var(--color-cream) 82%, var(--color-pine)))",
      }}
    >
      {[
        "top-[3cqw] left-[4cqw] h-[11cqw] w-[11cqw]",
        "right-[4cqw] bottom-[3cqw] h-[9cqw] w-[9cqw]",
        "top-[5cqw] right-[8cqw] h-[6cqw] w-[6cqw]",
      ].map((pos) => (
        <svg
          key={pos}
          viewBox="0 0 24 24"
          className={`absolute ${pos} opacity-60`}
          aria-hidden="true"
        >
          <g style={{ stroke: accent }} strokeWidth="1.6" strokeLinecap="round" fill="none">
            {[0, 60, 120].map((a) => (
              <g key={a} transform={`rotate(${a} 12 12)`}>
                <path d="M12 2v20" />
                <path d="M9 5l3 3 3-3M9 19l3-3 3 3" />
              </g>
            ))}
          </g>
        </svg>
      ))}
      <Label />
      <Name name={name} />
    </div>
  ),

  /** A parchment scroll between two wooden rollers. */
  scroll: ({ name, accent }) => {
    const roller =
      "linear-gradient(to bottom, color-mix(in srgb, var(--color-kraft-dark) 55%, #fff), var(--color-kraft-dark) 55%, color-mix(in srgb, var(--color-kraft-dark) 60%, #000))";
    return (
      <div className={`relative ${DROP}`}>
        <span
          className="relative z-10 block h-[7cqw] rounded-full"
          style={{ background: roller }}
        />
        <div
          className="mx-[4cqw] -my-[2cqw] px-[7cqw] pt-[11cqw] pb-[11cqw] text-center"
          style={{
            background:
              "linear-gradient(to bottom, rgb(0 0 0 / .08), transparent 12%, transparent 88%, rgb(0 0 0 / .08)), color-mix(in srgb, var(--color-cream) 82%, #c9a66b)",
          }}
        >
          <Label />
          <Name name={name} />
          <Squiggle color={accent} />
        </div>
        <span
          className="relative z-10 block h-[7cqw] rounded-full"
          style={{ background: roller }}
        />
      </div>
    );
  },

  /** An instant photo: a white frame, the name on the "photo", a handwritten caption. */
  polaroid: ({ name }) => (
    <div className={`bg-cream p-[4.5cqw] pb-[4cqw] ${SHADOW}`}>
      <div
        className="grid aspect-[4/3] place-content-center px-[5cqw] text-center"
        style={{
          background:
            "radial-gradient(circle at 30% 20%, rgb(255 255 255 / .25), transparent 45%), linear-gradient(135deg, var(--color-pine), color-mix(in srgb, var(--color-pine) 55%, var(--color-berry)))",
        }}
      >
        <Label className="text-on-accent/80" />
        <Name name={name} className="text-on-accent" />
      </div>
      <p className="font-hand mt-[3cqw] text-center text-[7cqw] leading-none font-bold text-ink-soft">
        my giftee ♥
      </p>
    </div>
  ),

  /** A shop receipt with a torn, zigzag bottom edge. */
  receipt: ({ name }) => (
    <div className={DROP}>
      <div
        className="bg-cream px-[8cqw] pt-[8cqw] pb-[12cqw] text-center font-mono text-ink"
        style={{
          mask: "linear-gradient(#000, #000) 0 0/100% calc(100% - 3cqw) no-repeat, conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0) 0 100%/6cqw 3cqw repeat-x",
        }}
      >
        <p className="text-[4.5cqw] font-bold tracking-[0.2em] uppercase">Secret Santa Co.</p>
        <p className="mt-[1cqw] text-[3.5cqw] text-ink-soft">Order no. 0025</p>
        <p className="my-[3cqw] border-t-[0.5cqw] border-dashed border-ink/40" />
        <div className="flex justify-between text-[4cqw]">
          <span>1 × GIFTEE</span>
          <span>PAID</span>
        </div>
        <Name name={name} className="mt-[3cqw] text-berry" />
        <p className="my-[3cqw] border-t-[0.5cqw] border-dashed border-ink/40" />
        <p className="text-[3.8cqw] tracking-[0.15em] uppercase">Thank you, Santa!</p>
      </div>
    </div>
  ),

  /** A fortune slip: red rules, a red seal, and lucky numbers. */
  fortune: ({ name }) => (
    <div className={`relative bg-cream px-[7cqw] pt-[19cqw] pb-[9cqw] text-center ${SHADOW}`}>
      <span
        className="absolute inset-x-[3cqw] top-[3cqw] border-t-[0.6cqw] border-berry/70"
        aria-hidden="true"
      />
      <span
        className="absolute inset-x-[3cqw] bottom-[3cqw] border-t-[0.6cqw] border-berry/70"
        aria-hidden="true"
      />
      {/* the seal */}
      <span
        className="absolute top-[6cqw] right-[6cqw] grid h-[11cqw] w-[11cqw] rotate-6 place-items-center rounded-[1.5cqw] bg-berry text-[4.5cqw] font-bold text-on-accent"
        aria-hidden="true"
      >
        SS
      </span>
      <Label className="text-ink-soft">Your fortune: you're gifting</Label>
      <Name name={name} />
      <p className="mt-[3cqw] text-[3.8cqw] tracking-[0.15em] text-ink-soft uppercase">
        Lucky numbers: 3, 8, 25
      </p>
    </div>
  ),
};
