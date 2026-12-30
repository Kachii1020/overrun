"use client";

import { useEffect, useRef, useState } from "react";
import type { Section } from "./allocate";
import { type Follower, follow, wordsOf } from "./follow";

/** The browser's own speech recognition; TypeScript doesn't ship types for it. */
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

const recogniser = () => {
  const w = window as unknown as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

type Options = {
  sections: Section[];
  current: number;
  /** Set for the sample team: follow what a recogniser heard in a recorded talk, not the microphone. */
  recorded: { elapsedSec: number; speed: number } | null;
  startOn: boolean;
  /** The next part has clearly begun, this many seconds ago. */
  onNext: (agoSec: number) => unknown;
};

/** Follows the talk by ear and calls `onNext` when the next part has begun. */
export function useListener(options: Options) {
  const { sections, current, recorded, startOn } = options;
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(startOn);
  const [heard, setHeard] = useState("");
  const [problem, setProblem] = useState("");
  const latest = useRef(options);
  latest.current = options;
  const follower = useRef<Follower | null>(null);

  const isRecorded = recorded !== null;
  const scripted = sections.every((s) => wordsOf(s.script ?? "").length >= 10);
  useEffect(() => setReady(scripted && (isRecorded || recogniser() !== undefined)), [scripted, isRecorded]);
  useEffect(() => follower.current?.moveTo(current), [current]);

  useEffect(() => {
    if (!on) return;
    const follows = follow(latest.current.sections.map((s) => s.script ?? ""));
    follows.moveTo(latest.current.current);
    follower.current = follows;
    let asked = -1; // the part we last asked to leave

    const leave = (agoSec: number) => {
      const now = latest.current;
      if (asked === now.current) return;
      asked = now.current;
      now.onNext(agoSec);
    };
    const hear = (words: string[], atMs: number) => {
      if (!words.length) return;
      setHeard((h) => [...h.split(" "), ...words].slice(-7).join(" "));
      const { part, sinceMs } = follows.hear(words, atMs);
      if (part > latest.current.current) leave((performance.now() - sinceMs) / 1000);
    };
    const stop = isRecorded ? play(() => latest.current.recorded, hear, () => leave(0)) : listen(hear, fail);
    function fail(message: string) {
      setOn(false);
      setProblem(message);
    }
    return () => {
      stop();
      follower.current = null;
      setHeard("");
    };
  }, [on, isRecorded]);

  return {
    ready,
    on,
    heard,
    problem,
    toggle: () => {
      setProblem("");
      setOn(!on);
    },
  };
}

type Hear = (words: string[], atMs: number) => void;

/** Hears through the microphone, with the browser's speech recognition. */
function listen(hear: Hear, fail: (message: string) => void): () => void {
  const Recogniser = recogniser();
  if (!Recogniser) return () => {};
  const ears = new Recogniser();
  ears.lang = "en-US";
  ears.continuous = true;
  ears.interimResults = true;
  let taken: number[] = []; // words already used from each result
  let stopped = false;

  ears.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const words = wordsOf(e.results[i][0].transcript);
      // The last word of an unfinished phrase is often half a word.
      const upTo = e.results[i].isFinal ? words.length : words.length - 1;
      const fresh = words.slice(taken[i] ?? 0, Math.max(0, upTo));
      taken[i] = Math.max(taken[i] ?? 0, upTo);
      hear(fresh, performance.now());
    }
  };
  ears.onerror = (e) => {
    if (e.error === "no-speech" || e.error === "aborted") return;
    stopped = true;
    fail(
      e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "The microphone is blocked. Allow it for this site in your browser, then try again."
        : "Listening stopped. Tap when the speaker changes, or try listening again.",
    );
  };
  // Browsers end recognition after a pause; keep going until told otherwise.
  ears.onend = () => {
    taken = [];
    if (!stopped) setTimeout(() => !stopped && ears.start(), 250);
  };
  ears.start();
  return () => {
    stopped = true;
    ears.abort();
  };
}

/** Hears what a recogniser made of a recorded talk, mistakes included, in step with the run's clock. */
function play(clock: () => Options["recorded"], hear: Hear, onEnd: () => void): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopped = false;
  import("./recording.json").then(({ default: data }) => {
    const phrases = data as [number, string][];
    let next = phrases.findIndex(([at]) => at >= (clock()?.elapsedSec ?? 0));
    if (stopped || next < 0) return;
    timer = setInterval(() => {
      const now = clock();
      if (!now) return;
      for (; next < phrases.length && phrases[next][0] <= now.elapsedSec; next++) {
        const [at, phrase] = phrases[next];
        hear(wordsOf(phrase), performance.now() - ((now.elapsedSec - at) / now.speed) * 1000);
      }
      if (next === phrases.length) {
        clearInterval(timer);
        onEnd();
      }
    }, 200);
  });
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
