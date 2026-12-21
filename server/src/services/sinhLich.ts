import dayjs from 'dayjs';
import { chonGiaiDoan, cungLich, docLichDoi, lichBanDau, type DoiLichTuan, type LichCuaLop } from '../utils/lichPhanCong.js';
import { soThu, thuCuaNgay } from '../utils/thu.js';

export type DuKien = 'S' | 'C' | 'SC';

// Ngày nghỉ: một ngày, hoặc một khoảng (Tết)
export interface NgayNghi {
  tu: string;
  den?: string | null;
  ten?: string | null;
}

export interface ThamSoSinhLich {
  batDau: string;
  ketThuc?: string | null;
  soBuoi?: number | null;                       // "đủ N buổi" (S/C = 1, SC = 2)
  thu: Partial<Record<number, DuKien>>;          // 2..7, CN = 8
  doi?: DoiLichTuan[];                           // các lần đổi lịch giữa chừng (xếp theo ngày)
  ngayNghi?: (NgayNghi | string)[];
  ngayDaCo?: string[];                           // ngày lớp đã có, bỏ qua
}

export interface NgaySinh {
  ngay: string;
  thu: string;
  du_kien: DuKien;
}

const SO_NGAY_TOI_DA = 730; // chặn vòng lặp vô hạn

const thuVaoNgay = (ts: Pick<ThamSoSinhLich, 'thu' | 'doi'>, ngay: string) => chonGiaiDoan(ts.thu, ts.doi, ngay)[soThu(ngay)];

export function laNgayNghi(ngay: string, ds: (NgayNghi | string)[] = []): NgayNghi | null {
  for (const n of ds) {
    const x = typeof n === 'string' ? { tu: n } : n;
    const den = x.den || x.tu;
    if (ngay >= x.tu && ngay <= den) return x;
  }
  return null;
}

export function soBuoiDuKien(d: DuKien): number {
  return d === 'SC' ? 2 : 1;
}

export interface NgayBoQua {
  ngay: string;
  thu: string;
  ly_do: string;
}

// Sinh lịch, trả về cả những ngày đúng thứ nhưng bị bỏ qua (ngày nghỉ, đã có)
export function sinhLichChiTiet(ts: ThamSoSinhLich): { ngay: NgaySinh[]; boQua: NgayBoQua[] } {
  if (!ts.ketThuc && !ts.soBuoi) throw new Error('Cần nhập ngày kết thúc hoặc số buổi');
  const daCo = new Set(ts.ngayDaCo ?? []);
  const ketQua: NgaySinh[] = [];
  const boQua: NgayBoQua[] = [];
  let tongBuoi = 0;
  let d = dayjs(ts.batDau);
  for (let i = 0; i < SO_NGAY_TOI_DA; i++, d = d.add(1, 'day')) {
    const ngay = d.format('YYYY-MM-DD');
    if (ts.ketThuc && ngay > ts.ketThuc) break;
    if (ts.soBuoi && tongBuoi >= ts.soBuoi) break;
    const duKien = thuVaoNgay(ts, ngay);
    if (!duKien) continue;
    const nghi = laNgayNghi(ngay, ts.ngayNghi);
    if (nghi) {
      boQua.push({ ngay, thu: thuCuaNgay(ngay), ly_do: nghi.ten ? `Nghỉ: ${nghi.ten}` : 'Ngày nghỉ' });
      continue;
    }
    if (daCo.has(ngay)) {
      boQua.push({ ngay, thu: thuCuaNgay(ngay), ly_do: 'Đã có trong lịch' });
      continue;
    }
    // Buổi cuối cả ngày mà chỉ còn thiếu 1 buổi → chỉ dạy sáng
    const dk: DuKien = ts.soBuoi && tongBuoi + soBuoiDuKien(duKien) > ts.soBuoi ? 'S' : duKien;
    ketQua.push({ ngay, thu: thuCuaNgay(ngay), du_kien: dk });
    tongBuoi += soBuoiDuKien(dk);
  }
  return { ngay: ketQua, boQua };
}

export function sinhLich(ts: ThamSoSinhLich): NgaySinh[] {
  return sinhLichChiTiet(ts).ngay;
}

// Ngày đã chấm (có tích sáng/chiều hoặc ghi chú) thì không tự xóa / sửa khi đổi lịch
export interface NgayDaCo {
  id: number;
  ngay: string;
  sang: number;
  chieu: number;
  ghi_chu: string | null;
  du_kien: DuKien | null;
}

export const daCham = (b: NgayDaCo) => !!(b.sang || b.chieu || b.ghi_chu?.trim());

export interface ThamSoDoiLich extends Omit<ThamSoSinhLich, 'ngayDaCo'> {
  tuNgay?: string; // chỉ xếp lại từ ngày này, các ngày trước giữ nguyên hết (và vẫn tính vào số buổi)
  keoDai?: boolean; // lịch tuần đến ngày kết thúc không đủ số buổi → bỏ mốc ngày kết thúc, sinh đến khi đủ
}

