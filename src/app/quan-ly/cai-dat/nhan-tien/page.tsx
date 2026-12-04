import { SettingsShell } from "@/components/settings/shell";
import { SepayCard, type BankTx } from "@/components/settings/sepay-card";
import { requireOwner } from "@/lib/owner";
import { serverClient } from "@/lib/supabase/server";

export const metadata = { title: "Thanh toán" };

// Tài khoản nhận tiền, cách thu và cài đặt SePay do Admin NexusZone làm trong phần mềm NexusZone Admin (chủ sản phẩm,
// 04/12: mục không sửa được thì không hiện trên web). Ở đây chỉ còn giao diện đối soát: giao dịch ngân hàng gần đây.
export default async function NhanTienPage() {
  const session = await requireOwner();
  const db = await serverClient();
  const { data } = await db
    .from("bank_transactions")
    .select("id, amount, content, gateway, match_status, created_at, tx_time")
    .eq("coach_id", session.coach.id)
    .order("created_at", { ascending: false })
    .limit(30);
  return (
    <SettingsShell on="nhan-tien">
      <SepayCard txs={(data ?? []) as BankTx[]} />
    </SettingsShell>
  );
}
