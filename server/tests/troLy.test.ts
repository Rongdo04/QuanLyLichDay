import type Database from 'better-sqlite3';
import { GenerateContentResponse, type Content, type GenerateContentConfig, type Tool } from '@google/genai';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { taoApp } from '../src/app.js';
import { chayTrongKhongGian, datDb, moDb } from '../src/db/connection.js';
import { xoaLuotHoi } from '../src/routes/troLy.js';
import { chayCongCu, datGoiMoHinhTroLy } from '../src/services/troLy/troLy.js';
import { thongKe } from '../src/services/thongKe.js';
import { danhMuc, duKienHoanThanh, LoiTruyVan, truyVanSoLieu } from '../src/services/troLy/soLieu.js';

let db: Database.Database;

// Seed có sẵn: địa điểm 1 = Thạch Thất (66), 2 = Chương Mỹ (75), 3 = Xuân Mai (0); 4 trường thuế mặc định 10%
function taoLop(d: Record<string, unknown>): number {
  const mac = { truong_id: 4, dia_diem_id: 1, ten_sheet: 'L', hoc_phan: 'HP', so_buoi_ke_hoach: null, don_gia: 400, trang_thai: 'dang_day' };
  const v = { ...mac, ...d };
  const cot = Object.keys(v);
  return Number(
    db.prepare(`INSERT INTO lop (${cot.join(',')}) VALUES (${cot.map((c) => '@' + c).join(',')})`).run(v).lastInsertRowid,
  );
}
function buoi(lopId: number, ngay: string, sang: number, chieu: number, x: { co_tien_dc?: number; du_kien?: string } = {}) {
  db.prepare('INSERT INTO buoi (lop_id, ngay, sang, chieu, co_tien_dc, du_kien) VALUES (?, ?, ?, ?, ?, ?)').run(
    lopId,
    ngay,
    sang,
    chieu,
    x.co_tien_dc ?? 1,
    x.du_kien ?? null,
  );
}

beforeEach(() => {
  db = moDb(':memory:');
  datDb(db);
});

