import { notFound } from "next/navigation";
import { cities, general, servicePages, environment, regionPages, compareTowns, preview } from "@/site";
import { renderPreview } from "@/social-card";

export const dynamic = "force-static";
export const dynamicParams = false;

const cards = new Map(
  [...cities, ...general, ...servicePages, environment, ...regionPages, compareTowns].map((page) => [
    preview(page).path.split("/").at(-1)!,
    page,
  ]),
);
export const generateStaticParams = () => Array.from(cards.keys(), (archivo) => ({ archivo }));

export async function GET(_: Request, ctx: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await ctx.params;
  const page = cards.get(archivo);
  if (!page) notFound();
  return renderPreview(page);
}
