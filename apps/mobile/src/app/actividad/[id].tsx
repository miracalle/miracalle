import { Alert, Share, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Image } from "expo-image";
import { reportText, statuses, uuid } from "@miracalle/contracts/reports.ts";
import { channel, placeFor } from "@miracalle/contracts/places.ts";
import { draftTopic, readReceipt } from "@miracalle/contracts/drafts.ts";
import { api, localReport, storeReport, removeReport, type Local } from "@/data";
import { ItemMenu, type MenuItem } from "@/item-menu";
import { StreetLayer } from "@/street-layer";
import { Page, Button, Source, s, c } from "@/ui";

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<Local>();
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  useFocusEffect(
    useCallback(() => {
      setItem(uuid.test(id) ? localReport(id) : undefined);
    }, [id]),
  );
  if (!item || item.id !== id) return <Page back title="Reporte no disponible" />;
  const { receipt, pending, pin } = item;
  const draft = !pending && !receipt;
  const place = placeFor(item.area);
  const source = !item.unclassified && place && channel(place, item.topic);
  const message = draft && !item.unclassified ? reportText(item) : undefined;
  const change = async (method: string) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      const result = readReceipt(await api("me/reportes/" + id, method), id);
      const latest = localReport(id);
      if (!latest || latest.receipt?.status === "withdrawn") return;
      const next = { ...latest, receipt: result, pending: result.status === "reviewing" };
      storeReport(next);
      setItem(next);
    } catch {
      Alert.alert("Sin confirmación", "Revisa tu conexión. Conservamos la referencia para volver a consultar.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };
  function discard() {
    if (sending.current) return;
    try {
      removeReport(id);
      if (router.canGoBack()) router.back();
      else router.replace("/actividad");
    } catch {
      Alert.alert("No se pudo borrar la copia local");
    }
  }
  const actions: MenuItem[] = [];
  if (message)
    actions.push({
      title: "Compartir texto",
      icon: "square.and.arrow.up",
      run: () => {
        void Share.share({ message }).catch(() => Alert.alert("No se pudo compartir el texto"));
      },
    });
  if (pending || receipt?.status === "published") {
    actions.push(
      { title: "Actualizar estado", icon: "arrow.clockwise", run: () => void change("GET") },
      {
        title: "Retirar de Miracalle",
        icon: "trash",
        destructive: true,
        run: () =>
          Alert.alert("¿Retirar el reporte?", "Se quitarán la ficha y su foto. Tu copia local se conservará.", [
            { text: "Cancelar", style: "cancel" },
            { text: "Retirar", style: "destructive", onPress: () => void change("DELETE") },
          ]),
      },
    );
  } else
    actions.push({
      title: "Eliminar copia local",
      icon: "trash",
      destructive: true,
      run: () =>
        Alert.alert("¿Eliminar de este dispositivo?", "No podrás recuperar el texto ni la foto.", [
          { text: "Cancelar", style: "cancel" },
          { text: "Eliminar", style: "destructive", onPress: discard },
        ]),
    });
  return (
    <>
      <ItemMenu items={actions} disabled={busy} />
      <Page back title={draftTopic(item)} testID="report-detail">
        <View style={s.group}>
          <Text style={s.tag}>
            {receipt ? statuses[receipt.status] : pending ? "Por confirmar" : "Borrador privado"}
          </Text>
          <Text style={s.h2}>{item.street || place?.name || "Sin ubicación"}</Text>
          <Text style={s.note}>{[item.street && place?.label, item.observed].filter(Boolean).join(" · ")}</Text>
          {pin && (
            <View style={{ height: 208, borderRadius: 16, overflow: "hidden", marginTop: 8 }}>
              <StreetLayer
                cam={{ ...pin, scale: 2.6 }}
                frame={frame}
                onFrame={setFrame}
                selected={pin}
                small
                readOnly
              />
            </View>
          )}
        </View>
        {!!item.summary && (
          <Text selectable style={s.body}>
            {item.summary}
          </Text>
        )}
        {item.photo && (
          <Image
            source={{ uri: "data:image/jpeg;base64," + item.photo }}
            cachePolicy="none"
            contentFit="contain"
            style={{ height: 230, backgroundColor: c.white, borderRadius: 16 }}
            accessibilityLabel="Tu foto local"
          />
        )}
        {receipt?.status === "private" && (
          <Text style={s.body}>
            La revisión automática no autorizó la publicación. Puedes solicitar otra revisión a soporte.
          </Text>
        )}
        {(receipt || pending) && (
          <Text selectable style={s.note}>
            Referencia de Miracalle · {id}
          </Text>
        )}
        {receipt?.path && <Button label="Abrir ficha pública" onPress={() => router.push(receipt.path!)} />}
        {(draft || pending) && (
          <Button
            testID="draft-edit"
            label={pending ? "Reintentar con el mismo reporte" : "Editar borrador"}
            disabled={busy}
            onPress={() => router.push({ pathname: "/reportar", params: { edit: id } })}
          />
        )}
        {source && (
          <View style={[s.group, { alignItems: "flex-start" }]}>
            <Text style={s.note}>Para obtener un folio oficial, envíalo también a la autoridad.</Text>
            <Source title={source.title} url={source.url} />
          </View>
        )}
      </Page>
    </>
  );
}
