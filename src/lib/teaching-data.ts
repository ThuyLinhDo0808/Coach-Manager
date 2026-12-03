import "server-only";
import type { Role } from "@/lib/permissions";
import { serverClient } from "@/lib/supabase/server";
import type { Attendance, ClassRow, Enrollment, Feedback, FreeSlot, Makeup, SessionRow, Student } from "@/lib/teaching";
import type { Venue } from "@/lib/types";

type Db = Awaited<ReturnType<typeof serverClient>>;
const must = <T,>(r: { data: T | null; error: unknown }): T => {
  if (r.error) throw r.error;
  return r.data as T;
};

export async function teachingDb(coachId: string) {
  const db: Db = await serverClient();
  return {
    db,
    classes: async () => must(await db.from("classes").select("*").eq("coach_id", coachId).order("created_at", { ascending: false })) as ClassRow[],
    classById: async (id: string) => must(await db.from("classes").select("*").eq("coach_id", coachId).eq("id", id).maybeSingle()) as ClassRow | null,
    venues: async () => must(await db.from("venues").select("*").eq("coach_id", coachId).order("sort")) as Venue[],
    courses: async () =>
      must(await db.from("courses").select("id, title, kind, session_count, minutes_per_session, max_students, price_full, curriculum").eq("coach_id", coachId).order("sort")) as {
        id: string; title: string; kind: string | null; session_count: number | null; minutes_per_session: number | null; max_students: number | null; price_full: number | null;
        curriculum: { title: string; content: string }[];
      }[],
    sessionsBetween: async (from: string, to: string) =>
      must(await db.from("class_sessions").select("*").eq("coach_id", coachId).gte("starts_at", from).lt("starts_at", to).order("starts_at")) as SessionRow[],
    /** Buổi người này dạy hoặc làm trợ giảng trong khoảng thời gian. */
    sessionsOfPerson: async (userId: string, from: string, to: string) =>
      must(
        await db.from("class_sessions").select("*").eq("coach_id", coachId).or(`teacher_id.eq.${userId},assistant_id.eq.${userId}`).gte("starts_at", from).lt("starts_at", to).order("starts_at"),
      ) as SessionRow[],
    sessionsOfClass: async (classId: string) =>
      must(await db.from("class_sessions").select("*").eq("coach_id", coachId).eq("class_id", classId).order("starts_at")) as SessionRow[],
    sessionsOfClasses: async (classIds: string[]) =>
      classIds.length
        ? (must(await db.from("class_sessions").select("*").eq("coach_id", coachId).in("class_id", classIds).order("starts_at")) as SessionRow[])
        : [],
    sessionById: async (id: string) => must(await db.from("class_sessions").select("*").eq("coach_id", coachId).eq("id", id).maybeSingle()) as SessionRow | null,
    students: async () => must(await db.from("students").select("*").eq("coach_id", coachId).order("full_name")) as Student[],
    studentById: async (id: string) => must(await db.from("students").select("*").eq("coach_id", coachId).eq("id", id).maybeSingle()) as Student | null,
    studentsByIds: async (ids: string[]) =>
      ids.length ? (must(await db.from("students").select("*").eq("coach_id", coachId).in("id", ids).order("full_name")) as Student[]) : [],
    enrollments: async () => must(await db.from("enrollments").select("*").eq("coach_id", coachId)) as Enrollment[],
    enrollmentsOfClass: async (classId: string) => must(await db.from("enrollments").select("*").eq("coach_id", coachId).eq("class_id", classId)) as Enrollment[],
    enrollmentsOfStudent: async (studentId: string) => must(await db.from("enrollments").select("*").eq("coach_id", coachId).eq("student_id", studentId)) as Enrollment[],
    attendanceOfSessions: async (ids: string[]) =>
      ids.length ? (must(await db.from("attendance").select("*").in("session_id", ids)) as Attendance[]) : [],
    /** Danh sách học viên của buổi (tên, buổi đã dùng, điểm danh) — không có SĐT, học phí, ghi chú. */
    roster: async (sessionId: string) =>
      must(await db.rpc("session_roster", { p_session: sessionId })) as { student_id: string; full_name: string; sessions_total: number | null; used: number; attendance: string | null; makeup?: boolean }[],
    members: async () =>
      must(await db.from("coach_members").select("user_id, role, roles, display_name").eq("coach_id", coachId).order("created_at")) as {
        user_id: string; role: string; roles: string[] | null; display_name: string | null;
      }[],
    // "*" để vẫn chạy khi database chưa có cột note / by_student (học viên tự báo nghỉ).
    attendanceOfSession: async (sessionId: string) => must(await db.from("attendance").select("*").eq("session_id", sessionId)) as Attendance[],
    attendanceOfStudent: async (studentId: string) => must(await db.from("attendance").select("*").eq("coach_id", coachId).eq("student_id", studentId)) as Attendance[],
    attendanceAll: async () => must(await db.from("attendance").select("*").eq("coach_id", coachId)) as Attendance[],
    feedbackOfSession: async (sessionId: string) => must(await db.from("session_feedback").select("*").eq("session_id", sessionId)) as Feedback[],
    feedbackOfStudent: async (studentId: string) => must(await db.from("session_feedback").select("*").eq("coach_id", coachId).eq("student_id", studentId)) as Feedback[],
    /** Điểm kỹ năng của mọi nhận xét (cho trang Tiến độ kỹ năng). */
    feedbackScoresAll: async () =>
      must(await db.from("session_feedback").select("session_id, student_id, scores").eq("coach_id", coachId).limit(20000)) as { session_id: string; student_id: string; scores: Feedback["scores"] }[],
    feedbackOfSessions: async (sessionIds: string[]) =>
      sessionIds.length ? (must(await db.from("session_feedback").select("session_id, student_id").in("session_id", sessionIds)) as { session_id: string; student_id: string }[]) : [],
    freeSlots: async () => must(await db.from("free_slots").select("*").eq("coach_id", coachId).order("weekday").order("start_time")) as FreeSlot[],
    /** Lượt học bù (rỗng khi database chưa chạy migration học bù). */
    makeupsOfStudent: async (studentId: string) => {
      const r = await db.from("makeups").select("*").eq("coach_id", coachId).eq("student_id", studentId).order("created_at");
      return (r.error ? [] : r.data) as Makeup[];
    },
    sessionsByIds: async (ids: string[]) =>
      ids.length ? (must(await db.from("class_sessions").select("*").eq("coach_id", coachId).in("id", ids).order("starts_at")) as SessionRow[]) : [],
    videos: async () => must(await db.from("videos").select("id, title").eq("coach_id", coachId).order("sort")) as { id: string; title: string }[],
  };
}

