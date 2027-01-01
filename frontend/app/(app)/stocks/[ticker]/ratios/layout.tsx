import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticker: string }>;
}): Promise<Metadata> {
  const { ticker: raw } = await params;
  return { title: `${decodeURIComponent(raw).toUpperCase()} ratio analysis` };
}

export default function RatiosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
