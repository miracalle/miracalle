import { useState } from "react";
import { ItemMenu } from "@/item-menu";
import { Alert, Text, View, Share, Pressable } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { trendLink } from "@miracalle/contracts/map-links.ts";
import { estimate, periods, shortName, asymmetric, seriesNote } from "@miracalle/contracts/surveys.ts";
import {
  byId,
  orderedMetrics,
  topics,
  labels,
  percent,
  interval,
  visits,
  channel,
  ensu,
  sourceNote,
  surveyNote,
} from "@miracalle/contracts/places.ts";
import { load, toggle, save, site } from "@/data";
import { Bar, Button, Page, Source, c, s } from "@/ui";
import atlas from "@miracalle/contracts/mexico.json";
import { byCode } from "@miracalle/contracts/municipal.ts";
import { Cases } from "@/cases";

export default function City() {
  const { ciudad, estado } = useLocalSearchParams<{ ciudad: string; estado: string }>();
  const place = byId.get(ciudad);
  const [saved, setSaved] = useState(() => load<string[]>("saved", []).includes(ciudad));
  const [selected, setSelected] = useState<number>();
  if (!place || place.path !== `/mx/${estado}/${ciudad}`) return <Page back title="Área no disponible" />;
  const contact = channel(place);
  const town = byCode.get(atlas.points.find((p) => p.id === place.id)!.code.slice(0, 5))!;
  return (
    <>
      <ItemMenu
        items={[
          {
            title: saved ? "Quitar de guardados" : "Guardar zona",
            icon: saved ? "bookmark.fill" : "bookmark",
            run: () => setSaved(toggle("saved", ciudad).includes(ciudad)),
          },
          {
            title: "Compartir ficha",
            icon: "square.and.arrow.up",
            run: () =>
              void Share.share({ message: site + place.path }).catch(() =>
                Alert.alert("No se pudo compartir la ficha"),
              ),
          },
          {
            title: "Comparar con otra zona",
            icon: "arrow.left.arrow.right",
            run: () => {
              save("compare-from", ciudad);
              router.push("/comparar");
            },
          },
        ]}
      />
      <Page back testID="city-detail" title={place.name}>
        <View style={s.group}>
          <Text style={s.tag}>{place.state}</Text>
          <Text style={s.body}>{surveyNote}</Text>
          <Text style={s.label}>INEGI · Septiembre de 2026</Text>
        </View>
        <Button
          label="Reportar en esta zona"
          icon="plus"
          onPress={() => router.push({ pathname: "/reportar", params: { area: ciudad } })}
        />
        <View style={s.group}>
          <Text style={s.h2}>Servicios públicos</Text>
          <Text style={s.note}>Toca un tema para consultar cinco trimestres y qué revisar en persona.</Text>
          <View style={[s.card, { gap: 0, paddingVertical: 6 }]}>
            {orderedMetrics(place).map((m, i) => (
              <View key={m.index}>
                {i > 0 && <View style={s.rule} />}
                <Pressable
                  testID={"city-topic-" + m.index}
                  style={{ paddingVertical: 14, gap: 8 }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: selected === m.index }}
                  onPress={() => setSelected(selected === m.index ? undefined : m.index)}
                >
                  <View style={s.between}>
                    <Text style={[s.label, s.grow]}>{labels[m.index]}</Text>
                    <Text style={s.label}>{percent(m.value)}</Text>
                  </View>
                  <Bar value={m.value} color={i === 0 ? "#f17830" : c.blue} />
                  {m.precision !== "alta" && <Text style={s.note}>Precisión {m.precision}</Text>}
                  {selected === m.index && (
                    <>
                      <Text style={s.body}>
                        {topics[m.index]}. Intervalo de {interval(m)}.
                      </Text>
                      <Text style={s.note}>{visits[m.index]}</Text>
                    </>
                  )}
                </Pressable>
                {selected === m.index && (
                  <View style={[s.group, { paddingBottom: 12 }]}>
                    <Text style={s.label}>Percepción por trimestre</Text>
                    {periods.map((period) => {
                      const metric = estimate(place, m.index, period);
                      return (
                        <View key={period} style={s.group}>
                          <View style={s.between}>
                            <Text style={s.label}>{shortName(period)}</Text>
                            <Text style={[s.label, { color: c.blue }]}>
                              {metric.precision === "baja" ? "Precisión baja" : percent(metric.value)}
                            </Text>
                          </View>
                          {metric.precision !== "baja" && (
                            <Text style={s.note}>
                              Intervalo al 90 % de {interval(metric)} · Precisión {metric.precision}
                              {asymmetric(place, m.index, period) && " · Asimétrico"}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                    <Text style={s.note}>{seriesNote}</Text>
                    <Source
                      url={site + trendLink({ id: place.id, topic: m.index })}
                      title="Gráfica y fechas originales del INEGI"
                    />
                  </View>
                )}
              </View>
            ))}
          </View>
          <Text style={s.note}>
            {sourceNote} Área de estudio de {place.label}.
          </Text>
          <Source url={ensu} title="Consultar la encuesta del INEGI" />
          <Source url={site + place.path} title="Ficha web y fuentes originales" />
        </View>
        <View style={s.card}>
          <Text style={s.tag}>Censo 2020 · {place.district ? "Alcaldía" : "Municipio"} de referencia</Text>
          <Text style={s.h2}>Las calles de {town.name}</Text>
          <Text style={s.body}>
            Consulta ocho indicadores de las manzanas observadas en 2020. La cobertura del censo y la encuesta puede
            diferir.
          </Text>
          <Button
            label="Alumbrado y agua en 2024"
            testID="city-services"
            icon="light"
            kind="light"
            onPress={() => router.push({ pathname: "/servicios", params: { code: town.code } })}
          />
          <Button
            label="Ver mapa del censo"
            testID="city-census"
            icon="pin"
            kind="light"
            onPress={() => router.push({ pathname: "/entorno", params: { code: town.code } })}
          />
        </View>
        {contact && (
          <View style={s.card}>
            <Text style={s.h2}>Canal oficial</Text>
            <Text style={s.body}>{contact.text}</Text>
            <Source url={contact.url} title={contact.title} />
          </View>
        )}
        <Cases area={ciudad} />
      </Page>
    </>
  );
}
