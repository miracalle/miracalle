import municipalities from "@miracalle/contracts/towns.json";
import shapes from "@miracalle/contracts/urban-atlas.json";
import { regions, type UrbanMap, type UrbanArea, type Region } from "@miracalle/contracts/urban.ts";

const towns: Record<string, UrbanArea[]> = municipalities;
const maps: Record<string, UrbanMap> = shapes;
export const urbanAreas = (region?: Region) => (region ? towns[region.code] : regions);
export const mapFor = (region?: Region) => maps[region?.code ?? "00"];
