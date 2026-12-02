import type { Member } from "@/lib/types";

/** Người được ghi là người chốt: thành viên có vai trò sale hoặc quản lý. */
export const closerCandidates = (members: Member[]) =>
  members.filter((m) => (m.roles ?? [m.role === "owner" ? "chu" : m.role]).some((r) => r === "sale" || r === "quan-ly" || r === "chu"));

export function CloserSelect({
  members,
  defaultValue,
  name = "closer_id",
  plain = false,
  id,
}: {
  members: Member[];
  defaultValue?: string | null;
  name?: string;
  /** Chỉ hiện tên (ô đã có nhãn "Saler"). */
  plain?: boolean;
  id?: string;
}) {
  const list = closerCandidates(members);
  const def = list.some((m) => m.user_id === defaultValue) ? defaultValue! : "";
  return (
    <select id={id} name={name} required className="input" style={plain ? undefined : { height: 40 }} aria-label={plain ? undefined : "Người chốt"} defaultValue={def}>
      <option value="" disabled>{plain ? "Chọn…" : "Người chốt…"}</option>
      {list.map((m) => (
        <option key={m.user_id} value={m.user_id}>
          {`${plain ? "" : "Người chốt: "}${m.display_name ?? "Thành viên"}`}
        </option>
      ))}
    </select>
  );
}
