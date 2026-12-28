import { useMemo, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Defs, LinearGradient, Rect, Stop, Svg } from "react-native-svg";
import {
  center,
  codeAt,
  filters,
  mapPalette,
  periodFor,
  recordCount,
  zonesIn,
  type Filter,
  type Zone,
} from "@miracalle/contracts/streets.ts";
import { byId, format } from "@miracalle/contracts/places.ts";
import { StreetLayer, atlas } from "@/street-layer";
import { StreetSearch } from "@/street-search";
import { usePublished } from "@/published";
import { communityIn, reportTopic, type CommunityPin } from "@miracalle/contracts/drafts.ts";
import { beginReport, clearReportCamera, community, site } from "@/data";
import { useHomeMap } from "@miracalle/report-ui/position";
import { deviceLocation } from "@/initial-location";
import { Surface, Icon, Segments, Select, s, c } from "@/ui";

const keys = Object.keys(filters) as Filter[];
export default function Home() {
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const { cam, setCam, stop } = useHomeMap(atlas, deviceLocation, site);
  const { regional, indicator = 0 } = cam;
  const nearby = regional?.at(cam);
  const palette = regional?.tones ?? mapPalette;
  const metric = nearby && regional ? regional.value(nearby, indicator) : undefined;
  const detail = !nearby
    ? "Toca un municipio"
    : nearby.values[indicator] === null
      ? "Sin datos"
      : indicator === 0
        ? metric + " fuera de servicio"
        : metric + (nearby.values[indicator] === 1 ? " solicitud" : " solicitudes");
  const [mode, setMode] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const insets = useSafeAreaInsets();
  const { result, error, retry } = usePublished();
  const live = !regional && community && mode === 2;
  const local = useMemo(() => communityIn(result?.items ?? [], filter, cam, frame), [result, filter, cam, frame]);
  const visible = useMemo(() => zonesIn(atlas, cam, frame, filter), [cam, frame, filter]);
  const count = live ? local.visible.length : visible.reduce((n, z) => n + recordCount(z, filter), 0);
  const toluca = !count && codeAt(atlas, cam) === "15106";
  const noResults = toluca ? "Datos de Toluca" : filter !== "all" ? "Quitar filtro" : "Ver cobertura";
  function openResults() {
    if (regional) {
      router.push({ pathname: "/servicios", params: { code: nearby?.code, topic: String(indicator) } });
      return;
    }
    if (live) {
      if (error) retry();
      else published(local.visible);
    } else if (count) show(visible);
    else if (toluca) router.push(byId.get("toluca")!.path);
    else if (filter !== "all") setFilter("all");
    else router.push("/acerca");
  }
  const bottom = Math.max(insets.bottom, Platform.OS === "ios" ? 88 : 106) + 13;
  function published(items: CommunityPin[]) {
    if (items.length === 1) {
      router.push(items[0].path);
      return;
    }
    router.push({ pathname: "/vecinales", params: { paths: items.map((pin) => pin.path.slice(10)).join(",") } });
  }
  function show(zones: Zone[]) {
    if (!zones.length) return;
    router.push({
      pathname: "/solicitudes",
      params: { filter, zones: zones.map((z) => atlas.zones.indexOf(z)).join(",") },
    });
  }
  return (
    <View style={[s.grow, { backgroundColor: c.white }]} testID="map-home" onTouchStart={stop}>
      <StreetLayer
        cam={cam}
        change={setCam}
        frame={frame}
        onFrame={setFrame}
        safeTop={insets.top + 113}
        safeBottom={bottom + 64}
        filter={filter}
        visible={visible}
        showClusters={!regional && mode === 1}
        heat={!regional && mode === 0}
        choose={live ? undefined : show}
        shared={live ? local.groups : undefined}
        chooseShared={published}
      />
      <View
        style={{ position: "absolute", left: 14, right: 14, top: insets.top + 7, gap: 10 }}
        pointerEvents="box-none"
      >
        <View style={[s.row, { gap: 8 }]}>
          <Surface active style={{ flex: 1, borderRadius: 25 }}>
            <StreetSearch short at={cam} choose={setCam} />
          </Surface>
          <Surface active style={{ borderRadius: 25, maxWidth: "43%" }}>
            {regional ? (
              <Select
                title="Indicador"
                compact
                testID="regional-topic"
                options={regional.topics.map((item) => item.short)}
                index={indicator}
                onChange={(indicator) => setCam({ ...cam, indicator })}
              />
            ) : (
              <Select
                title="Servicio"
                compact
                icon="layers"
                options={Object.values(filters)}
                index={keys.indexOf(filter)}
                onChange={(i) => setFilter(keys[i])}
                testID="service-filter"
              />
            )}
          </Surface>
        </View>
        {regional ? (
          <Surface active style={{ borderRadius: 24, alignSelf: "center" }}>
            <Pressable
              accessibilityRole="button"
              testID="archive-link"
              style={[s.row, s.hit, { paddingHorizontal: 16 }]}
              onPress={() => {
                setMode(0);
                setCam(center);
              }}
            >
              <Icon name="heat" color={c.blue} size={19} />
              <Text style={s.link}>Mapa de calor de CDMX</Text>
            </Pressable>
          </Surface>
        ) : (
          <Surface
            style={{
              width: community ? 310 : 222,
              maxWidth: "100%",
              borderRadius: 24,
              alignSelf: "center",
              overflow: "hidden",
            }}
          >
            <Segments
              testID="map-layer"
              options={community ? ["Calor", "Archivo", "Miracalle"] : ["Calor", "Reportes"]}
              index={mode}
              onChange={setMode}
            />
          </Surface>
        )}
      </View>
      {(regional || (mode === 0 && count > 0)) && (
        <Surface style={{ position: "absolute", left: 14, bottom: bottom + 94, borderRadius: 19 }}>
          <View
            accessible
            accessibilityLabel={
              regional
                ? "Escala municipal de menor a mayor. " + regional.topics[indicator].label
                : "Concentración de solicitudes, de menor a mayor"
            }
            style={[s.row, { gap: 7, paddingHorizontal: 12, paddingVertical: 7 }]}
          >
            <Text style={{ color: c.ink, fontSize: 12, fontWeight: "500" }}>
              {regional ? (indicator ? "0" : "0 %") : "Menos"}
            </Text>
            <Svg width={82} height={8}>
              <Defs>
                <LinearGradient id="heat">
                  {palette.map((value, i) => (
                    <Stop key={value} offset={i / (palette.length - 1)} stopColor={value} />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect width={82} height={8} rx={4} fill="url(#heat)" />
            </Svg>
            <Text style={{ color: c.ink, fontSize: 12, fontWeight: "500" }}>
              {regional ? (indicator ? "≥ 5,000" : "≥ 40 %") : "Más"}
            </Text>
          </View>
        </Surface>
      )}
      <View style={[s.row, { position: "absolute", left: 14, right: 14, bottom, gap: 10 }]}>
        <Surface active style={{ borderRadius: 28, flex: 1 }}>
          <Pressable
            accessibilityRole="button"
            testID="map-results"
            onPress={openResults}
            style={({ pressed }) => [
              s.row,
              { minHeight: 58, paddingHorizontal: 15, opacity: pressed ? 0.6 : 1, gap: 9 },
            ]}
          >
            <Icon name="list" color={c.ink} size={20} />
            <View style={s.grow}>
              <Text style={[s.label, { fontSize: 15 }]} numberOfLines={1} adjustsFontSizeToFit>
                {regional
                  ? (nearby?.name ?? "Ver servicios")
                  : live
                    ? error
                      ? "Reintentar"
                      : count
                        ? format(count) + (count === 1 ? " reporte" : " reportes")
                        : "Ver reportes"
                    : count
                      ? format(count) + (count === 1 ? " solicitud" : " solicitudes")
                      : noResults}
              </Text>
              <Text numberOfLines={2} style={{ fontSize: 13, color: c.ink }}>
                {regional
                  ? detail
                  : live
                    ? error
                      ? "Sin conexión"
                      : result?.more
                        ? "Últimos 500"
                        : "Miracalle"
                    : count
                      ? periodFor(visible, cam)
                      : "Sin registros aquí"}
              </Text>
            </View>
          </Pressable>
        </Surface>
        <Surface tint={c.blue} active style={{ borderRadius: 30 }}>
          <Pressable
            testID="report-start"
            accessibilityRole="button"
            accessibilityLabel="Reportar"
            onPress={() => {
              if (regional) clearReportCamera();
              else beginReport(cam);
              router.push({
                pathname: "/reportar",
                params: regional ? { area: nearby?.area } : filter === "all" ? {} : { topic: reportTopic(filter) },
              });
            }}
            style={[s.row, { gap: 6, paddingHorizontal: 20, minHeight: 58, justifyContent: "center" }]}
          >
            <Icon name="plus" size={21} color={c.white} />
            <Text style={[s.label, { fontSize: 18, color: c.white }]}>Reportar</Text>
          </Pressable>
        </Surface>
      </View>
    </View>
  );
}
