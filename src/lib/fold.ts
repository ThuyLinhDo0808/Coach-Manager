/** Chuỗi để tìm không dấu, không phân biệt hoa thường ("Đỗ Ngọc" → "do ngoc"). */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
