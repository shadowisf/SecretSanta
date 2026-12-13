import type { Metadata } from "next";
import { ParticipantApp } from "@/components/participant/ParticipantApp";
import { ThemedPage } from "@/components/ThemedPage";
import { getCurrentLook } from "@/lib/serverLook";

export const metadata: Metadata = {
  title: "Secret Santa: Your gift",
};

export default async function ParticipantPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Drawn in this person's group theme from the first paint.
  const look = await getCurrentLook({ token });
  return (
    <ThemedPage look={look}>
      <ParticipantApp token={token} />
    </ThemedPage>
  );
}
