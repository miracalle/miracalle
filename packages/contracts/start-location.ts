import { codeAt, project, type Atlas, type Camera } from "./streets.ts";

export type LocationFix = { latitude: number; longitude: number; accuracy?: number | null };
export type ReadDevice = () => Promise<LocationFix | undefined>;

function inMexico(point?: LocationFix): point is LocationFix {
  return (
    !!point &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= 14.3 &&
    point.latitude <= 32.9 &&
    point.longitude >= -118.5 &&
    point.longitude <= -86.4
  );
}

export async function cameraAt(
  atlas: Atlas,
  fix: LocationFix,
  source: "connection" | "device" | "button",
): Promise<Camera | undefined> {
  if (!inMexico(fix)) return;
  const point = project(fix.longitude, fix.latitude);
  const estimate = source === "connection" || (fix.accuracy ?? 0) > 1500;
  if (codeAt(atlas, point)) {
    const scale = estimate ? 0.55 : source === "button" ? 3.1 : 1.15;
    return { x: point.x, y: point.y, scale, ...(estimate ? { estimated: true } : { origin: point }) };
  }
  const { regionalCamera } = await import("./regional.ts");
  return regionalCamera(fix, estimate);
}

export async function initialCamera(
  atlas: Atlas,
  device: ReadDevice,
  origin: string,
  signal: AbortSignal,
): Promise<Camera | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const fix = await Promise.race([
      device().catch(() => undefined),
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), 4000);
      }),
    ]);
    if (signal.aborted) return;
    if (
      fix &&
      Number.isFinite(fix.latitude) &&
      Number.isFinite(fix.longitude) &&
      (fix.accuracy == null || (Number.isFinite(fix.accuracy) && fix.accuracy >= 0 && fix.accuracy <= 10_000))
    ) {
      return await cameraAt(atlas, fix, "device");
    }
    const controller = new AbortController();
    const stop = () => controller.abort();
    signal.addEventListener("abort", stop, { once: true });
    clearTimeout(timer);
    timer = setTimeout(stop, 3500);
    try {
      const response = await fetch(origin + "/v1/zona", {
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
      });
      if (response.ok && !signal.aborted) {
        const estimate = (await response.json()) as LocationFix;
        return await cameraAt(atlas, estimate, "connection");
      }
    } finally {
      signal.removeEventListener("abort", stop);
    }
  } catch {
    return;
  } finally {
    clearTimeout(timer);
  }
}
