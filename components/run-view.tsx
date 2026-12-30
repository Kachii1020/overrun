"use client";

import { type ReactNode, useEffect, useState } from "react";
import { clock, gel, words } from "@/lib/format";
import { liveState } from "@/lib/live";
import { linesOf, suggest } from "@/lib/script";
import { useListener } from "@/lib/use-listener";
import type { Action, Run, Talk } from "@/lib/types";
import { Clock } from "./clock";
import { Strip } from "./strip";

/** Seconds into the run right now, ticking locally between polls. */
function useElapsed(run: Run, readAt: number) {
  const [now, setNow] = useState(readAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(timer);
  }, []);
  return run.elapsedSec + (Math.max(0, now - readAt) / 1000) * run.speed;
}

/** Phones on the table must not go dark in the middle of a talk. */
function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await navigator.wakeLock?.request("screen").catch(() => undefined);
      if (gone) next?.release();
      else lock = next;
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", ask);
      lock?.release();
    };
  }, []);
}

type Props = {
  talk: Talk;
  run: Run;
  readAt: number;
  me: string;
  busy: boolean;
  act: (a: Action) => Promise<boolean>;
  /** The sample team can be heard without a microphone. */
  playing: boolean;
  children: ReactNode;
};

export function RunView({ talk, run, readAt, me, busy, act, playing, children }: Props) {
  useScreenOn();
  const elapsed = useElapsed(run, readAt);
  const live = run.kind === "live";
  const { sections, marks } = run;
  const state = liveState(sections, marks, elapsed, talk.limitSec, talk.capPct);
  const { current, given } = state;
  const listener = useListener({
    sections: talk.sections,
    current,
    recorded: run.speed > 1 ? { elapsedSec: elapsed, speed: run.speed } : null,
    startOn: playing && run.speed > 1,
    onNext: (agoSec) => act({ do: "next", run: run.id, from: current, agoSec }),
  });
  const speaker = sections[current].speaker;
  const next = sections[current + 1];
  const spoken = elapsed - marks[current];

  const myNext = sections.findIndex((s, i) => i > current && s.speaker === me);
  const waiting = live && me !== "" && speaker !== me && myNext > 0;
  const until = waiting
    ? Math.max(0, state.currentLeftSec) + given.slice(current + 1, myNext).reduce((a, b) => a + b, 0)
    : 0;
  const lost = waiting ? sections[myNext].planSec - given[myNext] : 0;
  const late = live && state.currentLeftSec < 0;

  // The part this phone's owner is giving or will give next, fitted to the time that is left for it.
  const mine = live && me !== "" ? (speaker === me ? current : myNext) : -1;
  const lostSec = mine >= 0 ? sections[mine].planSec - given[mine] : 0;
  const choices = lostSec > 0 ? suggest(talk.sections[mine], sections[mine].planSec, given[mine]) : null;
  const skip = choices ? linesOf(talk.sections[mine]).flatMap((l, i) => (choices[i] === "keep" ? [] : [{ ...l, choice: choices[i] }])) : [];

  const parts = sections.map((s, i) => ({
    id: s.id,
    speaker: s.speaker,
    keepSec: live
      ? i === current
        ? Math.max(given[i], spoken)
        : given[i]
      : i < current
        ? marks[i + 1] - marks[i]
        : i === current
          ? Math.max(s.planSec, spoken)
          : s.planSec,
    cutSec: 0,
  }));

  const alarm = late && !waiting;
  return (
    <main
      className={alarm ? "stage late" : "stage"}
      style={alarm ? undefined : { background: gel(sections, waiting ? me : speaker) }}
    >
      <header>
        <p>{live ? "Live" : "Rehearsal"}{run.speed > 1 ? ` at ${run.speed} times speed` : ""}</p>
        <p>
          <Clock sec={elapsed} /> of <Clock sec={talk.limitSec} />
        </p>
      </header>

      <section className="now" aria-live="off">
        {waiting ? (
          <>
            <h1>{me}, you'll have</h1>
            <p className="big"><Clock sec={given[myNext]} /></p>
            <p>
              {lost > 0 ? `${words(lost)} less than planned. ` : "Your full time. "}
              {speaker} is speaking{late ? `, ${words(Math.round(-state.currentLeftSec))} past their time` : ""}. You're on in
              about {clock(until)}.
            </p>
          </>
        ) : (
          <>
            <h1>{speaker}</h1>
            <p className="big">
              <Clock sec={live ? Math.abs(state.currentLeftSec) : spoken} sign={late ? "+" : ""} />
            </p>
            <p>
              {live
                ? late
                  ? next
                    ? "Wrap up. This time is coming out of the parts below."
                    : "Wrap up."
                  : `left of ${clock(given[current])}. ${sections[current].title}`
                : `Planned ${clock(sections[current].planSec)}. ${sections[current].title}`}
            </p>
          </>
        )}
      </section>

      <Strip parts={parts} limitSec={talk.limitSec} atSec={elapsed} />
      {live && state.shortSec > 0 && (
        <p className="warn" role="status">
          Even after every cut this ends {words(state.shortSec)} late.
        </p>
      )}

      {skip.length > 0 && (
        <section className="skip">
          <h2>Leave out to fit {clock(given[mine])}</h2>
          <ul>
            {skip.map((l) => (
              <li key={l.text}>
                <s>{l.text.trim()}</s> {l.choice === "short" && l.short}
              </li>
            ))}
          </ul>
        </section>
      )}

      {live && next && (
        <ol className="up-next">
          {sections.map(
            (s, i) =>
              i > current && (
                <li key={s.id} className={s.speaker === me ? "mine" : ""}>
                  <span>{s.speaker}{s.locked ? ", locked" : ""}</span>
                  <output>
                    {given[i] < s.planSec && <s><Clock sec={s.planSec} /></s>} <Clock sec={given[i]} />
                  </output>
                </li>
              ),
          )}
        </ol>
      )}

      {children}
      {listener.problem && <p className="error" role="alert">{listener.problem}</p>}
      {listener.on && listener.heard && <p className="heard">Heard: {listener.heard}</p>}
      {listener.ready && (next || listener.on) && (
        <button className="listen" onClick={listener.toggle} aria-pressed={listener.on}>
          {run.speed > 1
            ? listener.on
              ? "Following a recorded talk. Stop"
              : "Follow a recorded talk"
            : listener.on
              ? "Listening for the next speaker. Stop"
              : "Listen and switch speakers for me"}
        </button>
      )}
      <button
        className="next"
        disabled={busy}
        onClick={() => act({ do: "next", run: run.id, from: current })}
      >
        {next ? `${next.speaker} starts` : "Finish"}
      </button>
      <button className="link" disabled={busy} onClick={() => act({ do: "stop", run: run.id })}>
        Stop and discard this {live ? "run" : "rehearsal"}
      </button>
    </main>
  );
}
