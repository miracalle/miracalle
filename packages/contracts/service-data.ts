import data from "./municipal-services.json" with { type: "json" };
import { regions, type Region } from "./urban.ts";
import { municipalSummary, summarize, type ServiceTown } from "./services.ts";

export const serviceGroups: Record<string, ServiceTown[]> = data;
export const serviceTowns = Object.values(serviceGroups).flat();
export const serviceStates = regions.map((r) => summarize(r, serviceGroups[r.code]));
export const serviceCountry = summarize({ code: "00", name: "México" }, serviceTowns);
export const serviceArea = (region?: Region) =>
  region ? serviceStates.find((s) => s.code === region.code)! : serviceCountry;
export const serviceRows = (region?: Region) =>
  region
    ? serviceGroups[region.code]
        .map(municipalSummary)
        .sort((a, b) => a.name.localeCompare(b.name, "es-MX") || a.code.localeCompare(b.code))
    : serviceStates;
