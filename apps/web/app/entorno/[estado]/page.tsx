import { notFound } from "next/navigation";
import { regions } from "@miracalle/contracts/urban.ts";
import { metadata, regionInfo } from "@/site";
import { UrbanStory } from "@/urban-story";

export const dynamicParams = false;
export const generateStaticParams = () => regions.map((r) => ({ estado: r.slug }));
type Props = { params: Promise<{ estado: string }> };
async function lookup({ params }: Props) {
  const { estado } = await params;
  return regions.find((r) => r.slug === estado) ?? notFound();
}
export async function generateMetadata(props: Props) {
  return metadata(regionInfo(await lookup(props)));
}
export default async function StatePage(props: Props) {
  return <UrbanStory region={await lookup(props)} />;
}
