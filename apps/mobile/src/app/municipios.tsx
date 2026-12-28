import { useState } from "react";
import { View, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { byCode, comparisonStart, townLabel } from "@miracalle/contracts/municipal.ts";
import { amenities, extents } from "@miracalle/contracts/urban.ts";
import refs from "@miracalle/contracts/references.json";
import { Page, Button, Source, s } from "@/ui";
import { PlacePicker } from "@/picker";
import { CensusReadout, ExtentPicker, CensusDefinition } from "@/census";

export default function MunicipalCompare() {
  const params = useLocalSearchParams<{ code?: string; extent?: string }>();
  const [pair, setPair] = useState(() => comparisonStart(params.code));
  const [extent, setExtent] = useState(
    Math.max(
      0,
      extents.findIndex((e) => e.id === params.extent),
    ),
  );
  const rows = pair.map((id) => byCode.get(id)!);
  return (
    <Page testID="municipal-compare" back title="Dos municipios">
      <View style={s.group}>
        <Text style={s.note}>Censo 2020 · Elige dos municipios o alcaldías para comparar sus manzanas.</Text>
        {rows.map((town, i) => (
          <PlacePicker
            key={i}
            census="compare"
            exclude={pair[1 - i]}
            testID={"town-" + i}
            label={"Municipio " + (i ? "B" : "A")}
            value={townLabel(town)}
            choose={(code) => setPair(pair.map((id, j) => (i === j ? code : id)))}
          />
        ))}
        <CensusDefinition extent={extent} />
        <ExtentPicker selected={extent} choose={setExtent} />
      </View>
      {amenities.map((item, topic) => (
        <View key={item.id} style={[s.card, { gap: 16 }]} testID={"municipal-card-" + topic}>
          <Text style={s.h2}>{item.label}</Text>
          {rows.map((row, i) => (
            <CensusReadout key={row.code} row={row} topic={topic} extent={extent} secondary={!!i} />
          ))}
        </View>
      ))}
      {rows.map((row) => (
        <Button
          key={row.code}
          label={"Mapa de " + row.name}
          kind="light"
          icon="pin"
          onPress={() => router.push({ pathname: "/entorno", params: { code: row.code, extent: extents[extent].id } })}
        />
      ))}
      <Text style={s.note}>
        Miracalle agrupó manzanas observadas en febrero de 2020. Cada porcentaje excluye los casos que no aplican o
        quedaron sin especificar. Revisa cuántas manzanas incluye cada lugar antes de comparar.
      </Text>
      <Source title="INEGI · Censo 2020, Entorno Urbano" url={refs.environment.url} />
    </Page>
  );
}
