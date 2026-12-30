"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "./client";
import type { Action, Draft, Talk } from "./types";

/** The shared talk, kept fresh by polling: quick while a run is on, slow otherwise, off when hidden. */
export function useTalk(initial: Talk) {
  const [talk, setTalk] = useState(initial);
  const [readAt, setReadAt] = useState(() => (typeof performance === "undefined" ? 0 : performance.now()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const sends = useRef(0);
  const path = `/api/talks/${initial.code}`;

  const take = useCallback((next: Talk, sentAt: number) => {
    setTalk(next);
    // The server read its clock about halfway through the round trip.
    setReadAt((sentAt + performance.now()) / 2);
  }, []);

  const change = useCallback(
    async (url: string, method: string, body: unknown, patienceMs?: number) => {
      sends.current += 1;
      setBusy(true);
      setError("");
      const sentAt = performance.now();
      try {
        take(await api<Talk>(url, method, body, patienceMs), sentAt);
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.talk) take(e.talk, sentAt);
        setError((e as Error).message);
        return false;
      } finally {
        sends.current += 1;
        setBusy(false);
      }
    },
    [take],
  );

  const running = talk.open !== null && talk.open.elapsedSec < talk.limitSec * 3;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let quiet = 0;
    let stopped = false;
    async function poll() {
      if (document.visibilityState === "visible") {
        const before = sends.current;
        const sentAt = performance.now();
        try {
          const next = await api<Talk>(path);
          // A tap made while this was in the air already brought something newer.
          if (!stopped && sends.current === before) take(next, sentAt);
          setOffline(false);
        } catch {
          setOffline(true);
        }
      }
      if (!stopped) timer = setTimeout(poll, running ? 1500 : ++quiet < 75 ? 4000 : 20_000);
    }
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      quiet = 0;
      poll();
    };
    poll();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [path, running, take]);

  return {
    talk,
    readAt,
    busy,
    error,
    offline,
    act: (action: Action) => change(`${path}/run`, "POST", action),
    judge: (id: string) => change(`${path}/judge`, "POST", { id }, 30_000),
    save: (draft: Draft) => change(path, "PUT", { ...draft, version: talk.version }),
  };
}
