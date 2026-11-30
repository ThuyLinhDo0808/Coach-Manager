import { headers } from "next/headers";
import { PayoutForm } from "@/components/settings/payout-form";
import { SepayCard, type BankTx } from "@/components/settings/sepay-card";
import { requireOwner } from "@/lib/owner";
import { getSettings } from "@/lib/settings";
import { getCourseTemplates } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";

export const metadata = { title: "Thanh toán" };

export default async function NhanTienPage() {
  const session = await requireOwner();
  const settings = getSettings(session.coach.settings);
  // Lấy một khoá có học phí để khung xem trước dùng số tiền thật.
  const course = (await getCourseTemplates(session.coach.id)).find((c) => c.price_full);
  const db = await serverClient();
  const { data } = await db
    .from("bank_transactions")
    .select("id, amount, content, gateway, match_status, created_at, tx_time")
    .eq("coach_id", session.coach.id)
    .order("created_at", { ascending: false })
    .limit(15);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "coach.nexuszone.vn"}`;
  return (
    <>
      <PayoutForm payout={settings.payout} collect={settings.collect} example={course ? { title: course.title, price: course.price_full! } : null} />
      <SepayCard webhookUrl={`${origin}/api/sepay`} txs={(data ?? []) as BankTx[]} />
    </>
  );
}
