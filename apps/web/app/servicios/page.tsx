import { services, metadata } from "@/site";
import { ServicesStory } from "@/service-story";

export const generateMetadata = () => metadata(services);
export default function ServiceMap() {
  return <ServicesStory />;
}
