"use client";

import { createContext, useContext } from "react";
import type { MeResponse, PickResponse, RsvpResponse } from "@santa/shared";
import { api } from "@/lib/api";

/** The participant page's actions. The real one calls the API; /test swaps in a fake. */
export interface ParticipantClient {
  pick(token: string): Promise<PickResponse>;
  rsvp(token: string, joining: boolean): Promise<RsvpResponse>;
  /** Joins a round whose names are already drawn; resolves to the updated page data. */
  join(token: string): Promise<MeResponse>;
}

const apiClient: ParticipantClient = {
  pick: (token) => api<PickResponse>(`/me/${encodeURIComponent(token)}/pick`, { method: "POST" }),
  rsvp: (token, joining) =>
    api<RsvpResponse>(`/me/${encodeURIComponent(token)}/rsvp`, {
      method: "PUT",
      body: { joining },
    }),
  join: async (token) => {
    await api(`/me/${encodeURIComponent(token)}/join`, { method: "POST" });
    return api<MeResponse>(`/me/${encodeURIComponent(token)}`);
  },
};

const ClientContext = createContext<ParticipantClient>(apiClient);

export const ParticipantClientProvider = ClientContext.Provider;
export const useParticipantClient = () => useContext(ClientContext);
