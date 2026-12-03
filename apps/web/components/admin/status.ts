import type { RoundStatus } from "@santa/shared";

/** How each round status is labeled and colored, everywhere in the admin. */
export const ROUND_STATUS: Record<RoundStatus, { text: string; className: string }> = {
  draft: { text: "Draft", className: "bg-mustard text-on-highlight" },
  scheduled: { text: "Scheduled", className: "bg-pine/15 text-pine" },
  drawn: { text: "Active", className: "bg-pine text-on-accent" },
  exchange: { text: "Exchange", className: "bg-berry text-on-accent" },
  closed: { text: "Past", className: "bg-ink/10 text-ink/75" },
};

/** Names aren't drawn yet: people still answer joining/skipping (draft or scheduled). */
export const beforeDraw = (status: RoundStatus) => status === "draft" || status === "scheduled";
/** Names are drawn and people can pick (active, or on the exchange day). */
export const isLive = (status: RoundStatus) => status === "drawn" || status === "exchange";
