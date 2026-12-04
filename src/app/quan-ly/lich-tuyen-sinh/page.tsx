import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin-shell";
import { AdmissionContact } from "@/components/admission-contact";
import { AdmissionPlanForm } from "@/components/admission-plan-form";
import { Icon } from "@/components/icon";
import { monthLabel, PLAN_STATUS_LABEL } from "@/lib/admission-plans";
import { ACADEMY_URL } from "@/lib/env";
import { requireOwner } from "@/lib/owner";
import { getAdminVenues, getAdmissionPlans, getCourseOptions, getTeamProfiles } from "@/lib/settings-data";
import { sportLabel } from "@/lib/sports";
import { vnDate } from "@/lib/time";

export const metadata = { title: "Lịch tuyển sinh" };

const day = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

/**
 * Tuyển sinh › Lịch tuyển sinh (04/12/2026, chủ sản phẩm): soạn thông báo tuyển sinh từng đợt dạng nháp
 * (bảng lịch: ngày, thứ, giờ, khoá học, size lớp, sân, coach; học phí / hotline; ảnh), bấm "Đăng lên trang chính"
 * thì hiện ở mục Tuyển sinh của academy.nexuszone.vn. Chỉ Quản lý đào tạo sửa.
 * Đầu trang là ô Nhận đăng ký (đang nhận học viên, Zalo, hotline) — thay trang Cài đặt › Hồ sơ trung tâm cũ (05/12/2026).
 */
export default async function LichTuyenSinhPage({ searchParams }: { searchParams: Promise<{ id?: string; moi?: string }> }) {
  const sp = await searchParams;
  const session = await requireOwner();
  const coachId = session.coach.id;
  const { plans, ready } = await getAdmissionPlans(coachId);

  if (sp.id || sp.moi) {
    const plan = sp.id ? plans.find((p) => p.id === sp.id) : null;
    if (sp.id && !plan) notFound();
    const [courses, venues, team] = await Promise.all([getCourseOptions(coachId), getAdminVenues(coachId), getTeamProfiles(coachId)]);
    return (
      <>
        <PageHead icon="cal" color="pink" title={plan ? plan.title : "Tạo lịch tuyển sinh"} sub="Soạn nháp, xong bấm “Đăng lên trang chính” để hiện ở mục Tuyển sinh của trang Academy." />
        <AdmissionPlanForm
          key={plan?.id ?? "moi"}
          plan={plan ?? null}
          month={vnDate().slice(0, 7)}
          centre={session.coach.display_name}
          courses={[...new Set(courses.map((c) => c.title))]}
          venues={venues.map((x) => x.name)}
          coaches={team.map((t) => t.display_name)}
          hotline={session.coach.contacts?.phone ?? ""}
        />
      </>
    );
  }

  return (
    <>
      <PageHead icon="cal" color="pink" title="Lịch tuyển sinh" sub={`${plans.length} lịch · ${plans.filter((p) => p.status === "da-dang").length} đang hiện trên trang chính`}>
        <a href={`${ACADEMY_URL}/tuyen-sinh`} target="_blank" rel="noreferrer" className="btn">
          Xem trang Tuyển sinh
        </a>
        <Link href="?moi=1" className="btn primary">
          <Icon name="plus" size={15} /> Tạo lịch tuyển sinh
        </Link>
      </PageHead>
      <AdmissionContact coach={session.coach} />
      {!ready && <div className="card mb-3 text-muted">Chưa đọc được lịch tuyển sinh — cần chạy migration <code>20270101000000_admission_plans.sql</code> trên Supabase.</div>}
      {ready && plans.length === 0 && (
        <div className="card text-muted">
          Chưa có lịch tuyển sinh nào. Bấm “Tạo lịch tuyển sinh”, điền các khoá dự kiến mở trong tháng (ngày, giờ, size lớp, sân, coach), lưu nháp rồi đăng lên trang chính.
        </div>
      )}
      {plans.length > 0 && (
        <div className="card overflow-hidden !p-0">
          <div className="hide-m grid grid-cols-[130px_minmax(0,1fr)_110px_90px_150px_110px] gap-3 bg-[var(--color-soft)] px-5 py-2 text-[12.5px] font-medium text-faint">
            <span>Tháng</span>
            <span>Tiêu đề</span>
            <span>Môn</span>
            <span className="text-right">Số khoá</span>
            <span>Trạng thái</span>
            <span className="text-right">Cập nhật</span>
          </div>
          {plans.map((p) => (
            <Link
              key={p.id}
              href={`?id=${p.id}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t border-[var(--color-line)] px-5 py-3 text-[14px] transition-colors first:border-t-0 hover:bg-[var(--color-hover)] md:grid-cols-[130px_minmax(0,1fr)_110px_90px_150px_110px] md:items-center md:first:border-t"
            >
              <b className="font-semibold">{monthLabel(p.month)}</b>
              <span className="min-w-0 truncate max-md:col-span-2 max-md:row-start-2 max-md:text-muted">{p.title}</span>
              <span className="hide-m text-muted">{sportLabel(p.sport)}</span>
              <span className="num hide-m text-right">{p.rows.length}</span>
              <span className="max-md:col-start-2 max-md:row-start-1">
                <span className={`pill ${p.status === "da-dang" ? "good" : "n"}`}>{PLAN_STATUS_LABEL[p.status]}</span>
              </span>
              <span className="hide-m text-right text-[13px] text-faint">{day(p.updated_at)}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
