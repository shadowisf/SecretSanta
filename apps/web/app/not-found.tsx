import Link from "next/link";
import { PaperCard } from "@/components/Craft";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <PaperCard className="px-7 pt-10 pb-8 text-center" tilt={1}>
        <h1 className="font-hand text-5xl font-bold">Lost in the wrapping paper</h1>
        <p className="mt-4 text-lg">We couldn't find that page.</p>
        <Link href="/" className="btn-ghost mt-6">
          Back to the start
        </Link>
      </PaperCard>
    </main>
  );
}
