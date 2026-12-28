import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./style.css";
import "./city.css";
import "./menu.css";
import "./story.css";
import { notice } from "@miracalle/contracts/places.ts";
import { zoneVersion } from "@miracalle/contracts/integrity.ts";
import { appStoreId, origin, repository } from "@/site";
import Icon from "@/icon";
import { ReportLink } from "@/report-link";

const dmSans = localFont({
  src: "../../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  weight: "100 1000",
  display: "swap",
  adjustFontFallback: "Arial",
  variable: "--font-dm",
});

export const viewport: Viewport = { themeColor: "#183dc7", interactiveWidget: "resizes-content" };
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  applicationName: "Miracalle",
  appleWebApp: { capable: true, title: "Miracalle", statusBarStyle: "default" },
  itunes: { appId: appStoreId },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "96x96" },
      { url: "/miracalle.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};
function Brand() {
  return (
    <a href="/" className="brand">
      <img alt="" src="/miracalle.svg" width="38" height="42" />
      Miracalle
    </a>
  );
}
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es-MX"
      className={dmSans.variable}
      data-zones={process.env.MIRACALLE_REPORTS === "zones" ? zoneVersion : undefined}
    >
      <body>
        <a href="#principal" className="skip">
          Saltar al contenido
        </a>
        <header className="top">
          <div className="wrap mast">
            <Brand />
            <nav aria-label="Principal">
              <a href="/">Mapa</a>
              <a href="/#mis-reportes">Mis reportes</a>
              <a href="/mx">Ciudades</a>
              <a href="/datos">Datos</a>
              <a href="/guias">Guías</a>
              <a href="/investigaciones">Investigaciones</a>
            </nav>
            <div className="mast-actions">
              <ReportLink>
                <Icon name="plus" size={20} />
                Reportar
              </ReportLink>
              <details className="mobile-nav">
                <summary aria-label="Abrir navegación">
                  <Icon name="menu" />
                </summary>
                <div>
                  <a href="/">Mapa</a>
                  <a href="/#mis-reportes">Mis reportes</a>
                  <a href="/mx">Ciudades</a>
                  <a href="/datos">Datos</a>
                  <a href="/guias">Guías</a>
                  <a href="/investigaciones">Investigaciones</a>
                  <a href="/app">Instalar</a>
                  <a href="/ayuda">Ayuda</a>
                </div>
              </details>
            </div>
          </div>
        </header>
        <main className="wrap" id="principal">
          {children}
        </main>
        <footer>
          <div className="wrap foot">
            <div>
              <Brand />
              <p>{notice}</p>
              <a href="/ayuda">Centro de ayuda</a>
              <a href="/app">Instalar y guardar mapas</a>
            </div>
            <nav aria-label="Explorar">
              <b>Explorar</b>
              <a href="/mapa/mexico">Mapa nacional</a>
              <a href="/mapa">Mapa de CDMX</a>
              <a href="/entorno">Entorno por municipio</a>
              <a href="/servicios">Alumbrado, fugas y pipas</a>
              <a href="/mx">Ciudades y alcaldías</a>
              <a href="/comparar">Comparar zonas</a>
              <a href="/datos/locatel-cdmx">Archivo de CDMX</a>
              <a href="/reportes">Solicitudes por colonia</a>
            </nav>
            <nav aria-label="Información">
              <b>Miracalle</b>
              <a href="/guias">Guías de reporte</a>
              <a href="/fuentes">Fuentes y metodología</a>
              <a href="/datos">Descargar datos</a>
              <a href="/investigaciones">Investigaciones</a>
              <a href="/contratos">Contratos por municipio</a>
              <a href="/novedades">Novedades</a>
              <a href="/ayuda">Ayuda y contacto</a>
              <a href={repository}>Código en GitHub</a>
            </nav>
            <nav aria-label="Políticas">
              <b>Tu información</b>
              <a href="/privacidad">Privacidad</a>
              <a href="/terminos">Términos de uso</a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
