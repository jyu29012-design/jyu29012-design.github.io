import { PortfolioShowcase } from "../portfolio-showcase";

export const metadata = {
  title: "Selected Works — Art, Architecture & Landscape",
  description: "Five selected works spanning interactive sound, fine art, spatial practice, landscape design and community architecture.",
};

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const params = await searchParams;
  return <PortfolioShowcase embedded={params.embed === "1"} />;
}
