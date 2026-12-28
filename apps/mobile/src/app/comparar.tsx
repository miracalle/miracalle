import { router, useFocusEffect } from "expo-router";
import { useState, useCallback } from "react";
import { View, Text } from "react-native";
import {
  byId,
  featured,
  labels,
  interval,
  percent,
  ensu,
  sourceNote,
  archiveNote,
  locatel,
  format,
} from "@miracalle/contracts/places.ts";
import { neighborhoods, neighborhoodLabel, compareHistory } from "@miracalle/contracts/neighborhood.ts";
import { load, save } from "@/data";
import { PlacePicker } from "@/picker";
import { Bar, Segments, Select, Page, Source, c, s } from "@/ui";

const years = ["2022", "2021", "2020", "2019"];
const defaults = featured.slice(0, 2).map((a) => a.id);
export default function Compare() {
  const [local, setLocal] = useState(false);
  const [city, setCity] = useState(defaults);
  const [hood, setHood] = useState(["", ""]);
  const [year, setYear] = useState("2022");
  const [priority, setPriority] = useState(1);
  useFocusEffect(
    useCallback(() => {
      const from = load("compare-from", "");
      if (from && byId.has(from)) {
        setCity((old) => [from, old[1] === from ? old[0] : old[1]]);
        setLocal(false);
        save("compare-from", "");
      }
    }, []),
  );
  const ids = local ? hood : city;
  const [a, b] = city.map((id) => byId.get(id)!);
  const [x, y] = hood.map((id) => (id ? neighborhoods[Number(id)] : undefined));
  return (
    <Page back title="Comparar" testID="compare">
      <Segments
        testID="compare-kind"
        options={["Áreas", "Colonias", "Municipios"]}
        index={local ? 1 : 0}
        onChange={(i) => (i === 2 ? router.push("/municipios") : setLocal(i === 1))}
      />
      <View style={s.group}>
        {ids.map((id, i) => (
          <PlacePicker
            key={i}
            local={local}
            label={(i ? "B" : "A") + " · " + (local ? "Elige colonia" : "Área urbana")}
            exclude={ids[1 - i]}
            testID={"compare-" + i}
            value={id ? (local ? neighborhoodLabel(neighborhoods[Number(id)]) : byId.get(id)?.name) : undefined}
            choose={(value) => (local ? setHood : setCity)(ids.map((v, j) => (i === j ? value : v)))}
          />
        ))}
      </View>
      {local ? (
        <View style={s.section}>
          <Text style={s.h2}>Solicitudes registradas</Text>
          <Text style={s.note}>{archiveNote}</Text>
          <Select title="Año" options={years} index={years.indexOf(year)} onChange={(i) => setYear(years[i])} />
          {x && y ? (
            <View style={s.card}>
              <View style={s.row}>
                <Text style={[s.label, { flex: 2 }]}>Tema</Text>
                <Text style={[s.label, s.grow]}>A</Text>
                <Text style={[s.label, s.grow]}>B</Text>
              </View>
              {compareHistory(x, y, year).map((item) => (
                <View key={item.key} style={s.row}>
                  <Text style={[s.body, { flex: 2 }]}>{item.label}</Text>
                  {[item.a, item.b].map((v, i) => (
                    <Text key={i} style={[s.label, s.grow]}>
                      {v === undefined ? "S/D" : format(v)}
                    </Text>
                  ))}
                </View>
              ))}
              <Text style={s.note}>
                S/D significa sin dato publicable. Las colonias tienen distintos tamaños y niveles de participación.
              </Text>
            </View>
          ) : (
            <Text style={s.body}>Elige dos colonias para comparar el mismo año y tema.</Text>
          )}
          <Text style={s.note}>
            En 2019 la serie comienza en junio. Faltan siete días en agosto de 2020. Datos de ADIP CDMX agrupados por
            Miracalle, CC BY 4.0.
          </Text>
          <Source url={locatel} title="Consultar el archivo de Locatel" />
        </View>
      ) : (
        <>
          <View style={s.group}>
            <Select title="Primero" options={labels} index={priority} onChange={setPriority} />
            <Text style={s.note}>
              Porcentaje de adultos que mencionaron el problema. INEGI · ENSU, septiembre de 2026. No es una
              calificación de la zona.
            </Text>
          </View>
          {[priority, ...labels.map((_, i) => i).filter((i) => i !== priority)].map((i) => (
            <View key={i} style={s.card}>
              <Text style={s.h2}>{labels[i]}</Text>
              {[a, b].map((place, j) => {
                const m = place.metrics[i];
                return (
                  <View key={place.id} style={{ gap: 5 }}>
                    <View style={s.between}>
                      <Text style={[s.label, s.grow]}>{place.name}</Text>
                      <Text style={s.label}>{m.precision === "baja" ? "Sin comparar" : percent(m.value)}</Text>
                    </View>
                    {m.precision !== "baja" && <Bar value={m.value} color={j ? "#e56422" : c.blue} />}
                    <Text style={s.note}>
                      {m.precision === "baja"
                        ? "Precisión baja"
                        : "IC 90 % · " + interval(m) + " · Precisión " + m.precision}
                    </Text>
                  </View>
                );
              })}
            </View>
          ))}
          <Text style={s.note}>{sourceNote}</Text>
          <Source title="Fuente y metodología del INEGI" url={ensu} />
        </>
      )}
    </Page>
  );
}
