"use client";

import {
  PERSON_COLORS,
  roundName,
  type Look,
  type MeResponse,
  type PublicRound,
} from "@santa/shared";
import { LookContext, lookStyle } from "@/lib/look";
import { useWording } from "@/lib/wording";
import { TapeLabel } from "../Craft";
import { GiftTag } from "../GiftTag";
import { ParcelArt } from "../ParcelArt";
import { Snowfall } from "../Snowfall";
import { AfterCard } from "../participant/AfterCard";
import { ComingSoon } from "../participant/ComingSoon";
import { ParticipantClientProvider, type ParticipantClient } from "../participant/client";

/** Does nothing: the preview's buttons are for looking at, not for saving anything. */
const previewClient: ParticipantClient = {
  pick: async () => ({ receiver: { name: "Les", color: PERSON_COLORS[3] } }),
  rsvp: async (_token, joining) => ({ rsvp: joining ? "joining" : "skipping" }),
  join: async () => {
    throw new Error("This is only a preview.");
  },
  uploadPhoto: async (_token, photo) => URL.createObjectURL(photo),
  removePhoto: async () => {},
  photoUrl: () => "",
  gallery: async () => ({ round: null, items: [] }),
};

/** An ISO date `days` from today. */
const inDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

/**
 * Every participant screen in one theme, as people will see them: picking a gift, the coming-soon
 * page and the reveal. Uses the real screens with sample data (nothing is saved).
 */
export function ThemeShowcase({ look }: { look: Look }) {
  const round: PublicRound = {
    id: "preview",
    label: "December 2026",
    theme: look.name,
    budget: "Minimum of AED 15",
    drawDate: inDays(3),
    exchangeDate: inDays(14),
    look,
    status: "drawn",
  };
  const draftMe: MeResponse = {
    person: { name: "Les", color: PERSON_COLORS[0] },
    round: { ...round, status: "draft" },
    participating: false,
    participantCount: 0,
    hasPicked: false,
    receiver: null,
    rsvp: null,
    canRsvp: true,
    canJoinLate: false,
    hasPhoto: false,
    can: { sharePhotos: true, seeGallery: true, seeIdeas: true },
  };

  return (
    <LookContext.Provider value={look}>
      <ParticipantClientProvider value={previewClient}>
        <div className="space-y-8">
          <Screen look={look} title="Picking a gift">
            <PickingScreen round={round} />
          </Screen>
          <Screen look={look} title="Coming soon">
            <ComingSoon me={draftMe} token="preview" />
          </Screen>
          <Screen look={look} title="The reveal">
            <div className="mx-auto w-64 sm:w-72">
              <GiftTag name="Les" color={PERSON_COLORS[3]} />
            </div>
            <AfterCard round={round} receiver={{ name: "Les", color: PERSON_COLORS[3] }} instant />
          </Screen>
        </div>
      </ParticipantClientProvider>
    </LookContext.Provider>
  );
}

/** One screen in its own frame, with its name above it, so the screens read as separate pages. */
function Screen({
  look,
  title,
  children,
}: {
  look: Look;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <p className="label mb-2">{title}</p>
      <div
        className="relative overflow-hidden rounded-2xl bg-kraft p-4 text-ink shadow-[0_8px_20px_-12px_rgb(var(--shadow-tint)/0.5)] sm:p-8"
        style={lookStyle(look)}
      >
        <Snowfall contained />
        <div className="relative">{children}</div>
      </div>
    </section>
  );
}

/** The table of gifts, as on a participant's link before they pick. */
function PickingScreen({ round }: { round: PublicRound }) {
  const words = useWording();
  const tilt = round.look.touches.giftTilt;
  return (
    <div className="text-center">
      <TapeLabel>{roundName(round.label)}</TapeLabel>
      <h2 className="font-hand mt-3 text-5xl leading-none font-bold">Hi Les!</h2>
      <h3 className="font-hand mt-6 text-4xl font-bold">{words.question}</h3>
      <p className="text-ink-soft">{words.hint}</p>
      <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-x-4 gap-y-5">
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <div key={v} style={{ rotate: tilt ? `${[-4, 3, -2, 5, -5, 2][v]}deg` : "0deg" }}>
            <ParcelArt variant={v} />
          </div>
        ))}
      </div>
    </div>
  );
}
