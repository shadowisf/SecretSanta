import type { Metadata, Viewport } from "next";
import {
  Baloo_2,
  Caveat,
  Comfortaa,
  Dancing_Script,
  Fredoka,
  Kalam,
  Lora,
  Mountains_of_Christmas,
  Nunito,
  Playfair_Display,
  Quicksand,
  Sniglet,
} from "next/font/google";
import { InitialLook } from "@/components/InitialLook";
import { Snowfall } from "@/components/Snowfall";
import { LOOK_BOOT_SCRIPT } from "@/lib/lookBoot";
import { lookStyle } from "@/lib/lookVars";
import { getCurrentLook } from "@/lib/serverLook";
import "./globals.css";

const caveat = Caveat({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-caveat" });
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-nunito",
});

// Each round's look picks a heading/body pair from these (see html[data-theme] in globals.css).
// Browsers only download a font when a page actually uses it.
const mountains = Mountains_of_Christmas({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mountains",
});
const lora = Lora({ subsets: ["latin"], variable: "--font-lora" });
const dancing = Dancing_Script({ subsets: ["latin"], variable: "--font-dancing" });
const quicksand = Quicksand({ subsets: ["latin"], variable: "--font-quicksand" });
const kalam = Kalam({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-kalam" });
const sniglet = Sniglet({ subsets: ["latin"], weight: ["400", "800"], variable: "--font-sniglet" });
const baloo = Baloo_2({ subsets: ["latin"], variable: "--font-baloo" });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka" });
const comfortaa = Comfortaa({ subsets: ["latin"], variable: "--font-comfortaa" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });

const fontVariables = [
  caveat,
  nunito,
  mountains,
  lora,
  dancing,
  quicksand,
  kalam,
  sniglet,
  baloo,
  fredoka,
  comfortaa,
  playfair,
]
  .map((f) => f.variable)
  .join(" ");

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Our monthly Secret Santa.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#D9B98C",
  width: "device-width",
  initialScale: 1,
};

// Every page is drawn in the current theme, which can change at any time, so render per request.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The current theme goes straight into the HTML, so the first paint is already right: no flash
  // of an older theme, even just after the organizer changed it.
  const look = await getCurrentLook();
  // Browser extensions often add classes to <html>; don't warn about those hydration diffs.
  return (
    <html
      lang="en"
      className={fontVariables}
      style={look ? lookStyle(look) : undefined}
      suppressHydrationWarning
    >
      <head>
        {/* Only if the theme couldn't be fetched: paint the last one this browser showed. */}
        {!look && <script dangerouslySetInnerHTML={{ __html: LOOK_BOOT_SCRIPT }} />}
      </head>
      <body>
        <Snowfall />
        <InitialLook look={look}>{children}</InitialLook>
      </body>
    </html>
  );
}
