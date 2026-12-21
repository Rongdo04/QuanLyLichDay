import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, khoa } from '../api';
import type { LopChiTiet } from '../api/types';
import { congNgay, dauTuan, dinhDangNgay, homNay } from '../lib/format';
import { docLichDoi, lichVaoNgay, moTaThu, tinhDoiLichTu, type doiLichTheoMau, type LichTheoThu } from '../lib/nghiepVu';
import { thongBao } from '../lib/thongBao';
import { ChonThuTrongTuan, lichTuanGui } from './ChonThuTrongTuan';
import { Modal } from './ChungUI';

// Lớp đổi lịch giữa chừng: chọn ngày bắt đầu đổi + thứ mới. Các ngày trước mốc giữ nguyên,
// các ngày chưa chấm từ mốc trở đi xếp lại theo lịch mới.

function useDoiLich(lopId: number, xong?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: { tu_ngay: string; thu: LichTheoThu; keo_dai: boolean }) =>
      api.lop.doiLich(lopId, { ...d, thu: lichTuanGui(d.thu) }),
    onSuccess: (l, d) => {
      qc.invalidateQueries();
      const thieu = l.doi_lich?.thieu;
      thongBao(
        `Từ ${dinhDangNgay(d.tu_ngay)}: ${moTaThu(d.thu)}. Buổi cuối ${dinhDangNgay(l.ngay_ket_thuc)}` +
          (thieu ? `, còn thiếu ${thieu} buổi so với kế hoạch` : ''),
      );
      xong?.();
    },
  });
}

export function DoiLichTuNgay({ lop, mo, onDong }: { lop: LopChiTiet; mo: boolean; onDong: () => void }) {
  return (
    <Modal mo={mo} tieuDe={`Đổi lịch từ ngày — ${lop.ten_sheet}`} onDong={onDong} rong="max-w-2xl">
      <FormDoiLich lop={lop} onDong={onDong} />
    </Modal>
  );
}

function FormDoiLich({ lop, onDong }: { lop: LopChiTiet; onDong: () => void }) {
  const { data: caiDat } = useQuery({ queryKey: khoa.caiDat, queryFn: api.caiDat.lay });
  const batDau = lop.ngay_bat_dau ?? lop.buoi[0]?.ngay ?? null;
  // Mặc định: thứ Hai tuần sau (lớp chưa khai giảng thì tuần thứ hai của lớp)
  const [tuNgay, setTuNgay] = useState(() => {
    const moc = batDau && batDau > homNay() ? batDau : homNay();
    return congNgay(dauTuan(moc), 7);
  });
  const [thu, setThu] = useState<LichTheoThu>({});
  const [keoDai, setKeoDai] = useState(true);
  const luu = useDoiLich(lop.id, onDong);

  const coThu = Object.values(thu).some(Boolean);
  const cu = tuNgay ? moTaThu(lichVaoNgay(lop, congNgay(tuNgay, -1))) : '';
  const kq = coThu && tuNgay && caiDat ? tinhDoiLichTu(lop, lop.buoi, { tuNgay, thu, keoDai, ngayNghi: caiDat.ngay_nghi }) : null;
  const biThay = tuNgay ? docLichDoi(lop.lich_doi).filter((d) => d.tu >= tuNgay) : [];

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (kq?.loi === null) luu.mutate({ tu_ngay: tuNgay, thu, keo_dai: keoDai });
      }}
    >
      <div>
        <label className="nhan" htmlFor="dl-tu">
          Bắt đầu lịch mới từ ngày
        </label>
        <input
          id="dl-tu"
          type="date"
          className="o-nhap sm:w-48"
          required
          min={batDau ? congNgay(batDau, 1) : undefined}
          value={tuNgay}
          onChange={(e) => setTuNgay(e.target.value)}
        />
        {cu && (
          <p className="mt-1 text-sm text-slate-600">
            Lịch trước đó: <b>{cu}</b>
          </p>
        )}
      </div>
      <div>
        <div className="nhan">Lịch mới</div>
        <ChonThuTrongTuan thu={thu} onDoi={setThu} />
      </div>
      {biThay.length > 0 && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Lần đổi lịch từ {biThay.map((d) => dinhDangNgay(d.tu)).join(', ')} sẽ bị thay bằng lịch này.
        </p>
      )}

      {kq?.loi && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{kq.loi}</p>}
      {kq?.loi === null && (
        <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          {kq.thieuNeuGiu > 0 && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={keoDai} onChange={(e) => setKeoDai(e.target.checked)} />
              <span>
                Kéo dài đến khi đủ {kq.soBuoi} buổi (giữ ngày kết thúc {dinhDangNgay(lop.ngay_ket_thuc ?? lop.buoi.at(-1)?.ngay)} thì thiếu{' '}
                {kq.thieuNeuGiu} buổi)
              </span>
            </label>
          )}
          <MoTaDoiLich kq={kq.kq} />
          <p className="text-sm text-slate-600">
            Các ngày trước {dinhDangNgay(tuNgay)} và ngày đã chấm được giữ nguyên.
            {kq.kq.ketThuc && ` Buổi cuối: ${dinhDangNgay(kq.kq.ketThuc)}.`}
          </p>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" className="btn-phu" onClick={onDong}>
          Đóng
        </button>
        <button className="btn-chinh" disabled={!kq || !!kq.loi || luu.isPending}>
          {luu.isPending ? 'Đang đổi…' : 'Đổi lịch'}
        </button>
      </div>
    </form>
  );
}

