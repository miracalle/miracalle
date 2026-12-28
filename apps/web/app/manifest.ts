import type { MetadataRoute } from "next";
import { appPackage } from "@miracalle/contracts/integrity.ts";
import { appStoreId, appStoreUrl, googlePlayUrl } from "@/site";

export const dynamic = "force-static";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Miracalle · Reportes de tu calle",
    short_name: "Miracalle",
    lang: "es-MX",
    description: "Prepara reportes de tu calle, ubica solicitudes por colonia y compara servicios en México.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#183dc7",
    categories: ["utilities", "lifestyle"],
    related_applications: [
      { platform: "itunes", id: appStoreId, url: appStoreUrl },
      { platform: "play", id: appPackage, url: googlePlayUrl },
    ],
    icons: [
      { src: "/previews/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/previews/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/previews/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Reportar", url: "/#reportar" },
      { name: "Mis reportes", url: "/#mis-reportes" },
      { name: "Mapa nacional", url: "/mapa/mexico" },
      { name: "Dónde reportar", url: "/guias" },
    ],
  };
}
