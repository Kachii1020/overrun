import { clock, gel } from "@/lib/format";
import { Clock } from "./clock";

export type Part = { id: string; speaker: string; keepSec: number; cutSec: number };

/**
 * The whole talk as one strip, drawn to scale. Whatever passes the limit line is over time;
 * the striped piece of each part is what that speaker gives up.
 */
export function Strip({ parts, limitSec, atSec }: { parts: Part[]; limitSec: number; atSec?: number }) {
  const total = parts.reduce((sum, p) => sum + p.keepSec + p.cutSec, 0);
  const scale = Math.max(total, limitSec, atSec ?? 0) || 1;
  const pct = (sec: number) => `${(sec / scale) * 100}%`;
  const label = parts
    .map((p) => `${p.speaker} ${clock(p.keepSec + p.cutSec)}${p.cutSec ? `, ${p.cutSec} seconds to cut` : ""}`)
    .join("; ");
  return (
    <figure className="strip" role="img" aria-label={`${clock(total)} of a ${clock(limitSec)} limit. ${label}`}>
      <div className="strip-parts">
        {parts.map((p) => (
          <div
            key={p.id}
            className="strip-part"
            style={{ width: pct(p.keepSec + p.cutSec), background: gel(parts, p.speaker) }}
          >
            <span>{p.speaker}</span>
            <i style={{ width: `${(p.cutSec / (p.keepSec + p.cutSec || 1)) * 100}%` }} />
          </div>
        ))}
        {atSec !== undefined && <b className="strip-now" style={{ left: pct(atSec) }} />}
      </div>
      <div className="strip-limit" style={{ left: pct(limitSec) }}>
        <div><Clock sec={limitSec} /></div>
      </div>
    </figure>
  );
}
