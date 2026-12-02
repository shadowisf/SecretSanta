import type { Metadata, Viewport } from "next";
import { Caveat, Nunito } from "next/font/google";
import "./globals.css";

const caveat = Caveat({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-caveat" });
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Our monthly office Secret Santa.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#D9B98C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Browser extensions often add classes to <html>; don't warn about those hydration diffs.
  return (
    <html lang="en" className={`${caveat.variable} ${nunito.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
