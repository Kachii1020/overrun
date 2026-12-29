import { clock } from "@/lib/format";

/** Digits stay a fixed width so a running clock doesn't wobble; the colon keeps its natural one. */
export function Clock({ sec, sign = "" }: { sec: number; sign?: string }) {
  const [min, rest] = clock(sec).split(":");
  return (
    <span className="clock">
      {sign}
      {min}
      <span>:</span>
      {rest}
    </span>
  );
}
