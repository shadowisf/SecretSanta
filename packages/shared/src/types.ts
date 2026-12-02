export type RoundStatus = "draft" | "drawn" | "closed";

export interface ApiError {
  error: string;
}

/** Round details a participant is allowed to see. */
export interface PublicRound {
  id: string;
  label: string;
  theme: string;
  budget: string;
  exchangeDate: string;
}

export interface Receiver {
  name: string;
  color: string | null;
  hint: string | null;
}

/** GET /santa/me/:token */
export interface MeResponse {
  person: { name: string; color: string | null };
  /** The round currently open for picking, or null when none is. */
  round: PublicRound | null;
  /** Whether this person is part of the open round's draw. */
  participating: boolean;
  /** How many people are in the open round (sizes the parcel table). */
  participantCount: number;
  hasPicked: boolean;
  /** Only present once this person has picked. */
  receiver: Receiver | null;
  /** This person's own hint for the open round. */
  myHint: string | null;
}

/** POST /santa/me/:token/pick */
export interface PickResponse {
  receiver: Receiver;
}

/** PUT /santa/me/:token/hint */
export interface HintResponse {
  hint: string;
}

export interface AdminPerson {
  id: string;
  name: string;
  token: string;
  color: string | null;
  active: boolean;
  createdAt: number;
}

export interface AdminRound {
  id: string;
  label: string;
  theme: string;
  budget: string;
  exchangeDate: string;
  status: RoundStatus;
  createdAt: number;
  participantCount: number;
  pickedCount: number;
}

export interface AdminAssignment {
  giver: { id: string; name: string; color: string | null };
  receiver: { id: string; name: string; color: string | null };
  pickedAt: number | null;
}

/** POST /santa/admin/rounds/:id/draw and /redraw */
export interface DrawResponse {
  round: AdminRound;
  /** Giver→receiver pairs that repeat last round (0 unless unavoidable). */
  repeats: number;
}

/** GET /santa/admin/session */
export interface SessionResponse {
  ok: true;
  /** True on the local dev server when .dev.vars sets DEV_AUTO_LOGIN=true (no password needed). */
  devAutoLogin: boolean;
}
