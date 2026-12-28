import { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Stack } from "expo-router/stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { format } from "@miracalle/contracts/places.ts";
import {
  district,
  filters,
  periodFor,
  recordPage,
  requestDate,
  serviceIcons,
  services,
  states,
  type Filter,
} from "@miracalle/contracts/streets.ts";
import { atlas } from "@/street-layer";
import { Icon, c, s } from "@/ui";

export default function Requests() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ zones: string; filter: string }>();
  const [shown, setShown] = useState(48);
  const filter = (Object.hasOwn(filters, params.filter) ? params.filter : "all") as Filter;
  const selection = useMemo(() => {
    const keys = typeof params.zones === "string" ? params.zones.split(",").slice(0, atlas.zones.length) : [];
    return [...new Set(keys)]
      .filter((k) => /^\d+$/.test(k))
      .map((k) => atlas.zones[Number(k)])
      .filter(Boolean);
  }, [params.zones]);
  const { rows, total, more } = useMemo(() => recordPage(selection, filter, shown), [selection, filter, shown]);
  const zone = selection[0];
  return (
    <>
      <Stack.Screen options={{ title: selection.length === 1 ? zone.name : "Solicitudes", headerShown: true }} />
      <FlatList
        testID="map-request-list"
        data={rows}
        keyExtractor={(row) => row.id}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.white }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 20 }}
        ItemSeparatorComponent={() => <View style={s.rule} />}
        ListHeaderComponent={
          zone ? (
            <View style={{ paddingVertical: 15, gap: 4 }}>
              <Text style={s.h2}>
                {format(total)} {total === 1 ? "solicitud" : "solicitudes"}
              </Text>
              <Text style={s.note}>{[periodFor(selection, zone), filters[filter]].join(" · ")}</Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={<Text style={s.body}>No se encontraron solicitudes en esta zona.</Text>}
        onEndReachedThreshold={0.45}
        onEndReached={() => {
          if (more) setShown((n) => n + 48);
        }}
        renderItem={({ item: r, index }) => (
          <Pressable
            testID={"request-" + index}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/solicitud",
                params: {
                  zone: String(atlas.zones.indexOf(r.zone)),
                  kind: r.kind,
                  index: String(r.index),
                },
              })
            }
            style={({ pressed }) => [s.row, { paddingVertical: 15, opacity: pressed ? 0.55 : 1 }]}
          >
            <View style={[s.hit, { backgroundColor: c.pale, borderRadius: 13 }]}>
              <Icon name={serviceIcons[r.kind]} color={c.blue} />
            </View>
            <View style={s.grow}>
              <Text style={s.label}>
                {services[r.kind]}
                {r.count > 1 ? " · " + format(r.count) + " solicitudes" : ""}
              </Text>
              <Text numberOfLines={1} style={s.note}>
                {r.zone.name} · {district(r.zone.code)}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[s.label, { fontSize: 14 }]}>{requestDate(r.data[0], true)}</Text>
              <Text style={s.note}>{states[r.data[2]]}</Text>
            </View>
          </Pressable>
        )}
      />
    </>
  );
}
