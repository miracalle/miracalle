import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { readPins } from "@miracalle/contracts/drafts.ts";
import { api, community } from "@/data";

export function usePublished() {
  const [result, setResult] = useState<ReturnType<typeof readPins>>();
  const [error, setError] = useState(false);
  const [attempt, reload] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!community) return;
      let active = true;
      setError(false);
      api("public/mapa")
        .then(readPins)
        .then((value) => {
          if (active) setResult(value);
        })
        .catch(() => {
          if (active) {
            setResult(undefined);
            setError(true);
          }
        });
      return () => {
        active = false;
        setResult(undefined);
      };
    }, [attempt]),
  );
  return { result, error, retry: () => reload((n) => n + 1) };
}
