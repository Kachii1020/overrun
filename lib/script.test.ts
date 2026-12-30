import { expect, it } from "vitest";
import { kept, sentencesOf, struckSec } from "./script";
import { sampleSections, sampleSpent } from "./sample";

it("splits a script without losing a character", () => {
  for (const text of [...sampleSections.map((s) => s.script ?? ""), "It costs 3.50 each! Really?\nNotes without a stop", "", "..."])
    expect(sentencesOf(text).join("")).toBe(text);
});

it("times marked sentences by the speaker's own pace", () => {
  expect(struckSec("One two three four. Five six.", [1], 60)).toBe(20);
  expect(struckSec("One two.", [], 60)).toBe(0);
  expect(struckSec("", [0], 60)).toBe(0);
  const script = sampleSections[0].script ?? "";
  expect(struckSec(script, sentencesOf(script).map((_, i) => i), sampleSpent[0])).toBe(sampleSpent[0]);
});

it("leaves marked sentences out", () => {
  expect(kept("One two. Three! Four.", [1])).toBe("One two. Four.");
  expect(kept("One two.")).toBe("One two.");
});
