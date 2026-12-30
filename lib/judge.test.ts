import { expect, it, vi } from "vitest";
import { sampleSections } from "./sample";
import { sampleJudged } from "./sample-judged";
import { sentencesOf } from "./script";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ query: async () => [{ calls: 1 }] }));
const { judge, readAnswer, safeShort } = await import("./judge");

it("lets a short version take words out, never put words in", () => {
  const original = "We will measure one number, which is how long people wait without knowing.";
  expect(safeShort(original, "We will measure how long people wait without knowing.")).not.toBe("");
  for (const bad of [
    "We will measure average wait times.", // new words
    "We will measure how long people wait.", // no longer the same claim
    "We measure two numbers.",
    "People wait without knowing how long.", // another order
    "We will measure", // unfinished
    "",
    original,
  ])
    expect(safeShort(original, bad)).toBe("");
});

it("reads an answer into one judgement per sentence", () => {
  const row = (n: number, leans_on: number, worth = 5) => ({ n, worth, short: "", leans_on });
  expect(readAnswer(["A b.", "C d."], { sentences: [row(2, 1, 99), row(1, 2)] })).toEqual([
    { worth: 5, short: "", leansOn: -1 },
    { worth: 10, short: "", leansOn: 0 },
  ]);
  expect(() => readAnswer(["A b.", "C d."], { sentences: [row(1, 0)] })).toThrow("skipped sentence 2");
  expect(() => readAnswer(["A b."], "nonsense")).toThrow();
});

it("asks the next model when the first is too busy", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const text = JSON.stringify({ sentences: [{ n: 1, worth: 4, short: "", leans_on: 0 }] });
  const fetching = vi
    .fn()
    .mockResolvedValueOnce(new Response("busy", { status: 503 }))
    .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text }] } }] }));
  vi.stubGlobal("fetch", fetching);
  expect(await judge("A b.")).toEqual([{ worth: 4, short: "", leansOn: -1 }]);
  expect(fetching.mock.calls[0][0]).not.toBe(fetching.mock.calls[1][0]);
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response("busy", { status: 503 })));
  await expect(judge("A b.")).rejects.toThrow();
});

it("has a true earlier answer for the sample team when every model is busy", async () => {
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response("busy", { status: 503 })));
  for (const [i, s] of sampleSections.entries()) {
    const judged = await judge(s.script ?? "");
    expect(judged).toBe(sampleJudged[i]);
    const sentences = sentencesOf(s.script ?? "");
    expect(judged).toHaveLength(sentences.length);
    judged.forEach((j, k) => {
      expect(Number.isFinite(j.worth) && j.leansOn < k).toBe(true);
      if (j.short) expect(safeShort(sentences[k], j.short)).toBe(j.short);
    });
  }
});
