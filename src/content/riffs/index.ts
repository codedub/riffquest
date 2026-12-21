import { parseRiff, type Riff } from "@/lib/lesson/schema";
import stringRollCall from "./string-roll-call.json";
import robotStomp from "./robot-stomp.json";
import neonRun from "./neon-run.json";
import coinCollector from "./coin-collector.json";
import castleEscape from "./castle-escape.json";
import odeToJoy from "./ode-to-joy.json";
import korobeiniki from "./korobeiniki.json";
import mountainKing from "./mountain-king.json";
import twoStringShuffle from "./two-string-shuffle.json";
import spiderWalk from "./spider-walk.json";
import alleyCat from "./alley-cat.json";
import pickUpPace from "./pick-up-pace.json";
import fretHopper from "./fret-hopper.json";
import thunderTrain from "./thunder-train.json";
import chugLife from "./chug-life.json";
import hammerTime from "./hammer-time.json";
import pullOffPop from "./pull-off-pop.json";
import slideRider from "./slide-rider.json";
import pentatonicClimb from "./pentatonic-climb.json";
import firstSolo from "./first-solo.json";
import rockAnthem from "./rock-anthem.json";
import fingerpickEm from "./fingerpick-em.json";
import arpeggioRide from "./arpeggio-ride.json";
import greensleeves from "./greensleeves.json";
import legendOfTheNeck from "./legend-of-the-neck.json";

/** Built-in riffs, in recommended learning order. Validated when the module loads. */
export const RIFFS: Riff[] = [stringRollCall, robotStomp, coinCollector, neonRun, castleEscape, twoStringShuffle, pickUpPace, spiderWalk, alleyCat, fretHopper, thunderTrain, odeToJoy, korobeiniki, mountainKing, chugLife, hammerTime, pullOffPop, slideRider, pentatonicClimb, firstSolo, rockAnthem, fingerpickEm, arpeggioRide, greensleeves, legendOfTheNeck].map((r) =>
  parseRiff(r),
);

export function getRiff(id: string): Riff | undefined {
  return RIFFS.find((r) => r.id === id);
}
