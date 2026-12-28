import { useState } from "react";
import { router } from "expo-router";
import { Alert, Text, View, Share } from "react-native";
import { Svg, Path, G, Circle as Dot, Text as Label, ClipPath, Defs, Rect } from "react-native-svg";
import { asymmetric, issue, estimate, periodName, released, seriesNote } from "@miracalle/contracts/surveys.ts";
import { archiveTopics, districtMap, districts, mapAbbr, palette, shade } from "@miracalle/contracts/map.ts";
import { points, viewport, country, colorAt, pointSource, scales, stops } from "@miracalle/contracts/national.ts";
import { counts, topics, interval, percent, locatel, areaLabel } from "@miracalle/contracts/places.ts";
import chalco from "@miracalle/contracts/chalco.json";
import refs from "@miracalle/contracts/references.json";
import { Page, Button, Segments, Circle, Source, c, s } from "@/ui";
import { Legend, TopicPicker, QuarterPicker } from "@/map-controls";
import { PlacePicker } from "@/picker";
import { site } from "@/data";
import {
  nationalLink,
  districtLink,
  chalcoLink,
  initialDistrict,
  initialCountry,
  type National,
  type District,
} from "@miracalle/contracts/map-links.ts";

const regions = ["CDMX", "México", "Chalco"];
type ViewProps<T> = { selection: T; set: (value: T) => void };

function DistrictMap({ selection, set }: ViewProps<District>) {
  const { code, archive, topic, period } = selection;
  const select = (code: string) => set({ ...selection, code });
  const choose = (topic: number) => set({ ...selection, topic });
  const { entries, stops, missing } = districtMap(topic, archive, period);
  const active = entries.find((d) => d.code === code)!;
  const { area } = active;
  const metric = estimate(area, topic, period);
  return (
    <View style={s.section} testID="district-map">
      <Segments
        testID="source"
        options={["ENSU 2025–26", "Locatel 2019–22"]}
        index={archive ? 1 : 0}
        onChange={(i) => {
          if (archive !== (i === 1)) set({ ...selection, archive: i === 1, topic: 1 });
        }}
      />
      <TopicPicker topic={topic} choose={choose} history={archive} />
      <View style={s.row}>
        <View style={s.grow}>
          <PlacePicker
            onlyDistricts
            testID="district-picker"
            label="Alcaldía"
            value={area.name}
            choose={(id) => select(entries.find((r) => r.area.id === id)!.code)}
          />
        </View>
        <Text accessibilityLiveRegion="polite" style={[s.h1, { color: c.blue, fontSize: 30 }]} testID="district-number">
          {active.display}
        </Text>
      </View>
      {!archive && (
        <QuarterPicker topic={topic} area={area} period={period} choose={(period) => set({ ...selection, period })} />
      )}
      <View style={[s.card, { backgroundColor: "#edf1ee", padding: 13, gap: 5 }]}>
        <Svg
          viewBox={districts.view}
          width="100%"
          height={archive ? 302 : 252}
          accessibilityLabel="Mapa por alcaldía. También puedes elegirla en la lista."
        >
          {entries.map((row) => (
            <G key={row.code} onPress={() => select(row.code)}>
              <Path d={row.path} fill={palette[row.level]} stroke="#ffffff" strokeWidth={4} fillRule="evenodd" />
              <Label
                x={row.point[0]}
                y={row.point[1] + 9}
                textAnchor="middle"
                fill={row.level > 2 ? "white" : c.ink}
                fontSize={24}
                fontWeight="bold"
              >
                {mapAbbr(row.area)}
              </Label>
            </G>
          ))}
          <Path
            d={active.path}
            stroke={c.ink}
            strokeWidth={7}
            strokeLinejoin="round"
            fill="none"
            pointerEvents="none"
          />
        </Svg>
        <Legend title={archive ? "Solicitudes registradas" : "Adultos que lo mencionaron (%)"} values={stops} />
      </View>
      <View accessibilityLiveRegion="polite" style={s.group}>
        <Text style={s.body}>
          {archive
            ? `${active.display} solicitudes por ${counts[archiveTopics[topic]].toLowerCase()} en ${area.name}, de junio de 2019 a diciembre de 2022.`
            : `El ${active.display} de los adultos en ${area.name} mencionó ${topics[topic].toLowerCase()} en ${periodName(period)}.`}
        </Text>
        <Text style={s.note}>
          {archive
            ? `El ${missing} de la ciudad quedó sin alcaldía en este tema. La participación y el tamaño de las zonas varían. No se cuentan fallas únicas.`
            : `Intervalo al 90 % de ${interval(metric)}. Precisión ${metric.precision}. La encuesta no ubica incidentes en la calle.`}
        </Text>
      </View>
      {archive && (
        <Button
          label="Ver solicitudes por zona"
          icon="chart"
          testID="open-grid"
          onPress={() => router.push({ pathname: "/zonas", params: { district: code, topic: archiveTopics[topic] } })}
        />
      )}
      <Button
        kind={archive ? "light" : "main"}
        label={"Explorar " + area.name}
        icon="arrow"
        onPress={() => router.push(area.path)}
      />
      <Text style={s.note}>
        Los colores cambian de escala con el tema elegido.{" "}
        {archive ? "Conteos de Miracalle, CC BY 4.0." : "La escala se mantiene entre trimestres. " + seriesNote}
      </Text>
      <Source
        url={archive ? locatel : issue(period).url}
        title={archive ? "ADIP CDMX · Archivo de Locatel" : "INEGI · ENSU, " + released(period)}
      />
      <Source url={districts.source} title="Límites de INEGI · Diciembre de 2025" />
    </View>
  );
}

