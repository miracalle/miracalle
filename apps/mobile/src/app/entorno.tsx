import { useState } from "react";
import { Alert, Share, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MunicipalMap } from "@/municipal-map";
import { format } from "@miracalle/contracts/places.ts";
import { byCode, towns } from "@miracalle/contracts/municipal.ts";
import {
  urbanCountry,
  regions,
  ofRegion,
  regionFor,
  extents,
  amenities,
  measure,
  urbanPercent,
  urbanTone,
  urbanTones,
  urbanLink,
  localBreaks,
  cutoffs,
  type UrbanMap,
} from "@miracalle/contracts/urban.ts";
import maps from "@miracalle/contracts/urban-atlas.json";
import refs from "@miracalle/contracts/references.json";
import { Button, Page, Source, s } from "@/ui";
import { CensusDefinition, CensusPicker, ExtentPicker } from "@/census";
import { PlacePicker } from "@/picker";
import { site } from "@/data";

const atlas: Record<string, UrbanMap> = maps;
const states = new Map(regions.map((r) => [r.code, r]));

export default function Urban() {
  const params = useLocalSearchParams<{ code?: string; extent?: string }>();
  const initial = params.code ?? "00";
  const [code, select] = useState(byCode.has(initial) || states.has(initial) ? initial : "00");
  const [topic, choose] = useState(0);
  const [extent, change] = useState(
    Math.max(
      0,
      extents.findIndex((item) => item.id === params.extent),
    ),
  );
  const region = regionFor(code);
  const town = byCode.get(code);
  const area = town ?? region ?? urbanCountry;
  const rows = region ? towns[region.code] : regions;
  const map = atlas[region?.code ?? "00"];
  const cuts = region ? localBreaks(rows, topic, extent) : cutoffs(topic, extent);
  const metric = measure(area, topic, extent);
  const url = site + urbanLink(region, { topic, extent, code: town?.code ?? "" });
  const share = () => Share.share({ message: url }).catch(() => Alert.alert("No se pudo compartir el mapa", url));
  return (
    <Page
      back
      testID="urban"
      menu={[{ title: "Compartir mapa municipal", icon: "square.and.arrow.up", run: () => void share() }]}
    >
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.h1}>
          Por municipio
        </Text>
        <Text style={s.note}>INEGI · Censo 2020 · Entorno urbano</Text>
        <CensusPicker selected={topic} choose={choose} />
        <CensusDefinition extent={extent} />
        <ExtentPicker selected={extent} choose={change} />
        <PlacePicker
          testID="census-picker"
          census="map"
          within={region?.code}
          search
          label={region ? region.name : "Municipio, localidad o clave"}
          value={
            town
              ? town.name + " · " + town.code
              : region
                ? region.code === "09"
                  ? "Elige una alcaldía"
                  : "Elige un municipio"
                : undefined
          }
          choose={select}
        />
        <MunicipalMap
          key={code}
          kind="census"
          local={!!region}
          selected={town?.code}
          map={map}
          name={area.name}
          metric={urbanPercent(metric.value)}
          title={amenities[topic].label}
          legend="% de manzanas"
          cuts={cuts}
          color={(id) => urbanTone(measure((region ? byCode : states).get(id)!, topic, extent).value, cuts)}
          tones={urbanTones}
          hasGaps={rows.some((row) => !measure(row, topic, extent).n)}
          pick={select}
        />
      </View>
      <View style={s.card}>
        <Text style={s.tag}>{extents[extent].label}</Text>
        <Text style={s.h2}>{amenities[topic].label}</Text>
        {metric.n ? (
          <Text testID="census-count" style={s.body}>
            {format(metric.count)} de {format(metric.n)} manzanas clasificadas.
          </Text>
        ) : (
          <Text testID="census-missing" style={s.body}>
            {area.blocks
              ? "No se especificó el resultado en las " + area.blocks + " manzanas."
              : "Este municipio no tiene manzanas en la tabla del censo."}
          </Text>
        )}
        {area.blocks > 0 && (
          <>
            {["Todas", "Solo algunas", "Ninguna", "No aplica", "Sin especificar"].map((label, i) => (
              <View key={i} style={s.between}>
                <Text style={s.body}>{label}</Text>
                <Text style={s.label}>{format(area.counts[topic][i])}</Text>
              </View>
            ))}
            <Text style={s.note}>Los dos últimos grupos quedan fuera del porcentaje.</Text>
          </>
        )}
        {town && (
          <Button
            testID="census-state"
            label={"Ver el total " + ofRegion(region!)}
            kind="light"
            onPress={() => select(region!.code)}
          />
        )}
        <Button
          kind="light"
          testID="census-services"
          label="Alumbrado y agua en 2024"
          icon="light"
          onPress={() => router.push({ pathname: "/servicios", params: { code } })}
        />
        <Button
          icon="compare"
          label="Comparar municipios"
          testID="census-compare"
          onPress={() =>
            router.push({ pathname: "/municipios", params: { code: town?.code ?? "", extent: extents[extent].id } })
          }
        />
      </View>
      <View style={s.group}>
        <Text style={s.h2}>Cómo leer el mapa</Text>
        <Text style={s.body}>
          El INEGI observó las calles alrededor de cada manzana en febrero de 2020. El porcentaje resume las manzanas
          con datos. Las condiciones actuales pueden ser distintas.
        </Text>
        <Text style={s.note}>
          Miracalle calculó los porcentajes y simplificó los límites del censo. El azul oscuro indica una proporción
          mayor. La escala se ajusta al cambiar de indicador, opción de presencia o entidad.
        </Text>
        <Source url={url} title="Mapa, tabla y fuentes en la web" />
        <Source url={refs.environment.url} title="INEGI · Microdatos publicados el 26 de julio de 2021" />
        <Source url={refs.censusBounds.url} title="INEGI · Marco Geoestadístico 2020" />
      </View>
    </Page>
  );
}
