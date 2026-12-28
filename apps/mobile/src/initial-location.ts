import {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  requestForegroundPermissionsAsync,
} from "expo-location";
import type { ReadDevice } from "@miracalle/contracts/start-location.ts";

export async function locate(interactive: boolean) {
  const permission = await (interactive ? requestForegroundPermissionsAsync() : getForegroundPermissionsAsync());
  if (!permission.granted) return;
  if (!interactive) {
    const recent = await getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 500 }).catch(() => null);
    if (recent) return recent.coords;
  }
  const accuracy = permission.android?.accuracy === "fine" ? Accuracy.High : Accuracy.Balanced;
  return (await getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: interactive })).coords;
}
export const deviceLocation: ReadDevice = () => locate(false);
