"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function ReportLink({ children }: { children: ReactNode }) {
  const path = usePathname();
  const area = path.match(/^\/mx\/[a-z0-9-]+\/([a-z0-9-]+)(?:\/|$)/)?.[1];
  const params = new URLSearchParams();
  if (area) params.set("area", area);
  if (path === "/guias/reportar-fuga-de-agua-cdmx") params.set("tema", "agua");
  if (path === "/guias/reportar-alumbrado-publico" || path.endsWith("/chalco/alumbrado"))
    params.set("tema", "alumbrado");
  return (
    <a href={params.size ? "/#reportar?" + params : "/#reportar"} className="btn primary-report">
      {children}
    </a>
  );
}
