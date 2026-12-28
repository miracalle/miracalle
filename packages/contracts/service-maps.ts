import maps from "./service-atlas.json" with { type: "json" };
import type { Region, UrbanMap } from "./urban.ts";

const sheets: Record<string, UrbanMap> = maps;
export const serviceMap = (region?: Region) => sheets[region?.code ?? "00"];
