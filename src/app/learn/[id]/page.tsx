import { notFound } from "next/navigation";
import { WORLDS, findLesson } from "@/content/lessons";
import { LessonRunner } from "@/components/learn/LessonRunner";

export function generateStaticParams() {
  return WORLDS.flatMap((w) => w.lessons.map((l) => ({ id: l.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `${findLesson(id)?.lesson.title ?? "Lesson"} · RiffQuest` };
}

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = findLesson(id);
  if (!found) notFound();
  return <LessonRunner lesson={found.lesson} />;
}
