import { useState, useCallback } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { draftTopic } from "@miracalle/contracts/drafts.ts";
import { statuses } from "@miracalle/contracts/reports.ts";
import { placeFor } from "@miracalle/contracts/places.ts";
import { mine } from "@/data";
import { Button, Icon, Page, Row, c, s } from "@/ui";

export default function Activity() {
  const [reports, setReports] = useState<ReturnType<typeof mine>>([]);
  useFocusEffect(useCallback(() => setReports(mine()), []));
  return (
    <Page title="Mis reportes" testID="activity">
      {reports.length === 0 ? (
        <View style={{ alignItems: "center", gap: 16, paddingTop: 90 }}>
          <Icon name="activity" color={c.muted} size={46} />
          <Text style={s.h2}>Aún no tienes reportes</Text>
          <Button label="Reportar" icon="plus" onPress={() => router.push("/reportar")} />
        </View>
      ) : (
        <View style={s.block}>
          {reports.map((item, index) => (
            <View key={item.id}>
              {index > 0 && <View style={s.rule} />}
              <Row
                testID={"my-report-" + index}
                label={draftTopic(item) + " · " + (item.street || placeFor(item.area)?.name || "Sin ubicación")}
                detail={
                  (item.receipt ? statuses[item.receipt.status] : item.pending ? "Por confirmar" : "Borrador privado") +
                  " · " +
                  item.observed
                }
                onPress={() => router.push("/actividad/" + item.id)}
              />
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}
