import dayjs from 'dayjs';
import { layDb } from '../../db/connection.js';
import type { DuKien } from '../sinhLich.js';
import { docLichDoi, lichVaoNgay, phanTichLichPhanCong } from '../../utils/lichPhanCong.js';
import { giaMotBuoi, soBuoiTrongNgay, tienDcNgay, tienThue, tinhLop } from '../tinhTien.js';

// "Semantic layer" cho trợ lý AI: khai báo sẵn các CHỈ SỐ, CHIỀU phân tích và BỘ LỌC.
// AI chỉ điền một yêu cầu dạng JSON (chỉ số nào, nhóm theo gì, lọc gì); mọi phép tính tiền ở đây
// dùng chung hàm với trang Tổng quan (tinhTien.ts) nên số liệu luôn khớp. AI không bao giờ tự viết SQL.
// Tiền trong DB là nghìn đồng; kết quả trả cho AI đã đổi ra ĐỒNG.

export const CHI_SO = {
  so_buoi: 'Số buổi đã dạy (mỗi ô sáng / chiều là một buổi)',
  so_tiet: 'Số tiết đã dạy',
  so_ngay_day: 'Số ngày có dạy (ngày dạy cả sáng và chiều tính 1 ngày)',
  so_lop: 'Số lớp có dạy',
  tien_day: 'Tiền dạy (đồng) = số buổi × giá một buổi',
  tien_dc: 'Tiền di chuyển (đồng), tính theo NGÀY có dạy, không theo buổi',
  tien_nhan_ve: 'Tiền nhận về (đồng) = tiền dạy + tiền di chuyển (chưa gồm thuế)',
  thue: 'Thuế (đồng) = thuế % của trường × tiền dạy (không tính trên tiền di chuyển)',
  tong_co_thue: 'Tổng kể cả thuế (đồng) = tiền nhận về + thuế',
} as const;
export type ChiSo = keyof typeof CHI_SO;

export const CHIEU = {
  truong: 'Trường',
  lop: 'Lớp (một lớp + một học phần)',
  dia_diem: 'Địa điểm / cơ sở dạy (quyết định tiền di chuyển)',
  ky_hoc: 'Kỳ học',
  thang: 'Tháng (YYYY-MM)',
  tuan: 'Tuần (ngày thứ Hai đầu tuần, YYYY-MM-DD)',
  ngay: 'Ngày (YYYY-MM-DD)',
  thu: 'Thứ trong tuần',
  trang_thai: 'Trạng thái lớp (đang dạy / hoàn thành / tạm dừng)',
  da_thanh_toan: 'Trường đã thanh toán tiền lớp hay chưa',
} as const;
export type Chieu = keyof typeof CHIEU;

export const TRANG_THAI = { dang_day: 'đang dạy', hoan_thanh: 'hoàn thành', tam_dung: 'tạm dừng' } as const;
export type TrangThaiLop = keyof typeof TRANG_THAI;

export interface BoLoc {
  tu?: string; // YYYY-MM-DD
  den?: string;
  truong?: string; // mã hoặc tên (gần đúng, không dấu cũng được)
  lop?: string; // tên sheet / mã lớp / học phần
  dia_diem?: string;
  ky_hoc?: string;
  trang_thai?: TrangThaiLop;
  da_thanh_toan?: boolean;
}

export class LoiTruyVan extends Error {}

// ---- Danh mục (để AI biết tên thật mà lọc) ----

interface LopNguon {
  id: number;
  ten_sheet: string;
  ma_lop: string | null;
  hoc_phan: string;
  don_gia: number;
  he_so: number;
  si_so: number | null;
  tinh_theo: string;
  tiet_moi_buoi: number;
  so_buoi_ke_hoach: number | null;
  trang_thai: TrangThaiLop;
  da_thanh_toan: number;
  lich_tuan: string | null;
  lich_doi: string | null;
  lich_phan_cong: string | null;
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  truong_id: number;
  truong_ma: string;
  truong_ten: string;
  thue_truong: number;
  dia_diem_id: number | null;
  dia_diem_ten: string | null;
  tien_dc_dia_diem: number | null;
  ky_hoc_id: number | null;
  ky_hoc_ten: string | null;
}

