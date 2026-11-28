import { Icon } from "@/components/icon";

type Sections = {
  teaching_style: string[];
  strengths: { title: string; text: string }[];
  experience: { year: string; title: string; detail?: string }[];
};

/**
 * Các khối hồ sơ dùng chung cho trung tâm (Phương pháp đào tạo / Điểm mạnh / Hành trình)
 * và cho từng coach (Phong cách giảng dạy / Điểm mạnh / Kinh nghiệm).
 */
export function ProfileSections({ data, labels }: { data: Sections; labels: { style: string; strengths: string; experience: string } }) {
  return (
    <>
      {(data.teaching_style.length > 0 || data.strengths.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.teaching_style.length > 0 && (
            <section className="card">
              <h2 className="h2">{labels.style}</h2>
              <ul className="grid gap-2.5">
                {data.teaching_style.map((s) => (
                  <li key={s} className="flex items-start gap-2.5">
                    <Icon name="check" className="text-good" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {data.strengths.length > 0 && (
            <section className="card">
              <h2 className="h2">{labels.strengths}</h2>
              <div className="grid grid-cols-2 gap-2">
                {data.strengths.map((s) => (
                  <div key={s.title} className="soft">
                    <b>{s.title}</b>
                    <div className="text-[13px] text-faint">{s.text}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {data.experience.length > 0 && (
        <section className="card">
          <h2 className="h2">{labels.experience}</h2>
          <div>
            {data.experience.map((e, i) => (
              <div key={i} className={`flex items-start gap-3.5 py-2.5 ${i ? "divide-row" : ""}`}>
                <div className="num w-24 flex-none font-semibold text-faint">{e.year}</div>
                <div>
                  <b>{e.title}</b>
                  {e.detail && <div className="text-[13px] text-faint">{e.detail}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
