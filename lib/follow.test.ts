import { expect, it } from "vitest";
import { follow, wordsOf } from "./follow";
import { sampleSections } from "./sample";

const scripts = sampleSections.map((s) => s.script ?? "");

/** Reads the scripts aloud with every nth word misheard; returns the word count at each switch. */
function read(texts: string[], misheard: number, late = 0) {
  const f = follow(scripts);
  const switches: { part: number; since: number }[] = [];
  let n = 0;
  let part = 0;
  for (const w of texts.flatMap(wordsOf).slice(late)) {
    n++;
    const now = f.hear([n % misheard === 0 ? "banana" : w], n);
    if (now.part !== part) switches.push({ part: (part = now.part), since: now.sinceMs });
  }
  return switches;
}
const starts = scripts.map((_, i) => scripts.slice(0, i).flatMap(wordsOf).length);

it.each([1000, 10, 4])("finds each change of speaker within a few words, mishearing 1 word in %i", (misheard) => {
  const switches = read(scripts, misheard);
  expect(switches.map((s) => s.part)).toEqual([1, 2, 3]);
  switches.forEach((s, i) => expect(Math.abs(s.since - starts[i + 1])).toBeLessThanOrEqual(8));
});

it("stays put while a speaker improvises", () => {
  const f = follow(scripts);
  f.hear(wordsOf(scripts[0]), 1);
  const chat = "my sister also works nights and she calls me from the kitchen when it is late so I keep my phone on all the time";
  expect(f.hear(wordsOf(chat), 2).part).toBe(0);
});

it("catches up after someone taps by hand", () => {
  const f = follow(scripts);
  f.moveTo(2);
  expect(f.hear(wordsOf(scripts[2]), 1).part).toBe(2);
  expect(f.hear(wordsOf(scripts[3]).slice(0, 30), 2).part).toBe(3);
});
