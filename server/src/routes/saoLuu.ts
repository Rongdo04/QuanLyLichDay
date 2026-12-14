import { Router } from 'express';
import { khoiPhuc, taoGoiDuLieu, tenGoiDuLieu } from '../services/khoiPhuc.js';
import { dsBanSaoLuu, saoLuuNgay, thuMucSaoLuu } from '../services/saoLuu.js';
import { LoiApp } from '../utils/loi.js';
import { upload } from '../utils/taiLen.js';

export const saoLuuRouter = Router();

saoLuuRouter.get('/', (_req, res) => {
  res.json({ thu_muc: thuMucSaoLuu(), ban: dsBanSaoLuu() });
});

saoLuuRouter.post('/', (_req, res) => {
  res.status(201).json(saoLuuNgay());
});

// Tải toàn bộ dữ liệu của người đang dùng về máy (.zip) để mang sang máy khác
saoLuuRouter.get('/tai-ve', (_req, res) => {
  const ten = tenGoiDuLieu();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${ten}"`);
  res.send(taoGoiDuLieu());
});

// Khôi phục từ file .zip đã tải về hoặc file .db sao lưu cũ (thay toàn bộ dữ liệu hiện tại)
saoLuuRouter.post('/khoi-phuc', upload.single('file', 200), (req, res) => {
  if (!req.file) throw new LoiApp(400, 'Chưa chọn file dữ liệu');
  res.json(khoiPhuc(req.file.buffer));
});
