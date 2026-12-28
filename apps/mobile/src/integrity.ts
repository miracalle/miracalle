import * as Integrity from "@expo/app-integrity";
import * as SecureStore from "expo-secure-store";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import { Platform } from "react-native";
import { authorizeUpload, playProject, unavailable } from "@miracalle/contracts/integrity.ts";
import type { Submission } from "@miracalle/contracts/reports.ts";
import { api } from "@/data";

const secureKey = "miracalle-app-attest";
const keyOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export const supported = Platform.OS === "android" || (Platform.OS === "ios" && Integrity.isSupported);
let prepared: Promise<void> | undefined;
let validUntil = 0;
async function androidToken(nonce: string) {
  if (!prepared || Date.now() >= validUntil) {
    validUntil = Date.now() + 5 * 60_000;
    prepared = Integrity.prepareIntegrityTokenProviderAsync(playProject);
  }
  try {
    await prepared;
    return await Integrity.requestIntegrityCheckAsync(nonce);
  } catch (error) {
    prepared = undefined;
    throw error;
  }
}

async function appleGrant(digest: string) {
  let id = await SecureStore.getItemAsync(secureKey);
  if (!id) {
    id = await Integrity.generateKeyAsync();
    await SecureStore.setItemAsync(secureKey, id, keyOptions);
  }
  const keyId = id;
  return authorizeUpload(
    api,
    "ios",
    digest,
    async ({ nonce, register }) => {
      try {
        const attestation = register ? await Integrity.attestKeyAsync(keyId, nonce) : undefined;
        const assertion = await Integrity.generateAssertionAsync(keyId, nonce);
        return { attestation, assertion };
      } catch (error) {
        const code = (error as { code?: string })?.code;
        if (code === "ERR_APP_INTEGRITY_INVALID_KEY" || (register && code !== "ERR_APP_INTEGRITY_SERVER_UNAVAILABLE")) {
          await SecureStore.deleteItemAsync(secureKey);
        }
        throw error;
      }
    },
    id,
  );
}

export async function mobileGrant(body: Submission) {
  if (!supported) throw Error(unavailable);
  try {
    const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, JSON.stringify(body));
    if (Platform.OS === "ios") return await appleGrant(digest);
    return await authorizeUpload(api, "android", digest, async ({ nonce }) => ({ token: await androidToken(nonce) }));
  } catch {
    throw Error(unavailable);
  }
}
