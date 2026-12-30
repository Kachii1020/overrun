import type { Section } from "./allocate";

export type Run = {
  id: string;
  kind: "rehearsal" | "live";
  speed: number;
  sections: Section[];
  marks: number[];
  /** Seconds since the start on the talk's clock, when the server answered. */
  elapsedSec: number;
  totalSec: number | null;
  settled: boolean;
  /** Worked out from the scripts instead of timed. */
  estimated: boolean;
};

export type Talk = {
  code: string;
  title: string;
  limitSec: number;
  capPct: number;
  sections: Section[];
  isSample: boolean;
  /** Whether the app can ask a model what to cut. */
  canJudge: boolean;
  version: number;
  /** The run in progress, if any. */
  open: Run | null;
  /** The latest finished run, until the team moves on from it. */
  last: Run | null;
  /** Totals of finished rehearsals, oldest first. */
  history: number[];
};

export type Draft = Pick<Talk, "title" | "limitSec" | "capPct" | "sections">;

/** Everything a teammate can do besides editing the plan. */
export type Action =
  | { do: "start"; kind: Run["kind"]; fast?: boolean }
  | { do: "estimate" }
  | { do: "next"; run: string; from: number; agoSec?: number }
  | { do: "stop"; run: string }
  | { do: "lock"; run: string; id: string; locked: boolean }
  | { do: "strike"; id: string; struck: number[]; shortened: number[]; kept: number[] }
  | { do: "cap"; capPct: number }
  | { do: "apply"; run: string }
  | { do: "close"; run: string };
