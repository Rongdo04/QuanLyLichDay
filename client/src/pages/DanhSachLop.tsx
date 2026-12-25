import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import type { LopThongKe, TrangThai } from '../api/types';
import { BaoLoiTai, DangTai, NhanTrangThai, ThanhTienDo, TieuDeTrang, TrongRong } from '../components/ChungUI';
import { chuHeSo, dinhDangNgay, dinhDangTien, NHAN_TRANG_THAI } from '../lib/format';
import { useDsKyHoc, useDsLop, useDsTruong } from '../lib/hooks';
import { thongBao } from '../lib/thongBao';

// Thêm lớp từ danh sách đang lọc: điền sẵn trường và kỳ học
function thamSoLopMoi(truongId: string, kyId?: number) {
  const p = new URLSearchParams();
  if (truongId) p.set('truong', truongId);
  if (kyId) p.set('ky', String(kyId));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function TrangDanhSachLop() {
  const [params, setParams] = useSearchParams();
  const truongId = params.get('truong') ?? '';
  const trangThai = (params.get('trang-thai') ?? '') as TrangThai | '';
  const ky = params.get('ky') ?? ''; // id kỳ học, 'chua' = chưa xếp kỳ (chọn ở menu trái)
  const [tim, setTim] = useState('');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: dsTruong } = useDsTruong();
  const { data: dsKy } = useDsKyHoc();
  const kyDangXem = dsKy?.find((k) => String(k.id) === ky);
  const tenKy = ky === 'chua' ? 'Chưa xếp kỳ' : kyDangXem?.ten;
  const { data: dsLop, isLoading, error } = useDsLop();

  const nhanBan = useMutation({
    mutationFn: (id: number) => api.lop.nhanBan(id),
    onSuccess: (l) => {
      qc.invalidateQueries();
      thongBao(`Đã nhân bản thành "${l.ten_sheet}". Hãy sửa học phần cho lớp mới.`);
      navigate(`/lop/${l.id}`);
    },
  });

  const thanhToan = useMutation({
    mutationFn: ({ l, da }: { l: LopThongKe; da: boolean }) => api.lop.sua(l.id, { da_thanh_toan: da }),
    onSuccess: (l) => {
      qc.invalidateQueries();
      thongBao(l.da_thanh_toan ? `"${l.ten_sheet}": trường đã thanh toán` : `"${l.ten_sheet}": bỏ đánh dấu đã thanh toán`);
    },
  });

  const doiLoc = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const ds = useMemo(() => {
    const t = tim.trim().toLowerCase();
    return (dsLop ?? []).filter(
      (l) =>
        (!ky || (ky === 'chua' ? l.ky_hoc_id == null : l.ky_hoc_id === Number(ky))) &&
        (!truongId || l.truong_id === Number(truongId)) &&
        (!trangThai || l.trang_thai === trangThai) &&
        (!t || [l.ten_sheet, l.hoc_phan, l.ma_lop ?? '', l.lop_van_hoa ?? ''].some((s) => s.toLowerCase().includes(t))),
    );
  }, [dsLop, ky, truongId, trangThai, tim]);
  const tongTien = ds.reduce((s, l) => s + l.tong, 0);
  const tienDaTT = ds.reduce((s, l) => s + (l.da_thanh_toan ? l.tong : 0), 0);

  return (
    <>
      <TieuDeTrang
        tieuDe={tenKy ? `Lớp học · ${tenKy}` : 'Lớp học'}
        phu={
          kyDangXem
            ? kyDangXem.ngay_bat_dau || kyDangXem.ngay_ket_thuc
              ? `Từ ${dinhDangNgay(kyDangXem.ngay_bat_dau) || '…'} đến ${dinhDangNgay(kyDangXem.ngay_ket_thuc) || '…'}`
              : 'Các lớp đã xếp vào kỳ này.'
            : ky === 'chua'
              ? 'Các lớp chưa thuộc kỳ học nào. Mở lớp, chọn kỳ học để xếp.'
              : 'Mỗi lớp + học phần tương ứng một sheet trong file Excel nộp cho trường.'
        }
      >
        <Link className="btn-chinh" to={`/lop/moi${thamSoLopMoi(truongId, kyDangXem?.id)}`}>
          + Thêm lớp
        </Link>
      </TieuDeTrang>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select className="o-nhap sm:w-auto" aria-label="Lọc theo trường" value={truongId} onChange={(e) => doiLoc('truong', e.target.value)}>
          <option value="">Tất cả trường</option>
          {dsTruong?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.ma} — {t.ten}
            </option>
          ))}
        </select>
        <select
          className="o-nhap sm:w-auto"
          aria-label="Lọc theo trạng thái"
          value={trangThai}
          onChange={(e) => doiLoc('trang-thai', e.target.value)}
        >
          <option value="">Mọi trạng thái</option>
          {Object.entries(NHAN_TRANG_THAI).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          className="o-nhap sm:w-56"
          type="search"
          placeholder="Tìm tên sheet, học phần, mã lớp…"
          aria-label="Tìm lớp"
          value={tim}
          onChange={(e) => setTim(e.target.value)}
        />
      </div>

      <div className="the overflow-x-auto">
        {isLoading ? (
          <DangTai />
        ) : error ? (
          <div className="p-4">
            <BaoLoiTai loi={error} />
          </div>
        ) : !ds.length ? (
          <TrongRong>
            {dsLop?.length ? (
              'Không có lớp nào khớp bộ lọc.'
            ) : (
              <>
                Chưa có lớp nào.{' '}
                <Link className="lien-ket" to="/lop/moi">
                  Thêm lớp
                </Link>{' '}
                hoặc{' '}
                <Link className="lien-ket" to="/excel">
                  nhập từ file Excel cũ
                </Link>
                .
              </>
            )}
          </TrongRong>
        ) : (
          <table className="bang bang-the">
            <thead>
              <tr>
                <th>Lớp / học phần</th>
                <th className="w-24">Trường</th>
                <th className="w-28 text-right">Đơn giá</th>
                <th className="w-36">Tiến độ</th>
                <th className="w-32 text-right">Tổng tiền</th>
                <th className="w-24 text-center">Đã thanh toán</th>
                <th className="w-28">Trạng thái</th>
                <th className="w-52" />
              </tr>
            </thead>
            <tbody>
              {ds.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link to={`/lop/${l.id}`} className="font-medium text-slate-900 hover:text-blue-700 hover:underline">
                      {l.ten_sheet}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {l.hoc_phan}
                      {l.ma_lop && ` · ${l.ma_lop}`}
                      {l.si_so && ` · ${l.si_so} SV`}
                      {l.dia_diem_ten && ` · ${l.dia_diem_ten}`}
                      {!ky && l.ky_hoc_ten && ` · ${l.ky_hoc_ten}`}
                    </div>
                  </td>
                  <td data-nhan="Trường" title={l.truong_ten}>{l.truong_ma}</td>
                  <td data-nhan="Đơn giá" className="text-right tabular-nums">
                    {dinhDangTien(l.don_gia)}
                    {(l.tinh_theo === 'tiet' || l.he_so !== 1) && (
                      <div className="text-xs text-slate-500">
                        {l.tinh_theo === 'tiet' && '/ tiết'}
                        {chuHeSo(l.he_so)}
                      </div>
                    )}
                  </td>
                  <td data-nhan="Tiến độ">
                    <ThanhTienDo da={l.soBuoi} keHoach={l.so_buoi_ke_hoach} />
                  </td>
                  <td data-nhan="Tổng tiền" className="text-right font-medium tabular-nums">{dinhDangTien(l.tong)}</td>
                  <td data-nhan="Đã thanh toán" className="text-center">
                    <input
                      type="checkbox"
                      className="h-6 w-6 md:h-4 md:w-4 cursor-pointer accent-emerald-600"
                      aria-label={`Trường đã thanh toán lớp ${l.ten_sheet}`}
                      title="Tích khi trường đã thanh toán tiền lớp này"
                      checked={!!l.da_thanh_toan}
                      disabled={thanhToan.isPending}
                      onChange={(e) => thanhToan.mutate({ l, da: e.target.checked })}
                    />
                  </td>
                  <td data-nhan="Trạng thái">
                    <NhanTrangThai trangThai={l.trang_thai} />
                  </td>
                  <td className="o-rong">
                    <div className="flex justify-end gap-1.5">
                      <Link className="btn-chinh btn-nho" to={`/cham-buoi?lop=${l.id}`}>
                        Chấm buổi
                      </Link>
                      <Link className="btn-phu btn-nho" to={`/lop/${l.id}`}>
                        Sửa
                      </Link>
                      <button
                        className="btn-phu btn-nho"
                        disabled={nhanBan.isPending}
                        title="Tạo học phần mới cho cùng lớp, không phải nhập lại thông tin"
                        onClick={() => nhanBan.mutate(l.id)}
                      >
                        Nhân bản
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-medium">
                <td className="px-3 py-2" colSpan={4}>
                  {ds.length} lớp
                </td>
                <td data-nhan="Tổng tiền" className="px-3 py-2 text-right tabular-nums">{dinhDangTien(tongTien)}</td>
                <td className="o-rong px-3 py-2 text-center text-xs font-normal text-slate-500" colSpan={2}>
                  Đã thanh toán {dinhDangTien(tienDaTT)} · còn {dinhDangTien(tongTien - tienDaTT)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </>
  );
}
