import { CoachCard } from "@/components/coach-card";
import { getCoach, getTeam } from "@/lib/data";

export const revalidate = 60;
export const metadata = { title: "Đội ngũ coach" };

export default async function DoiNguPage() {
  const [coach, team] = await Promise.all([getCoach(), getTeam()]);
  return (
    <div className="grid gap-4">
      <section className="card">
        <h2 className="h2">Đội ngũ coach</h2>
        <p className="text-[15px] text-muted">
          Các coach đang dạy tại {coach?.display_name ?? "trung tâm"}. Bấm vào từng coach để xem hồ sơ, phong cách giảng dạy và kinh nghiệm.
        </p>
      </section>
      {team.length === 0 ? (
        <div className="card text-muted">Trung tâm đang cập nhật đội ngũ coach.</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {team.map((t) => <CoachCard key={t.id} t={t} />)}
        </div>
      )}
    </div>
  );
}
