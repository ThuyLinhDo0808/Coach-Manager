import { TeachPriceForm } from "@/components/settings/teach-price-form";
import { requireOwner } from "@/lib/owner";
import { readTeachPrices } from "@/lib/teach-price";

export const metadata = { title: "Giá dạy" };

export default async function GiaDayPage() {
  const session = await requireOwner();
  const settings = (session.coach.settings ?? {}) as { teach_prices?: unknown };
  return <TeachPriceForm prices={readTeachPrices(settings.teach_prices)} />;
}
