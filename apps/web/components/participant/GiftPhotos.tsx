"use client";

import { useEffect, useRef, useState } from "react";
import type { GalleryResponse } from "@santa/shared";
import { errorMessage } from "@/lib/api";
import { shrinkPhoto } from "@/lib/photo";
import { PaperCard } from "../Craft";
import { CameraIcon, RefreshIcon, TrashIcon } from "../Icons";
import { useParticipantClient } from "./client";

/**
 * On the reveal page: share a photo of the gift you prepared for your giftee. Everyone sees the
 * photos from the exchange day on (see Gallery).
 */
export function GiftPhoto({
  token,
  gifteeName,
  hasPhoto,
}: {
  token: string;
  gifteeName: string;
  hasPhoto: boolean;
}) {
  const client = useParticipantClient();
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(hasPhoto ? client.photoUrl(token) : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setSrc(await client.uploadPhoto(token, await shrinkPhoto(file)));
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  return (
    <PaperCard className="px-6 pt-9 pb-7 text-center sm:px-9" tape="var(--color-pine)" tilt={0.5}>
      <h2 className="font-hand text-3xl font-bold">Your gift photo</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Show everyone what you got {gifteeName}! Photos are shared with the whole group on the
        exchange day.
      </p>

      {src && (
        <img
          src={src}
          alt={`The gift for ${gifteeName}`}
          className="mx-auto mt-4 max-h-80 rounded-xl object-contain shadow-[0_8px_20px_-8px_rgb(var(--shadow-tint)/0.5)]"
        />
      )}
      {error && (
        <p role="alert" className="mt-3 font-bold text-berry">
          {error}
        </p>
      )}

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Choose a photo of your gift"
        onChange={(e) => void choose(e.target.files?.[0])}
      />
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {src ? <RefreshIcon /> : <CameraIcon />}
          {busy ? "Uploading…" : src ? "Change photo" : "Add a photo"}
        </button>
        {src && (
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await client.removePhoto(token);
                setSrc(null);
              } catch (err) {
                setError(errorMessage(err));
              }
              setBusy(false);
            }}
          >
            <TrashIcon />
            Remove
          </button>
        )}
      </div>
    </PaperCard>
  );
}

/**
 * Everyone's gift photos with who gave what to whom, from the exchange day on (that round, or
 * else the latest past one). Shows nothing until there's at least one photo.
 */
export function Gallery({ token }: { token: string }) {
  const client = useParticipantClient();
  const [gallery, setGallery] = useState<GalleryResponse | null>(null);

  useEffect(() => {
    client
      .gallery(token)
      .then(setGallery)
      .catch(() => setGallery(null));
  }, [client, token]);

  if (!gallery?.round || gallery.items.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby="gallery-heading">
      <div className="text-center">
        <h2 id="gallery-heading" className="font-hand text-4xl font-bold">
          {gallery.round.status === "exchange" ? "Everyone's gifts" : "Last round's gifts"}
        </h2>
        <p className="text-ink-soft">Who gave what to whom.</p>
      </div>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {gallery.items.map((item, i) => (
          <li
            key={item.photo}
            className="bg-cream p-3 pb-4 shadow-[0_10px_24px_-10px_rgb(var(--shadow-tint)/0.55)]"
            style={{ rotate: `calc(${[-1.5, 1, -0.5, 1.5][i % 4]}deg * var(--tilt, 0))` }}
          >
            <img
              src={`/api/santa${item.photo}`}
              alt={`${item.giver.name}'s gift for ${item.receiver.name}`}
              loading="lazy"
              className="aspect-square w-full object-cover"
            />
            <p className="font-hand mt-3 text-center text-2xl leading-tight font-bold">
              {item.giver.name} <span className="text-ink-soft">→</span> {item.receiver.name}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
