import { useCallback, useState } from "react";
import { Alert, View, Text, Share } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import type { CaseDetail } from "@miracalle/contracts/reports.ts";
import { byId } from "@miracalle/contracts/places.ts";
import { api, site } from "@/data";
import { ItemMenu } from "@/item-menu";
import { Page, Row, c, s } from "@/ui";

export default function CasePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [item, setItem] = useState<CaseDetail>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Consultando reporte…");
  const endpoint = "public/casos/" + encodeURIComponent(slug);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setItem(undefined);
      if (!/^[a-z0-9-]{1,160}$/.test(slug)) {
        setMessage("Reporte no disponible.");
        return;
      }
      api<CaseDetail>(endpoint)
        .then((result) => {
          if (active) setItem(result);
        })
        .catch(() => {
          if (active) setMessage("Reporte no disponible. Comprueba tu conexión o vuelve más tarde.");
        });
      return () => {
        active = false;
      };
    }, [endpoint, slug]),
  );
  async function flag(reason: string) {
    if (busy) return;
    setBusy(true);
    try {
      await api(endpoint + "/avisar", "POST", { reason });
      setItem(undefined);
      setMessage(
        reason === "bloquear" ? "Bloqueaste al autor." : "Recibimos tu aviso y ocultamos los reportes del autor.",
      );
    } catch {
      Alert.alert("No pudimos guardar el aviso", "Vuelve a intentarlo o escribe a soporte@miracalle.mx.");
    } finally {
      setBusy(false);
    }
  }
  if (!item)
    return (
      <Page back>
        <Text style={s.body}>{message}</Text>
      </Page>
    );
  const area = byId.get(item.area);
  return (
    <>
      <ItemMenu
        disabled={busy}
        items={[
          {
            title: "Compartir enlace",
            icon: "square.and.arrow.up",
            run: () =>
              void Share.share({ message: site + item.path }).catch(() =>
                Alert.alert("No se pudo compartir el enlace"),
              ),
          },
          {
            title: "Avisar sobre el reporte",
            icon: "flag",
            run: () =>
              Alert.alert(
                "Motivo del aviso",
                "Se ocultarán los reportes del autor. Si hay datos personales, retiraremos este reporte de inmediato.",
                [
                  { text: "Datos personales", onPress: () => void flag("privacidad") },
                  { text: "Abuso o contenido ofensivo", onPress: () => void flag("abuso") },
                  { text: "Cancelar", style: "cancel" },
                ],
              ),
          },
          {
            title: "Bloquear al autor",
            icon: "hand.raised",
            destructive: true,
            run: () =>
              Alert.alert("¿Bloquear al autor?", "Ya no verás sus publicaciones en este dispositivo.", [
                { text: "Cancelar", style: "cancel" },
                { text: "Bloquear", style: "destructive", onPress: () => void flag("bloquear") },
              ]),
          },
        ]}
      />
      <Page back title="Reporte vecinal">
        <View style={s.group}>
          <Text style={s.h2}>{item.title}</Text>
          <Text style={s.note}>Observado el {item.observed}</Text>
        </View>
        {item.hasPhoto && (
          <Image
            source={{ uri: site + "/v1/" + endpoint + "/foto" }}
            cachePolicy="none"
            contentFit="contain"
            accessibilityLabel={"Foto aportada sobre " + item.title}
            style={{ width: "100%", height: 260, backgroundColor: c.white, borderRadius: 16 }}
          />
        )}
        <Text style={s.body}>{item.summary}</Text>
        <Text style={s.note}>La revisión automática no verifica los hechos ni registra una solicitud oficial.</Text>
        {area && <Row label={"Ver " + item.public_place} onPress={() => router.push(area.path)} />}
      </Page>
    </>
  );
}
