import { Downloads } from "@/downloads";
import { GridStory } from "@/grid-story";
import { Sources } from "@/references";
import { metadata, serviceGrid } from "@/site";

export const generateMetadata = () => metadata(serviceGrid);
export default function GridPage() {
  return (
    <>
      <GridStory />
      <Downloads page={serviceGrid} />
      <Sources page={serviceGrid} />
    </>
  );
}
