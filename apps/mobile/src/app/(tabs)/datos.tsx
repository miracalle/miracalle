import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { byId, areaLabel } from "@miracalle/contracts/places.ts";
import { load } from "@/data";
import { PlacePicker } from "@/picker";
import { Page, Row, s, Circle } from "@/ui";

export default function Data() {
  const [saved, setSaved] = useState<string[]>([]);
  useFocusEffect(useCallback(() => setSaved(load<string[]>("saved", [])), []));
  function open(id: string) {
    if (id.startsWith("servicio-")) router.push({ pathname: "/servicios", params: { code: id.slice(9) } });
    else if (id.startsWith("censo-")) router.push({ pathname: "/entorno", params: { code: id.slice(6) } });
    else router.push(byId.get(id)!.path);
  }
  return (
    <Page
      testID="explore"
      title="Datos"
      actions={<Circle label="Acerca de Miracalle" icon="info" onPress={() => router.push("/acerca")} />}
    >
      <PlacePicker label="Buscar ciudad o municipio" census="explore" search testID="explore-search" choose={open} />
      {saved.length > 0 && (
        <View style={s.group}>
          <Text style={s.h2}>Guardadas</Text>
          <View style={s.block}>
            {saved.map((id) => {
              const area = byId.get(id);
              return area ? <Row label={areaLabel(area)} key={id} icon="save" onPress={() => open(id)} /> : null;
            })}
          </View>
        </View>
      )}
      <View style={s.block}>
        <Row label="Comparar zonas" icon="compare" onPress={() => router.push("/comparar")} />
        <View style={s.rule} />
        <Row label="Canales oficiales" icon="external" onPress={() => router.push("/guias")} />
      </View>
      <View style={s.group}>
        <Text style={s.h2}>México</Text>
        <View style={s.block}>
          <Row
            testID="explore-map"
            label="Percepción de servicios"
            detail="INEGI · ENSU 2025–2026"
            icon="chart"
            onPress={() => router.push("/mapa")}
          />
          <View style={s.rule} />
          <Row
            testID="explore-services"
            label="Alumbrado y agua"
            detail="INEGI · 2024"
            icon="light"
            onPress={() => router.push("/servicios")}
          />
          <View style={s.rule} />
          <Row
            testID="explore-census"
            label="Banquetas, rampas y calles"
            detail="INEGI · Censo 2020"
            icon="road"
            onPress={() => router.push("/entorno")}
          />
        </View>
      </View>
      <View style={s.group}>
        <Text style={s.h2}>Ciudad de México</Text>
        <View style={s.block}>
          <Row
            testID="explore-grid"
            label="Solicitudes por zona"
            detail="Locatel · 2019–2022"
            icon="pin"
            onPress={() => router.push("/zonas")}
          />
        </View>
      </View>
    </Page>
  );
}
