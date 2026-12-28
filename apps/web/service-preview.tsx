import { serviceMap } from "@miracalle/contracts/service-maps.ts";
import { serviceRows } from "@miracalle/contracts/service-data.ts";
import { serviceTone, serviceCuts } from "@miracalle/contracts/services.ts";
import type { Region } from "@miracalle/contracts/urban.ts";

export function ServicePreview({ region }: { region?: Region }) {
  const { parts, view } = serviceMap(region);
  const rows = new Map(serviceRows(region).map((row) => [row.code, row.values[0]]));
  const cuts = serviceCuts(0, !!region);
  const line = Math.max(...view.slice(2)) / 560;
  return (
    <svg width={520} height={385} viewBox={view.join(" ")} aria-hidden="true">
      {parts.map((p) => (
        <path
          key={p.code}
          d={p.path}
          fill={serviceTone(rows.get(p.code) ?? null, cuts)}
          stroke="#fff"
          strokeWidth={line}
          strokeLinejoin="round"
          fillRule="evenodd"
        />
      ))}
    </svg>
  );
}
