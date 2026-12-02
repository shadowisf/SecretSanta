"use client";

import { createContext, useContext } from "react";
import type { PickResponse, RsvpResponse } from "@santa/shared";
import { api } from "@/lib/api";

/** The participant page's two actions. The real one calls the API; /test swaps in a fake. */
export interface ParticipantClient {
  pick(token: string): Promise<PickResponse>;
  rsvp(token: string, joining: boolean): Promise<RsvpResponse>;
}

const apiClient: ParticipantClient = {
  pick: (token) => api<PickResponse>(`/me/${encodeURIComponent(token)}/pick`, { method: "POST" }),
  rsvp: (token, joining) =>
    api<RsvpResponse>(`/me/${encodeURIComponent(token)}/rsvp`, {
      method: "PUT",
      body: { joining },
    }),
};

const ClientContext = createContext<ParticipantClient>(apiClient);

export const ParticipantClientProvider = ClientContext.Provider;
export const useParticipantClient = () => useContext(ClientContext);
