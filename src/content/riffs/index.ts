import { parseRiff, type Riff } from "@/lib/lesson/schema";
import stringRollCall from "./string-roll-call.json";
import robotStomp from "./robot-stomp.json";
import neonRun from "./neon-run.json";
import odeToJoy from "./ode-to-joy.json";

/** Built-in riffs, in recommended learning order. Validated when the module loads. */
export const RIFFS: Riff[] = [stringRollCall, robotStomp, neonRun, odeToJoy].map((r) => parseRiff(r));

export function getRiff(id: string): Riff | undefined {
  return RIFFS.find((r) => r.id === id);
}
