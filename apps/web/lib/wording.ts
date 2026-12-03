"use client";

import type { GiftObject } from "@santa/shared";
import { useCurrentLook } from "./look";

/** What the participant page calls the gift, and what it says while opening it. */
export interface Wording {
  /** e.g. "parcel", "gift bag" */
  noun: string;
  plural: string;
  /** Heading over the table, e.g. "Which parcel is yours?" */
  question: string;
  /** Under it, e.g. "One holds your giftee's name." */
  hint: string;
  /** Heading while it opens, e.g. "Unwrapping…" */
  opening: string;
  /** Under it, e.g. "Careful with the ribbon!" */
  openingHint: string;
}

const WORDING: Record<GiftObject, Wording> = {
  parcel: {
    noun: "parcel",
    plural: "parcels",
    question: "Which parcel is yours?",
    hint: "One holds your giftee's name.",
    opening: "Unwrapping…",
    openingHint: "Careful with the ribbon!",
  },
  bag: {
    noun: "gift bag",
    plural: "gift bags",
    question: "Which gift bag is yours?",
    hint: "One has your giftee's name tucked inside.",
    opening: "Peeking inside…",
    openingHint: "Mind the tissue paper!",
  },
  tin: {
    noun: "cookie tin",
    plural: "cookie tins",
    question: "Which cookie tin is yours?",
    hint: "One hides your giftee's name among the cookies.",
    opening: "Prying the lid off…",
    openingHint: "No nibbling the cookies!",
  },
  "snowy-tin": {
    noun: "snowy tin",
    plural: "snowy tins",
    question: "Which snowy tin is yours?",
    hint: "One keeps your giftee's name under the snow.",
    opening: "Brushing off the snow…",
    openingHint: "Brr, it's frosty!",
  },
  house: {
    noun: "gingerbread house",
    plural: "gingerbread houses",
    question: "Which gingerbread house is yours?",
    hint: "One has your giftee's name baked inside.",
    opening: "Lifting the roof…",
    openingHint: "Don't eat the walls!",
  },
  jar: {
    noun: "candy jar",
    plural: "candy jars",
    question: "Which candy jar is yours?",
    hint: "One has your giftee's name among the sweets.",
    opening: "Twisting the lid…",
    openingHint: "Hands off the candy!",
  },
  lantern: {
    noun: "lantern",
    plural: "lanterns",
    question: "Which lantern is yours?",
    hint: "One glows with your giftee's name.",
    opening: "Opening the lantern…",
    openingHint: "Gently, it's glowing!",
  },
  sack: {
    noun: "sack",
    plural: "sacks",
    question: "Which sack is yours?",
    hint: "One has your giftee's name at the very bottom.",
    opening: "Untying the sack…",
    openingHint: "Ho ho ho!",
  },
  crate: {
    noun: "crate",
    plural: "crates",
    question: "Which crate is yours?",
    hint: "One has your giftee's name packed in the straw.",
    opening: "Prying the lid off…",
    openingHint: "Watch for splinters!",
  },
  stocking: {
    noun: "stocking",
    plural: "stockings",
    question: "Which stocking is yours?",
    hint: "One has your giftee's name tucked in the toe.",
    opening: "Peeking in the stocking…",
    openingHint: "No shaking it!",
  },
  pumpkin: {
    noun: "pumpkin",
    plural: "pumpkins",
    question: "Which pumpkin is yours?",
    hint: "One hides your giftee's name inside.",
    opening: "Lifting the lid…",
    openingHint: "Mind the seeds!",
  },
  envelope: {
    noun: "envelope",
    plural: "envelopes",
    question: "Which envelope is yours?",
    hint: "One holds your giftee's name.",
    opening: "Breaking the seal…",
    openingHint: "Careful, don't tear it!",
  },
  bundle: {
    noun: "bundle",
    plural: "bundles",
    question: "Which bundle is yours?",
    hint: "One has your giftee's name folded inside.",
    opening: "Untying the knot…",
    openingHint: "Gently, it's handmade!",
  },
  chest: {
    noun: "chest",
    plural: "chests",
    question: "Which chest is yours?",
    hint: "One guards your giftee's name.",
    opening: "Unlocking the chest…",
    openingHint: "Something shiny awaits!",
  },
};

/** The wording for the round's gift (the theme's gift object; parcels by default). */
export function useWording(): Wording {
  return WORDING[useCurrentLook()?.object ?? "parcel"] ?? WORDING.parcel;
}
