import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { getCoach, getReviews, getTeam, ratingSummary } from "@/lib/data";

export default async function TabsLayout({ children }: { children: React.ReactNode }) {
  const coach = await getCoach();
  if (!coach) notFound();
  const [reviews, team] = await Promise.all([getReviews(), getTeam()]);
  return (
    <PublicShell coach={coach} head={team.find((t) => t.is_head) ?? null} rating={ratingSummary(reviews)}>
      {children}
    </PublicShell>
  );
}