describe('Semantic layer: số liệu đã dạy', () => {
  it('ví dụ trong SPEC: 10 ngày, 15 buổi × 400 + 10 ngày × 66 = 6.660 nghìn', () => {
    const id = taoLop({ ten_sheet: 'AutoCad_TT', so_buoi_ke_hoach: 15 });
    for (let i = 1; i <= 10; i++) buoi(id, `2026-10-${String(i).padStart(2, '0')}`, 1, i <= 5 ? 1 : 0);
    const r = truyVanSoLieu({});
    expect(r.dong).toEqual([
      { so_buoi: 15, tien_day: 6_000_000, tien_dc: 660_000, tien_nhan_ve: 6_660_000, thue: 600_000, tong_co_thue: 7_260_000 },
    ]);
  });

  it('khớp với trang Tổng quan cho dữ liệu nhiều trường, tính theo tiết, tắt DC, thuế khác nhau', () => {
    db.prepare('UPDATE truong SET thue = 0 WHERE id = 1').run();
    db.prepare('UPDATE truong SET thue = 8 WHERE id = 2').run();
    const a = taoLop({ truong_id: 1, dia_diem_id: 1, ten_sheet: 'A', don_gia: 400 });
    const b = taoLop({ truong_id: 2, dia_diem_id: 2, ten_sheet: 'B', don_gia: 80, tinh_theo: 'tiet', tiet_moi_buoi: 5 });
    const c = taoLop({ truong_id: 2, dia_diem_id: null, ten_sheet: 'C', don_gia: 333, da_thanh_toan: 1 });
    buoi(a, '2026-09-07', 1, 1);
    buoi(a, '2026-09-08', 1, 0, { co_tien_dc: 0 });
    buoi(a, '2026-10-02', 0, 0); // chưa dạy: không tính
    buoi(b, '2026-09-07', 0, 1);
    buoi(b, '2026-10-05', 1, 1);
    buoi(c, '2026-10-05', 1, 0);
    buoi(c, '2026-11-01', 0, 1);

    const tk = thongKe({});
    const sl = truyVanSoLieu({ nhom_theo: ['truong'] });
    for (const t of tk.truong) {
      const d = sl.dong.find((x) => String(x.truong).startsWith(t.ma + ' '))!;
      expect(d).toMatchObject({
        so_buoi: t.soBuoi,
        tien_day: t.tienDay * 1000,
        tien_dc: t.tienDc * 1000,
        tien_nhan_ve: t.tong * 1000,
        thue: t.tienThue * 1000,
        tong_co_thue: t.tongCoThue * 1000,
      });
    }
    const tong = truyVanSoLieu({}).dong[0];
    expect(tong.tong_co_thue).toBe(tk.tong.tongCoThue * 1000);
    // Lọc theo khoảng ngày cũng khớp
    const thang10 = thongKe({ tu: '2026-10-01', den: '2026-10-31' });
    expect(truyVanSoLieu({ loc: { tu: '2026-10-01', den: '2026-10-31' } }).dong[0].tien_nhan_ve).toBe(thang10.tong.tong * 1000);
    // Đã thanh toán
    expect(truyVanSoLieu({ loc: { da_thanh_toan: true } }).dong[0].tien_nhan_ve).toBe(tk.daThanhToan.tong * 1000);
  });

  it('nhóm theo địa điểm và tháng, sắp xếp, lọc tên không dấu', () => {
    const a = taoLop({ dia_diem_id: 1, ten_sheet: 'A' });
    const b = taoLop({ dia_diem_id: 2, ten_sheet: 'B' });
    buoi(a, '2026-09-07', 1, 1);
    buoi(a, '2026-10-07', 1, 0);
    buoi(b, '2026-10-08', 1, 0);
    buoi(b, '2026-10-09', 1, 0);
    const r = truyVanSoLieu({ chi_so: ['tien_dc', 'so_ngay_day'], nhom_theo: ['dia_diem', 'thang'] });
    expect(r.dong).toEqual([
      { dia_diem: 'Chương Mỹ', thang: '2026-10', tien_dc: 150_000, so_ngay_day: 2 },
      { dia_diem: 'Thạch Thất', thang: '2026-09', tien_dc: 66_000, so_ngay_day: 1 },
      { dia_diem: 'Thạch Thất', thang: '2026-10', tien_dc: 66_000, so_ngay_day: 1 },
    ]);
    const s = truyVanSoLieu({ chi_so: ['tien_dc'], nhom_theo: ['dia_diem'], sap_xep: { chi_so: 'tien_dc' }, gioi_han: 1 });
    expect(s.dong).toEqual([{ dia_diem: 'Chương Mỹ', tien_dc: 150_000 }]);
    expect(s.so_dong).toBe(2);
    expect(truyVanSoLieu({ chi_so: ['so_buoi'], loc: { dia_diem: 'chuong my' } }).dong).toEqual([{ so_buoi: 2 }]);
  });

  it('tên không khớp thì báo lỗi kèm danh sách để AI sửa; chỉ số lạ bị từ chối', () => {
    taoLop({ ten_sheet: 'A' });
    expect(() => truyVanSoLieu({ loc: { dia_diem: 'Hà Đông' } })).toThrow(LoiTruyVan);
    expect(() => truyVanSoLieu({ loc: { truong: 'XYZ' } })).toThrow(/HN/);
    expect(() => truyVanSoLieu({ chi_so: ['xoa_bang' as never] })).toThrow(/Chỉ số không hợp lệ/);
    expect(() => truyVanSoLieu({ chi_so: ['so_buoi'], sap_xep: { chi_so: 'tien_dc' } })).toThrow(LoiTruyVan);
  });

  it('danh mục đổi tiền ra đồng', () => {
    taoLop({ ten_sheet: 'A', don_gia: 80, tinh_theo: 'tiet', tiet_moi_buoi: 5 });
    const dm = danhMuc();
    expect(dm.dia_diem[0]).toMatchObject({ ten: 'Thạch Thất', tien_dc_moi_ngay: 66_000 });
    expect(dm.lop[0]).toMatchObject({ ten: 'A', gia_mot_buoi: 400_000, trang_thai: 'đang dạy' });
    expect(dm.truong.map((t) => t.ma)).toEqual(['GTCT', 'GTVT', 'DANGANH', 'HN']);
  });
});

