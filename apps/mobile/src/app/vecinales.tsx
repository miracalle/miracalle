import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Button, Page, Row, s } from "@/ui";
import { usePublished } from "@/published";
import { Cases } from "@/cases";
import { community } from "@/data";

export default function Neighbors() {
  const { paths } = useLocalSearchParams<{ paths?: string }>();
  const { result, error, retry } = usePublished();
  const slugs = new Set(typeof paths === "string" ? paths.split(",").slice(0, 500) : []);
  const items = result?.items.filter((row) => slugs.has(row.path.slice(10))) ?? [];
  return (
    <Page back title="Reportes en Miracalle">
      {!community ? (
        <Text style={s.body}>Publicación en pausa.</Text>
      ) : !paths ? (
        <Cases />
      ) : error ? (
        <Button label="Reintentar" onPress={retry} />
      ) : !result ? (
        <Text style={s.note}>Buscando reportes…</Text>
      ) : !items.length ? (
        <Text style={s.body}>Estos reportes ya no están disponibles en el mapa.</Text>
      ) : (
        <>
          <Text style={s.note}>Las ubicaciones son aproximadas.</Text>
          <View style={s.block}>
            {items.map((row) => (
              <Row key={row.path} label={row.title} detail={row.observed} onPress={() => router.push(row.path)} />
            ))}
          </View>
        </>
      )}
    </Page>
  );
}
