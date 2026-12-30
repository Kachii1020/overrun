import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ query: async () => [{ calls: 1 }] }));
const { judge, readAnswer, safeShort } = await import("./judge");

it("turns down short versions that say something new", () => {
  const original = "We talked to sixty two riders, and we bought a lot of terrible coffee.";
  expect(safeShort(original, "We talked to sixty two riders.")).toBe("We talked to sixty two riders.");
  for (const bad of ["We talked to seventy riders.", "We talked to 62 riders.", "We talked to riders with Maria.", "We talked. We drank.", "No full stop", "", original])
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
  await expect(judge("A b.")).rejects.toThrow("503");
});
