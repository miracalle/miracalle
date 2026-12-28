import { home, metadata } from "@/site";
import { Structured } from "@/components";
import { MapExplorer } from "@/map-credits";

export const generateMetadata = () => metadata(home);
export default function Home() {
  return (
    <>
      <Structured page={home} />
      <MapExplorer />
    </>
  );
}
