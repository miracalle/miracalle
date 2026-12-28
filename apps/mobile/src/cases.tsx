import { useState, useCallback } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import type { PublicCase } from "@miracalle/contracts/reports.ts";
import { api, community } from "@/data";
import { Button, Row, s } from "@/ui";

export function Cases({ area }: { area?: string }) {
  const [items, setItems] = useState<PublicCase[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState("");
  useFocusEffect(
    useCallback(() => {
      if (!community) return;
      let active = true;
      setStatus("Buscando reportes…");
      setItems([]);
      setMore(false);
      api<{ items: PublicCase[]; more: boolean }>(`public/casos?pagina=${page}&area=${area || ""}`)
        .then((response) => {
          if (active) {
            setStatus(response.items.length ? "" : "Todavía no hay reportes públicos aquí.");
            setItems(response.items);
            setMore(response.more);
          }
        })
        .catch(() => {
          if (active) setStatus("Sin conexión con los reportes.");
        });
      return () => {
        active = false;
      };
    }, [area, page]),
  );
  if (!community) return null;
  return (
    <View style={s.group}>
      <Text style={s.h2}>Reportes vecinales</Text>
      {!!status && <Text style={s.note}>{status}</Text>}
      {items.map((row) => (
        <Row key={row.path} label={row.title} detail={row.summary} onPress={() => router.push(row.path)} />
      ))}
      <View style={s.between}>
        {page > 1 && <Button label="Anterior" kind="plain" onPress={() => setPage((p) => p - 1)} />}
        {more && <Button label="Siguiente" kind="plain" onPress={() => setPage((p) => p + 1)} />}
      </View>
    </View>
  );
}
