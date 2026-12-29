/** 155 becomes "2:35". */
export const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A length in words, for sentences: "28 seconds", "1:24". */
export const words = (sec: number) => (sec < 60 ? `${sec} second${sec === 1 ? "" : "s"}` : clock(sec));

/** Reads "2:35" as 155 and a bare "2" as two minutes. Anything else is null. */
export function parseClock(text: string): number | null {
  const m = /^\s*(\d{1,3})(?::([0-5]\d))?\s*$/.exec(text);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : null;
}

/** Each speaker keeps one colour everywhere, by order of first appearance. */
export function gel(sections: { speaker: string }[], speaker: string): string {
  const order = [...new Set(sections.map((s) => s.speaker))].indexOf(speaker);
  return `var(--gel-${(Math.max(0, order) % 6) + 1})`;
}
