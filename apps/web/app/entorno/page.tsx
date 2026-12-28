import { environment, metadata } from "@/site";
import { UrbanStory } from "@/urban-story";

export const generateMetadata = () => metadata(environment);
export default function Environment() {
  return <UrbanStory />;
}
