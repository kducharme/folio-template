import type { ComponentType } from "react";

import { AirTime } from "./air-time";
import { Alpenglow } from "./alpenglow";
import { Cairn } from "./cairn";
import { Goat } from "./goat";
import { RockGarden } from "./rock-garden";
import type { ThinkingMarkProps } from "./shared";
import { TrailShoes } from "./trail-shoes";

export type { ThinkingMarkProps };
export { AirTime, Alpenglow, Cairn, Goat, RockGarden, TrailShoes };

export type ThinkingMarkCandidate = {
  id: string;
  name: string;
  idea: string;
  Mark: ComponentType<ThinkingMarkProps>;
};

/** Candidates for the mark beside the chat's thinking line, shown in /lab/thinking. */
export const THINKING_MARKS: ThinkingMarkCandidate[] = [
  {
    id: "air-time",
    name: "Air time",
    idea: "A mountain biker in the attack position pumps a kicker, pops off the lip, floats the gap and lands the backside in a puff of dust.",
    Mark: AirTime,
  },
  {
    id: "trail-shoes",
    name: "Trail shoes",
    idea: "Just the shoes, cartoon fast feet: a pair of lugged trail runners striking, toeing off and kicking up dust, with a ridgeline drifting by behind.",
    Mark: TrailShoes,
  },
  {
    id: "rock-garden",
    name: "Rock garden",
    idea: "A laced bike wheel rolls down the trail and pops over a rock every lap, squashing on the landing and kicking up a little dust.",
    Mark: RockGarden,
  },
  {
    id: "alpenglow",
    name: "Alpenglow",
    idea: "A day goes by over two peaks: the sun rises and sets behind the slopes, the snowline catches the light, then the moon and a few stars.",
    Mark: Alpenglow,
  },
  {
    id: "cairn",
    name: "Cairn",
    idea: "A trail cairn built while the answer is: stones drop in one at a time, the top pebble teeters into balance, then it fades and starts again.",
    Mark: Cairn,
  },
  {
    id: "goat",
    name: "Goat",
    idea: "The silly one: a mountain goat leaps between two summits, pronks with joy on landing, hops around and goes back.",
    Mark: Goat,
  },
];
