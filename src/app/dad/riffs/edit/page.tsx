import { DadGate } from "@/components/dad/DadGate";
import { RiffEditor } from "@/components/dad/RiffEditor";

export const metadata = { title: "Riff editor · RiffQuest" };

export default function RiffEditorPage() {
  return (
    <DadGate>
      <RiffEditor />
    </DadGate>
  );
}
