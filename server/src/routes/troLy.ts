import { Router } from 'express';
import { layKhongGian } from '../db/connection.js';
import { nhaCungCapTroLy } from '../services/aiSoanCau.js';
import { hoiTroLy } from '../services/troLy/troLy.js';
import { bocAsync, LoiApp } from '../utils/loi.js';
import { z } from '../utils/zod.js';

// Trợ lý AI hỏi đáp về lịch dạy và tiền. Lịch sử chat do trình duyệt giữ, server không lưu.

const SO_CAU_MOI_PHUT = 15; // mọi tài khoản dùng chung key trong .env
const daHoi = new Map<number, number[]>();

function kiemTraLuot() {
  const id = layKhongGian()?.nguoiDungId ?? 0;
  const bayGio = Date.now();
  const ds = (daHoi.get(id) ?? []).filter((t) => bayGio - t < 60_000);
  if (ds.length >= SO_CAU_MOI_PHUT) throw new LoiApp(429, 'Hỏi nhanh quá, chờ một phút rồi hỏi tiếp nhé.');
  ds.push(bayGio);
  daHoi.set(id, ds);
}

// Dùng trong test
export function xoaLuotHoi() {
  daHoi.clear();
}

const schemaHoi = z.object({
  cau_hoi: z.string().trim().min(1, 'Câu hỏi không được để trống').max(2000, 'Câu hỏi quá dài'),
  lich_su: z
    .array(z.object({ vai: z.enum(['nguoi_dung', 'tro_ly']), noi_dung: z.string().max(8000) }))
    .max(40)
    .default([]),
});

export const troLyRouter = Router();

troLyRouter.get('/', (_req, res) => {
  const { ten, bien_moi_truong, khoa } = nhaCungCapTroLy();
  res.json({ co_khoa: !!khoa, ten, bien_moi_truong });
});

troLyRouter.post(
  '/',
  bocAsync(async (req, res) => {
    const d = schemaHoi.parse(req.body);
    kiemTraLuot();
    // Chỉ gửi kèm 20 tin gần nhất cho gọn
    res.json(await hoiTroLy(d.lich_su.slice(-20), d.cau_hoi));
  }),
);
