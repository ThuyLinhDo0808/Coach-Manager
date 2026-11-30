import QRCode from "qrcode";
import { checkinCode } from "@/app/quan-ly/_actions/teaching";
import { CopyButton } from "@/components/copy-button";

/**
 * Điểm danh bằng QR ở trang buổi học: học viên quét mã → khu học viên → "Tôi có mặt".
 * Nhận từ 30 phút trước giờ học tới 30 phút sau giờ kết thúc; đổi mã nếu ảnh QR bị gửi ra ngoài.
 */
export async function CheckinQr({ sessionId, code, url, checkedIn, total, active }: { sessionId: string; code: string | null; url: string | null; checkedIn: number; total: number; active: boolean }) {
  const svg = url ? await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;
  return (
    <details className="card mb-4" open={Boolean(code) && active}>
      <summary className="cursor-pointer font-bold">
        Điểm danh bằng QR{code ? ` · ${checkedIn}/${total} học viên đã quét` : ""}
      </summary>
      {!code ? (
        <div className="mt-2 grid gap-2">
          <p className="text-[13px] text-muted">Tạo mã rồi đưa học viên quét bằng điện thoại (đã liên kết tài khoản NexusZone). Học viên bấm “Tôi có mặt” là được điểm danh; bạn vẫn sửa được như thường.</p>
          <form action={checkinCode}>
            <input type="hidden" name="session_id" value={sessionId} />
            <button className="btn navy w-fit">Tạo mã QR điểm danh</button>
          </form>
        </div>
      ) : (
        <div className="mt-3 grid items-center gap-4 md:grid-cols-[240px_1fr]">
          {svg && <div className="mx-auto w-[240px] max-w-full rounded-[18px] border border-line bg-white p-3" role="img" aria-label="Mã QR điểm danh" dangerouslySetInnerHTML={{ __html: svg }} />}
          <div className="grid gap-2 text-[13px]">
            <div>Mã: <b className="num text-[18px] tracking-widest">{code}</b></div>
            <p className="text-muted">Mở từ 30 phút trước giờ học tới 30 phút sau giờ kết thúc. Học viên quét → đăng nhập khu học viên (nếu chưa) → bấm “Tôi có mặt”. Người tự điểm danh có nhãn “Quét QR” trong danh sách.</p>
            <div className="flex flex-wrap gap-2">
              {url && <CopyButton text={url} label="Sao chép link" className="btn sm ghost" />}
              <form action={checkinCode}>
                <input type="hidden" name="session_id" value={sessionId} />
                <input type="hidden" name="rotate" value="1" />
                <button className="btn sm ghost" title="Mã cũ hết tác dụng">Đổi mã</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </details>
  );
}
