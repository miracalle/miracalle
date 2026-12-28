import type { MetadataRoute } from "next";
import { production, url } from "@/site";
export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  return production
    ? {
        rules: { userAgent: "*", allow: "/", disallow: "/v1/" },
        sitemap:
          process.env.MIRACALLE_REPORTS === "enabled"
            ? [url("/sitemap.xml"), url("/sitemap-reportes.xml")]
            : url("/sitemap.xml"),
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
