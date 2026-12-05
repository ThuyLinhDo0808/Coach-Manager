import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin-shell";
import { ActionForm, Submit } from "@/components/action-form";
import { AdmissionPlanForm } from "@/components/admission-plan-form";
import { saveHotline } from "./actions";
import { Icon } from "@/components/icon";
import { monthLabel, planState } from "@/lib/admission-plans";
import { ACADEMY_URL } from "@/lib/env";
import { requireOwner } from "@/lib/owner";
import { getAdminVenues, getAdmissionPlans, getCourseOptions, getTeamProfiles } from "@/lib/settings-data";
import { sportLabel } from "@/lib/sports";
import { vnDate } from "@/lib/time";

export const metadata = { title: "Lịch tuyển sinh" };

const day = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

/**
 * Tuyển sinh › Lịch tuyển sinh (04/12/2026, chủ sản phẩm): soạn thông báo tuyển sinh từng đợt dạng nháp
 * (bảng lịch: ngày, thứ, giờ, khoá học, size lớp, sân, coach; học phí / hotline; ảnh), bấm "Đăng lên trang Academy"
 * thì hiện ở mục Tuyển sinh của academy.nexuszone.vn. Chỉ Quản lý đào tạo sửa.
 * Mỗi bài có công tắc "Đang tuyển sinh" riêng (05/12/2026); trang Academy tự ẩn bài của tháng đã qua.
 */
export default async function LichTuyenSinhPage({ searchParams }: { searchParams: Promise<{ id?: string; moi?: string }> }) {
  const sp = await searchParams;
  const session = await requireOwner();
  const coachId = session.coach.id;
  const { plans, ready } = await getAdmissionPlans(coachId);
  const thisMonth = vnDate().slice(0, 7);
  // Hotline trung tâm (một số cho mọi bài); trước 05/12/2026 lưu ở từng bài nên lấy số của bài gần nhất làm mặc định.
  const hotline = session.coach.contacts?.hotline ?? plans.find((p) => p.hotline)?.hotline ?? "";

  if (sp.id || sp.moi) {
    const plan = sp.id ? plans.find((p) => p.id === sp.id) : null;
    if (sp.id && !plan) notFound();
    const [courses, venues, team] = await Promise.all([getCourseOptions(coachId), getAdminVenues(coachId), getTeamProfiles(coachId)]);
    return (
      <>
        <PageHead icon="cal" color="pink" title={plan ? plan.title : "Tạo lịch tuyển sinh"} sub="Bật “Đang tuyển sinh” rồi bấm Lưu thì bài hiện ở mục Tuyển sinh của trang Academy." />
        <AdmissionPlanForm
          key={plan?.id ?? "moi"}
          plan={plan ?? null}
          month={thisMonth}
          centre={session.coach.display_name}
          courses={[...new Set(courses.map((c) => c.title))]}
          venues={venues.map((x) => x.name)}
          coaches={team.map((t) => t.display_name)}
          hotline={hotline}
        />
      </>
    );
  }

  return (
    <>
      <PageHead icon="cal" color="pink" title="Lịch tuyển sinh" sub={`${plans.length} bài · ${plans.filter((p) => planState(p, thisMonth).tone === "good").length} đang tuyển sinh trên trang Academy`}>
        <a href={`${ACADEMY_URL}/tuyen-sinh`} target="_blank" rel="noreferrer" className="btn">
          Xem trang Tuyển sinh
        </a>
        <Link href="?moi=1" className="btn primary">
          <Icon name="plus" size={15} /> Tạo lịch tuyển sinh
        </Link>
      </PageHead>
      <ActionForm action={saveHotline} className="card mb-4 flex flex-wrap items-end gap-3">
        <label className="grid min-w-[220px] flex-1 gap-1.5">
          <span className="text-[13px] font-medium text-muted">Hotline trung tâm · hiện ở mọi bài tuyển sinh trên trang Academy</span>
          <input name="hotline" className="input num" inputMode="tel" maxLength={30} placeholder="09xx xxx xxx" defaultValue={hotline} />
        </label>
        <Submit className="btn">Lưu hotline</Submit>
      </ActionForm>
      {!ready && <div className="card mb-3 text-muted">Chưa đọc được lịch tuyển sinh — cần chạy migration <code>20270101000000_admission_plans.sql</code> trên Supabase.</div>}
      {ready && plans.length === 0 && (
        <div className="card text-muted">
          Chưa có lịch tuyển sinh nào. Bấm “Tạo lịch tuyển sinh”, điền các khoá dự kiến mở trong tháng (ngày, giờ, size lớp, sân, coach), lưu nháp rồi đăng lên trang Academy.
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
                {(() => {
                  const st = planState(p, thisMonth);
                  return <span className={`pill ${st.tone}`}>{st.label}</span>;
                })()}
              </span>
              <span className="hide-m text-right text-[13px] text-faint">{day(p.updated_at)}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
