import type { Metadata } from "next";
import { ParticipantApp } from "@/components/participant/ParticipantApp";

export const metadata: Metadata = {
  title: "Your Secret Santa parcel",
};

export default async function ParticipantPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ParticipantApp token={token} />;
}
