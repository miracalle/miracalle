import {
  authorizeUpload,
  uploadAction,
  unavailable,
  zoneVersion,
  type Challenge,
} from "@miracalle/contracts/integrity.ts";
import type { ZoneSubmission } from "@miracalle/contracts/zones.ts";
import type { Submission } from "@miracalle/contracts/reports.ts";
import { reportAPI } from "./browser-store";

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
type WidgetWindow = Window & { turnstile?: Turnstile };
let script: Promise<Turnstile> | undefined;
function loadWidget() {
  const windowWithWidget = window as WidgetWindow;
  if (windowWithWidget.turnstile) return Promise.resolve(windowWithWidget.turnstile);
  return (script ??= new Promise<Turnstile>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    tag.async = true;
    const fail = () => {
      clearTimeout(timer);
      tag.remove();
      script = undefined;
      reject(Error(unavailable));
    };
    const timer = setTimeout(fail, 15_000);
    tag.onerror = fail;
    tag.onload = () => {
      clearTimeout(timer);
      if (windowWithWidget.turnstile) resolve(windowWithWidget.turnstile);
      else fail();
    };
    document.head.appendChild(tag);
  }));
}

function answer(dialog: HTMLDialogElement, challenge: Challenge) {
  return new Promise<{ token: string }>((resolve, reject) => {
    const box = dialog.querySelector("div");
    if (!box || !dialog.isConnected) return reject(Error(unavailable));
    dialog.showModal();
    let closed = false;
    let provider: Turnstile | undefined;
    let widget: string | undefined;
    function finish(token?: string) {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      dialog.removeEventListener("close", cancel);
      if (widget) provider?.remove(widget);
      dialog.close();
      if (token) resolve({ token });
      else reject(Error(unavailable));
    }
    const cancel = () => finish();
    const timer = setTimeout(cancel, 180_000);
    dialog.addEventListener("close", cancel);
    loadWidget()
      .then((api) => {
        if (closed || !dialog.isConnected) return cancel();
        provider = api;
        widget = api.render(box, {
          sitekey: challenge.siteKey,
          action: uploadAction,
          cData: challenge.nonce,
          language: "es",
          theme: "light",
          size: "flexible",
          retry: "never",
          callback: finish,
          "error-callback": cancel,
          "timeout-callback": cancel,
          "expired-callback": cancel,
          "unsupported-callback": cancel,
        });
      })
      .catch(cancel);
  });
}

export async function webGrant(body: Submission | ZoneSubmission, dialog: HTMLDialogElement | null, zoneKey?: string) {
  if (!dialog) throw Error(unavailable);
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
  return authorizeUpload(
    (path, method, input) => reportAPI(path, method, input, undefined, zoneKey),
    "web",
    hex,
    (challenge) => answer(dialog, challenge),
    undefined,
    zoneKey ? zoneVersion : undefined,
  );
}
