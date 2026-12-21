import { notFound } from "next/navigation";
import { RIFFS, getRiff } from "@/content/riffs";
import { Player } from "@/components/player/Player";

export function generateStaticParams() {
  return RIFFS.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const riff = getRiff(id);
  return { title: riff ? `${riff.title} · RiffQuest` : "RiffQuest" };
}

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const riff = getRiff(id);
  if (!riff) notFound();
  return <Player riff={riff} />;
}
