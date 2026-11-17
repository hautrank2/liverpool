import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Liverpool · Phòng triển lãm",
  description:
    "Phòng triển lãm 3D về Liverpool FC do người hâm mộ dựng: phòng cúp, dòng thời gian, huyền thoại và khu tưởng niệm.",
};

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ scene?: string; entry?: string }>;
}) {
  const { scene, entry } = await searchParams;
  if (scene === "harbour") {
    const { Harbour } = await import("./liverpool/_components/harbour");
    return <Harbour />;
  }
  const { LfcGallery } = await import("./liverpool/_components/lfc-gallery");
  return <LfcGallery fromHarbour={entry === "harbour"} />;
}
