import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { ClassForm } from "@/components/class-form";
import { Icon } from "@/components/icon";
import { requirePerm } from "@/lib/auth";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";

export const metadata = { title: "Tạo lịch dạy" };

/** Tạo lịch dạy: mở lớp (từ mẫu khoá) với lịch học, coach, sân — sinh các buổi dạy vào Lịch dạy. */
export default async function TaoLichDayPage() {
  const session = await requirePerm("lop-sua");
  const Z = session.base;
  const t = await teachingFor(session);
  const [venues, classes, members] = await Promise.all([t.venues(), t.classes(), t.members()]);
  const people = peopleOf(members);
  // Số thứ tự kế tiếp cho từng cặp Khoá học + Hình thức (K01, K02…).
  const nextNo: Record<string, number> = {};
  for (const c of classes) {
    if (!c.program || !c.format || c.code_no == null) continue;
    const k = `${c.program}|${c.format}`;
    nextNo[k] = Math.max(nextNo[k] ?? 1, c.code_no + 1);
  }
  return (
    <>
      <PageHead icon="plus" color="cyan" title="Tạo lịch dạy" sub="Chọn khoá học, hình thức học — mã lớp tự điền; chọn ngày học trên lịch, chỉnh giờ từng buổi">
        <Link href={`${Z}/lich-day`} className="btn">
          <Icon name="cal" /> Xem Lịch dạy
        </Link>
      </PageHead>
      <ClassForm
        nextNo={nextNo}
        venues={venues.map((v) => ({ id: v.id, name: v.name }))}
        coaches={withRole(people, "coach", "chu")}
        assistants={withRole(people, "tro-giang")}
        meId={session.userId}
      />
      <div className="card mt-4 flex flex-wrap items-center justify-between gap-3">
        <span>
          <b className="block font-semibold">Học 1-1 theo giờ rảnh</b>
          <span className="sub">Khai giờ rảnh hằng tuần của từng coach để học viên gửi yêu cầu đặt lịch.</span>
        </span>
        <Link href={`${Z}/lich-day/gio-ranh`} className="btn">
          Lịch rảnh 1-1 <Icon name="right" size={14} />
        </Link>
      </div>
    </>
  );
}
