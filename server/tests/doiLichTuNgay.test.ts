import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { taoApp } from '../src/app.js';
import { datDb, moDb } from '../src/db/connection.js';
import { doiLichTheoMau } from '../src/services/sinhLich.js';
import { docLichDoi, ghiDoiLich, lichBanDau, lichVaoNgay, phanTichLichPhanCong } from '../src/utils/lichPhanCong.js';

const app = taoApp({ boQuaDangNhap: true });
const api = () => request(app);

type Buoi = { id: number; ngay: string; du_kien: string; chieu: number };
const layBuoi = async (id: number) => (await api().get(`/api/lop/${id}`)).body.buoi as Buoi[];

// Thiết kế Web: chiều T2, T4 từ 07/12/2026, 12 buổi → 07, 09, 14, 16, 21, 23, 28, 30/12, 04, 06, 11, 13/01
const taoLop = async (them: object = {}) => {
  const r = await api()
    .post('/api/lop')
    .send({
      truong_id: 4,
      dia_diem_id: 1,
      ten_sheet: 'TKWeb',
      hoc_phan: 'Thiết kế Web',
      so_buoi_ke_hoach: 12,
      don_gia: 400,
      ngay_bat_dau: '2026-12-07',
      lich_tuan: { 2: 'C', 4: 'C' },
      ...them,
    })
    .expect(201);
  return r.body as { id: number; ngay_ket_thuc: string; lich_phan_cong: string };
};
const doiLich = (id: number, tu_ngay: string, thu: object, them: object = {}) =>
  api().post(`/api/lop/${id}/doi-lich`).send({ tu_ngay, thu, ...them });

beforeEach(() => {
  datDb(moDb(':memory:'));
});

