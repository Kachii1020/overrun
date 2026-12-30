/**
 * What does re-splitting change for the last speaker? Random teams, no real people:
 * - 3 to 6 speakers, each planned for 1 to 4 minutes, in a slot the plan fills exactly.
 * - Each speaker runs over with a chance of 54 in 160, the share measured at three medical
 *   congresses (PMC6137940), by 10% to 50% of the time they were given. The amount is our guess.
 * - Everyone else finishes on the time they were given. With a timer, that is the plan.
 *   With Overrun, it is the number on their phone.
 * - Nobody may speak past the limit, so whatever is left is all the last speaker gets.
 *
 * Run it with `npm run evidence`.
 */
import { expect, it } from "vitest";
import type { Section } from "../lib/allocate";
import { liveState } from "../lib/live";

let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const between = (a: number, b: number) => a + random() * (b - a);
const at = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];
const percent = (x: number) => `${Math.round(100 * x)}%`;

/** Seconds each speaker gets. `over[i]` is how far past their time speaker i runs, as a share. */
function talk(sections: Section[], over: number[], resplit: boolean): number[] {
  const limit = sections.reduce((sum, s) => sum + s.planSec, 0);
  const marks = [0];
  return sections.map((s, i) => {
    const began = marks[i];
    const given = resplit ? liveState(sections, marks, began, limit, 30).given[i] : s.planSec;
    const spoke = Math.max(0, Math.min(given * (1 + over[i]), limit - began));
    marks.push(began + spoke);
    return spoke;
  });
}

it("spreads one person's overrun instead of leaving it to the last speaker", () => {
  const timer: number[] = [];
  const overrun: number[] = [];
  let teams = 0;
  while (timer.length < 10_000) {
    teams++;
    const sections = Array.from({ length: Math.floor(between(3, 7)) }, (_, i) => ({
      id: String(i), speaker: String(i), title: "", planSec: Math.round(between(60, 240)), locked: false,
    }));
    const over = sections.map((_, i) => (i < sections.length - 1 && random() < 54 / 160 ? between(0.1, 0.5) : 0));
    if (!over.some(Boolean)) continue;
    const last = sections.length - 1;
    const lost = (resplit: boolean) => 1 - talk(sections, over, resplit)[last] / sections[last].planSec;
    timer.push(lost(false));
    overrun.push(lost(true));
  }
  const half = (xs: number[]) => xs.filter((x) => x >= 0.5).length / xs.length;
  console.log(
    `Somebody ran over before the last speaker in ${percent(timer.length / teams)} of ${teams} made-up talks.\n` +
      `In those, the last speaker lost:\n` +
      `  with a timer:  median ${percent(at(timer, 0.5))}, worst tenth ${percent(at(timer, 0.9))} or more, half their part or more in ${percent(half(timer))} of talks\n` +
      `  with Overrun:  median ${percent(at(overrun, 0.5))}, worst tenth ${percent(at(overrun, 0.9))} or more, half their part or more in ${percent(half(overrun))} of talks`,
  );
  expect(at(overrun, 0.5)).toBeLessThan(at(timer, 0.5));
});
