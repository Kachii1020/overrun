import { type Section, share } from "./allocate";

export type LiveState = {
  /** Index of the section being spoken, or sections.length once everyone is done. */
  current: number;
  elapsedSec: number;
  /** Seconds each section has been given. Past sections hold what they actually used. */
  given: number[];
  currentLeftSec: number;
  /** Seconds the talk will still run over even after every allowed cut. */
  shortSec: number;
};

/** Fit sections `from` onwards into `roomSec`, cutting unlocked ones by length, up to the cap. */
function fit(sections: Section[], from: number, roomSec: number, capPct: number) {
  const rest = sections.slice(from);
  const need = Math.ceil(rest.reduce((sum, s) => sum + s.planSec, 0) - roomSec);
  const cuts = share(
    need,
    rest.map((s) => (s.locked ? 0 : s.planSec)),
    rest.map((s) => (s.locked ? 0 : Math.floor((s.planSec * capPct) / 100))),
  );
  return {
    given: rest.map((s, i) => s.planSec - cuts[i]),
    short: Math.max(0, need - cuts.reduce((a, b) => a + b, 0)),
  };
}

/**
 * Where a live talk stands. `marks[i]` is the second at which section i began.
 * A speaker's time is settled the moment they start, so it never shrinks while they talk.
 * If they run over, the people still waiting are re-fitted into what remains.
 */
export function liveState(
  sections: Section[],
  marks: number[],
  elapsedSec: number,
  limitSec: number,
  capPct: number,
  done = false,
): LiveState {
  const current = done ? sections.length : marks.length - 1;
  const given = marks.slice(0, current).map((m, i) => Math.round((marks[i + 1] ?? elapsedSec) - m));
  if (done) return { current, elapsedSec, given, currentLeftSec: 0, shortSec: 0 };

  const began = marks[current];
  const own = fit(sections, current, limitSec - began, capPct).given[0];
  const spoken = elapsedSec - began;
  const waiting = fit(sections, current + 1, limitSec - began - Math.max(own, spoken), capPct);
  const isLast = current === sections.length - 1;
  return {
    current,
    elapsedSec,
    given: [...given, own, ...waiting.given],
    currentLeftSec: own - spoken,
    shortSec: isLast ? Math.max(0, Math.ceil(began + Math.max(own, spoken) - limitSec)) : waiting.short,
  };
}