describe('đổi lịch từ ngày', () => {
  it('giữ các ngày trước mốc, xếp lại các ngày sau, đủ số buổi và dời ngày kết thúc', async () => {
    const lop = await taoLop();
    expect(lop.ngay_ket_thuc).toBe('2027-01-13');
    const truoc = await layBuoi(lop.id);

    const r = await doiLich(lop.id, '2026-12-28', { 7: 'SC' }).expect(200);
    expect(r.body.doi_lich).toMatchObject({ tong_buoi: 12, thieu: 0, them: 3, xoa: 6 });
    expect(r.body.ngay_ket_thuc).toBe('2027-01-16');
    expect(r.body.lich_tuan).toBe('{"2":"C","4":"C"}');
    expect(JSON.parse(r.body.lich_doi)).toEqual([{ tu: '2026-12-28', thu: { 7: 'SC' } }]);
    expect(r.body.lich_phan_cong).toBe(`${lop.lich_phan_cong}. Đổi lịch từ 28/12/2026: cả ngày T7`);

    const sau = await layBuoi(lop.id);
    expect(sau.slice(0, 6)).toEqual(truoc.slice(0, 6)); // cùng id, không xóa đi tạo lại
    expect(sau.slice(6).map((b) => [b.ngay, b.du_kien])).toEqual([
      ['2027-01-02', 'SC'],
      ['2027-01-09', 'SC'],
      ['2027-01-16', 'SC'],
    ]);
  });

  it('không xóa ngày đã chấm sau mốc và vẫn tính vào số buổi', async () => {
    const lop = await taoLop();
    const b28 = (await layBuoi(lop.id)).find((b) => b.ngay === '2026-12-28')!;
    await api().patch(`/api/buoi/${b28.id}`).send({ chieu: 1 }).expect(200);
    const r = await doiLich(lop.id, '2026-12-28', { 7: 'SC' }).expect(200);
    expect(r.body.doi_lich).toMatchObject({ tong_buoi: 12, giu_da_cham: 1 });
    const sau = await layBuoi(lop.id);
    expect(sau.find((b) => b.ngay === '2026-12-28')).toMatchObject({ id: b28.id, chieu: 1 });
    expect(sau.slice(-3).map((b) => [b.ngay, b.du_kien])).toEqual([
      ['2027-01-02', 'SC'],
      ['2027-01-09', 'SC'],
      ['2027-01-16', 'S'],
    ]);
  });

  it('ngày đã chuyển tay trước mốc cũng giữ nguyên', async () => {
    const lop = await taoLop();
    const b = (await layBuoi(lop.id)).find((x) => x.ngay === '2026-12-23')!;
    await api().patch(`/api/buoi/${b.id}`).send({ ngay: '2026-12-24' }).expect(200);
    await doiLich(lop.id, '2026-12-28', { 7: 'SC' }).expect(200);
    const ngay = (await layBuoi(lop.id)).map((x) => x.ngay);
    expect(ngay).toContain('2026-12-24');
    expect(ngay).not.toContain('2026-12-23');
  });

  it('keo_dai = false: giữ ngày kết thúc và báo thiếu', async () => {
    const lop = await taoLop();
    const r = await doiLich(lop.id, '2026-12-28', { 7: 'SC' }, { keo_dai: false }).expect(200);
    expect(r.body.doi_lich).toMatchObject({ tong_buoi: 10, thieu: 2 });
    expect(r.body.ngay_ket_thuc).toBe('2027-01-09');
  });

  it('đổi hai lần nhớ cả ba giai đoạn; đổi lại từ mốc sớm hơn thay các lần sau', async () => {
    const lop = await taoLop();
    await doiLich(lop.id, '2026-12-21', { 7: 'SC' }).expect(200);
    let r = await doiLich(lop.id, '2027-01-04', { 6: 'S' }).expect(200);
    expect(docLichDoi(r.body.lich_doi).map((d) => d.tu)).toEqual(['2026-12-21', '2027-01-04']);
    expect(lichVaoNgay(r.body, '2026-12-20')).toEqual({ 2: 'C', 4: 'C' });
    expect(lichVaoNgay(r.body, '2026-12-21')).toEqual({ 7: 'SC' });
    expect(lichVaoNgay(r.body, '2027-01-04')).toEqual({ 6: 'S' });
    r = await doiLich(lop.id, '2026-12-14', { 3: 'S' }).expect(200);
    expect(docLichDoi(r.body.lich_doi)).toEqual([{ tu: '2026-12-14', thu: { 3: 'S' } }]);
    expect(r.body.lich_phan_cong.match(/Đổi lịch/g)).toHaveLength(1);
  });

  it('đổi về lịch của giai đoạn trước là bỏ lần đổi: lịch trở lại như ban đầu', async () => {
    const lop = await taoLop();
    const dau = (await layBuoi(lop.id)).map((b) => [b.ngay, b.du_kien]);
    await doiLich(lop.id, '2026-12-28', { 7: 'SC' }).expect(200);
    const r = await doiLich(lop.id, '2026-12-28', { 2: 'C', 4: 'C' }).expect(200);
    expect(r.body).toMatchObject({ lich_doi: null, lich_phan_cong: lop.lich_phan_cong, ngay_ket_thuc: '2027-01-13' });
    expect((await layBuoi(lop.id)).map((b) => [b.ngay, b.du_kien])).toEqual(dau);
  });

  it('sau khi đổi, sửa lớp có dong_bo_lich vẫn theo từng giai đoạn', async () => {
    const lop = await taoLop();
    const d = await doiLich(lop.id, '2026-12-28', { 7: 'SC' }).expect(200);
    const buoi = await layBuoi(lop.id);
    // Không đổi gì → không lệch
    const kq = doiLichTheoMau(
      { batDau: '2026-12-07', ketThuc: d.body.ngay_ket_thuc, soBuoi: 12, thu: lichBanDau(d.body), doi: docLichDoi(d.body.lich_doi) },
      buoi.map((b) => ({ ...b, sang: 0, ghi_chu: null }) as never),
    );
    expect([kq.them, kq.xoa, kq.doiDuKien]).toEqual([[], [], []]);
    // Đổi giai đoạn đầu sang T3, T5 → chỉ các ngày trước 28/12 đổi thứ
    const r = await api()
      .put(`/api/lop/${lop.id}`)
      .send({ lich_tuan: { 3: 'C', 5: 'C' }, dong_bo_lich: true, keo_dai_lich: true })
      .expect(200);
    expect(r.body.lich_phan_cong).toMatch(/^Chiều T3, T5\. .*\. Đổi lịch từ 28\/12\/2026: cả ngày T7$/);
    const ngay = (await layBuoi(lop.id)).map((b) => b.ngay);
    expect(ngay.filter((n) => n < '2026-12-28')).toEqual(['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24']);
    expect(ngay.filter((n) => n >= '2026-12-28')).toEqual(['2027-01-02', '2027-01-09', '2027-01-16']);
  });

  it('nhân bản lấy lịch mới nhất', async () => {
    const lop = await taoLop();
    await doiLich(lop.id, '2026-12-28', { 7: 'SC' }).expect(200);
    const nb = await api().post(`/api/lop/${lop.id}/nhan-ban`).send({}).expect(201);
    expect(nb.body).toMatchObject({ lich_tuan: '{"7":"SC"}', lich_doi: null });
  });

  it('báo lỗi khi mốc không hợp lệ hoặc chưa chọn thứ, không đổi gì', async () => {
    const lop = await taoLop();
    const dau = await layBuoi(lop.id);
    expect((await doiLich(lop.id, '2026-12-07', { 7: 'SC' }).expect(400)).body.loi).toContain('sau ngày bắt đầu');
    expect((await doiLich(lop.id, '2026-12-28', {}).expect(400)).body.loi).toContain('ít nhất một thứ');
    await doiLich(9999, '2026-12-28', { 7: 'SC' }).expect(404);
    expect(await layBuoi(lop.id)).toEqual(dau);
  });
});

describe('ghi đổi lịch vào "Lịch phân công"', () => {
  it('không làm sai lịch ban đầu và không xóa chữ người dùng tự viết', () => {
    const c = ghiDoiLich('Chiều T2, T4', [{ tu: '2026-12-28', thu: { 7: 'SC' } }]);
    expect(phanTichLichPhanCong(c).thu).toEqual({ 2: 'C', 4: 'C' });
    expect(ghiDoiLich('Chiều T2. Đổi lịch từ tháng 1 báo sau', [])).toBe('Chiều T2. Đổi lịch từ tháng 1 báo sau');
  });
});
