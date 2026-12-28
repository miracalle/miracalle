import { labels, percent, type Area } from "@miracalle/contracts/places.ts";
import { estimate, latest, periodName, periods, shortName, type Period } from "@miracalle/contracts/surveys.ts";
import { trendLink } from "@miracalle/contracts/map-links.ts";

type Props = { area: Area; topic: number; period?: Period; choose?: (period: Period) => void };
export function SurveyTimeline({ area, topic, period = latest, choose }: Props) {
  return (
    <div className="periods">
      {choose && (
        <span>
          Trimestre · {area.name} · {labels[topic]}
        </span>
      )}
      <div
        className="quarters"
        role={choose ? "group" : undefined}
        aria-label={choose ? "Trimestre de la ENSU en " + area.name : undefined}
      >
        {periods.map((p) => {
          const metric = estimate(area, topic, p);
          const value = metric.precision === "baja" ? "Baja" : percent(metric.value);
          const body = (
            <>
              <span>{shortName(p)}</span>
              <strong>{value}</strong>
            </>
          );
          return choose ? (
            <button
              key={p}
              aria-pressed={period === p}
              aria-label={periodName(p) + ", " + (value === "Baja" ? "precisión baja" : value)}
              onClick={() => choose(p)}
            >
              {body}
            </button>
          ) : (
            <span key={p}>{body}</span>
          );
        })}
      </div>
    </div>
  );
}
export function TrendLink({ area, topic }: { area: Area; topic: number }) {
  return (
    <a className="trend-link" href={trendLink({ id: area.id, topic })}>
      Ver los cinco intervalos
    </a>
  );
}
