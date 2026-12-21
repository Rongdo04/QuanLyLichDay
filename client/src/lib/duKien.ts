import type { Buoi, DuKien } from '../api/types';
import { soThu } from './format';
import { docLichDoi, lichVaoNgay, phanTichLichPhanCong, type LichCuaLop } from './nghiepVu';

// Buổi dự kiến của một ngày: lấy theo ngày đó nếu đã lưu (ngày sinh bằng trình sinh lịch);
// ngày nhập từ Excel cũ / thêm lẻ chưa có thì suy theo lịch tuần, rồi theo "Lịch phân công" của lớp.
export function duKienCuaBuoi(
  b: Pick<Buoi, 'ngay' | 'du_kien'>,
  lop?: LichCuaLop | null,
): DuKien | null {
  if (b.du_kien) return b.du_kien;
  if (!lop) return null;
  const thu = soThu(b.ngay);
  const lich = lichVaoNgay(lop, b.ngay)[thu];
  // Đang ở giai đoạn đã đổi lịch thì không suy theo "Lịch phân công" (mô tả lịch ban đầu)
  if (lich || docLichDoi(lop.lich_doi).some((d) => d.tu <= b.ngay)) return lich ?? null;
  return phanTichLichPhanCong(lop.lich_phan_cong).thu[thu] ?? null;
}

export const coSang = (d: DuKien | null) => d === 'S' || d === 'SC';
export const coChieu = (d: DuKien | null) => d === 'C' || d === 'SC';
