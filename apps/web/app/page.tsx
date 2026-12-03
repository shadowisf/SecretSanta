import Link from "next/link";
import { Heart, PaperCard, TapeLabel } from "@/components/Craft";
import { ParcelArt } from "@/components/ParcelArt";
import { RememberedLook } from "@/components/RememberedLook";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <PaperCard className="px-7 pt-10 pb-8 text-center" tilt={-1}>
        <TapeLabel>Secret Santa</TapeLabel>
        {/* The last theme this browser saw: its gifts, not always the default parcel. */}
        <RememberedLook>
          <div className="mx-auto mt-6 flex w-full max-w-60 justify-center gap-2">
            {[0, 2, 1].map((v, i) => (
              <div
                key={v}
                className="w-1/3"
                style={{ rotate: `calc(${[-6, 2, 7][i]}deg * var(--tilt, 1))` }}
              >
                <ParcelArt variant={v} />
              </div>
            ))}
          </div>
        </RememberedLook>
        <h1 className="font-hand mt-4 text-5xl leading-none font-bold">Made with love</h1>
        <p className="mt-4 text-lg">
          Your Secret Santa link is personal. Check your messages for it, and keep it to yourself!
        </p>
        <p className="mt-6 text-sm text-ink-soft">
          <Heart className="mr-1 inline h-4 w-4 align-[-2px]" />
          Organizer?{" "}
          <Link
            href="/admin"
            className="font-bold text-pine underline decoration-dashed underline-offset-4"
          >
            Open the workshop
          </Link>
        </p>
      </PaperCard>
    </main>
  );
}