function dsLopNguon(): LopNguon[] {
  return layDb()
    .prepare(
      `SELECT l.id, l.ten_sheet, l.ma_lop, l.hoc_phan, l.don_gia, l.he_so, l.si_so, l.tinh_theo, l.tiet_moi_buoi, l.so_buoi_ke_hoach,
              l.trang_thai, l.da_thanh_toan, l.lich_tuan, l.lich_doi, l.lich_phan_cong, l.ngay_bat_dau, l.ngay_ket_thuc,
              t.id AS truong_id, t.ma AS truong_ma, t.ten AS truong_ten, t.thue AS thue_truong,
              d.id AS dia_diem_id, d.ten_ngan AS dia_diem_ten, d.tien_dc AS tien_dc_dia_diem,
              k.id AS ky_hoc_id, k.ten AS ky_hoc_ten
       FROM lop l
       JOIN truong t ON t.id = l.truong_id
       LEFT JOIN dia_diem d ON d.id = l.dia_diem_id
       LEFT JOIN ky_hoc k ON k.id = l.ky_hoc_id
       ORDER BY t.da_an, t.id, l.thu_tu, l.id`,
    )
    .all() as LopNguon[];
}

const dong = (nghin: number) => Math.round(nghin * 1000);

export function danhMuc() {
  const db = layDb();
  return {
    truong: (db.prepare('SELECT ma, ten, thue FROM truong ORDER BY da_an, id').all() as { ma: string; ten: string; thue: number }[]).map(
      (t) => ({ ma: t.ma, ten: t.ten, thue_phan_tram: t.thue }),
    ),
    dia_diem: (db.prepare('SELECT ten_ngan, ten_day_du, tien_dc FROM dia_diem ORDER BY id').all() as {
      ten_ngan: string;
      ten_day_du: string | null;
      tien_dc: number;
    }[]).map((d) => ({ ten: d.ten_ngan, ten_day_du: d.ten_day_du, tien_dc_moi_ngay: dong(d.tien_dc) })),
    ky_hoc: db.prepare('SELECT ten, ngay_bat_dau, ngay_ket_thuc FROM ky_hoc ORDER BY ngay_bat_dau, id').all(),
    lop: dsLopNguon().map((l) => ({
      ten: l.ten_sheet,
      ma_lop: l.ma_lop,
      hoc_phan: l.hoc_phan,
      truong: l.truong_ma,
      dia_diem: l.dia_diem_ten,
      ky_hoc: l.ky_hoc_ten,
      trang_thai: TRANG_THAI[l.trang_thai] ?? l.trang_thai,
      so_buoi_ke_hoach: l.so_buoi_ke_hoach,
      si_so: l.si_so,
      gia_mot_buoi: dong(giaMotBuoi(l)),
      ...(l.he_so !== 1 ? { he_so: l.he_so } : {}), // đơn giá đã nhân hệ số này (VD lớp đông)
      tinh_theo: l.tinh_theo === 'tiet' ? `tiết (${l.tiet_moi_buoi} tiết/buổi, ${dong(l.don_gia)} đ/tiết)` : 'buổi',
      lich: l.lich_phan_cong,
      ngay_bat_dau: l.ngay_bat_dau,
      ngay_ket_thuc: l.ngay_ket_thuc,
      da_thanh_toan: !!l.da_thanh_toan,
    })),
  };
}

// ---- So khớp tên gần đúng: không phân biệt hoa thường, có dấu / không dấu ----

