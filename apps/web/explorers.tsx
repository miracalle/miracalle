"use client";
import { MenuPicker } from "./menu-picker";
import { useState } from "react";
import { counts, format, normalize } from "@miracalle/contracts/places.ts";
import history from "@miracalle/contracts/history.json";
import pilots from "@miracalle/contracts/pilots.json";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dates = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
const month = (m: string) => dates.format(new Date(m + "-01T12:00:00Z"));
export function Archive() {
  const [topic, set] = useState("bacheo");
  const rows = history.months.filter((row) => row.topic === topic);
  const max = Math.max(...rows.map((r) => r.count));
  const total = rows.reduce((acc, r) => acc + r.count, 0);
  return (
    <>
      <label>
        Tema de la solicitud
        <MenuPicker label="Tema de la solicitud" value={topic} options={Object.entries(counts)} choose={set} />
      </label>
      <div className="table-wrap">
        <table>
          <caption>
            {counts[topic]} · {format(total)} solicitudes en 43 meses
          </caption>
          <thead>
            <tr>
              <th>Mes</th>
              <th>Solicitudes</th>
              <th>Sin alcaldía</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <th scope="row">
                  {month(r.month)}
                  {r.month === "2020-08" ? " (incompleto)" : ""}
                </th>
                <td>
                  <div className="data-bar">
                    <span>{format(r.count)}</span>
                    <div className="bar">
                      <span style={{ width: (100 * r.count) / max + "%" }} />
                    </div>
                  </div>
                </td>
                <td>{format(r.missing)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Pavements() {
  const [query, set] = useState("");
  const list = pilots.streets.filter((s) =>
    normalize([s.zone, s.street, s.start, s.end, s.folio].join(" ")).includes(normalize(query)),
  );
  return (
    <>
      <label>
        Busca una calle, zona o folio
        <input type="search" value={query} onChange={(e) => set(e.target.value)} placeholder="Por ejemplo, Villada" />
      </label>
      <p role="status">
        {list.length
          ? list.length +
            " de 66 obras · " +
            money.format(list.reduce((n, s) => n + Number(s.amount), 0)) +
            " MXN reportados"
          : "Sin coincidencias. Prueba con una parte del nombre."}
      </p>
      {!!list.length && (
        <div className="table-wrap">
          <table className="street-table">
            <caption>Pavimentaciones de 2024 por tramo y folio</caption>
            <thead>
              <tr>
                <th>Zona y calle</th>
                <th>Tramo de referencia</th>
                <th>Obra y pago en MXN</th>
                <th>Gaceta municipal</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.folio}>
                  <th scope="row">
                    {s.street}
                    <small>{s.zone}</small>
                  </th>
                  <td>
                    {s.start} – {s.end}
                  </td>
                  <td>
                    {money.format(Number(s.amount))}
                    <small>
                      {s.work} · {s.material}
                    </small>
                  </td>
                  <td>
                    <a href={s.source}>
                      {s.folio}
                      <small>Página {s.source.split("page=")[1]}</small>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
export function Rain() {
  const [lag, set] = useState(0);
  const rows = pilots.rain.slice(lag);
  return (
    <>
      <div className="switch" role="group" aria-label="Periodo de lluvia">
        <button onClick={() => set(0)} aria-pressed={!lag}>
          Mismo mes
        </button>
        <button onClick={() => set(1)} aria-pressed={!!lag}>
          Mes anterior
        </button>
      </div>
      <p aria-live="polite">
        Con la lluvia del {lag ? "mes anterior" : "mismo mes"}, la correlación de Pearson con los avisos diarios es de{" "}
        <b>{lag ? "−0.67" : " +0.02"} con IFS</b> y <b>{lag ? "−0.42" : "+0.15"} con ERA5</b>. Se comparan {rows.length}{" "}
        pares de meses.
      </p>
      <div className="table-wrap">
        <table>
          <caption>Área metropolitana de Monterrey en 2019</caption>
          <thead>
            <tr>
              <th>Mes de aviso</th>
              <th>Avisos</th>
              <th>Por día</th>
              <th>Mes de lluvia</th>
              <th>IFS (mm)</th>
              <th>ERA5 (mm)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.month}>
                <th scope="row">{month(r.month)}</th>
                <td>{r.count}</td>
                <td>{(r.count / r.days).toFixed(2)}</td>
                <td>{month(pilots.rain[i].month)}</td>
                <td>{pilots.rain[i].ifs.toFixed(2)}</td>
                <td>{pilots.rain[i].era.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
