import { PageTransition } from "@/components/shared/PageTransition";

export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition className="space-y-6">{children}</PageTransition>;
}
