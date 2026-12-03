import { PriceMatrix } from "@/components/settings/price-matrix";
import { TeachPriceForm } from "@/components/settings/teach-price-form";
import { requireOwner } from "@/lib/owner";
import { readServicePrices, readTeachPrices } from "@/lib/teach-price";

export const metadata = { title: "Chi phí đào tạo" };

export default async function GiaDayPage() {
  const session = await requireOwner();
  const settings = (session.coach.settings ?? {}) as { teach_prices?: unknown; service_prices?: unknown };
  const prices = readTeachPrices(settings.teach_prices);
  return <TeachPriceForm prices={prices} services={readServicePrices(settings.service_prices)} matrix={<PriceMatrix prices={prices} />} />;
}
