// Dùng chung quy tắc nghiệp vụ với server (một nguồn duy nhất, không chép lại):
// tính tiền, thứ trong tuần, đọc/viết lịch phân công.
export { tinhLop, tienDcNgay, soBuoiTrongNgay, congKetQua, giaMotBuoi } from '../../../server/src/services/tinhTien';
export { thuCuaNgay } from '../../../server/src/utils/thu';
export {
  docLichDoi,
  lichBanDau,
  lichVaoNgay,
  moTaThu,
  phanTichLichPhanCong,
  taoLichPhanCong,
  type LichCuaLop,
  type LichTheoThu,
} from '../../../server/src/utils/lichPhanCong';
export { doiLichTheoMau, tinhDoiLichTu, sinhLichChiTiet, soBuoiDuKien as soBuoiTheoDuKien } from '../../../server/src/services/sinhLich';
export { timDoiLich, type DoiLich } from '../../../server/src/services/doiLichTuan';
