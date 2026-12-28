import Storage from "expo-sqlite/kv-store";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { uploadHeader } from "@miracalle/contracts/integrity.ts";
import { localToday, requestError, type Draft } from "@miracalle/contracts/drafts.ts";
import type { Camera } from "@miracalle/contracts/streets.ts";

const origin = process.env.EXPO_PUBLIC_SITE_URL || "https://miracalle.mx";
export const site =
  origin &&
  (/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    (__DEV__ && /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):\d+$/.test(origin)))
    ? origin
    : "https://miracalle.mx";
export const community = process.env.EXPO_PUBLIC_COMMUNITY === "enabled";
export type Local = Draft;
let start: Camera | undefined;
export function beginReport(cam: Camera) {
  start = cam;
}
export const reportCamera = () => start;
export function clearReportCamera() {
  start = undefined;
}
export function load<T>(key: string, empty: T): T {
  const raw = Storage.getItemSync(key);
  return raw ? JSON.parse(raw) : empty;
}
export const save = (key: string, value: unknown) => Storage.setItemSync(key, JSON.stringify(value));
export const localReport = (id: string) => load<Local | undefined>("case:" + id, undefined);
export function storeReport(item: Local) {
  save("case:" + item.id, item);
}
export function removeReport(id: string) {
  Storage.removeItemSync("case:" + id);
}
export function mine() {
  return Storage.getAllKeysSync()
    .filter((key) => key.startsWith("case:"))
    .map((key) => {
      const { photo, ...rest } = load<Local>(key, {} as Local);
      return rest;
    })
    .sort((a, b) => b.observed.localeCompare(a.observed));
}
export function toggle(key: string, id: string) {
  const current = load<string[]>(key, []);
  const next = current.includes(id) ? current.filter((v) => v !== id) : [id, ...current];
  save(key, next);
  return next;
}
function credential(create: boolean) {
  const saved = SecureStore.getItem("miracalle-token");
  if (saved || !create) return saved;
  const token = Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, "0")).join("");
  SecureStore.setItem("miracalle-token", token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return token;
}
export async function api<T>(path: string, method = "GET", body?: unknown, grant?: string): Promise<T> {
  if (path === "reportes" && method === "POST" && !grant) throw Error("Falta verificar el envío.");
  if (!community) throw new Error("Los envíos no están habilitados.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  try {
    const key = path === "estado" ? null : credential(method === "POST");
    if (method === "POST" && !key) throw Error("No pudimos guardar el acceso a tus reportes.");
    const response = await fetch(site + "/v1/" + path, {
      method,
      headers: key
        ? {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            ...(grant && path === "reportes" ? { [uploadHeader]: grant } : {}),
          }
        : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      redirect: "error",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw requestError(path, response.status, error?.error);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
export const today = localToday;