function NationalMap({ selection, set }: ViewProps<National>) {
  const { topic, id, zoom, period } = selection;
  const choose = (topic: number) => set({ ...selection, topic });
  const select = (id: string) => set({ ...selection, id });
  const setZoom = (zoom: number) => set({ ...selection, zoom });
  const point = points.find((p) => p.id === id)!;
  const area = point.area;
  const metric = estimate(area, topic, period);
  const { groups, view, r } = viewport(zoom, point.point);
  return (
    <View style={s.section} testID="national-map">
      <TopicPicker topic={topic} choose={choose} />
      <View style={s.row}>
        <View style={s.grow}>
          <PlacePicker testID="national-picker" label="Área urbana" value={areaLabel(area)} choose={select} />
        </View>
        <Text accessibilityLiveRegion="polite" testID="national-number" style={[s.h1, { color: c.blue, fontSize: 30 }]}>
          {metric.precision === "baja" ? "Baja" : percent(metric.value)}
        </Text>
      </View>
      <QuarterPicker topic={topic} area={area} period={period} choose={(period) => set({ ...selection, period })} />
      <View style={[s.card, { backgroundColor: "#edf1ee", padding: 12 }]}>
        <Svg
          width="100%"
          height={236}
          viewBox={view}
          accessibilityLabel="Mapa de México. Elige una zona en la lista o toca un grupo para ampliar."
        >
          {country.vectors.map((state) => (
            <Path
              key={state.code}
              d={state.path}
              fill="#ffffff"
              stroke="#909fb4"
              strokeWidth={r * 0.17}
              fillRule="evenodd"
            />
          ))}
          {groups.map((group) => {
            const count = group.places.length,
              active = group.places.includes(point);
            const p = active ? point : group.places[0];
            return (
              <G
                key={p.id}
                onPress={() => {
                  set({ ...selection, id: p.id, zoom: count > 1 ? Math.min(scales.length - 1, zoom + 1) : zoom });
                }}
              >
                {active && (
                  <Dot cx={group.x} cy={group.y} r={1.44 * r} stroke={c.blue} strokeWidth={r * 0.21} fill="none" />
                )}
                <Dot
                  cx={group.x}
                  cy={group.y}
                  r={r * 1.08}
                  fill={count > 1 ? c.ink : colorAt(p, topic, period)}
                  stroke="#5f4f66"
                  strokeWidth={r * 0.075}
                />
                {count > 1 && (
                  <Label
                    x={group.x}
                    y={group.y + r * 0.43}
                    fontWeight="bold"
                    fontSize={r * 1.15}
                    fill="white"
                    textAnchor="middle"
                  >
                    {count}
                  </Label>
                )}
              </G>
            );
          })}
        </Svg>
        <Legend values={stops} title="Adultos que lo mencionaron (%)" />
        <View style={s.row}>
          <Button label="Todo México" style={s.grow} kind="plain" onPress={() => setZoom(0)} disabled={!zoom} />
          <Button
            label="Acercar"
            testID="zoom-in"
            kind="light"
            icon="plus"
            style={s.grow}
            onPress={() => setZoom(zoom + 1)}
            disabled={zoom === scales.length - 1}
          />
        </View>
      </View>
      <View style={s.group} accessibilityLiveRegion="polite">
        {metric.precision === "baja" ? (
          <Text style={s.note}>
            El punto gris corresponde a una estimación de baja precisión. Se excluye de la comparación.
          </Text>
        ) : (
          <>
            <Text style={s.body}>
              El {percent(metric.value)} de los adultos en {area.name} mencionó {topics[topic].toLowerCase()} en{" "}
              {periodName(period)}.
            </Text>
            <Text style={s.note}>
              Intervalo al 90 % de {interval(metric)}. Precisión {metric.precision}.{" "}
              {asymmetric(area, topic, period) && "Intervalo asimétrico según INEGI."}
            </Text>
          </>
        )}
      </View>
      <Button testID="map-area" label={"Explorar " + area.name} onPress={() => router.push(area.path)} icon="arrow" />
      <Text style={s.note}>
        Los círculos numerados agrupan áreas cercanas. Cada punto es una referencia geográfica de la zona de estudio. La
        encuesta mide percepción. {seriesNote}
      </Text>
      <Source url={issue(period).url} title={"INEGI · ENSU, " + released(period)} />
      <Source url={pointSource(point)} title={"Referencia de INEGI · " + point.name} />
      <Source url={country.source} title="INEGI · Marco Geoestadístico, diciembre de 2025" />
    </View>
  );
}
function ChalcoMap({ selection: index, set }: ViewProps<number>) {
  const total = chalco.cells.length;
  const cell = chalco.cells[index],
    values = [10, 16, 25, 35, 50, 65];
  return (
    <View testID="chalco-map" style={s.section}>
      <Text style={s.h2}>Alumbrado en Chalco</Text>
      <Text style={s.note}>
        Estado de México · El municipio registró 1,204 solicitudes de reparación de luminarias entre 2025 y 2026.
      </Text>
      <View style={[s.card, { backgroundColor: "#edf1ee", padding: 12 }]}>
        <Svg
          viewBox="40 20 960 600"
          width="100%"
          height={220}
          accessibilityLabel="Reportes por cuadrícula. También puedes usar Anterior y Siguiente."
        >
          <Defs>
            <ClipPath id="border">
              <Path d={chalco.boundary} />
            </ClipPath>
          </Defs>
          <Path d={chalco.boundary} fill={c.paper} stroke={c.muted} strokeWidth={3} />
          <G clipPath="url(#border)">
            {chalco.cells.map((v, i) => (
              <Rect
                x={v.x - 15}
                y={v.y - 16}
                key={i}
                width={30}
                height={32}
                fill={palette[shade(v.count, values)]}
                stroke={c.paper}
                strokeWidth={2}
                onPress={() => set(i)}
              />
            ))}
          </G>
          <Rect
            x={cell.x - 15}
            y={cell.y - 16}
            width={30}
            height={32}
            stroke={c.ink}
            strokeWidth={6}
            fill="none"
            pointerEvents="none"
          />
        </Svg>
        <Legend values={values} title="Reportes por celda de cerca de 1 km²" />
      </View>
      <View style={s.between}>
        <Circle icon="back" label="Zona anterior" onPress={() => set((index + total - 1) % total)} />
        <Text style={s.label}>
          Zona {index + 1} de {total}
        </Text>
        <Circle icon="arrow" label="Zona siguiente" testID="next-cell" onPress={() => set((index + 1) % total)} />
      </View>
      <Text style={[s.h1, { color: c.blue }]} testID="cell-count">
        {cell.count} reportes
      </Text>
      <Text style={s.body}>
        Cerca de {cell.near} · {cell.lat.toFixed(2)}° N, {Math.abs(cell.lon).toFixed(2)}° O.
      </Text>
      <Text style={s.note}>
        Los datos muestran trámites. No permiten identificar una lámpara ni saber si funciona. El mapa incluye 1,001
        registros en celdas de al menos diez solicitudes. No se muestran 144 en grupos pequeños, 41 sin coordenadas y 18
        fuera del municipio.
      </Text>
      <Source url={refs.chalcoLights.url} title="Servicios Públicos de Chalco · Actualización del 2 de junio de 2026" />
      <Source url={chalco.source} title="INEGI · Marco Geoestadístico, diciembre de 2025" />
      <Source url={chalco.localities} title="INEGI · Localidades de referencia" />
    </View>
  );
}
export default function MapScreen() {
  const [mode, setMode] = useState(0);
  const [district, setDistrict] = useState(initialDistrict);
  const [national, setNational] = useState(initialCountry);
  const [index, setIndex] = useState(0);
  const url =
    site +
    (mode === 0 ? districtLink(district) : mode === 1 ? nationalLink(national) : chalcoLink(chalco.cells[index]));
  const share = () => Share.share({ message: url }).catch(() => Alert.alert("No se pudo compartir el mapa", url));
  return (
    <Page
      back
      title="Mapas de datos"
      testID="map"
      menu={[{ title: "Compartir mapa", icon: "square.and.arrow.up", run: () => void share() }]}
    >
      <Segments testID="regions" options={regions} index={mode} onChange={setMode} />
      {mode === 2 ? (
        <ChalcoMap selection={index} set={setIndex} />
      ) : mode === 1 ? (
        <NationalMap selection={national} set={setNational} />
      ) : (
        <DistrictMap selection={district} set={setDistrict} />
      )}
      <Button
        kind="light"
        label="Alumbrado y agua · 2024"
        icon="light"
        testID="open-services"
        onPress={() => router.push("/servicios")}
      />
      <Button
        kind="light"
        label="Servicios por municipio · Censo 2020"
        icon="pin"
        testID="open-urban"
        onPress={() => router.push("/entorno")}
      />
      <Source url={url} title="Mapa, tabla y fuentes en la web" />
    </Page>
  );
}
