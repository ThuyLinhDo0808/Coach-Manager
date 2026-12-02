"use client";

import { useLocal } from "@/lib/use-local";
import { TickRing } from "@/components/tick-ring";


/** Mục tiêu buổi học mỗi tuần (mẫu Tutelo "Weekly goal") — học viên tự đặt, lưu trên máy này. */
export function WeekGoal({ done }: { done: number }) {
  const [saved, setGoal] = useLocal("nz-hv-muc-tieu-tuan", 2);
  const goal = saved >= 1 && saved <= 7 ? saved : 2;
  const change = (v: number) => setGoal(Math.max(1, Math.min(7, v)));
  const pct = Math.min(100, Math.round((done / goal) * 100));
  return (
    <div>
      <TickRing pct={pct} label={`${done}/${goal}`} sub="buổi tuần này" />
      <div className="mt-4 flex items-center justify-center gap-2">
        <button type="button" className="iconbtn" onClick={() => change(goal - 1)} aria-label="Giảm mục tiêu">
          −
        </button>
        <span className="text-[13.5px]">
          Mục tiêu <b className="num">{goal}</b> buổi / tuần
        </span>
        <button type="button" className="iconbtn" onClick={() => change(goal + 1)} aria-label="Tăng mục tiêu">
          +
        </button>
      </div>
      <p className="sub mt-2 text-center">{done >= goal ? "Đạt mục tiêu tuần này rồi, giỏi lắm!" : `Còn ${goal - done} buổi nữa là đạt mục tiêu.`}</p>
    </div>
  );
}