export function chuanHoa(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function khop(tuKhoa: string, ...gia_tri: (string | null | undefined)[]): boolean {
  const k = chuanHoa(tuKhoa);
  return gia_tri.some((g) => g && chuanHoa(g).includes(k));
}

// Lọc danh sách lớp; tên không khớp gì thì báo lỗi kèm các lựa chọn để AI sửa lại
function locLop(dsLop: LopNguon[], loc: BoLoc): LopNguon[] {
  let ds = dsLop;
  const theo = <T>(tuKhoa: string | undefined, ten: string, lay: (l: LopNguon) => (string | null)[], luaChon: () => T[]) => {
    if (!tuKhoa) return;
    const kq = ds.filter((l) => khop(tuKhoa, ...lay(l)));
    if (!kq.length && !dsLop.some((l) => khop(tuKhoa, ...lay(l))))
      throw new LoiTruyVan(`Không tìm thấy ${ten} "${tuKhoa}". Các ${ten} hiện có: ${[...new Set(luaChon())].join('; ') || '(chưa có)'}`);
    ds = kq;
  };
  theo(loc.truong, 'trường', (l) => [l.truong_ma, l.truong_ten], () => dsLop.map((l) => `${l.truong_ma} (${l.truong_ten})`));
  theo(loc.dia_diem, 'địa điểm', (l) => [l.dia_diem_ten], () => dsLop.map((l) => l.dia_diem_ten).filter(Boolean));
  theo(loc.ky_hoc, 'kỳ học', (l) => [l.ky_hoc_ten], () => dsLop.map((l) => l.ky_hoc_ten).filter(Boolean));
  theo(loc.lop, 'lớp', (l) => [l.ten_sheet, l.ma_lop, l.hoc_phan], () => dsLop.map((l) => l.ten_sheet));
  if (loc.trang_thai) ds = ds.filter((l) => l.trang_thai === loc.trang_thai);
  if (loc.da_thanh_toan !== undefined) ds = ds.filter((l) => !!l.da_thanh_toan === loc.da_thanh_toan);
  return ds;
}

// ---- Truy vấn số liệu đã dạy ----

interface BuoiNguon {
  lop_id: number;
  ngay: string;
  sang: number;
  chieu: number;
  co_tien_dc: number;
  du_kien: DuKien | null;
}

const TEN_THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function giaTriChieu(chieu: Chieu, l: LopNguon, ngay: string): string {
  switch (chieu) {
    case 'truong':
      return `${l.truong_ma} - ${l.truong_ten}`;
    case 'lop':
      return `${l.ten_sheet} (${l.hoc_phan}, ${l.truong_ma})`;
    case 'dia_diem':
      return l.dia_diem_ten ?? '(không có địa điểm)';
    case 'ky_hoc':
      return l.ky_hoc_ten ?? '(chưa xếp kỳ)';
    case 'thang':
      return ngay.slice(0, 7);
    case 'tuan': {
      const d = dayjs(ngay);
      return d.subtract((d.day() + 6) % 7, 'day').format('YYYY-MM-DD');
    }
    case 'ngay':
      return ngay;
    case 'thu':
      return TEN_THU[dayjs(ngay).day()];
    case 'trang_thai':
      return TRANG_THAI[l.trang_thai] ?? l.trang_thai;
    case 'da_thanh_toan':
      return l.da_thanh_toan ? 'đã thanh toán' : 'chưa thanh toán';
  }
}

export interface YeuCauSoLieu {
  chi_so?: ChiSo[];
  nhom_theo?: Chieu[];
  loc?: BoLoc;
  sap_xep?: { chi_so: ChiSo; giam_dan?: boolean };
  gioi_han?: number;
}

const GIOI_HAN_DONG = 200;

interface Cong {
  soBuoi: number;
  soTiet: number;
  ngayChung: Set<string>; // ngày lịch (không phân lớp), dùng khi chỉ hỏi số ngày
  lop: Set<number>;
  tienDay: number;
  tienDc: number;
  tienDayTheoLop: Map<number, number>; // để tính thuế làm tròn theo từng lớp như trang Tổng quan
}

export function truyVanSoLieu(yc: YeuCauSoLieu) {
  const chiSo: ChiSo[] = yc.chi_so?.length ? yc.chi_so : ['so_buoi', 'tien_day', 'tien_dc', 'tien_nhan_ve', 'thue', 'tong_co_thue'];
  const nhomTheo: Chieu[] = yc.nhom_theo ?? [];
  const loc = yc.loc ?? {};
  for (const c of chiSo) if (!(c in CHI_SO)) throw new LoiTruyVan(`Chỉ số không hợp lệ: ${c}. Chọn trong: ${Object.keys(CHI_SO).join(', ')}`);
  for (const c of nhomTheo) if (!(c in CHIEU)) throw new LoiTruyVan(`Chiều không hợp lệ: ${c}. Chọn trong: ${Object.keys(CHIEU).join(', ')}`);

  const dsLop = locLop(dsLopNguon(), loc);
  const theoId = new Map(dsLop.map((l) => [l.id, l]));
  const buoi = dsLop.length
    ? (layDb()
        .prepare(
          `SELECT lop_id, ngay, sang, chieu, co_tien_dc, du_kien FROM buoi
           WHERE lop_id IN (${dsLop.map(() => '?').join(',')}) AND (sang = 1 OR chieu = 1)
           ${loc.tu ? 'AND ngay >= ?' : ''} ${loc.den ? 'AND ngay <= ?' : ''}
           ORDER BY ngay`,
        )
        .all(...dsLop.map((l) => l.id), ...[loc.tu, loc.den].filter(Boolean)) as BuoiNguon[])
    : [];

  const nhom = new Map<string, { khoa: Record<string, string>; c: Cong }>();
  for (const b of buoi) {
    const l = theoId.get(b.lop_id)!;
    const khoa: Record<string, string> = {};
    for (const c of nhomTheo) khoa[c] = giaTriChieu(c, l, b.ngay);
    const k = JSON.stringify(khoa);
    if (!nhom.has(k))
      nhom.set(k, { khoa, c: { soBuoi: 0, soTiet: 0, ngayChung: new Set(), lop: new Set(), tienDay: 0, tienDc: 0, tienDayTheoLop: new Map() } });
    const g = nhom.get(k)!.c;
    const n = soBuoiTrongNgay(b);
    const tienDay = n * giaMotBuoi(l);
    g.soBuoi += n;
    g.soTiet += n * (l.tiet_moi_buoi || 5);
    g.ngayChung.add(b.ngay);
    g.lop.add(l.id);
    g.tienDay += tienDay;
    g.tienDc += tienDcNgay(b, l.tien_dc_dia_diem);
    g.tienDayTheoLop.set(l.id, (g.tienDayTheoLop.get(l.id) ?? 0) + tienDay);
  }

  let dong_kq = [...nhom.values()].map(({ khoa, c }) => {
    let thue = 0;
    for (const [lopId, td] of c.tienDayTheoLop) thue += tienThue(td, theoId.get(lopId)!.thue_truong);
    const tat: Record<ChiSo, number> = {
      so_buoi: c.soBuoi,
      so_tiet: c.soTiet,
      so_ngay_day: c.ngayChung.size,
      so_lop: c.lop.size,
      tien_day: dong(c.tienDay),
      tien_dc: dong(c.tienDc),
      tien_nhan_ve: dong(c.tienDay + c.tienDc),
      thue: dong(thue),
      tong_co_thue: dong(c.tienDay + c.tienDc + thue),
    };
    return { ...khoa, ...Object.fromEntries(chiSo.map((s) => [s, tat[s]])) } as Record<string, string | number>;
  });

  if (yc.sap_xep) {
    const { chi_so, giam_dan = true } = yc.sap_xep;
    if (!chiSo.includes(chi_so)) throw new LoiTruyVan(`Muốn sắp xếp theo ${chi_so} thì phải có ${chi_so} trong chi_so`);
    dong_kq.sort((a, b) => ((a[chi_so] as number) - (b[chi_so] as number)) * (giam_dan ? -1 : 1));
  } else if (nhomTheo.length) {
    dong_kq.sort((a, b) => nhomTheo.map((c) => String(a[c]).localeCompare(String(b[c]), 'vi')).find((x) => x !== 0) ?? 0);
  }
  const tongSoDong = dong_kq.length;
  const gioiHan = Math.min(yc.gioi_han ?? GIOI_HAN_DONG, GIOI_HAN_DONG);
  dong_kq = dong_kq.slice(0, gioiHan);

  return {
    don_vi_tien: 'đồng',
    bo_loc_da_dung: { ...loc, so_lop_khop: dsLop.length },
    so_dong: tongSoDong,
    ...(tongSoDong > gioiHan ? { ghi_chu: `Chỉ hiện ${gioiHan}/${tongSoDong} dòng đầu` } : {}),
    dong: dong_kq,
  };
}

// ---- Dự kiến khi dạy hết số buổi kế hoạch ----

const SO_BUOI_DU_KIEN: Record<DuKien, number> = { S: 1, C: 1, SC: 2 };

function duKienCuaNgay(b: BuoiNguon, l: LopNguon): DuKien | null {
  if (b.du_kien) return b.du_kien;
  const d = dayjs(b.ngay).day();
  const thu = d === 0 ? 8 : d + 1; // quy ước của app: thứ 2 = 2 … CN = 8
  const lich = lichVaoNgay(l, b.ngay)[thu];
  // Đang ở giai đoạn đã đổi lịch thì không suy theo "Lịch phân công" (mô tả lịch ban đầu)
  if (lich || docLichDoi(l.lich_doi).some((d) => d.tu <= b.ngay)) return lich ?? null;
  return phanTichLichPhanCong(l.lich_phan_cong).thu[thu] ?? null;
}

export function duKienHoanThanh(loc: Omit<BoLoc, 'tu' | 'den'> = {}, homNay = dayjs().format('YYYY-MM-DD')) {
  const dsLop = locLop(dsLopNguon(), loc);
  const lenh = layDb().prepare('SELECT lop_id, ngay, sang, chieu, co_tien_dc, du_kien FROM buoi WHERE lop_id = ? ORDER BY ngay');

  const lop = dsLop.map((l) => {
    const dsBuoi = lenh.all(l.id) as BuoiNguon[];
    const da = tinhLop(l, l.tien_dc_dia_diem, dsBuoi);
    const keHoach = l.so_buoi_ke_hoach;
    const conLai = keHoach ? Math.max(0, keHoach - da.soBuoi) : 0;
    const tienDayConLai = conLai * giaMotBuoi(l);

    // Tiền DC còn lại: đi theo các ngày đã lên lịch từ hôm nay mà chưa tích, đủ số buổi còn lại thì dừng.
    // Lịch không đủ (hoặc chưa sinh lịch) thì ước theo số buổi trung bình mỗi ngày.
    let tienDcConLai = 0;
    let ngayConLai = 0;
    let canBu = conLai;
    let uocTinh = false;
    for (const b of dsBuoi) {
      if (canBu <= 0) break;
      if (b.ngay < homNay || b.sang || b.chieu) continue;
      const dk = duKienCuaNgay(b, l);
      const n = Math.min(dk ? SO_BUOI_DU_KIEN[dk] : 1, canBu);
      if (!dk) uocTinh = true;
      canBu -= n;
      ngayConLai++;
      if (b.co_tien_dc && l.tien_dc_dia_diem) tienDcConLai += l.tien_dc_dia_diem;
    }
    if (canBu > 0) {
      uocTinh = true;
      const tbMoiNgay = da.soNgayDay ? da.soBuoi / da.soNgayDay : 1;
      const them = Math.ceil(canBu / tbMoiNgay);
      ngayConLai += them;
      tienDcConLai += them * (l.tien_dc_dia_diem ?? 0);
    }

    const tienDayKhiXong = da.tienDay + tienDayConLai;
    const thueKhiXong = tienThue(tienDayKhiXong, l.thue_truong);
    const nhanVeKhiXong = tienDayKhiXong + da.tienDc + tienDcConLai;
    return {
      lop: `${l.ten_sheet} (${l.hoc_phan})`,
      truong: l.truong_ma,
      dia_diem: l.dia_diem_ten,
      trang_thai: TRANG_THAI[l.trang_thai] ?? l.trang_thai,
      da_thanh_toan: !!l.da_thanh_toan,
      so_buoi_ke_hoach: keHoach,
      ...(keHoach ? {} : { ghi_chu: 'Lớp chưa nhập số buổi kế hoạch nên chỉ tính phần đã dạy' }),
      da_day: { so_buoi: da.soBuoi, tien_nhan_ve: dong(da.tong), thue: dong(da.tienThue) },
      con_lai: {
        so_buoi: conLai,
        so_ngay_du_kien: ngayConLai,
        tien_day: dong(tienDayConLai),
        tien_dc: dong(tienDcConLai),
        tien_dc_la_uoc_tinh: uocTinh && conLai > 0,
      },
      khi_xong: { tien_day: dong(tienDayKhiXong), tien_nhan_ve: dong(nhanVeKhiXong), thue: dong(thueKhiXong), tong_co_thue: dong(nhanVeKhiXong + thueKhiXong) },
      _nghin: { tienDayConLai, tienDcConLai, nhanVeKhiXong, thueKhiXong, daNhanVe: da.tong, conLai },
    };
  });

  const cong = (chon: (x: (typeof lop)[number]['_nghin']) => number, ds = lop) => ds.reduce((a, x) => a + chon(x._nghin), 0);
  const tongHop = (ds: typeof lop) => ({
    so_lop: ds.length,
    so_buoi_con_lai: cong((x) => x.conLai, ds),
    da_nhan_ve: dong(cong((x) => x.daNhanVe, ds)),
    con_lai_tien_day: dong(cong((x) => x.tienDayConLai, ds)),
    con_lai_tien_dc: dong(cong((x) => x.tienDcConLai, ds)),
    khi_xong_tien_nhan_ve: dong(cong((x) => x.nhanVeKhiXong, ds)),
    khi_xong_thue: dong(cong((x) => x.thueKhiXong, ds)),
    khi_xong_tong_co_thue: dong(cong((x) => x.nhanVeKhiXong + x.thueKhiXong, ds)),
  });
  const theoTrangThai = Object.fromEntries(
    (Object.keys(TRANG_THAI) as TrangThaiLop[])
      .map((t) => [TRANG_THAI[t], tongHop(lop.filter((x, i) => dsLop[i].trang_thai === t))] as const)
      .filter(([, v]) => v.so_lop > 0),
  );

  return {
    don_vi_tien: 'đồng',
    hom_nay: homNay,
    bo_loc_da_dung: loc,
    giai_thich:
      'khi_xong = phần đã dạy + phần còn lại đến đủ số buổi kế hoạch. Tiền di chuyển còn lại theo các ngày đã lên lịch từ hôm nay; ' +
      'tien_dc_la_uoc_tinh = true nghĩa là lịch chưa đủ nên phải ước theo số buổi trung bình mỗi ngày.',
    tong: tongHop(lop),
    theo_trang_thai: theoTrangThai,
    lop: lop.map(({ _nghin, ...x }) => x),
  };
}
