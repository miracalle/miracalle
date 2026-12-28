import { useMemo, useState } from "react";
import { Alert, Share, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { format } from "@miracalle/contracts/places.ts";
import { byCode } from "@miracalle/contracts/municipal.ts";
import { regionFor, ofRegion } from "@miracalle/contracts/urban.ts";
import { serviceDirectory } from "@miracalle/contracts/service-directory.ts";
import { serviceArea, serviceRows } from "@miracalle/contracts/service-data.ts";
import { serviceMap } from "@miracalle/contracts/service-maps.ts";
import {
  serviceLink,
  serviceTopics,
  serviceValue,
  serviceCuts,
  serviceTone,
  serviceTones,
  gapReason,
  labelsForLights,
  labelsForStatus,
  type ServiceSummary,
} from "@miracalle/contracts/services.ts";
import refs from "@miracalle/contracts/references.json";
import { Button, Select, Page, Source, s } from "@/ui";
import { PlacePicker } from "@/picker";
import { MunicipalMap } from "@/municipal-map";
import { site } from "@/data";

const validCodes = new Set(serviceDirectory.map((town) => town.code));
function ServiceDetail({ row, topic }: { row: ServiceSummary; topic: number }) {
  const { detail } = row;
  const record = topic ? detail?.requests[topic - 1] : detail?.lights;
  const unit = row.code === "00" ? "municipios y alcaldías" : row.code === "09" ? "alcaldías" : "municipios";
  return (
    <View style={s.card}>
      <Text style={s.tag}>{detail ? "Clave " + row.code : "Cobertura"} · 2024</Text>
      <Text style={s.h2}>{serviceTopics[topic].label}</Text>
      {row.values[topic] === null ? (
        <Text style={s.body} testID="service-gap">
          {detail ? gapReason(detail, topic) : "No hay cifras publicadas para este indicador en la entidad."}
        </Text>
      ) : (
        <Text style={s.body}>
          {topic === 0
            ? format(row.out) + " de " + format(row.inventory) + " lámparas y luminarias fuera de servicio."
            : "Solicitudes " +
              (topic === 1
                ? "de instalación, reparación o mantenimiento de alumbrado"
                : topic === 2
                  ? "para reparar fugas de agua"
                  : "de agua potable en pipas") +
              " recibidas en 2024."}
        </Text>
      )}
      {!detail && (
        <Text style={s.note}>
          Con datos para este cálculo · {format(row.coverage[topic])} de {format(row.units)} {unit}.
        </Text>
      )}
      {record && record.counts[0] !== null && (
        <>
          {(topic ? labelsForStatus : labelsForLights).map((name, i) => (
            <View key={i} style={s.between}>
              <Text style={[s.body, s.grow]}>{name}</Text>
              <Text style={s.label} testID={"service-detail-" + i}>
                {record.counts[i] === null ? "—" : format(record.counts[i]!)}
              </Text>
            </View>
          ))}
          <Text style={s.note}>
            El guion indica que el archivo no publica una cantidad.
            {topic !== 0 && " Una respuesta favorable no confirma que se haya resuelto el problema."}
          </Text>
        </>
      )}
    </View>
  );
}

export default function Services() {
  const params = useLocalSearchParams<{ code?: string; topic?: string }>();
  const [code, select] = useState(() => {
    const initial = params.code ?? "00";
    return validCodes.has(initial) || regionFor(initial)?.code === initial ? initial : "00";
  });
  const [topic, choose] = useState(() => (serviceTopics[Number(params.topic)] ? Number(params.topic) : 0));
  const region = regionFor(code);
  const rows = useMemo(() => serviceRows(region), [region]);
  const lookup = useMemo(() => new Map(rows.map((r) => [r.code, r])), [rows]);
  const row = lookup.get(code) ?? serviceArea(region);
  const town = row.detail;
  const cuts = serviceCuts(topic, !!region);
  const metric = serviceTopics[topic];
  const thousands = topic !== 0 && !region;
  const url = site + serviceLink(region, { topic, code: town?.code ?? "" });
  const share = () => Share.share({ message: url }).catch(() => Alert.alert("No se pudo compartir el mapa", url));
  return (
    <Page
      back
      testID="services"
      menu={[{ title: "Compartir mapa de servicios", icon: "square.and.arrow.up", run: () => void share() }]}
    >
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.h1}>
          Alumbrado y agua
        </Text>
        <Text style={s.note}>Año 2024 · INEGI · CNGMD 2025</Text>
        <Select
          title="Indicador"
          testID="service-topic"
          options={serviceTopics.map((t) => t.label)}
          index={topic}
          onChange={choose}
        />
        <PlacePicker
          testID="services-picker"
          census="services"
          within={region?.code}
          search
          label={region ? region.name : "Municipio, alcaldía o clave"}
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
          kind="services"
          local={!!region}
          selected={town?.code}
          map={serviceMap(region)}
          title={metric.label}
          name={row.name}
          metric={serviceValue(row.values[topic], topic)}
          legend={topic === 0 ? metric.unit : thousands ? "Miles de solicitudes" : "Solicitudes"}
          scale={thousands ? 1000 : 1}
          cuts={cuts}
          tones={serviceTones}
          color={(id) => serviceTone(lookup.get(id)!.values[topic], cuts)}
          hasGaps={rows.some((r) => r.values[topic] === null)}
          pick={select}
        />
      </View>
      <ServiceDetail row={row} topic={topic} />
      {town && region && (
        <Button
          testID="services-state"
          label={"Ver el total " + ofRegion(region)}
          kind="light"
          onPress={() => select(region.code)}
        />
      )}
      {(!town || byCode.has(code)) && (
        <Button
          testID="services-census"
          label="Ver las calles en el Censo 2020"
          icon="pin"
          kind="light"
          onPress={() => router.push({ pathname: "/entorno", params: { code } })}
        />
      )}
      <View style={s.group}>
        <Text style={s.h2}>Cómo leer el mapa</Text>
        <Text style={s.body}>
          El color oscuro indica un valor mayor. Solo calculamos porcentajes si se conoce el estado de todas las
          lámparas de un inventario positivo. Las solicitudes reflejan trámites recibidos. Su cantidad depende de la
          población y de los canales disponibles.
        </Text>
        <Text style={s.note}>
          El INEGI publicó los resultados el 19 de marzo de 2026. Miracalle agrupó las cifras de 2024 y simplificó los
          límites municipales.
        </Text>
        <Source url={url} title="Mapa, tabla y descarga en la web" />
        <Source url={refs.government.url} title="INEGI · Datos abiertos del CNGMD 2025" />
        <Source url={refs.governmentResults.url} title="INEGI · Resultados originales" />
        <Source url={refs.municipalFrame.url} title="INEGI · Marco Geoestadístico 2024" />
      </View>
    </Page>
  );
}