export interface KetQuaDoiLich {
  lich: NgaySinh[];                                   // toàn bộ ngày sau khi đổi (kể cả ngày đã chấm)
  them: NgaySinh[];                                   // ngày mới theo lịch mới
  xoa: NgayDaCo[];                                    // ngày chưa chấm, không còn đúng lịch mới
  doiDuKien: { id: number; ngay: string; du_kien: DuKien; cu: DuKien | null }[]; // ngày chưa chấm, đổi sáng/chiều dự kiến
  giuDaCham: NgayDaCo[];                              // ngày đã chấm nằm ngoài lịch mới, giữ nguyên
  tongBuoi: number;                                   // số buổi sau khi đổi (dự kiến + đã dạy ngoài lịch)
  thieu: number;                                      // còn thiếu so với số buổi kế hoạch
  ketThuc: string | null;                             // ngày buổi cuối sau khi đổi
}

const soBuoiDaDay = (b: NgayDaCo) => (b.sang ? 1 : 0) + (b.chieu ? 1 : 0);
const duKienDaDay = (b: NgayDaCo): DuKien =>
  b.sang && b.chieu ? 'SC' : b.chieu ? 'C' : b.sang ? 'S' : (b.du_kien ?? 'S');

// So lịch mới với các ngày lớp đang có: thêm / xóa / đổi dự kiến sao cho khớp lịch mới.
// - Ngày đã chấm: đã dạy thật, giữ nguyên và tính theo số buổi thực dạy (không theo dự kiến).
// - Ngày kết thúc là buổi cuối: luôn có (kể cả khi không đúng thứ trong lịch tuần).
// - Dư so với số buổi kế hoạch thì bỏ lần lượt từ cuối: bỏ chiều trước, rồi bỏ cả ngày.
// - tuNgay: chỉ xếp lại từ ngày này; khi đó không ép có buổi vào ngày kết thúc cũ.
// - keoDai: bỏ mốc ngày kết thúc, sinh tiếp đến khi đủ số buổi kế hoạch.
export function doiLichTheoMau(ts: ThamSoDoiLich, tatCa: NgayDaCo[]): KetQuaDoiLich {
  const { tuNgay } = ts;
  const batDau = tuNgay && tuNgay > ts.batDau ? tuNgay : ts.batDau;
  const giuTruoc = tuNgay ? tatCa.filter((b) => b.ngay < tuNgay) : [];
  const daCo = tuNgay ? tatCa.filter((b) => b.ngay >= tuNgay) : tatCa;
  const buoiTruoc = giuTruoc.reduce(
    (s, b) => s + (daCham(b) ? soBuoiDaDay(b) : soBuoiDuKien(b.du_kien ?? thuVaoNgay(ts, b.ngay) ?? 'S')),
    0,
  );
  const daChamDs = daCo.filter(daCham);
  const daDay = daChamDs.reduce((s, b) => s + soBuoiDaDay(b), 0) + buoiTruoc;
  const conLai = ts.soBuoi ? ts.soBuoi - daDay : null;
  const ketThuc = ts.keoDai && ts.soBuoi ? null : (ts.ketThuc ?? null);
  const boQua = daChamDs.map((b) => b.ngay);

  // Các ngày chưa chấm theo lịch mới
  let moi: NgaySinh[] = [];
  if (conLai === null || conLai > 0) {
    if (ketThuc) {
      moi = sinhLichChiTiet({ ...ts, batDau, ketThuc, soBuoi: null, ngayDaCo: boQua }).ngay;
      if (!tuNgay && ketThuc >= batDau && moi.at(-1)?.ngay !== ketThuc && !boQua.includes(ketThuc) && !laNgayNghi(ketThuc, ts.ngayNghi)) {
        const cu = daCo.find((b) => b.ngay === ketThuc);
        const dkCuoi = cu?.du_kien ?? thuVaoNgay(ts, ketThuc) ?? Object.values(ts.thu).find(Boolean) ?? 'C';
        moi.push({ ngay: ketThuc, thu: thuCuaNgay(ketThuc), du_kien: dkCuoi });
      }
      if (conLai !== null) {
        let tong = moi.reduce((s, n) => s + soBuoiDuKien(n.du_kien), 0);
        while (tong > conLai) {
          const cuoi = moi.at(-1)!;
          if (cuoi.du_kien === 'SC') moi[moi.length - 1] = { ...cuoi, du_kien: 'S' };
          else moi.pop();
          tong--;
        }
      }
    } else moi = sinhLichChiTiet({ ...ts, batDau, ketThuc: null, soBuoi: conLai, ngayDaCo: boQua }).ngay;
  }

  const theoNgay = new Map(moi.map((n) => [n.ngay, n]));
  const ngayCu = new Set(daCo.map((b) => b.ngay));
  const lich = [
    ...moi,
    ...daChamDs.map((b) => ({ ngay: b.ngay, thu: thuCuaNgay(b.ngay), du_kien: duKienDaDay(b) })),
    ...giuTruoc.map((b) => ({ ngay: b.ngay, thu: thuCuaNgay(b.ngay), du_kien: duKienDaDay(b) })),
  ].sort((a, b) => a.ngay.localeCompare(b.ngay));
  const tongBuoi = moi.reduce((s, n) => s + soBuoiDuKien(n.du_kien), 0) + daDay;
  const kq: KetQuaDoiLich = {
    lich,
    them: moi.filter((n) => !ngayCu.has(n.ngay)),
    xoa: [],
    doiDuKien: [],
    giuDaCham: daChamDs.filter((b) => !thuVaoNgay(ts, b.ngay) || laNgayNghi(b.ngay, ts.ngayNghi)),
    tongBuoi,
    thieu: ts.soBuoi ? Math.max(ts.soBuoi - tongBuoi, 0) : 0,
    ketThuc: lich.at(-1)?.ngay ?? null,
  };
  for (const b of daCo) {
    if (daCham(b)) continue;
    const n = theoNgay.get(b.ngay);
    if (!n) kq.xoa.push(b);
    else if (b.du_kien !== n.du_kien) kq.doiDuKien.push({ id: b.id, ngay: b.ngay, du_kien: n.du_kien, cu: b.du_kien });
  }
  return kq;
}

