import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { ClassFormatsForm } from "@/components/class-formats-form";
import { Icon } from "@/components/icon";
import { requirePerm } from "@/lib/auth";
import { readClassFormats } from "@/lib/class-formats";
import { findTeachPrice, readTeachPrices, serviceLabel } from "@/lib/teach-price";
import { FORMATS, PROGRAMS } from "@/lib/teaching";
import { teachingFor } from "@/lib/teaching-data";

export const metadata = { title: "Lớp" };

const k = (n: number) => `${new Intl.NumberFormat("vi-VN").format(Math.round(n / 1000))}k`;

/**
 * Lớp & khoá học › Lớp (03/12/2026): hình thức lớp 1:1 – 1:4 và bảng học phí theo từng khoá học × hình thức
 * (cùng hình thức nhưng khác khoá thì khác giá) — lấy từ Chi phí đào tạo. Danh sách lớp đã mở nằm ở Lịch › Danh sách lớp.
 */
export default async function LopPage() {
  const session = await requirePerm("lop");
  const Z = session.base;
  const t = await teachingFor(session);
  const classes = await t.classes();
  const settings = (session.coach.settings ?? {}) as { class_formats?: unknown; teach_prices?: unknown };
  const prices = readTeachPrices(settings.teach_prices);
  const stats = Object.fromEntries(
    FORMATS.map((f) => [f.value, { open: classes.filter((c) => c.format === f.value && (c.status === "dang-dien-ra" || c.status === "sap-dien-ra")).length }]),
  );
  const canEditPrice = session.perms.includes("cai-dat");
  return (
    <>
      <PageHead icon="book" color="indigo" title="Lớp" sub="Hình thức lớp và học phí theo từng khoá học" />
      <ClassFormatsForm formats={readClassFormats(settings.class_formats)} stats={stats} canEdit={session.perms.includes("goi-buoi")} />
      <section className="card">
        <h2 className="h2">
          <span>
            Học phí theo khoá học
            <span className="sub mt-0.5 block font-normal">Học phí 1 giờ cho 1 học viên. Cùng hình thức lớp, mỗi khoá học có giá riêng.</span>
          </span>
          {canEditPrice && (
            <Link href={`${Z}/cai-dat/gia-day`} className="btn sm">
              <Icon name="wallet" size={14} /> Sửa chi phí đào tạo
            </Link>
          )}
        </h2>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Khoá học</th>
                {FORMATS.map((f) => (
                  <th key={f.value} className="text-right">
                    Lớp {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PROGRAMS.map((p) => (
                <tr key={p}>
                  <td className="font-medium whitespace-nowrap">{p}</td>
                  {FORMATS.map((f) => {
                    const row = findTeachPrice(prices, p, f.value);
                    return (
                      <td key={f.value} className="num text-right whitespace-nowrap">
                        {row ? (
                          <>
                            {k(row.price)}
                            {row.includes.length > 0 && <span className="block text-[11.5px] text-faint">gồm {row.includes.map(serviceLabel).join(", ").toLowerCase()}</span>}
                          </>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
