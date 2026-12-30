import { expect, it } from "vitest";
import type { Section } from "./allocate";
import { sampleSections, sampleSpent } from "./sample";
import { estimate, linesOf, savedSec, sentencesOf, settle, suggest } from "./script";

const part = (script: string, more: Partial<Section> = {}): Section => ({
  id: "s1", speaker: "Ana", title: "", planSec: 60, locked: false, script, ...more,
});

it("splits a script without losing a character", () => {
  for (const text of [...sampleSections.map((s) => s.script ?? ""), "It costs 3.50 each! Really?\nNotes without a stop", "", "..."])
    expect(sentencesOf(text).join("")).toBe(text);
});

it("times cuts by the speaker's own pace", () => {
  expect(savedSec(linesOf(part("One two three four. Five six.", { struck: [1] })), 60)).toBe(20);
  expect(savedSec(linesOf(part("One two.")), 60)).toBe(0);
  expect(savedSec(linesOf(part("", { struck: [0] })), 60)).toBe(0);
});

it("finds enough for every speaker, whatever the judgements", () => {
  for (const [i, s] of sampleSections.entries()) {
    const judged = sentencesOf(s.script ?? "").map((_, k) => ({ worth: (k * 7) % 11, short: "", leansOn: k % 4 ? k - 1 : -1 }));
    for (const target of [0.9, 0.7, 0.4]) {
      const spent = sampleSpent[i];
      const choices = suggest({ ...s, judged }, spent, Math.floor(spent * target))!;
      const struck = choices.flatMap((c, k) => (c === "drop" ? [k] : []));
      expect(savedSec(linesOf({ ...s, judged, struck }), spent)).toBeGreaterThanOrEqual(spent - Math.floor(spent * target));
    }
  }
});

it("settles cuts into a new script, and keeps the judgements in step", () => {
  const judged = [
    { worth: 5, short: "", leansOn: -1 },
    { worth: 1, short: "", leansOn: -1 },
    { worth: 8, short: "Five.", leansOn: 0 },
    { worth: 2, short: "", leansOn: 1 },
  ];
  const s = part("One two. Three! Four five six. Seven.", { judged, struck: [1], shortened: [2] });
  expect(settle(s)).toEqual({
    script: "One two. Five. Seven.",
    judged: [judged[0], { worth: 8, short: "", leansOn: 0 }, { worth: 2, short: "", leansOn: -1 }],
  });
  expect(settle(part("One two."))).toEqual({ script: "One two." });
});

it("ignores judgements of another version of the script", () => {
  expect(suggest(part("One. Two.", { judged: [{ worth: 1, short: "", leansOn: -1 }] }), 10, 5)).toBeNull();
});

it("suggests around what the speaker crossed out or brought back", () => {
  const judged = [5, 9, 1, 3].map((worth) => ({ worth, short: "", leansOn: -1 }));
  const s = (more: Partial<Section>) => part("One two. Three four. Five six. Seven eight.", { judged, ...more });
  expect(suggest(s({}), 60, 30)).toEqual(["keep", "keep", "drop", "drop"]);
  expect(suggest(s({ struck: [1] }), 60, 30)).toEqual(["keep", "drop", "drop", "keep"]);
  expect(suggest(s({ kept: [2] }), 60, 30)).toEqual(["drop", "keep", "keep", "drop"]);
  // Already enough: nothing more goes.
  expect(suggest(s({ struck: [0, 1] }), 60, 30)).toEqual(["drop", "drop", "keep", "keep"]);
  // One that leans on a crossed-out sentence goes with it, unless the speaker wants it.
  const leaning = judged.map((j, i) => ({ ...j, leansOn: i === 2 ? 1 : -1 }));
  expect(suggest(s({ judged: leaning, struck: [1] }), 60, 45)).toEqual(["keep", "drop", "drop", "keep"]);
  expect(suggest(s({ judged: leaning, struck: [1], kept: [2] }), 60, 45)).toEqual(["keep", "drop", "keep", "keep"]);
});

it("estimates a part from its script, and takes the plan where there is none", () => {
  const say = (n: number) => Array.from({ length: n }, () => "word").join(" ");
  expect(estimate([part(say(260)), part("  ", { planSec: 45 }), part("Hi.")])).toEqual([120, 45, 1]);
});
