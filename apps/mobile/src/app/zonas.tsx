import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Alert, Share, Text, View } from "react-native";
import { Svg, Defs, ClipPath, G, Path, Rect, Circle as Dot } from "react-native-svg";
import { counts, format, locatel } from "@miracalle/contracts/places.ts";
import { districts } from "@miracalle/contracts/map.ts";
import {
  type Selection,
  grid,
  gridTopics,
  gridBoroughs,
  gridStops,
  gridColor,
  gridView,
  visibleGrid,
  gridLink,
  center,
  coverage,
} from "@miracalle/contracts/grid.ts";
import { Page, Circle, Source, s, c } from "@/ui";
import { Legend, TopicPicker } from "@/map-controls";
import { PlacePicker } from "@/picker";
import { site } from "@/data";

export default function Zones() {
  const params = useLocalSearchParams<{ district?: string; topic?: string }>();
  const [view, set] = useState<Selection>(() => ({
    district: gridBoroughs.find((b) => b.code === params.district)?.code ?? "09007",
    topic: gridTopics.find((t) => t === params.topic) ?? "bacheo",
  }));
  const { district, topic } = view;
  const shape = gridBoroughs.find((b) => b.code === district)!;
  const { rows, index, selected, total } = visibleGrid(view);
  const move = (step: number) => set({ ...view, cell: rows[(index + step + rows.length) % rows.length].id });
  const url = site + gridLink({ ...view, cell: selected?.id });
  const share = () => Share.share({ message: url }).catch(() => Alert.alert("No se pudo compartir el mapa", url));

  return (
    <Page
      back
      testID="grid-page"
      menu={[{ title: "Compartir zona", icon: "square.and.arrow.up", run: () => void share() }]}
    >
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.h1}>
          CDMX por zona
        </Text>
        <Text style={s.note}>Locatel · Junio de 2019 a diciembre de 2022</Text>
        <TopicPicker
          history
          topic={gridTopics.indexOf(topic)}
          choose={(i) => set({ topic: gridTopics[i], district })}
        />
        <PlacePicker
          onlyDistricts
          testID="grid-picker"
          label="Alcaldía"
          value={shape.area.name}
          choose={(id) => set({ topic, district: gridBoroughs.find((b) => b.area.id === id)!.code })}
        />
        <View style={[s.card, { backgroundColor: "#edf1ee", padding: 13, gap: 5 }]}>
          <Svg
            viewBox={gridView(district)}
            width="100%"
            height={226}
            accessibilityLabel={
              counts[topic] + " en " + rows.length + " zonas. También puedes usar los botones para recorrerlas."
            }
          >
            <Defs>
              <ClipPath id="area">
                <Path d={shape.path} clipRule="evenodd" />
              </ClipPath>
            </Defs>
            <Path d={shape.path} fill={c.paper} fillRule="evenodd" stroke={c.muted} strokeWidth={0.75} />
            <G clipPath="url(#area)">
              {rows.map((cell) => (
                <Rect
                  key={cell.id}
                  x={cell.x - grid.width / 2}
                  y={cell.y - grid.height / 2}
                  width={grid.width}
                  height={grid.height}
                  fill={gridColor(cell.value)}
                  stroke={c.paper}
                  strokeWidth={0.55}
                  onPress={() => set({ ...view, cell: cell.id })}
                />
              ))}
            </G>
            {selected && (
              <G pointerEvents="none" fill="none">
                <Dot cx={selected.x} cy={selected.y} r={10} stroke="white" strokeWidth={5} />
                <Dot cx={selected.x} cy={selected.y} r={10} stroke={c.ink} strokeWidth={2.8} />
              </G>
            )}
          </Svg>
          <Legend values={gridStops} title="Solicitudes por zona" />
        </View>
        {selected ? (
          <View style={s.group} accessibilityLiveRegion="polite">
            {rows.length > 1 && (
              <View style={s.between}>
                <Circle icon="back" testID="grid-prev" label="Zona anterior" onPress={() => move(-1)} />
                <Text style={s.label}>
                  Zona {index + 1} de {rows.length}
                </Text>
                <Circle icon="arrow" testID="grid-next" label="Zona siguiente" onPress={() => move(1)} />
              </View>
            )}
            <Text style={[s.h1, { color: c.blue }]} testID="grid-count">
              {format(selected.value)} solicitudes
            </Text>
            <Text style={s.body}>
              {counts[topic]} en {shape.area.name}
              {selected.name ? " · " + selected.name : ""}
            </Text>
            <Text style={s.note}>
              Centro de la cuadrícula · {center(selected)}.{" "}
              {selected.name && "El nombre es una referencia del archivo. "}Una zona puede abarcar varias colonias.
            </Text>
          </View>
        ) : (
          <View style={s.group} accessibilityLiveRegion="polite">
            <Text style={s.h2} testID="grid-empty">
              Sin datos publicables
            </Text>
            <Text style={s.body}>
              Ninguna zona alcanza el mínimo de diez solicitudes de este tema. Prueba con otro servicio u otra alcaldía.
            </Text>
          </View>
        )}
      </View>
      <View style={s.group}>
        <Text style={s.h2}>Cómo leer el mapa</Text>
        <Text style={s.body}>
          {selected &&
            `En ${shape.area.name} se muestran ${format(total)} solicitudes de ${counts[topic].toLowerCase()} en ${rows.length} ${rows.length === 1 ? "zona" : "zonas"}. `}
          Cada zona mide hasta 1.05 × 1.11 km. Los espacios sin color no equivalen a cero.
        </Text>
        <Text style={s.note}>
          {coverage(topic)} Puede haber varias solicitudes por un mismo problema. El archivo no describe la situación
          actual.
        </Text>
      </View>
      <View style={s.group}>
        <Source url={url} title="Mapa, tabla y metodología en la web" />
        <Source url={locatel} title="ADIP · Solicitudes *0311 de Locatel" />
        <Source url="https://creativecommons.org/licenses/by/4.0/" title="Agrupación de Miracalle · CC BY 4.0" />
        <Source url={districts.source} title="Límites de INEGI · Diciembre de 2025" />
      </View>
    </Page>
  );
}