// Các giai đoạn lịch của lớp; chỉ bỏ được lần đổi gần nhất (quay lại lịch của giai đoạn trước)
export function CacGiaiDoan({ lop }: { lop: LopChiTiet }) {
  const doi = docLichDoi(lop.lich_doi);
  const luu = useDoiLich(lop.id);
  if (!doi.length) return null;
  const cuoi = doi.at(-1)!;
  const truocCuoi = lichVaoNgay(lop, congNgay(cuoi.tu, -1));
  return (
    <ul className="mt-2 space-y-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {doi.map((d) => (
        <li key={d.tu} className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Đổi lịch từ <b>{dinhDangNgay(d.tu)}</b>: {moTaThu(d.thu)}
          </span>
          {d === cuoi && Object.keys(truocCuoi).length > 0 && (
            <button
              type="button"
              className="btn-phu btn-nho"
              disabled={luu.isPending}
              onClick={() =>
                confirm(`Bỏ lần đổi lịch từ ${dinhDangNgay(d.tu)}? Các ngày chưa chấm từ đó sẽ xếp lại theo lịch: ${moTaThu(truocCuoi)}.`) &&
                luu.mutate({ tu_ngay: d.tu, thu: truocCuoi, keo_dai: true })
              }
            >
              Bỏ lần đổi này
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

const TEN_BUOI = { S: 'sáng', C: 'chiều', SC: 'cả ngày' } as const;

export function MoTaDoiLich({ kq }: { kq: ReturnType<typeof doiLichTheoMau> }) {
  const { them, xoa, doiDuKien, giuDaCham, lich } = kq;
  if (!them.length && !xoa.length && !doiDuKien.length)
    return <p className="text-sm text-slate-600">Các ngày đã có đã khớp lịch mới, không cần đổi.</p>;
  const ds = (a: { ngay: string }[]) =>
    a.length > 6 ? `${a.slice(0, 6).map((n) => dinhDangNgay(n.ngay)).join(', ')}…` : a.map((n) => dinhDangNgay(n.ngay)).join(', ');
  return (
    <ul className="space-y-0.5 text-sm">
      <li className="text-slate-600">
        Lịch mới: <b>{lich.length} ngày</b>, {kq.tongBuoi} buổi
        {lich.length > 0 && ` (${dinhDangNgay(lich[0].ngay)} – ${dinhDangNgay(lich.at(-1)!.ngay)})`}. Cập nhật sẽ:
      </li>
      {them.length > 0 && (
        <li className="text-emerald-700">
          + Thêm {them.length} ngày: {ds(them)}
        </li>
      )}
      {xoa.length > 0 && (
        <li className="text-red-700">
          − Bỏ {xoa.length} ngày chưa chấm: {ds(xoa)}
        </li>
      )}
      {doiDuKien.length > 0 && (
        <li className="text-blue-700">
          ~ Đổi buổi dự kiến {doiDuKien.length} ngày:{' '}
          {doiDuKien
            .slice(0, 6)
            .map((d) => `${dinhDangNgay(d.ngay)} ${d.cu ? `${TEN_BUOI[d.cu]} → ` : ''}${TEN_BUOI[d.du_kien]}`)
            .join(', ')}
          {doiDuKien.length > 6 && '…'}
        </li>
      )}
      {giuDaCham.length > 0 && (
        <li className="text-amber-700">
          Giữ {giuDaCham.length} ngày đã chấm không còn đúng lịch: {ds(giuDaCham)} (xóa tay ở trang Chấm buổi nếu cần)
        </li>
      )}
    </ul>
  );
}
