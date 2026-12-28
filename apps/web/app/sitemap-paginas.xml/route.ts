import { sitemap } from "@/sitemaps";
import { general, servicePages, environment, regionPages, compareTowns } from "@/site";
export const dynamic = "force-static";
export function GET() {
  return sitemap([...general, ...servicePages, environment, compareTowns, ...regionPages]);
}
