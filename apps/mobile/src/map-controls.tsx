import { Text, View } from "react-native";
import { archiveTopics, palette } from "@miracalle/contracts/map.ts";
import { estimate, periods, latest, shortName, type Period } from "@miracalle/contracts/surveys.ts";
import { counts, labels, format, percent, type Area } from "@miracalle/contracts/places.ts";
import { Select, s, c } from "@/ui";

export function Legend({ values, title }: { values: number[]; title: string }) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={s.note}>{title}</Text>
      <View style={s.row}>
        {values.map((v, i) => (
          <View key={i} style={[s.grow, { gap: 2 }]}>
            <View style={{ height: 9, backgroundColor: palette[i], borderRadius: 4 }} />
            <Text style={[s.note, { fontSize: 12 }]}>
              {format(v)}
              {i === values.length - 1 ? "+" : ""}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
export function TopicPicker({
  topic,
  choose,
  history = false,
}: {
  topic: number;
  choose: (i: number) => void;
  history?: boolean;
}) {
  const options = history ? archiveTopics.map((k) => counts[k]) : labels;
  const order = history ? [1, 3, 0, 2, 4, 5, 6, 7] : [1, 5, 0, 9, 3, 4, 6, 7, 8, 2];
  return (
    <Select
      title="Servicio"
      options={order.map((i) => options[i])}
      index={order.indexOf(topic)}
      onChange={(i) => choose(order[i])}
      testID="map-topic"
    />
  );
}

type DateProps = { area: Area; topic: number; period?: Period; choose: (value: Period) => void };
export function QuarterPicker({ area, topic, period = latest, choose }: DateProps) {
  return (
    <Select
      title="Trimestre"
      testID="quarter"
      options={periods.map((p) => {
        const metric = estimate(area, topic, p);
        return shortName(p) + " · " + (metric.precision === "baja" ? "Precisión baja" : percent(metric.value));
      })}
      index={periods.indexOf(period)}
      onChange={(i) => choose(periods[i])}
    />
  );
}
