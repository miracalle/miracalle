import { osmSource, osmDataset, streetSource } from "@miracalle/contracts/streets.ts";
import { Text, View } from "react-native";
import { terms, privacy, privateTerms, privatePrivacy, dataPolicy } from "@miracalle/contracts/policy.ts";
import { ensu, locatel, sourceNote, archiveNote, notice } from "@miracalle/contracts/places.ts";
import refs from "@miracalle/contracts/references.json";
import { Page, Source, s } from "@/ui";
import { site, community } from "@/data";

export default function About() {
  return (
    <Page back title="Acerca de Miracalle">
      <Text style={s.body}>{notice}</Text>
      <View style={s.card}>
        <Text style={s.h2}>Ayuda y correcciones</Text>
        <Source url={site + "/ayuda"} title="Centro de ayuda" />
        {site && <Source url={site + "/privacidad"} title="Aviso de privacidad completo" />}
      </View>
      <View style={s.group}>
        <Text style={s.h2}>Mapa de calles</Text>
        <Text style={s.note}>
          Solicitudes por colonia en CDMX, 2022, y alumbrado en Chalco, 2025–2026. Se omiten grupos de menos de diez
          solicitudes por servicio. Cada punto representa una zona aproximada.
        </Text>
        <Source url={streetSource} title="INEGI · Calles, localidades y límites" />
        <Source url={osmSource} title="© OpenStreetMap contributors" />
        <Source url={osmDataset} title="Parques, agua y colonias del centro de CDMX · ODbL" />
        <Source url={refs.chalcoLights.url} title="Chalco · Reparación de luminarias" />
        <Source url={locatel} title="ADIP CDMX · Solicitudes *0311" />
      </View>
      <View style={s.card}>
        <Text style={s.h2}>Fuentes</Text>
        <Text style={s.body}>
          Los inventarios de luminarias y las solicitudes de alumbrado, fugas y pipas corresponden a 2024. Miracalle
          agrupó las cantidades publicadas y calculó los porcentajes con inventarios completos.
        </Text>
        <Source url={refs.government.url} title="INEGI · CNGMD 2025, datos abiertos" />
        <Source url={refs.governmentResults.url} title="INEGI · Resultados del 19 de marzo de 2026" />
        <Source url={refs.municipalFrame.url} title="INEGI · Marco Geoestadístico 2024" />
        <Text style={s.body}>
          El mapa de municipios agrupa manzanas observadas en febrero de 2020. Cada porcentaje es un cálculo de
          Miracalle sobre las manzanas con datos.
        </Text>
        <Source url={refs.environment.url} title="INEGI · Entorno urbano, publicado el 26 de julio de 2021" />
        <Source url={refs.censusBounds.url} title="Marco Geoestadístico del Censo 2020" />
        <Text style={s.body}>{sourceNote}</Text>
        <Text style={s.note}>
          Los mapas de la ENSU y las fichas muestran cinco trimestres desde septiembre de 2025. La comparación de la
          ENSU usa septiembre de 2026.
        </Text>
        <Source url={site + "/datos/ensu"} title="Serie trimestral, fuentes y fechas" />
        <Source url={ensu} title="INEGI · ENSU" />
        <Source url={site + "/fuentes"} title="Fuentes originales y metodología" />
        <Text style={s.body}>{archiveNote} ADIP CDMX. Selección y agregación de Miracalle.</Text>
        <Source url={locatel} title="Solicitudes de Locatel" />
        <Source url="https://creativecommons.org/licenses/by/4.0/" title="Licencia CC BY 4.0" />
      </View>
      {[
        { title: "Términos de uso", items: community ? terms : privateTerms },
        { title: "Privacidad", items: community ? privacy : privatePrivacy },
      ].map(({ title, items }) => (
        <View key={title} style={s.section}>
          <Text style={s.h2}>{title}</Text>
          {items.map(([label, body]) => (
            <View key={label} style={s.group}>
              <Text style={s.label}>{label}</Text>
              <Text style={s.body}>{body}</Text>
            </View>
          ))}
        </View>
      ))}
      {community && <Source url={dataPolicy} title="Tratamiento de datos por OpenAI" />}
    </Page>
  );
}
