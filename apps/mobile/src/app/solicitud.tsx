import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  attribution,
  isChalco,
  labelFor,
  matchingRecords,
  requestDate,
  services,
  states,
  type Camera,
  type Kind,
} from "@miracalle/contracts/streets.ts";
import { StreetLayer, atlas } from "@/street-layer";
import { Page, Source, s } from "@/ui";

export default function Request() {
  const { zone: id, kind, index } = useLocalSearchParams<{ zone: string; kind: Kind; index: string }>();
  const zone = atlas.zones[Number(id)];
  const row = zone && typeof kind === "string" && Object.hasOwn(services, kind) && zone.records[kind]?.[Number(index)];
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [cam, setCam] = useState<Camera>({ x: zone?.x, y: zone?.y, scale: 1.25 });
  if (!row) return <Page back title="Solicitud no disponible" />;
  const [start, closed, status] = row;
  const count = matchingRecords(zone.records[kind]!, Number(index));
  const source = attribution(zone);
  return (
    <Page back title={services[kind]} testID="request-detail">
      <View style={s.group}>
        <Text style={s.h2}>{labelFor(zone)}</Text>
        <View style={{ height: 223, borderRadius: 17, overflow: "hidden" }}>
          <StreetLayer cam={cam} change={setCam} frame={frame} onFrame={setFrame} selected={zone} small readOnly />
        </View>
        <Text style={s.note}>{isChalco(zone) ? "Comunidad" : "Colonia"} · Ubicación aproximada</Text>
      </View>
      <View style={[s.card, { gap: 18 }]}>
        {count > 1 && <Text style={s.label}>{count} solicitudes con estos datos</Text>}
        <View style={s.between}>
          <Text style={s.body}>Estado registrado</Text>
          <Text style={s.label}>{states[status]}</Text>
        </View>
        <View style={s.between}>
          <Text style={s.body}>{start ? "Solicitud" : "Periodo"}</Text>
          <Text style={s.label}>{requestDate(start)}</Text>
        </View>
        {!!closed && (
          <View style={s.between}>
            <Text style={s.body}>Conclusión registrada</Text>
            <Text style={s.label}>{requestDate(closed)}</Text>
          </View>
        )}
      </View>
      <View style={s.group}>
        <Text style={s.label}>{source.publisher}</Text>
        <Text style={s.note}>{"created" in source ? "Ficha creada el 5 oct 2022" : "Actualizado el 2 jun 2026"}</Text>
        <Source url={source.url} title={source.title} />
        <Text style={s.note}>El estado del trámite no confirma una reparación.</Text>
      </View>
    </Page>
  );
}
