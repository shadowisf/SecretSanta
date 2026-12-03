import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TestPlayground } from "@/components/participant/TestPlayground";

export const metadata: Metadata = {
  title: "Secret Santa: Test playground",
};

/**
 * Local-only playground for the participant page: real screens and animations, fake data,
 * nothing saved. Vite sets import.meta.env.DEV only on the dev server, so the deployed site
 * (a production build) always answers 404 here.
 */
export default function TestPage() {
  if (!import.meta.env.DEV) notFound();
  return <TestPlayground />;
}
