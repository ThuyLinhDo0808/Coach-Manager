"use client";

import { createLeadFull } from "@/app/quan-ly/nhu-cau/actions";
import { LeadForm } from "@/components/lead-form";
import { LEAD_ORIGINS } from "@/lib/types";

/**
 * Thêm nhu cầu ở khu quản lý: đúng form chuẩn 3 bước (Về bạn · Kinh nghiệm · Mong muốn) như form công khai,
 * người trực hotline / sale hỏi học viên từng mục; thêm ô Nguồn (Hotline, Facebook, Zalo…).
 */
export function NewLeadForm({ courses, cancelHref }: { courses: { id: string; title: string }[]; cancelHref: string }) {
  const origins = LEAD_ORIGINS.filter((o) => o.value !== "form" && o.value !== "nexuszone").map((o) => ({ value: o.value, label: o.label }));
  return (
    <section className="mb-5" aria-label="Thêm nhu cầu">
      <h2 className="h2">Thêm nhu cầu</h2>
      <LeadForm courses={courses} preselectedCourseId={null} submit={createLeadFull} staff={{ origins, cancelHref }} />
    </section>
  );
}
