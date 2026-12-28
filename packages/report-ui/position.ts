import { useCallback, useEffect, useRef, useState } from "react";
import { initialCamera, type ReadDevice } from "@miracalle/contracts/start-location.ts";
import { center, type Camera, type Atlas } from "@miracalle/contracts/streets.ts";

export function useHomeMap(atlas: Atlas | undefined, device: ReadDevice, origin: string) {
  const [cam, update] = useState<Camera>(center);
  const touched = useRef(false);
  const lookup = useRef<AbortController | undefined>(undefined);
  const stop = useCallback(() => {
    touched.current = true;
    lookup.current?.abort();
  }, []);
  const setCam = useCallback(
    (next: Camera) => {
      stop();
      update(next);
    },
    [stop],
  );

  useEffect(() => {
    if (!atlas || touched.current) return;
    const controller = new AbortController();
    lookup.current = controller;
    initialCamera(atlas, device, origin, controller.signal).then((result) => {
      if (result && !controller.signal.aborted && !touched.current) update(result);
    });
    return () => controller.abort();
  }, [atlas, device, origin]);
  return { cam, setCam, stop };
}
