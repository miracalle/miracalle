import { Text, View } from "react-native";
import { channels, water, notice } from "@miracalle/contracts/places.ts";
import { safety } from "@miracalle/contracts/reports.ts";
import { site } from "@/data";
import { Page, Source, s } from "@/ui";

export default function Guides() {
  return (
    <Page back title="Dónde reportar">
      <Text style={s.body}>{safety}</Text>
      <Text style={s.note}>
        {notice} Un reporte en la app no es un trámite. Elige el canal que corresponda a tu municipio.
      </Text>
      {[channels.cdmx, water, channels.guadalajara, channels.monterrey, channels.toluca].map((contact) => (
        <View key={contact.title} style={s.card}>
          <Text style={s.tag}>{contact.name}</Text>
          <Text style={s.h2}>{contact.title}</Text>
          <Text style={s.body}>{contact.text}</Text>
          <Source title="Consultar fuente oficial" url={contact.url} />
        </View>
      ))}
      <Source url={site + "/guias/suac-cdmx"} title="Cómo iniciar y consultar un folio SUAC en CDMX" />
      <Text style={s.body}>
        En otra zona, consulta el portal de tu municipio. Si es una vía estatal o federal, confirma quién la atiende.
        Guarda el folio de cualquier gestión.
      </Text>
    </Page>
  );
}
