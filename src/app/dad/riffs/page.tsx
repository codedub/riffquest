import { DadGate } from "@/components/dad/DadGate";
import { RiffLibraryAdmin } from "@/components/dad/RiffLibraryAdmin";

export const metadata = { title: "Your riffs · RiffQuest" };

export default function DadRiffsPage() {
  return (
    <DadGate>
      <RiffLibraryAdmin />
    </DadGate>
  );
}