describe('Dự kiến khi hoàn thành', () => {
  it('theo lịch đã sinh: đếm đúng ngày còn lại và tiền DC theo ngày', () => {
    const id = taoLop({ ten_sheet: 'A', so_buoi_ke_hoach: 6 });
    buoi(id, '2026-11-02', 1, 1); // đã dạy 2 buổi
    buoi(id, '2026-11-20', 0, 0, { du_kien: 'S' }); // quá khứ, chưa tích: bỏ qua
    buoi(id, '2026-12-01', 0, 0, { du_kien: 'SC' });
    buoi(id, '2026-12-02', 0, 0, { du_kien: 'C' });
    buoi(id, '2026-12-03', 0, 0, { du_kien: 'S', co_tien_dc: 0 });
    buoi(id, '2026-12-04', 0, 0, { du_kien: 'S' }); // đã đủ 4 buổi còn lại trước ngày này
    const r = duKienHoanThanh({}, '2026-12-01');
    expect(r.lop[0].con_lai).toEqual({ so_buoi: 4, so_ngay_du_kien: 3, tien_day: 1_600_000, tien_dc: 132_000, tien_dc_la_uoc_tinh: false });
    // Khi xong: 6 × 400 = 2.400 dạy + DC (1 ngày đã dạy + 2 ngày còn) = 198
    expect(r.lop[0].khi_xong).toEqual({ tien_day: 2_400_000, tien_nhan_ve: 2_598_000, thue: 240_000, tong_co_thue: 2_838_000 });
    expect(r.tong).toMatchObject({ so_lop: 1, so_buoi_con_lai: 4, da_nhan_ve: 866_000, khi_xong_tien_nhan_ve: 2_598_000 });
  });

  it('chưa có lịch thì ước tính DC theo số buổi trung bình mỗi ngày; lớp không có kế hoạch chỉ tính phần đã dạy', () => {
    const a = taoLop({ ten_sheet: 'A', so_buoi_ke_hoach: 10, dia_diem_id: 2 });
    buoi(a, '2026-11-02', 1, 1);
    buoi(a, '2026-11-03', 1, 1); // TB 2 buổi/ngày → còn 6 buổi ≈ 3 ngày
    const b = taoLop({ ten_sheet: 'B', so_buoi_ke_hoach: null });
    buoi(b, '2026-11-02', 1, 0);
    const r = duKienHoanThanh({}, '2026-12-01');
    expect(r.lop[0].con_lai).toMatchObject({ so_buoi: 6, so_ngay_du_kien: 3, tien_dc: 225_000, tien_dc_la_uoc_tinh: true });
    expect(r.lop[1]).toMatchObject({ ghi_chu: expect.stringContaining('chưa nhập số buổi'), con_lai: { so_buoi: 0, tien_day: 0 } });
  });

  it('chia theo trạng thái và lọc theo trường', () => {
    const a = taoLop({ truong_id: 1, ten_sheet: 'A', so_buoi_ke_hoach: 2, trang_thai: 'hoan_thanh' });
    buoi(a, '2026-11-02', 1, 1);
    taoLop({ truong_id: 4, ten_sheet: 'B', so_buoi_ke_hoach: 3 });
    const r = duKienHoanThanh({}, '2026-12-01');
    expect(Object.keys(r.theo_trang_thai)).toEqual(['đang dạy', 'hoàn thành']);
    expect(r.theo_trang_thai['hoàn thành'].so_buoi_con_lai).toBe(0);
    expect(r.theo_trang_thai['đang dạy'].con_lai_tien_day).toBe(1_200_000);
    expect(duKienHoanThanh({ truong: 'HN' }, '2026-12-01').lop.map((l) => l.lop)).toEqual(['B (HP)']);
  });
});

// ---------------------------------------------------------------------------
// Vòng gọi Gemini (mô hình giả)

function phanHoi(parts: Record<string, unknown>[], finishReason = 'STOP'): GenerateContentResponse {
  return Object.assign(new GenerateContentResponse(), { candidates: [{ content: { role: 'model', parts }, finishReason }] });
}

