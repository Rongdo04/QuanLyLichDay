import type { DuKien } from './sinhLich.js';

// Phát hiện lớp đổi lịch: tuần này có buổi rơi vào thứ / sáng-chiều mà các tuần trước không có.
// Dùng ở lịch trang Tổng quan (client gọi qua lib/nghiepVu.ts).

export interface BuoiTrongTuan {
  lop_id: number;
  tuan: string; // Thứ Hai của tuần, YYYY-MM-DD
  thu: number; // 2..7, Chủ nhật = 8
  buoi: DuKien;
}

export type MauTuan = Partial<Record<number, DuKien>>;

export interface DoiLich {
  lop_id: number;
  tuan: string;
  truoc: MauTuan; // lịch của tuần có dạy gần nhất trước đó
  sau: MauTuan;
}

const SO_TUAN_SO_SANH = 3;

const oCua = (m: MauTuan) => Object.entries(m).flatMap(([thu, b]) => [...b!].map((x) => thu + x));

// `tuanDau`: tuần đầu tiên của từng lớp. Tuần đầu thường thiếu buổi (bắt đầu giữa tuần) nên tuần hai
// có thêm buổi không coi là đổi lịch.
export function timDoiLich(ds: BuoiTrongTuan[], tuanDau: Map<number, string>): DoiLich[] {
  const theoLop = new Map<number, Map<string, MauTuan>>();
  for (const b of ds) {
    if (!theoLop.has(b.lop_id)) theoLop.set(b.lop_id, new Map());
    const cacTuan = theoLop.get(b.lop_id)!;
    if (!cacTuan.has(b.tuan)) cacTuan.set(b.tuan, {});
    cacTuan.get(b.tuan)![b.thu] = b.buoi;
  }
  const kq: DoiLich[] = [];
  for (const [lop_id, cacTuan] of theoLop) {
    const tuan = [...cacTuan.keys()].sort();
    for (let i = 1; i < tuan.length; i++) {
      // So với vài tuần gần nhất gộp lại: tuần nghỉ lễ thiếu buổi, tuần sau dạy lại bình thường thì không báo
      const cu = new Set(tuan.slice(Math.max(0, i - SO_TUAN_SO_SANH), i).flatMap((t) => oCua(cacTuan.get(t)!)));
      const moi = oCua(cacTuan.get(tuan[i])!);
      if (moi.every((o) => cu.has(o))) continue;
      if (i === 1 && tuan[0] === tuanDau.get(lop_id) && [...cu].every((o) => moi.includes(o))) continue;
      kq.push({ lop_id, tuan: tuan[i], truoc: cacTuan.get(tuan[i - 1])!, sau: cacTuan.get(tuan[i])! });
    }
  }
  return kq;
}
