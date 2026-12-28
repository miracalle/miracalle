import { cutoffs, localBreaks, measure, urbanTone, type Region } from "@miracalle/contracts/urban.ts";
import { mapFor, urbanAreas } from "./urban-data";

export function UrbanPreview({ region }: { region?: Region }) {
  const { parts, view } = mapFor(region);
  const rows = new Map(urbanAreas(region).map((row) => [row.code, row]));
  const cuts = region ? localBreaks(urbanAreas(region), 0, 0) : cutoffs(0, 0);
  const line = Math.max(...view.slice(2)) / 560;
  return (
    <svg width={520} height={385} viewBox={view.join(" ")} aria-hidden="true">
      {parts.map((p) => (
        <path
          key={p.code}
          d={p.path}
          fill={urbanTone(measure(rows.get(p.code)!, 0, 0).value, cuts)}
          stroke="#fff"
          strokeWidth={line}
          strokeLinejoin="round"
          fillRule="evenodd"
        />
      ))}
    </svg>
  );
}