describe('Trợ lý: vòng gọi công cụ', () => {
  const app = taoApp({ boQuaDangNhap: true });
  const api = () => request(app);

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'AQ.thu-tro-ly';
    xoaLuotHoi();
  });
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    datGoiMoHinhTroLy(null);
  });

  it('gọi công cụ, nhận kết quả đúng, rồi trả lời; gửi kèm lịch sử và hướng dẫn', async () => {
    const id = taoLop({ ten_sheet: 'A', dia_diem_id: 2 });
    buoi(id, '2026-11-02', 1, 1);
    const daGui: { contents: Content[]; config: GenerateContentConfig }[] = [];
    datGoiMoHinhTroLy(async (khoa, contents, config) => {
      expect(khoa).toBe('AQ.thu-tro-ly');
      daGui.push({ contents: structuredClone(contents), config });
      if (daGui.length === 1)
        return phanHoi([{ functionCall: { id: 'g1', name: 'hoi_so_lieu', args: { chi_so: ['tien_dc'], nhom_theo: ['dia_diem'], loc: { tu: null } } } }]);
      return phanHoi([{ text: 'Tiền di chuyển ở Chương Mỹ là **75.000 đ**.' }]);
    });

    const r = await api()
      .post('/api/tro-ly')
      .send({ cau_hoi: 'Tiền đi lại Chương Mỹ?', lich_su: [{ vai: 'nguoi_dung', noi_dung: 'chào' }, { vai: 'tro_ly', noi_dung: 'Chào thầy' }] })
      .expect(200);
    expect(r.body.tra_loi).toContain('75.000');
    expect(r.body.cong_cu).toEqual([{ ten: 'hoi_so_lieu', tham_so: expect.objectContaining({ chi_so: ['tien_dc'] }) }]);

    // Lượt 1: lịch sử + câu hỏi; system prompt có ngày hôm nay và tài liệu hướng dẫn; có khai báo 3 công cụ
    expect(daGui[0].contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(String(daGui[0].config.systemInstruction)).toContain('Quy tắc tính tiền');
    expect((daGui[0].config.tools![0] as Tool).functionDeclarations!.map((f) => f.name)).toEqual(['hoi_so_lieu', 'du_kien_hoan_thanh', 'danh_muc']);
    // Lượt 2: có phản hồi công cụ với số liệu thật (đã đổi ra đồng), cùng id lời gọi
    const traVe = daGui[1].contents.at(-1)!.parts![0].functionResponse!;
    expect(traVe).toMatchObject({ id: 'g1', name: 'hoi_so_lieu' });
    expect(traVe.response).toMatchObject({ ket_qua: { dong: [{ dia_diem: 'Chương Mỹ', tien_dc: 75_000 }] } });
  });

  it('tham số sai / tên không có: trả lỗi cho AI tự sửa, không làm hỏng câu trả lời', async () => {
    taoLop({ ten_sheet: 'A' });
    let lan = 0;
    let loiNhanDuoc: unknown;
    datGoiMoHinhTroLy(async (_k, contents) => {
      lan++;
      if (lan === 1) return phanHoi([{ functionCall: { name: 'hoi_so_lieu', args: { loc: { dia_diem: 'Hà Đông' } } } }]);
      if (lan === 2) {
        loiNhanDuoc = contents.at(-1)!.parts![0].functionResponse!.response;
        return phanHoi([{ functionCall: { name: 'xoa_du_lieu', args: {} } }]);
      }
      return phanHoi([{ text: 'Không có địa điểm Hà Đông.' }]);
    });
    const r = await api().post('/api/tro-ly').send({ cau_hoi: 'Hà Đông?' }).expect(200);
    expect(loiNhanDuoc).toMatchObject({ loi: expect.stringContaining('Thạch Thất') });
    expect(r.body.cong_cu.map((c: { loi?: string }) => !!c.loi)).toEqual([true, true]);
  });

  it('gọi công cụ mãi thì lượt cuối bắt buộc trả lời', async () => {
    const cheDo: (string | undefined)[] = [];
    datGoiMoHinhTroLy(async (_k, _c, config) => {
      const m = config.toolConfig?.functionCallingConfig?.mode;
      cheDo.push(m);
      return m === 'NONE' ? phanHoi([{ text: 'Xong.' }]) : phanHoi([{ functionCall: { name: 'danh_muc', args: {} } }]);
    });
    expect((await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(200)).body.tra_loi).toBe('Xong.');
    expect(cheDo).toEqual(['AUTO', 'AUTO', 'AUTO', 'AUTO', 'AUTO', 'NONE']);
  });

  it('chưa có key: báo hướng dẫn; bị chặn an toàn: báo lỗi; hỏi dồn dập: 429', async () => {
    delete process.env.GEMINI_API_KEY;
    expect((await api().get('/api/tro-ly').expect(200)).body).toEqual({ co_khoa: false, ten: 'Gemini (Google)', bien_moi_truong: 'GEMINI_API_KEY' });
    expect((await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(400)).body.loi).toContain('GEMINI_API_KEY');
    process.env.GEMINI_API_KEY = 'AQ.k';
    datGoiMoHinhTroLy(async () => phanHoi([], 'SAFETY'));
    await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(422);
    await api().post('/api/tro-ly').send({ cau_hoi: '   ' }).expect(400);
    xoaLuotHoi();
    datGoiMoHinhTroLy(async () => phanHoi([{ text: 'ok' }]));
    for (let i = 0; i < 15; i++) await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(200);
    await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(429);
  });

  it('công cụ chỉ đọc dữ liệu của người đang hỏi', () => {
    const dbA = moDb(':memory:');
    const dbB = moDb(':memory:');
    dbA.prepare("INSERT INTO lop (truong_id, ten_sheet, hoc_phan, don_gia) VALUES (4, 'CuaA', 'HP', 400)").run();
    const ten = (db: Database.Database, id: number) =>
      chayTrongKhongGian({ nguoiDungId: id, laQuanTri: false, db, thuMuc: '' }, () =>
        (chayCongCu('danh_muc', {}).ket_qua as ReturnType<typeof danhMuc>).lop.map((l) => l.ten),
      );
    expect(ten(dbA, 1)).toEqual(['CuaA']);
    expect(ten(dbB, 2)).toEqual([]);
  });
});
