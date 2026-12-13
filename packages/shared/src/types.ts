import type { Look } from "./looks";
import type { Permissions } from "./permissions";

/**
 * A round's life: draft (coming soon, people answer) → scheduled (same, but names get drawn
 * automatically on the drawing day) → drawn (active: people pick) → exchange (the exchange day)
 * → closed (past). The automatic steps happen at 9am UAE time (see AUTO_HOUR).
 */
export type RoundStatus = "draft" | "scheduled" | "drawn" | "exchange" | "closed";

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
  /** Planned drawing day (ISO date), or null for older rounds. */
  drawDate: string | null;
  /** The round's visual theme, in full (the page styles itself from it). */
  look: Look;
  /** "draft" = coming soon (names not drawn yet, even if scheduled); "drawn" = open for picking
   * (including on the exchange day). */
  status: "draft" | "drawn";
}

export interface Receiver {
  name: string;
  color: string | null;
}

/** GET /santa/me/:token */
export interface MeResponse {
  person: { name: string; color: string | null };
  /** The current round (a coming-soon draft or one open for picking), or null when none is. */
  round: PublicRound | null;
  /** Whether this person is part of the open round's draw. */
  participating: boolean;
  /** How many people are in the open round (sizes the parcel table). */
  participantCount: number;
  hasPicked: boolean;
  /** Only present once this person has picked. */
  receiver: Receiver | null;
  /** Their answer to a coming-soon (draft) round, or null if they haven't answered. */
  rsvp: RsvpStatus | null;
  /** False when the organizer has deactivated them, so they can't join this round. */
  canRsvp: boolean;
  /**
   * Names are already drawn but this person never answered: they can still join, and go
   * straight to picking (only while someone else is still waiting to pick).
   */
  canJoinLate: boolean;
  /** Whether they've shared a photo of the gift they prepared (for the current round). */
  hasPhoto: boolean;
  /** What givers are allowed to do (set by the Super Admin; see GIVER_PERMISSIONS). */
  can: { sharePhotos: boolean; seeGallery: boolean; seeIdeas: boolean };
}

/**
 * GET /santa/me/:token/gallery: everyone's gift photos, shown from the exchange day on (the round
 * on its exchange day, or else the latest past round). Each photo is served from `photo`.
 */
export interface GalleryResponse {
  round: { label: string; status: "exchange" | "closed" } | null;
  items: {
    giver: { name: string; color: string | null };
    receiver: { name: string; color: string | null };
    /** Path (under /api/santa) to the photo. */
    photo: string;
  }[];
}

export type RsvpStatus = "joining" | "skipping";

/** PUT /santa/me/:token/rsvp */
export interface RsvpResponse {
  rsvp: RsvpStatus;
}

/** GET /santa/admin/rounds/:id/rsvps: who has answered a draft round. */
export interface AdminRsvps {
  joining: RsvpPerson[];
  skipping: RsvpPerson[];
  /** Active people who haven't answered yet (they won't be in the draw). */
  noAnswer: RsvpPerson[];
}

/** A person as shown in lists: name and tag color. */
export interface PersonRef {
  id: string;
  name: string;
  color: string | null;
}

/** Someone in a round's joining/skipping lists, with their link token (admin only). */
export interface RsvpPerson extends PersonRef {
  token: string;
}

/** POST /santa/me/:token/pick */
export interface PickResponse {
  receiver: Receiver;
}

export interface AdminPerson {
  id: string;
  /** The group they belong to. */
  groupId: string;
  name: string;
  token: string;
  color: string | null;
  active: boolean;
  createdAt: number;
}

export interface AdminRound {
  id: string;
  /** The group running it. */
  groupId: string;
  label: string;
  theme: string;
  budget: string;
  exchangeDate: string;
  /** Planned drawing day (ISO date), or null for older rounds. */
  drawDate: string | null;
  /** The id of the round's visual theme (see Look). */
  look: string;
  status: RoundStatus;
  createdAt: number;
  /** People who said they're joining (meaningful while the round is a draft). */
  joiningCount: number;
  participantCount: number;
  pickedCount: number;
}

export interface AdminAssignment {
  /** The giver's link token is included (admin only), for copying their link. */
  giver: { id: string; name: string; color: string | null; token: string };
  /** Null when this admin isn't allowed to see who got who. */
  receiver: { id: string; name: string; color: string | null } | null;
  pickedAt: number | null;
  /** Marked for a redraw: their link shows the parcel table again until they pick once more. */
  redrawMarked: boolean;
  /** They've shared a photo of their gift (see GET /admin/rounds/:id/photos/:personId). */
  hasPhoto: boolean;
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
  /** "super" sees and manages every group; "admin" only their own. */
  role: "super" | "admin";
  /** "Super Admin", or the admin's name. */
  name: string;
  /** The admin's group (null for the Super Admin, who has them all). */
  groupId: string | null;
  /** The groups this person can see (all of them for the Super Admin). */
  groups: Group[];
  /** What admins and givers may do (the Super Admin can always do everything). */
  permissions: Permissions;
}

export interface Group {
  id: string;
  name: string;
}

/** GET /santa/admin/admins (Super Admin only). Passwords are never sent back. */
export interface AdminAccount {
  id: string;
  name: string;
  /** What they sign in with. */
  username: string;
  groupId: string;
  createdAt: number;
}

/** GET /santa/admin/people/:id: one person's page in the admin dashboard. */
export interface AdminPersonDetail {
  person: AdminPerson;
  /** How many draws they've been part of. */
  roundsJoined: number;
  /** How many of those they've opened their parcel for. */
  timesPicked: number;
  /** The open round (draft or drawn) from this person's point of view, or null if none. */
  current: {
    round: { id: string; label: string; status: RoundStatus; drawDate: string | null };
    /** Their joining/skipping answer (draft rounds). */
    rsvp: RsvpStatus | null;
    /** Whether they're in the draw (drawn rounds). */
    inDraw: boolean;
    giftee: PersonRef | null;
    pickedAt: number | null;
  } | null;
  /** Every round they were drawn in, newest first. */
  history: {
    round: { id: string; label: string; status: RoundStatus; exchangeDate: string };
    giftee: PersonRef;
    /** Who drew them as a giftee in that round. */
    santa: PersonRef | null;
    pickedAt: number | null;
  }[];
}
