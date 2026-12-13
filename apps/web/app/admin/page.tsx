import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AdminApp } from "@/components/admin/AdminApp";
import { ThemedPage } from "@/components/ThemedPage";
import { getCurrentLook } from "@/lib/serverLook";

export const metadata: Metadata = {
  title: "Secret Santa: Organizer",
};

export default async function AdminPage() {
  // Drawn in the signed-in admin's group theme (the Super Admin, who sees every group: Default).
  const jar = await cookies();
  const look = await getCurrentLook({ cookie: jar.toString() });
  return (
    <ThemedPage look={look}>
      <AdminApp />
    </ThemedPage>
  );
}
