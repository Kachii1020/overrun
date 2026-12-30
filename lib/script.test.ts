import { expect, it } from "vitest";
import type { Section } from "./allocate";
import { sampleSections, sampleSpent } from "./sample";
import { linesOf, savedSec, sentencesOf, settle, suggest } from "./script";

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