/**
 * Dữ liệu dạy học theo phiên. Ở khu Coach, chỉ lấy phần người này dạy / được phân
 * (lớp mình là coach chính, trợ giảng hoặc có buổi đứng lớp; học viên của các lớp đó) —
 * kể cả khi họ là quản lý và database cho đọc hết.
 */
export type TeachingDb = Awaited<ReturnType<typeof teachingDb>>;

export async function teachingFor(session: { coach: { id: string }; zone: string; userId: string }): Promise<TeachingDb> {
  const t = await teachingDb(session.coach.id);
  if (session.zone !== "coach") return t;
  const me = session.userId;
  const scope = cacheOnce(async () => {
    const [classes, sessions] = await Promise.all([
      t.db.from("classes").select("id, main_coach_id, assistant_id").eq("coach_id", session.coach.id),
      t.db.from("class_sessions").select("class_id").eq("coach_id", session.coach.id).or(`teacher_id.eq.${me},assistant_id.eq.${me}`),
    ]);
    const classIds = new Set<string>([
      ...((classes.data ?? []) as { id: string; main_coach_id: string | null; assistant_id: string | null }[])
        .filter((c) => c.main_coach_id === me || c.assistant_id === me)
        .map((c) => c.id),
      ...((sessions.data ?? []) as { class_id: string | null }[]).map((x) => x.class_id).filter((x): x is string => Boolean(x)),
    ]);
    const { data: enr } = classIds.size
      ? await t.db.from("enrollments").select("student_id").eq("coach_id", session.coach.id).in("class_id", [...classIds])
      : { data: [] };
    const studentIds = new Set(((enr ?? []) as { student_id: string }[]).map((e) => e.student_id));
    return { classIds, studentIds };
  });
  const mineSession = async (s: SessionRow) =>
    s.teacher_id === me || s.assistant_id === me || (s.class_id != null && (await scope()).classIds.has(s.class_id));
  const filterSessions = async (rows: SessionRow[]) => {
    const keep = await Promise.all(rows.map(mineSession));
    return rows.filter((_, i) => keep[i]);
  };
  return {
    ...t,
    classes: async () => {
      const { classIds } = await scope();
      return (await t.classes()).filter((c) => classIds.has(c.id));
    },
    classById: async (id: string) => ((await scope()).classIds.has(id) ? t.classById(id) : null),
    sessionsBetween: async (from: string, to: string) => filterSessions(await t.sessionsBetween(from, to)),
    sessionById: async (id: string) => {
      const s = await t.sessionById(id);
      return s && (await mineSession(s)) ? s : null;
    },
    students: async () => {
      const { studentIds } = await scope();
      return (await t.students()).filter((x) => studentIds.has(x.id));
    },
    studentById: async (id: string) => ((await scope()).studentIds.has(id) ? t.studentById(id) : null),
    enrollments: async () => {
      const { classIds } = await scope();
      return (await t.enrollments()).filter((e) => e.class_id != null && classIds.has(e.class_id));
    },
  };
}

function cacheOnce<T>(fn: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => (p ??= fn());
}

export type Person = { id: string; name: string; roles: Role[] };

/** Thành viên đội kèm vai trò (để chọn coach dạy, trợ giảng, người chốt). */
export function peopleOf(members: { user_id: string; role: string; roles: string[] | null; display_name: string | null }[]): Person[] {
  return members.map((m) => ({
    id: m.user_id,
    name: m.display_name ?? "Thành viên",
    roles: (m.roles?.length ? m.roles : m.role === "owner" ? ["chu", "coach"] : [m.role]) as Role[],
  }));
}
export const withRole = (people: Person[], ...roles: Role[]) => people.filter((p) => p.roles.some((r) => roles.includes(r)));
