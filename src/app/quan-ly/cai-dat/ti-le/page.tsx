import { SettingsShell } from "@/components/settings/shell";
import { dong } from "@/lib/money";
import { requireOwner } from "@/lib/owner";
import { PARTY_LABEL, pct, splitAmount, type SplitRule } from "@/lib/split";
import { splitDb } from "@/lib/split-data";
import { peopleOf, teachingFor } from "@/lib/teaching-data";
import { dmy, vnDate } from "@/lib/time";

export const metadata = { title: "Tỉ lệ chia & cổ đông" };

const PARTS: { key: keyof Omit<SplitRule, "shareholders">; label: string; hint: string }[] = [
  { key: "sale_bp", label: "Sale (người chốt)", hint: "người chốt từng học viên × gói" },
  { key: "coach_bp", label: "Coach đứng lớp", hint: "người dạy thực tế, kể cả dạy thay" },
  { key: "reserve_bp", label: "Quỹ dự phòng", hint: "chi quảng cáo lấy từ quỹ này" },
  { key: "ops_bp", label: "Quỹ vận hành", hint: "nhận cả phần lẻ do làm tròn" },
  { key: "dev_bp", label: "Quỹ phát triển", hint: "phần mềm, phí nền tảng" },
];

export default async function TiLePage({ searchParams }: { searchParams: Promise<{ loi?: string; "da-luu"?: string }> }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const [rules, members] = await Promise.all([(await splitDb(session.coach.id)).rules(), (await teachingFor(session)).members()]);
  const people = peopleOf(members);
  const today = vnDate();
  const current = rules.find((r) => r.effective_from <= today) ?? rules[rules.length - 1] ?? null;
  // Ví dụ: 4 học viên, gói 10 buổi 3.000.000 → mỗi buổi đem chia 1.200.000.
  const example = current ? splitAmount(1200000, current, { saleId: null, coachId: null }) : [];

  return (
    <SettingsShell on="ti-le">
      {sp["da-luu"] && <div className="card text-[13px] font-semibold text-good" role="status">Đã lưu tỉ lệ. Các buổi từ ngày áp dụng (tháng chưa chốt) đã được tính lại.</div>}
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="card">
          <h2 className="h2">
            Đang áp dụng
            {current && <span className="text-[13px] font-medium text-faint">từ {dmy(current.effective_from, true)}</span>}
          </h2>
          {!current && <div className="text-muted">Chưa có tỉ lệ. Chạy migration chia tiền hoặc thêm tỉ lệ bên dưới.</div>}
          {current && (
            <>
              {PARTS.map((p) => (
                <div key={p.key} className="divide-row flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1"><b>{p.label}</b><div className="text-[13px] text-faint">{p.hint}</div></div>
                  <span className="num text-base font-extrabold">{pct(current[p.key])}%</span>
                </div>
              ))}
              {current.shareholders.map((s, i) => (
                <div key={i} className="divide-row flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <b>Cổ đông {s.name}</b>
                    <div className="text-[13px] text-faint">{s.user_id ? `tài khoản: ${people.find((p) => p.id === s.user_id)?.name ?? "thành viên"}` : "chưa gắn tài khoản — chưa xem được “Phần của tôi”"}</div>
                  </div>
                  <span className="num text-base font-extrabold">{pct(s.bp)}%</span>
                </div>
              ))}
            </>
          )}
        </div>
        {current && (
          <div className="card">
            <h2 className="h2">Ví dụ một buổi</h2>
            <p className="mb-2 text-[13px] text-muted">Gói 10 buổi 3.000.000 đ → 300.000 đ / buổi / học viên. Buổi có 4 học viên → đem chia {dong(1200000)}:</p>
            {example.map((p, i) => (
              <div key={i} className="flex justify-between py-1 text-[13px]">
                <span>{p.kind === "co-dong" ? `Cổ đông ${p.name}` : PARTY_LABEL[p.kind]}</span>
                <span className="num font-semibold">{dong(p.amount)}</span>
              </div>
            ))}
            <p className="mt-2 text-xs text-faint">Tiền sân / bóng không đem chia (học viên tự chịu, ghi thu hộ / chi hộ). Trợ giảng tính riêng, ngoài các phần này.</p>
          </div>
        )}
      </div>

      <div className="card text-[13px] text-muted" id="moi">
        <b className="text-ink">Tỉ lệ chia và danh sách cổ đông do Admin NexusZone đặt</b> trong phần mềm NexusZone Admin. Cần thay đổi thì nhắn Admin; tỉ lệ
        mới áp dụng cho các buổi từ ngày có hiệu lực, tháng đã chốt giữ nguyên số cũ.
      </div>

      {rules.length > 0 && (
        <div className="card">
          <h2 className="h2">Lịch sử tỉ lệ</h2>
          {rules.map((r) => (
            <div key={r.id} className="divide-row flex flex-wrap items-center gap-2.5 py-2.5 text-[13px]">
              <b className="w-[92px]">{dmy(r.effective_from, true)}</b>
              <span className="min-w-0 flex-1 text-muted">
                Sale {pct(r.sale_bp)} · Coach {pct(r.coach_bp)} · Dự phòng {pct(r.reserve_bp)} · Vận hành {pct(r.ops_bp)} · Phát triển {pct(r.dev_bp)}
                {r.shareholders.map((s) => ` · ${s.name} ${pct(s.bp)}`).join("")}
                {r.note ? ` — ${r.note}` : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </SettingsShell>
  );
}
