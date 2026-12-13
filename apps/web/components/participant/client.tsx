"use client";

import { createContext, useContext } from "react";
import type { GalleryResponse, MeResponse, PickResponse, RsvpResponse } from "@santa/shared";
import { api } from "@/lib/api";

/** The participant page's actions. The real one calls the API; /test swaps in a fake. */
export interface ParticipantClient {
  pick(token: string): Promise<PickResponse>;
  rsvp(token: string, joining: boolean): Promise<RsvpResponse>;
  /** Joins a round whose names are already drawn; resolves to the updated page data. */
  join(token: string): Promise<MeResponse>;
  /** Shares (or replaces) a photo of the gift they prepared; resolves to a URL to show it. */
  uploadPhoto(token: string, photo: Blob): Promise<string>;
  removePhoto(token: string): Promise<void>;
  /** Where their current photo can be seen (for the reveal page), if they have one. */
  photoUrl(token: string): string;
  /** Everyone's gift photos, from the exchange day on. */
  gallery(token: string): Promise<GalleryResponse>;
}

const apiClient: ParticipantClient = {
  pick: (token) => api<PickResponse>(`/me/${encodeURIComponent(token)}/pick`, { method: "POST" }),
  rsvp: (token, joining) =>
    api<RsvpResponse>(`/me/${encodeURIComponent(token)}/rsvp`, {
      method: "PUT",
      body: { joining },
    }),
  uploadPhoto: async (token, photo) => {
    const res = await fetch(`/api/santa/me/${encodeURIComponent(token)}/photo`, {
      method: "PUT",
      headers: { "Content-Type": photo.type || "image/jpeg" },
      body: photo,
    });
    if (!res.ok) {
      const { error } = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(error ?? "Couldn't upload that photo. Please try again.");
    }
    return `${apiClient.photoUrl(token)}?v=${Date.now()}`;
  },
  removePhoto: async (token) => {
    await api(`/me/${encodeURIComponent(token)}/photo`, { method: "DELETE" });
  },
  photoUrl: (token) => `/api/santa/me/${encodeURIComponent(token)}/photo`,
  gallery: (token) => api<GalleryResponse>(`/me/${encodeURIComponent(token)}/gallery`),
  join: async (token) => {
    await api(`/me/${encodeURIComponent(token)}/join`, { method: "POST" });
    return api<MeResponse>(`/me/${encodeURIComponent(token)}`);
  },
};

const ClientContext = createContext<ParticipantClient>(apiClient);

export const ParticipantClientProvider = ClientContext.Provider;
export const useParticipantClient = () => useContext(ClientContext);
