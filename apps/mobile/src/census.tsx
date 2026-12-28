import { View, Text } from "react-native";
import { amenities, extents, measure, urbanPercent, type UrbanArea } from "@miracalle/contracts/urban.ts";
import { format } from "@miracalle/contracts/places.ts";
import { Bar, Select, c, s } from "@/ui";

type PickerProps = { selected: number; choose: (i: number) => void };
export function ExtentPicker({ selected, choose }: PickerProps) {
  return (
    <Select
      title="Cobertura"
      options={extents.map((e) => e.label)}
      index={selected}
      onChange={choose}
      testID="extent"
    />
  );
}

export function CensusReadout({
  row,
  extent,
  topic,
  secondary = false,
}: {
  row: UrbanArea;
  extent: number;
  topic: number;
  secondary?: boolean;
}) {
  const { n, count, value } = measure(row, topic, extent);
  return (
    <View style={{ gap: 5 }}>
      <View style={s.between}>
        <Text style={[s.label, s.grow]}>
          {row.name} · {row.code}
        </Text>
        <Text style={s.label}>{urbanPercent(value)}</Text>
      </View>
      {value !== null && <Bar value={value} color={secondary ? "#e56422" : c.blue} />}
      <Text style={s.note}>
        {n
          ? format(count) + " de " + format(n) + " manzanas clasificadas"
          : row.blocks
            ? "Resultado sin especificar"
            : "Sin manzanas en el archivo"}
      </Text>
    </View>
  );
}

export function CensusPicker({ selected, choose }: PickerProps) {
  return (
    <Select
      title="Servicio"
      options={amenities.map((field) => field.label)}
      index={selected}
      onChange={choose}
      testID="census-topic"
    />
  );
}

export function CensusDefinition({ extent }: { extent: number }) {
  return <Text style={s.note}>Vialidades · {extents[extent].label}</Text>;
}
