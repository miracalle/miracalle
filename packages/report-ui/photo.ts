import { useEffect, useState } from "react";
import { acceptFinding, findingFor, photoPrompt, type Finding } from "@miracalle/contracts/evidence.ts";
import type { Category } from "@miracalle/contracts/reports.ts";

export interface PhotoModel {
  available(): Promise<boolean>;
  classify(jpeg: string, prompt: string, signal: AbortSignal): Promise<string>;
}
type PhotoInput = { id: string; unclassified?: boolean; photo?: string; topic: Category; summary: string };
type Result = { id: string; photo: string; finding?: Finding; failed: boolean };
type Selection = { id: string; smart: boolean };
export function usePhotoMode(
  model: PhotoModel,
  item: PhotoInput,
  automatic: boolean,
  change: (value: Partial<PhotoInput>) => void,
  editing = true,
) {
  const [available, setAvailable] = useState(false);
  const [selection, select] = useState<Selection>();
  const [result, setResult] = useState<Result>();
  const { id, photo } = item;
  const active = available && (selection?.id === id ? selection.smart : automatic || !!item.unclassified);
  useEffect(() => {
    let mounted = true;
    model
      .available()
      .then((ok) => {
        if (mounted) setAvailable(ok);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [model]);
  useEffect(() => {
    setResult(undefined);
    if (!editing || !photo || !active) return;
    const task = new AbortController();
    const timeout = setTimeout(() => task.abort(), 30_000);
    const finish = (answer: string, failed: boolean) => {
      clearTimeout(timeout);
      if (!task.signal.aborted) setResult({ id, photo, finding: findingFor(answer), failed });
    };
    const expire = () => setResult({ id, photo, failed: true });
    task.signal.addEventListener("abort", expire, { once: true });
    model.classify(photo, photoPrompt, task.signal).then(
      (answer) => finish(answer, false),
      () => finish("", true),
    );
    return () => {
      clearTimeout(timeout);
      task.signal.removeEventListener("abort", expire);
      task.abort();
    };
  }, [photo, id, active, model, editing]);
  const current = active && photo && result?.id === id && result.photo === photo ? result : undefined;
  const finding = current?.finding;
  // A late model availability check must not reclassify a draft already under review.
  const confirmCategory = () => select({ id, smart: false });
  function manual(topic: Category) {
    confirmCategory();
    change({ topic, unclassified: undefined });
  }
  function accept() {
    if (!finding) return;
    confirmCategory();
    change({ ...acceptFinding(finding, item.summary), unclassified: undefined });
  }
  const hint = !active
    ? ""
    : !photo
      ? "La foto se analiza en este dispositivo."
      : !current
        ? "Analizando la foto…"
        : current.failed
          ? "No se pudo analizar la foto. Elige una categoría."
          : !finding
            ? "No se distingue el problema. Elige una categoría."
            : "";
  return {
    available,
    active,
    manual,
    accept,
    hint,
    finding,
    confirmCategory,
    choose: () => {
      select({ id, smart: true });
      change({ unclassified: true });
    },
    needsChoice: active || !!item.unclassified,
    guidance: photo ? "Confirma la sugerencia o elige una categoría." : "Agrega una foto o elige una categoría.",
  };
}
