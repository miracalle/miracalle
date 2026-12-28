import { useState } from "react";
import { Text, View } from "react-native";
import { Path, Svg } from "react-native-svg";
import type { UrbanMap } from "@miracalle/contracts/urban.ts";
import { Button, c, s } from "@/ui";

type MapProps = {
  kind: "census" | "services";
  map: UrbanMap;
  local: boolean;
  selected?: string;
  title: string;
  name: string;
  metric: string;
  legend: string;
  tones: string[];
  cuts: number[];
  scale?: number;
  color: (code: string) => string;
  hasGaps: boolean;
  pick: (code: string) => void;
};

function zoomFrame([x, y, w, h]: number[]) {
  return [x - w * 0.18, y - h * 0.18, w * 1.36, h * 1.36];
}

export function MunicipalMap({
  kind,
  map,
  local,
  selected,
  title,
  name,
  metric,
  legend,
  tones,
  cuts,
  scale = 1,
  color,
  hasGaps,
  pick,
}: MapProps) {
  const [zoom, focus] = useState(false);
  const part = selected ? map.parts.find((p) => p.code === selected) : undefined;
  const frame = part && zoom ? zoomFrame(part.box) : map.view;
  const stroke = Math.max(frame[2], frame[3]) / 440;
  const prefix = kind === "census" ? "urban" : "services";
  return (
    <View style={[s.card, { backgroundColor: "#e9f0ef", padding: 13, gap: 8 }]}>
      <View style={s.between}>
        <Text style={[s.label, s.grow]} testID={prefix + "-area"}>
          {name}
        </Text>
        <Text
          accessible
          style={[s.h2, { color: c.blue, fontSize: 26, lineHeight: 32 }]}
          testID={prefix + "-number"}
          accessibilityLiveRegion="polite"
        >
          {metric}
        </Text>
      </View>
      <Svg
        width="100%"
        height={228}
        viewBox={frame.join(" ")}
        accessibilityLabel={
          title + " por " + (local ? "municipio" : "entidad") + ". Usa el buscador para elegir una zona."
        }
      >
        {map.parts.map((p) => (
          <Path
            key={p.code}
            d={p.path}
            fill={color(p.code)}
            fillRule="evenodd"
            stroke="#fff"
            strokeLinejoin="round"
            strokeWidth={stroke}
            onPress={() => pick(p.code)}
          />
        ))}
        {part && (
          <Path
            d={part.path}
            fill="none"
            pointerEvents="none"
            stroke={kind === "census" ? "#e94913" : c.blue}
            strokeWidth={stroke * 3.6}
            strokeLinejoin="round"
          />
        )}
      </Svg>
      <Text style={s.note}>
        {legend} · Desde{hasGaps ? " · Gris sin datos" : ""}
      </Text>
      <View style={[s.row, { gap: 4 }]}>
        {[0, ...cuts].map((v, i) => (
          <View key={i} style={[s.grow, { gap: 3 }]}>
            <View style={{ height: 9, backgroundColor: tones[i], borderRadius: 2 }} />
            <Text style={[s.note, { fontSize: 12 }]}>{v / scale}</Text>
          </View>
        ))}
      </View>
      {local ? (
        <View style={s.row}>
          <Button
            testID={kind + "-country"}
            kind="light"
            style={s.grow}
            label="Todo México"
            onPress={() => pick("00")}
          />
          {part && (
            <Button
              testID={kind + "-zoom"}
              kind="light"
              style={s.grow}
              label={zoom ? "Alejar" : "Acercar"}
              onPress={() => focus(!zoom)}
            />
          )}
        </View>
      ) : (
        <Text style={s.note}>Toca una entidad para abrir su mapa municipal.</Text>
      )}
    </View>
  );
}
