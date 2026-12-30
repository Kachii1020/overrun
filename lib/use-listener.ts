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

/** Follows the talk by ear and calls `onNext` when the next part has clearly begun. */
export function useListener(sections: Section[], current: number, onNext: (agoSec: number) => unknown) {
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState("");
  const latest = useRef({ sections, current, onNext });
  latest.current = { sections, current, onNext };
  const follower = useRef<Follower | null>(null);

  const scripted = sections.every((s) => wordsOf(s.script ?? "").length >= 10);
  useEffect(() => setReady(scripted && recogniser() !== undefined), [scripted]);
  useEffect(() => follower.current?.moveTo(current), [current]);

  useEffect(() => {
    const Recogniser = recogniser();
    if (!on || !Recogniser) return;
    const ears = new Recogniser();
    ears.lang = "en-US";
    ears.continuous = true;
    ears.interimResults = true;
    const follows = follow(latest.current.sections.map((s) => s.script ?? ""));
    follows.moveTo(latest.current.current);
    follower.current = follows;
    let taken: number[] = []; // words already used from each result
    let asked = -1; // the part we last asked to leave
    let stopped = false;

    ears.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const words = wordsOf(e.results[i][0].transcript);
        // The last word of an unfinished phrase is often half a word.
        const upTo = e.results[i].isFinal ? words.length : words.length - 1;
        const fresh = words.slice(taken[i] ?? 0, Math.max(0, upTo));
        taken[i] = Math.max(taken[i] ?? 0, upTo);
        const { part, sinceMs } = follows.hear(fresh, performance.now());
        const now = latest.current;
        if (part > now.current && asked !== now.current) {
          asked = now.current;
          now.onNext((performance.now() - sinceMs) / 1000);
        }
      }
    };
    ears.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      stopped = true;
      setOn(false);
      setProblem(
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
      follower.current = null;
      ears.abort();
    };
  }, [on]);

  return {
    ready,
    on,
    problem,
    toggle: () => {
      setProblem("");
      setOn(!on);
    },
  };
}
