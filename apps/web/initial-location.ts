import type { ReadDevice } from "@miracalle/contracts/start-location.ts";

export const deviceLocation: ReadDevice = async () => {
  if (!navigator.geolocation || !navigator.permissions?.query) return;
  const permission = await navigator.permissions.query({ name: "geolocation" });
  if (permission.state !== "granted") return;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve(coords),
      () => resolve(undefined),
      { timeout: 3500, maximumAge: 60_000, enableHighAccuracy: false },
    );
  });
};