// ---- Đổi lịch từ một ngày (client dùng để xem trước, server dùng để lưu) ----

export interface LopDoiLich extends LichCuaLop {
  ngay_bat_dau: string | null;
  ngay_ket_thuc: string | null;
  so_tiet: number | null;
  tiet_moi_buoi: number;
  so_buoi_ke_hoach: number | null;
}

export type KetQuaDoiLichTu =
  | { loi: string }
  | {
      loi: null;
      kq: KetQuaDoiLich;
      goc: Partial<Record<number, DuKien>>; // lịch ban đầu
      doi: DoiLichTuan[]; // các lần đổi lịch sau khi thêm lần này
      soBuoi: number | null;
      thieuNeuGiu: number; // giữ ngày kết thúc cũ thì thiếu mấy buổi
    };

export function tinhDoiLichTu(
  lop: LopDoiLich,
  daCo: NgayDaCo[],
  yc: { tuNgay: string; thu: Partial<Record<number, DuKien>>; keoDai: boolean; ngayNghi?: (NgayNghi | string)[] },
): KetQuaDoiLichTu {
  const cacNgay = daCo.map((b) => b.ngay).sort();
  const batDau = lop.ngay_bat_dau ?? cacNgay[0];
  const ketThuc = lop.ngay_ket_thuc ?? cacNgay.at(-1) ?? null;
  const soBuoi = lop.so_buoi_ke_hoach ?? (lop.so_tiet ? Math.ceil(lop.so_tiet / lop.tiet_moi_buoi) : null);
  if (!Object.values(yc.thu).some(Boolean)) return { loi: 'Cần chọn ít nhất một thứ trong tuần' };
  if (!batDau) return { loi: 'Lớp chưa có ngày bắt đầu. Hãy nhập ngày bắt đầu và lịch dạy hằng tuần của lớp trước.' };
  if (yc.tuNgay <= batDau)
    return { loi: 'Ngày đổi lịch phải sau ngày bắt đầu của lớp. Muốn đổi từ đầu thì sửa "Lịch dạy hằng tuần" của lớp.' };
  if (!ketThuc && !soBuoi) return { loi: 'Lớp cần có ngày kết thúc hoặc số buổi kế hoạch để biết xếp lịch đến khi nào' };
  if (!soBuoi && ketThuc! < yc.tuNgay) return { loi: 'Ngày đổi lịch phải trước ngày kết thúc của lớp' };

  const goc = lichBanDau(lop);
  const doi = docLichDoi(lop.lich_doi).filter((d) => d.tu < yc.tuNgay);
  // Đổi về đúng lịch của giai đoạn trước = bỏ lần đổi, không ghi thêm
  if (!cungLich(chonGiaiDoan(goc, doi, yc.tuNgay), yc.thu)) doi.push({ tu: yc.tuNgay, thu: yc.thu });
  const ts = { batDau, ketThuc, soBuoi, thu: goc, doi, tuNgay: yc.tuNgay, ngayNghi: yc.ngayNghi };
  const giu = doiLichTheoMau(ts, daCo);
  return {
    loi: null,
    kq: yc.keoDai && giu.thieu > 0 ? doiLichTheoMau({ ...ts, keoDai: true }, daCo) : giu,
    goc,
    doi,
    soBuoi,
    thieuNeuGiu: giu.thieu,
  };
}
