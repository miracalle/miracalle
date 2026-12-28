import { notFound } from "next/navigation";
import { regions } from "@miracalle/contracts/urban.ts";
import { metadata, serviceInfo } from "@/site";
import { ServicesStory } from "@/service-story";

export const dynamicParams = false;
export const generateStaticParams = () => regions.map((r) => ({ estado: r.slug }));
type Props = { params: Promise<{ estado: string }> };
async function lookup({ params }: Props) {
  const { estado } = await params;
  return regions.find((r) => r.slug === estado) ?? notFound();
}
export async function generateMetadata(props: Props) {
  return metadata(serviceInfo(await lookup(props)));
}
export default async function StatePage(props: Props) {
  return <ServicesStory region={await lookup(props)} />;
}
