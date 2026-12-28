import { useState } from "react";
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { findAreas, areaLabel, normalize } from "@miracalle/contracts/places.ts";
import { findNeighborhoods, neighborhoodLabel, neighborhoods } from "@miracalle/contracts/neighborhood.ts";
import { censusPlaces, municipalMatches } from "@miracalle/contracts/municipal.ts";
import { servicePlaces, serviceMatches, additionalReportPlaces } from "@miracalle/contracts/service-directory.ts";
import { Circle, Icon, c, s } from "@/ui";

function exploreMatches(query: string) {
  const census = censusPlaces(query).map((item) => ({ id: "censo-" + item.id, title: item.title + " · Censo 2020" }));
  const services = serviceMatches(query).map((item) => ({
    id: "servicio-" + item.id,
    title: item.title + " · Alumbrado y agua 2024",
  }));
  return [...census.slice(0, 3), ...services.slice(0, 3), ...census.slice(3), ...services.slice(3)];
}

export function PlacePicker({
  label,
  value,
  choose,
  local = false,
  testID,
  search = false,
  report = false,
  exclude,
  onlyDistricts = false,
  census,
  within,
}: {
  label: string;
  value?: string;
  choose: (id: string) => void;
  local?: boolean;
  testID?: string;
  search?: boolean;
  report?: boolean;
  exclude?: string;
  onlyDistricts?: boolean;
  census?: "map" | "compare" | "explore" | "services";
  within?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const insets = useSafeAreaInsets();
  const open = () => {
    Keyboard.dismiss();
    setQuery("");
    setVisible(true);
  };
  const close = () => {
    Keyboard.dismiss();
    setVisible(false);
  };
  const censusMap = census === "map" || census === "compare";
  const matches = !visible
    ? []
    : census === "services"
      ? servicePlaces(query, within)
      : census === "map"
        ? censusPlaces(query, within)
        : census === "compare"
          ? municipalMatches(query)
          : local
            ? findNeighborhoods(query).map((n) => ({
                id: String(neighborhoods.indexOf(n)),
                title: neighborhoodLabel(n),
              }))
            : [
                ...(report && "chalco estado de mexico".includes(normalize(query))
                  ? [{ id: "chalco", title: "Chalco · Estado de México" }]
                  : []),
                ...findAreas(query)
                  .filter((a) => !onlyDistricts || !!a.district)
                  .map((a) => ({ id: a.id, title: areaLabel(a) })),
                ...(report && query.trim() ? additionalReportPlaces(query) : []),
                ...(census === "explore" && query.trim() ? exploreMatches(query) : []),
              ];
  const candidates = matches.filter((row) => row.id !== exclude);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? label + ", " + value : label}
        testID={testID}
        onPress={open}
        style={[s.row, s.card, { padding: 14, borderRadius: 16, minHeight: 58 }]}
      >
        <Icon name={search ? "search" : "pin"} color={c.blue} />
        <View style={s.grow}>
          {value && <Text style={s.note}>{label}</Text>}
          <Text style={[s.label, { color: value ? c.ink : c.muted }]}>{value || label}</Text>
        </View>
        <Icon name={search ? "arrow" : "next"} color={c.blue} size={20} />
      </Pressable>
      <Modal visible={visible} animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView
          behavior="padding"
          enabled={Platform.OS === "android"}
          style={{ flex: 1, paddingTop: insets.top + 12, paddingHorizontal: 20, backgroundColor: c.paper, gap: 15 }}
        >
          <View style={s.between}>
            <Text style={[s.h2, s.grow]} accessibilityRole="header">
              {census === "services"
                ? "Alumbrado y agua · 2024"
                : censusMap
                  ? "Censo 2020"
                  : census === "explore"
                    ? "Busca una zona"
                    : local
                      ? "Colonias de CDMX"
                      : onlyDistricts
                        ? "Alcaldías de CDMX"
                        : "Ciudades y alcaldías"}
            </Text>
            <Circle label="Cerrar búsqueda" icon="close" onPress={close} />
          </View>
          <TextInput
            accessibilityLabel="Buscar"
            testID="query"
            autoFocus
            returnKeyType="search"
            submitBehavior="submit"
            onSubmitEditing={() => {
              if (candidates.length === 1) {
                choose(candidates[0].id);
                close();
              } else Keyboard.dismiss();
            }}
            value={query}
            onChangeText={setQuery}
            clearButtonMode="while-editing"
            style={s.field}
            autoCorrect={false}
            placeholder={
              census === "services"
                ? "Municipio, alcaldía o clave"
                : census
                  ? "Municipio, localidad o clave"
                  : local
                    ? "Nombre de la colonia"
                    : onlyDistricts
                      ? "Nombre de la alcaldía"
                      : "Ciudad, alcaldía o estado"
            }
            placeholderTextColor={c.muted}
          />
          <FlatList
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            data={candidates}
            contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={s.rule} />}
            keyboardDismissMode="on-drag"
            ListEmptyComponent={
              <Text accessibilityLiveRegion="polite" style={s.body}>
                No encontramos ese lugar. Prueba con otro nombre.
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                testID={"place-" + item.id}
                accessibilityRole="button"
                style={[s.between, { minHeight: 56 }]}
                onPress={() => {
                  choose(item.id);
                  close();
                }}
              >
                <Text style={[s.label, s.grow]}>{item.title}</Text>
                <Icon name="next" size={16} />
              </Pressable>
            )}
          />
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
