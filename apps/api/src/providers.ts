import { verifyAssertion, verifyAttestation } from "node-app-attest";
import { appPackage, uploadAction, type Platform } from "@miracalle/contracts/integrity.ts";
import { Invalid } from "./inputs.ts";

export type Binding = { platform: Platform; nonce: string; created: number; keyId: string | null };
export type AppleKey = { publicKey: string; counter: number };
type Params = { binding: Binding; proof: Record<string, unknown>; key?: AppleKey };
export type Providers = {
  ready: () => boolean;
  check: (params: Params) => Promise<AppleKey | undefined>;
};
export const siteKey = "0x4AAAAAAGwS_bB1U9DtBPCH";
const lifetime = 240_000;
export const targetPrincipal = "play-integrity@miracalle-mx.iam.gserviceaccount.com";
export const playScope = "https://www.googleapis.com/auth/playintegrity";

const fresh = (time: number, created: number) => {
  const now = Date.now();
  return Number.isSafeInteger(time) && time >= created - 10_000 && time <= now + 10_000 && now - time < lifetime;
};
function playSigners() {
  // Play uses a separate classical key before Android 17 and a hybrid pair on newer devices.
  const fingerprints = process.env.MIRACALLE_PLAY_SHA256?.split(",").map((value) => value.trim());
  if (!fingerprints?.every((sha) => /^(?:[a-f\d]{64}|(?:[a-f\d]{2}:){31}[a-f\d]{2})$/i.test(sha))) return;
  return new Set(fingerprints.map((sha) => Buffer.from(sha.replaceAll(":", ""), "hex").toString("base64url")));
}
export const refused = () => new Invalid("Verificación inválida o vencida. Vuelve a intentarlo.", 412);
const offline = () => new Invalid("La verificación no está disponible. Conserva tu borrador.", 428);

type WebResponse = { success?: boolean; hostname?: string; action?: string; cdata?: string; challenge_ts?: string };
export function validWeb(response: WebResponse, binding: Binding) {
  return (
    response?.success === true &&
    response.hostname === "miracalle.mx" &&
    response.action === uploadAction &&
    response.cdata === binding.nonce &&
    fresh(Date.parse(response.challenge_ts ?? ""), binding.created)
  );
}

type Verdict = {
  requestDetails?: { requestPackageName?: string; requestHash?: string; timestampMillis?: string };
  appIntegrity?: {
    appRecognitionVerdict?: string;
    packageName?: string;
    versionCode?: string;
    certificateSha256Digest?: string[];
  };
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
  accountDetails?: { appLicensingVerdict?: string };
  testingDetails?: { isTestingResponse?: boolean };
};
export function validPlay(verdict: Verdict, binding: Binding) {
  const signers = playSigners();
  const r = verdict?.requestDetails,
    a = verdict?.appIntegrity;
  const devices = verdict?.deviceIntegrity?.deviceRecognitionVerdict;
  const certs = a?.certificateSha256Digest;
  return (
    !!signers &&
    verdict?.testingDetails?.isTestingResponse !== true &&
    r?.requestPackageName === appPackage &&
    r.requestHash === binding.nonce &&
    fresh(Number(r.timestampMillis), binding.created) &&
    a?.appRecognitionVerdict === "PLAY_RECOGNIZED" &&
    a.packageName === appPackage &&
    typeof a.versionCode === "string" &&
    /^[1-9]\d{0,9}$/.test(a.versionCode) &&
    Number(a.versionCode) >= 4 &&
    Array.isArray(certs) &&
    certs.length > 0 &&
    certs.every((value) => typeof value === "string" && signers.has(value.replace(/=$/, ""))) &&
    Array.isArray(devices) &&
    devices.includes("MEETS_DEVICE_INTEGRITY") &&
    verdict.accountDetails?.appLicensingVerdict === "LICENSED"
  );
}
type GoogleToken = (signal: AbortSignal) => Promise<string>;
async function verifyOnline({ binding, proof }: Params, googleToken: GoogleToken) {
  const { token } = proof;
  const web = binding.platform === "web";
  if (typeof token !== "string" || !token.trim() || token.length > (web ? 2048 : 24_576)) throw refused();
  const signal = AbortSignal.timeout(10_000);
  try {
    const response = web
      ? await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
          method: "POST",
          redirect: "error",
          signal,
          body: new URLSearchParams({ secret: process.env.MIRACALLE_TURNSTILE_SECRET!, response: token }),
        })
      : await fetch(`https://playintegrity.googleapis.com/v1/${appPackage}:decodeIntegrityToken`, {
          method: "POST",
          redirect: "error",
          signal,
          headers: {
            "Content-Type": "application/json",
            Authorization:
              "Bearer " +
              (await Promise.race([
                googleToken(signal),
                new Promise<never>((_, reject) =>
                  signal.addEventListener("abort", () => reject(offline()), { once: true }),
                ),
              ])),
          },
          body: JSON.stringify({ integrity_token: token }),
        });
    if (!response.ok) throw offline();
    const data = (await response.json()) as WebResponse & { tokenPayloadExternal?: Verdict };
    if (!(web ? validWeb(data, binding) : data?.tokenPayloadExternal && validPlay(data.tokenPayloadExternal, binding)))
      throw refused();
    return undefined;
  } catch (error) {
    throw error instanceof Invalid ? error : offline();
  }
}

function base64(value: unknown, max: number) {
  if (typeof value !== "string" || !value || value.length > max || !/^[\w+/]+={0,2}$/.test(value)) throw refused();
  const data = Buffer.from(value, "base64");
  if (data.toString("base64") !== value) throw refused();
  return data;
}
export function verifyApple({ binding, proof, key }: Params): AppleKey {
  const keyId = binding.keyId;
  const teamIdentifier = process.env.MIRACALLE_APPLE_TEAM;
  if (!keyId || !teamIdentifier || (key && proof.attestation !== undefined)) throw refused();
  const app = { bundleIdentifier: appPackage, teamIdentifier };
  try {
    if (!key) {
      const registration = verifyAttestation({
        ...app,
        keyId,
        attestation: base64(proof.attestation, 32_768),
        challenge: binding.nonce,
        allowDevelopmentEnvironment: false,
      });
      if (registration.environment !== "production" || registration.keyId !== keyId) throw refused();
      key = { publicKey: registration.publicKey, counter: 0 };
    }
    const { signCount } = verifyAssertion({
      ...app,
      assertion: base64(proof.assertion, 4096),
      payload: binding.nonce,
      publicKey: key.publicKey,
      signCount: key.counter,
    });
    if (!Number.isSafeInteger(signCount) || signCount <= key.counter) throw refused();
    return { publicKey: key.publicKey, counter: signCount };
  } catch {
    throw refused();
  }
}

export const createProviders = (googleToken: GoogleToken): Providers => ({
  ready: () =>
    !!(
      playSigners() &&
      /^[A-Z0-9]{10}$/.test(process.env.MIRACALLE_APPLE_TEAM ?? "") &&
      /^0x[A-Za-z0-9_-]{20,100}$/.test(process.env.MIRACALLE_TURNSTILE_SECRET ?? "")
    ),
  async check(params) {
    return params.binding.platform === "ios" ? verifyApple(params) : verifyOnline(params, googleToken);
  },
});
