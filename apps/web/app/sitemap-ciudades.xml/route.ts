import { sitemap } from "@/sitemaps";
import { cities } from "@/site";
export const dynamic = "force-static";
export function GET() {
  return sitemap(cities);
}
