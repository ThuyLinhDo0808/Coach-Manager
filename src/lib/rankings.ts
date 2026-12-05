import "server-only";
import type { Session } from "@/lib/auth";
import { monthRange } from "@/lib/money";
import { getCourseOptions } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { vnDate, vnIso } from "@/lib/time";

export type CoachRank = { id: string; name: string; classes: number; sessions: number };
export type CourseRank = { name: string; classes: number; sessions: number };
export type FavRank = { id: string; name: string; avg: number; n: number };

/**
 * Xếp hạng một tháng (Tổng quan › Nổi bật tháng này, Thống kê › Bảng xếp hạng):
 * - HLV dạy nhiều nhất: số khoá (lớp) có buổi HLV đó đứng lớp trong tháng, rồi số buổi;
 * - Khoá dạy nhiều nhất: số lớp của từng khoá học có buổi trong tháng;
 * - HLV được yêu thích nhất: sao "Coach" trung bình trong các đánh giá khoá học viên gửi trong tháng (student_reviews;
 *   thiếu người dạy thì lấy coach chính của lớp). Chủ sản phẩm 05/12/2026: chỉ còn một cách chấm sao coach.
 * Không tính buổi huỷ và buổi học thử.
 */
export async function monthRankings(session: Session, month: string): Promise<{ coaches: CoachRank[]; courses: CourseRank[]; favorites: FavRank[] }> {
  const t = await teachingFor(session);
  const { from, to } = monthRange(month);
  const [sessions, classes, members, courseList] = await Promise.all([
    t.sessionsBetween(vnIso(from, "00:00"), vnIso(to, "00:00")),
    t.classes(),
    t.members(),
    getCourseOptions(session.coach.id),
  ]);
  const { data, error } = await (await serverClient())
    .from("student_reviews")
    .select("staff_user_id, class_id, coach_stars")
    .eq("coach_id", session.coach.id)
    .not("coach_stars", "is", null)
    .gte("created_at", vnIso(from, "00:00"))
    .lt("created_at", vnIso(to, "00:00"));
  const ratings = (error ? [] : data) as { staff_user_id: string | null; class_id: string | null; coach_stars: number }[];

  const people = peopleOf(members);
  const classOf = (id: string | null) => classes.find((c) => c.id === id);
  const live = sessions.filter((s) => s.status !== "huy" && s.kind !== "hoc-thu" && vnDate(s.starts_at) >= from && vnDate(s.starts_at) < to);
  const teacherOf = (s: (typeof live)[number]) => s.teacher_id ?? classOf(s.class_id)?.main_coach_id ?? null;

  const coaches = withRole(people, "coach")
    .map((p) => {
      const mine = live.filter((s) => teacherOf(s) === p.id);
      return { id: p.id, name: p.name, classes: new Set(mine.map((s) => s.class_id).filter(Boolean)).size, sessions: mine.length };
    })
    .sort((a, b) => b.classes - a.classes || b.sessions - a.sessions);

  const courseName = (classId: string | null) => {
    const c = classOf(classId);
    return c?.program ?? courseList.find((x) => x.id === c?.course_id)?.title ?? "Khác";
  };
  const byCourse = new Map<string, { classes: Set<string>; sessions: number }>();
  for (const s of live) {
    if (!s.class_id) continue;
    const k = courseName(s.class_id);
    const x = byCourse.get(k) ?? { classes: new Set<string>(), sessions: 0 };
    x.classes.add(s.class_id);
    x.sessions++;
    byCourse.set(k, x);
  }
  const courses = [...byCourse.entries()].map(([name, x]) => ({ name, classes: x.classes.size, sessions: x.sessions })).sort((a, b) => b.classes - a.classes || b.sessions - a.sessions);

  const stars = new Map<string, { sum: number; n: number }>();
  for (const r of ratings) {
    const who = r.staff_user_id ?? classOf(r.class_id)?.main_coach_id ?? null;
    if (!who) continue;
    const x = stars.get(who) ?? { sum: 0, n: 0 };
    stars.set(who, { sum: x.sum + r.coach_stars, n: x.n + 1 });
  }
  const favorites = [...stars.entries()]
    .map(([id, x]) => ({ id, name: people.find((p) => p.id === id)?.name ?? "Coach", avg: x.sum / x.n, n: x.n }))
    .sort((a, b) => b.avg - a.avg || b.n - a.n);

  return { coaches, courses, favorites };
}
