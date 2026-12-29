import { describe, expect, it } from "vitest";
import { allocate, type Section, share } from "./allocate";
import { liveState } from "./live";
import { sampleSections, sampleSpent } from "./sample";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const section = (id: string, planSec: number, locked = false): Section => ({ id, speaker: id, title: "", planSec, locked });

describe("share", () => {
  it("always adds up to the goal and respects caps", () => {
    let seed = 7;
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 5000; round++) {
      const n = 1 + rand(8);
      const weights = Array.from({ length: n }, () => rand(400));
      const caps = Array.from({ length: n }, () => rand(120));
      const total = rand(600);
      const parts = share(total, weights, caps);
      const room = sum(caps.filter((_, i) => weights[i] > 0));
      expect(sum(parts)).toBe(Math.min(total, room));
      parts.forEach((p, i) => {
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(weights[i] > 0 ? caps[i] : 0);
      });
    }
  });
});

describe("allocate", () => {
  it("cuts nothing when the talk fits", () => {
    const r = allocate([section("a", 60), section("b", 60)], [70, 40], 120, 30);
    expect(r.overSec).toBe(-10);
    expect(r.cuts.every((c) => c.targetSec === c.spentSec)).toBe(true);
  });

  it("takes time back from whoever ran past their plan first", () => {
    const r = allocate([section("a", 100), section("b", 100)], [130, 100], 200, 30);
    expect(r.cuts.map((c) => c.targetSec)).toEqual([100, 100]);
  });

  it("never touches a locked section, even one that overran", () => {
    const r = allocate([section("a", 100, true), section("b", 100)], [120, 100], 200, 30);
    expect(r.cuts.map((c) => c.targetSec)).toEqual([120, 80]);
  });

  it("says how much is left when the cap makes it impossible", () => {
    const r = allocate([section("a", 100, true), section("b", 100)], [200, 100], 200, 30);
    expect(r.cuts[1].targetSec).toBe(70);
    expect(r.cuts[1].atCap).toBe(true);
    expect(r.shortSec).toBe(70);
  });

  it("brings the sample talk from 11:24 to exactly 10:00", () => {
    const r = allocate(sampleSections, sampleSpent, 600, 30);
    expect(r.totalSec).toBe(684);
    expect(sum(r.cuts.map((c) => c.targetSec))).toBe(600);
    expect(r.shortSec).toBe(0);
  });
});

describe("liveState", () => {
  const four = ["a", "b", "c", "d"].map((id) => section(id, 150));

  it("leaves everyone alone while the talk is on time", () => {
    const s = liveState(four, [0, 150], 200, 600, 30);
    expect(s.current).toBe(1);
    expect(s.given).toEqual([150, 150, 150, 150]);
    expect(s.currentLeftSec).toBe(100);
  });

  it("re-fits the people waiting as the current speaker runs over", () => {
    const s = liveState(four, [0], 180, 600, 30);
    expect(s.currentLeftSec).toBe(-30);
    expect(sum(s.given.slice(1))).toBe(420);
  });

  it("settles a speaker's time when they start", () => {
    const early = liveState(four, [0, 180], 181, 600, 30);
    const later = liveState(four, [0, 180], 300, 600, 30);
    expect(early.given[1]).toBe(140);
    expect(later.given[1]).toBe(140);
  });

  it("protects a locked section and admits when the talk cannot fit", () => {
    const locked = [section("a", 100), section("b", 100, true)];
    const s = liveState(locked, [0], 130, 200, 30);
    expect(s.given[1]).toBe(100);
    expect(s.shortSec).toBe(30);
  });

  it("handles the end of the talk", () => {
    const s = liveState(four, [0, 150, 300, 450], 600, 600, 30, true);
    expect(s.given).toEqual([150, 150, 150, 150]);
  });
});
