import "server-only";
import { getLeads } from "@/lib/admin-data";
import { can, type Session } from "@/lib/auth";
import { isOverdue, OPEN_STATUSES } from "@/lib/leads";
import { shiftMonth } from "@/lib/money";
import { moneyDb } from "@/lib/money-data";
import { splitDb } from "@/lib/split-data";
import { attendanceOf, sessionsLeft } from "@/lib/teaching";
import { teachingFor } from "@/lib/teaching-data";
import { getSettings } from "@/lib/settings";
import { addDays, nowMs, vnDate, vnIso } from "@/lib/time";
import type { IconName } from "@/components/icon";

export type TodoItem = { id: string; title: string; sub?: string; href: string };
export type TodoGroup = { key: string; icon: IconName; color: string; title: string; items: TodoItem[] };

/** Việc cần xử lý của người đang đăng nhập (chỉ các nhóm họ có quyền; dữ liệu đã lọc theo RLS). */
export async function getTodo(session: Session): Promise<TodoGroup[]> {
  const coachId = session.coach.id;
  const t = await teachingFor(session);
  const Z = session.base;
  const today = vnDate();
  const groups: TodoGroup[] = [];

  if (can(session, "tuyen-sinh") || can(session, "xac-nhan-xep-lop")) {
    const leads = await getLeads(coachId);
    if (can(session, "xac-nhan-xep-lop")) {
      const waiting = leads.filter((l) => l.status === "da-chot" && !l.ops_confirmed_at);
      groups.push({
        key: "cho-duyet", icon: "inbox", color: "indigo", title: "Đăng ký chờ xác nhận xếp lớp",
        items: waiting.map((l) => ({ id: l.id, title: l.full_name, sub: l.interests.join(", ") || undefined, href: `${Z}/nhu-cau?id=${l.id}#chi-tiet` })),
      });
    }
    if (can(session, "tuyen-sinh")) {
      // Ô "Báo khi nhu cầu quá 24 giờ chưa gọi" (Cài đặt › Phân quyền): tắt thì không có nhóm này (database cũng không gửi email).
      if (getSettings(session.coach.settings).lead_assign.alert_24h)
      groups.push({
        key: "qua-24h", icon: "inbox", color: "pink", title: "Nhu cầu quá 24 giờ chưa gọi",
        items: leads.filter((l) => isOverdue(l)).map((l) => ({ id: l.id, title: l.full_name, sub: l.phone, href: `${Z}/nhu-cau?id=${l.id}#chi-tiet` })),
      });
      groups.push({
        key: "nhac-lai", icon: "clock", color: "amber", title: "Nhu cầu đến hẹn nhắc lại",
        items: leads
          // Danh sách chờ có hẹn nhắc lại (gọi lại khi có lớp) cũng vào đây.
          .filter((l) => l.remind_on && l.remind_on <= today && (OPEN_STATUSES.includes(l.status) || l.status === "danh-sach-cho"))
          .map((l) => ({ id: l.id, title: l.full_name, sub: `Hẹn ${l.remind_on!.split("-").reverse().join("/")}`, href: `${Z}/nhu-cau?id=${l.id}#chi-tiet` })),
      });
    }
  }

  if (can(session, "xac-nhan-tien") || can(session, "tuyen-sinh")) {
    const offers = await (await moneyDb(coachId)).offersOpen();
    if (can(session, "xac-nhan-tien")) {
      groups.push({
        key: "bao-chuyen", icon: "wallet", color: "emerald", title: "Học viên báo đã chuyển khoản, chờ xác nhận",
        items: offers.filter((o) => o.status === "da-bao").map((o) => ({ id: o.id, title: o.title, sub: `${o.memo}${o.bank_amount && o.bank_amount >= o.pay_now ? " · ngân hàng đã nhận" : o.proof_path ? " · có ảnh" : ""}`, href: `${Z}/nhu-cau?id=${o.lead_id}#chi-tiet` })),
      });
    }
    if (can(session, "tuyen-sinh")) {
      groups.push({
        key: "offer-het-han", icon: "clock", color: "amber", title: "Offer đã hết hạn — gia hạn hoặc huỷ",
        items: offers
          .filter((o) => o.status === "cho" && o.expires_on != null && o.expires_on < today)
          .map((o) => ({ id: o.id, title: o.title, sub: `Hết hạn ${o.expires_on!.split("-").reverse().join("/")}`, href: `${Z}/nhu-cau?id=${o.lead_id}#chi-tiet` })),
      });
    }
  }

  if (session.roles.includes("chu")) {
    const prev = shiftMonth(today.slice(0, 7), -1);
    const closed = await (await splitDb(coachId)).closedMonths();
    const [py, pm] = prev.split("-");
    groups.push({
      key: "chua-chot-thang", icon: "wallet", color: "emerald", title: "Tháng trước chưa chốt chia tiền",
      items: closed.includes(prev) ? [] : [{ id: prev, title: `Tháng ${pm}/${py}`, sub: "Kiểm tra rồi bấm Chốt tháng", href: `${Z}/tai-chinh/chia-tien?thang=${prev}` }],
    });
    // "Khoản đã chốt chưa trả" đã bỏ (05/12/2026): chỉ Admin NexusZone chuyển tiền và đánh dấu đã trả (phần mềm Admin),
    // Quản lý đào tạo không làm được gì với việc này nên không đưa vào chuông.
  }

  if (can(session, "diem-danh")) {
    const recent = await t.sessionsBetween(vnIso(addDays(today, -14), "00:00"), vnIso(addDays(today, 1), "00:00"));
    const past = recent.filter((s) => s.kind === "day" && s.status !== "huy" && new Date(s.ends_at).getTime() < nowMs());
    const feedback = await t.feedbackOfSessions(past.map((s) => s.id));
    const attendance = past.length ? await t.attendanceOfSessions(past.map((s) => s.id)) : [];
    const label = (s: (typeof past)[number]) => `${s.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`;
    const when = (iso: string) => vnDate(iso).split("-").reverse().slice(0, 2).join("/");
    groups.push({
      key: "chua-diem-danh", icon: "check", color: "cyan", title: "Buổi đã qua chưa điểm danh",
      items: past.filter((s) => s.status !== "da-day").map((s) => ({ id: s.id, title: label(s), sub: when(s.starts_at), href: `${Z}/lich-day/${s.id}` })),
    });
    groups.push({
      key: "chua-nhan-xet", icon: "pen", color: "indigo", title: "Buổi đã dạy chưa nhận xét đủ",
      items: past
        .filter((s) => {
          const present = attendance.filter((a) => a.session_id === s.id && a.status === "co-mat");
          return present.some((a) => !feedback.some((f) => f.session_id === s.id && f.student_id === a.student_id));
        })
        .map((s) => ({ id: s.id, title: label(s), sub: when(s.starts_at), href: `${Z}/lich-day/${s.id}#nhan-xet` })),
    });
  }

  if (can(session, "hoc-vien-sua")) {
    const [enrollments, students, attendance] = await Promise.all([t.enrollments(), t.students(), t.attendanceAll()]);
    const active = enrollments.filter((e) => e.status === "dang-hoc" && e.sessions_total != null);
    const classOfSession = new Map((await t.sessionsOfClasses([...new Set(active.map((e) => e.class_id))])).filter((s) => s.status !== "huy").map((s) => [s.id, s.class_id]));
    groups.push({
      key: "goi-sap-het", icon: "clock", color: "amber", title: "Gói sắp hết / đã hết buổi (còn ≤ 2)",
      items: active
        .map((e) => ({ e, left: sessionsLeft(e.sessions_total, attendanceOf(e, attendance, (sid) => classOfSession.get(sid))) }))
        .filter((x) => x.left != null && x.left <= 2)
        .map(({ e, left }) => ({ id: e.id, title: students.find((s) => s.id === e.student_id)?.full_name ?? "Học viên", sub: left === 0 ? "Hết buổi · mời học tiếp hoặc tốt nghiệp" : `Còn ${left} buổi`, href: `${Z}/hoc-vien/${e.student_id}` })),
    });
  }

  return groups;
}
