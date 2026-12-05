import {
  findTeachPrice,
  serviceLabel,
  type TeachPrice,
} from "@/lib/teach-price";
import { FORMATS, PROGRAMS } from "@/lib/teaching";

const k = (n: number) =>
  `${new Intl.NumberFormat("vi-VN").format(Math.round(n / 1000))}k`;

/** Bảng học phí khoá học × size lớp (giá 1 giờ / học viên, kèm các mục đã gồm) — đọc từ Chi phí đào tạo đã lưu. */
export function PriceMatrix({ prices }: { prices: TeachPrice[] }) {
  return (
    <section className="card">
      <h2 className="h2">
        <span>
          Bảng học phí theo chương trình học
          <span className="sub mt-0.5 block font-normal">
            Học phí 1 giờ cho 1 học viên theo size lớp (theo mức đã lưu).
          </span>
        </span>
      </h2>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th>Chương trình học</th>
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
                    <td
                      key={f.value}
                      className="num text-right whitespace-nowrap"
                    >
                      {row ? (
                        <>
                          {k(row.price)}
                          {row.includes.length > 0 && (
                            <span className="block text-[11.5px] text-faint">
                              gồm{" "}
                              {row.includes
                                .map(serviceLabel)
                                .join(", ")
                                .toLowerCase()}
                            </span>
                          )}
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
  );
}
