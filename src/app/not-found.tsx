import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="display text-6xl text-bone">Wrong fret.</h1>
      <p className="text-steel">That page does not exist.</p>
      <Link href="/" className="rounded-xl bg-volt px-5 py-3 font-semibold text-white">
        Back to RiffQuest
      </Link>
    </main>
  );
}
