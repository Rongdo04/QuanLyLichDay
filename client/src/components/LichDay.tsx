import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import { api, khoa } from '../api';
import type { BuoiDayDu } from '../api/types';
import { coChieu, coSang, duKienCuaBuoi } from '../lib/duKien';
import { congNgay, cuoiThang, dauThang, dauTuan, dinhDangNgay, homNay, ngayNgan, soThu } from '../lib/format';
import { useDsLop } from '../lib/hooks';
import { moTaThu, thuCuaNgay, timDoiLich, type DoiLich } from '../lib/nghiepVu';
import { BaoLoiTai, DangTai } from './ChungUI';

// Lịch dạy dạng thời khóa biểu (2 tuần) và dạng tháng. Mỗi lớp một màu cố định:
// tô đậm = đã dạy, nền nhạt viền nét đứt = dự kiến.

// Viết đủ tên class để Tailwind nhận ra
const MAU = [
  { dam: 'border-blue-600 bg-blue-600 text-white', nhat: 'border-blue-400 bg-blue-50 text-blue-900', cham: 'bg-blue-600' },
  { dam: 'border-emerald-700 bg-emerald-700 text-white', nhat: 'border-emerald-500 bg-emerald-50 text-emerald-900', cham: 'bg-emerald-700' },
  { dam: 'border-violet-600 bg-violet-600 text-white', nhat: 'border-violet-400 bg-violet-50 text-violet-900', cham: 'bg-violet-600' },
  { dam: 'border-orange-700 bg-orange-700 text-white', nhat: 'border-orange-400 bg-orange-50 text-orange-900', cham: 'bg-orange-700' },
  { dam: 'border-pink-600 bg-pink-600 text-white', nhat: 'border-pink-400 bg-pink-50 text-pink-900', cham: 'bg-pink-600' },
  { dam: 'border-cyan-700 bg-cyan-700 text-white', nhat: 'border-cyan-500 bg-cyan-50 text-cyan-900', cham: 'bg-cyan-700' },
  { dam: 'border-lime-700 bg-lime-700 text-white', nhat: 'border-lime-500 bg-lime-50 text-lime-900', cham: 'bg-lime-700' },
  { dam: 'border-slate-600 bg-slate-600 text-white', nhat: 'border-slate-400 bg-slate-100 text-slate-900', cham: 'bg-slate-600' },
];
type Mau = (typeof MAU)[number];

const TEN_THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

interface O {
  b: BuoiDayDu;
  daDay: boolean;
  chuaCham: boolean; // ngày đã qua mà chưa chấm buổi nào
}
interface NgayLich {
  sang: O[];
  chieu: O[];
  chuaRo: O[]; // ngày thêm lẻ, chưa biết dạy sáng hay chiều
}

function xepTheoNgay(ds: BuoiDayDu[], hn: string): Map<string, NgayLich> {
  const m = new Map<string, NgayLich>();
  for (const b of ds) {
    if (!m.has(b.ngay)) m.set(b.ngay, { sang: [], chieu: [], chuaRo: [] });
    const n = m.get(b.ngay)!;
    const dk = duKienCuaBuoi(b, b);
    const chuaCham = b.ngay < hn && !b.sang && !b.chieu;
    if (b.sang || coSang(dk)) n.sang.push({ b, daDay: !!b.sang, chuaCham });
    if (b.chieu || coChieu(dk)) n.chieu.push({ b, daDay: !!b.chieu, chuaCham });
    if (!b.sang && !b.chieu && !dk) n.chuaRo.push({ b, daDay: false, chuaCham });
  }
  return m;
}

// Cả ngày chỉ dạy một lớp và hai buổi cùng trạng thái → gộp thành một khối
const laCaNgay = (n: NgayLich) =>
  n.sang.length === 1 && n.chieu.length === 1 && n.sang[0].b.id === n.chieu[0].b.id && n.sang[0].daDay === n.chieu[0].daDay;

interface ChungLich {
  theoNgay: Map<string, NgayLich>;
  mauCua: (lopId: number) => Mau;
  noi: number | null; // lớp đang được làm nổi, các lớp khác mờ đi
  hn: string;
}

function Khoi({ o, buoi, c, className = '' }: { o: O; buoi: string; c: ChungLich; className?: string }) {
  const { b, daDay, chuaCham } = o;
  const mau = c.mauCua(b.lop_id);
  const trangThai = daDay ? 'đã dạy' : chuaCham ? 'chưa chấm' : 'dự kiến';
  return (
    <Link
      to={`/cham-buoi?ngay=${b.ngay}`}
      title={`${b.ten_sheet} — ${b.hoc_phan}\n${b.truong_ma}${b.dia_diem_ten ? ` · ${b.dia_diem_ten}` : ''}\n${buoi} ${dinhDangNgay(b.ngay)}: ${trangThai}`}
      className={`flex min-w-0 flex-col justify-center rounded-md border-2 px-2 py-1.5 text-xs leading-snug transition-opacity hover:brightness-95 ${
        daDay ? mau.dam : `border-dashed ${mau.nhat}`
      } ${c.noi !== null && c.noi !== b.lop_id ? 'opacity-20' : ''} ${className}`}
    >
      <span className="truncate font-semibold">{b.ten_sheet}</span>
      <span className="truncate opacity-80">{b.hoc_phan}</span>
      <span className="truncate opacity-80">
        {b.truong_ma}
        {b.dia_diem_ten && ` · ${b.dia_diem_ten}`}
      </span>
      {(buoi === 'Cả ngày' || chuaCham) && (
        <span className="mt-0.5 truncate font-semibold">
          {buoi === 'Cả ngày' && 'Cả ngày'}
          {buoi === 'Cả ngày' && chuaCham && ' · '}
          {chuaCham && <span className="text-amber-700">Chưa chấm</span>}
        </span>
      )}
    </Link>
  );
}

function CacKhoi({ ds, buoi, c }: { ds: O[]; buoi: string; c: ChungLich }) {
  const trung = ds.length > 1 && ds[0].b.ngay >= c.hn;
  return (
    <>
      {trung && <div className="text-[11px] font-semibold text-red-600">⚠ Trùng {ds.length} lớp</div>}
      {ds.map((o) => (
        <Khoi key={o.b.id} o={o} buoi={buoi} c={c} />
      ))}
    </>
  );
}

function BangTuan({ batDau, tieuDe, c }: { batDau: string; tieuDe: string; c: ChungLich }) {
  const ngay = TEN_THU.map((_, i) => congNgay(batDau, i));
  const coLich = ngay.filter((n) => c.theoNgay.has(n));
  const lay = (n: string): NgayLich => c.theoNgay.get(n) ?? { sang: [], chieu: [], chuaRo: [] };
  const coChuaRo = ngay.some((n) => lay(n).chuaRo.length);
  const nen = (n: string) => (n === c.hn ? 'bg-blue-50' : 'bg-white');
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-slate-700">
        {tieuDe}{' '}
        <span className="font-normal text-slate-500">
          ({ngayNgan(batDau)} – {ngayNgan(ngay[6])})
        </span>
      </h3>

      {/* Máy tính: cột là thứ, hàng là sáng / chiều */}
      <div className="hidden grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] gap-px overflow-hidden rounded-md border border-slate-200 bg-slate-200 md:grid">
        <div className="bg-slate-50" />
        {ngay.map((n, i) => (
          <Link
            key={n}
            to={`/cham-buoi?ngay=${n}`}
            className={`px-1 py-1.5 text-center text-xs hover:underline ${n === c.hn ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-600'}`}
          >
            <span className="font-semibold">{TEN_THU[i]}</span> {ngayNgan(n)}
          </Link>
        ))}
        <div className="row-start-2 flex items-center justify-center bg-slate-50 text-xs font-medium text-slate-600">Sáng</div>
        <div className="row-start-3 flex items-center justify-center bg-slate-50 text-xs font-medium text-slate-600">Chiều</div>
        {ngay.map((n, i) => {
          const l = lay(n);
          const cot = { gridColumn: i + 2 };
          if (laCaNgay(l))
            return (
              <div key={n} style={cot} className={`row-span-2 row-start-2 flex min-w-0 p-1 ${nen(n)}`}>
                <Khoi o={l.sang[0]} buoi="Cả ngày" c={c} className="flex-1" />
              </div>
            );
          return (['sang', 'chieu'] as const).map((k) => (
            <div
              key={n + k}
              style={cot}
              className={`flex min-h-[4.5rem] min-w-0 flex-col justify-center gap-1 p-1 ${k === 'sang' ? 'row-start-2' : 'row-start-3'} ${nen(n)}`}
            >
              <CacKhoi ds={l[k]} buoi={k === 'sang' ? 'Sáng' : 'Chiều'} c={c} />
            </div>
          ));
        })}
        {coChuaRo && (
          <>
            <div className="row-start-4 flex items-center justify-center bg-slate-50 px-1 text-center text-[11px] text-slate-500">Chưa rõ buổi</div>
            {ngay.map((n, i) => (
              <div key={n} style={{ gridColumn: i + 2 }} className={`row-start-4 flex min-w-0 flex-col gap-1 p-1 ${nen(n)}`}>
                {lay(n).chuaRo.map((o) => (
                  <Khoi key={o.b.id} o={o} buoi="Chưa rõ buổi" c={c} />
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      {/* Điện thoại: mỗi ngày có lịch một hàng, ô Sáng bên trái, ô Chiều bên phải */}
      <div className="space-y-2 md:hidden">
        {coLich.length === 0 && <p className="text-sm text-slate-500">Không có lịch.</p>}
        {coLich.map((n) => {
          const l = lay(n);
          return (
            <div key={n} className={`rounded-md border p-2 ${n === c.hn ? 'border-blue-300 bg-blue-50' : 'border-slate-200'}`}>
              <div className="mb-1.5 text-sm font-medium">
                {thuCuaNgay(n)}, {ngayNgan(n)}
                {n === c.hn && <span className="ml-1.5 rounded bg-blue-600 px-1 py-0.5 text-[10px] text-white">Hôm nay</span>}
              </div>
              {laCaNgay(l) ? (
                <Khoi o={l.sang[0]} buoi="Cả ngày" c={c} />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {(['sang', 'chieu'] as const).map((k) => (
                    <div key={k} className="flex flex-col gap-1">
                      <div className="text-[11px] text-slate-500">{k === 'sang' ? 'Sáng' : 'Chiều'}</div>
                      {l[k].length ? (
                        <CacKhoi ds={l[k]} buoi={k === 'sang' ? 'Sáng' : 'Chiều'} c={c} />
                      ) : (
                        <div className="flex min-h-10 flex-1 items-center justify-center rounded-md bg-slate-50 text-xs text-slate-400">Trống</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {l.chuaRo.map((o) => (
                <Khoi key={o.b.id} o={o} buoi="Chưa rõ buổi" c={c} className="mt-1" />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BangThang({ thang, tuanDoi, c }: { thang: string; tuanDoi: Set<string>; c: ChungLich }) {
  const dau = dauTuan(dauThang(thang));
  const cuoi = cuoiThang(thang);
  const tuan: string[] = [];
  for (let t = dau; t <= cuoi; t = congNgay(t, 7)) tuan.push(t);
  return (
    <div className="overflow-hidden rounded-md border border-slate-200">
      <div className="grid grid-cols-7 gap-px bg-slate-200">
        {TEN_THU.map((t) => (
          <div key={t} className="bg-slate-50 py-1.5 text-center text-xs font-semibold text-slate-600">
            {t}
          </div>
        ))}
        {tuan.flatMap((t) =>
          TEN_THU.map((_, i) => {
            const n = congNgay(t, i);
            const l = c.theoNgay.get(n);
            const muc: { o: O; buoi: string }[] = !l
              ? []
              : laCaNgay(l)
                ? [{ o: l.sang[0], buoi: 'Cả ngày' }]
                : [
                    ...l.sang.map((o) => ({ o, buoi: 'Sáng' })),
                    ...l.chieu.map((o) => ({ o, buoi: 'Chiều' })),
                    ...l.chuaRo.map((o) => ({ o, buoi: '?' })),
                  ];
            return (
              <Link
                key={n}
                to={`/cham-buoi?ngay=${n}`}
                aria-label={`${thuCuaNgay(n)} ${dinhDangNgay(n)}: ${muc.map(({ o, buoi }) => `${o.b.ten_sheet} ${buoi}`).join(', ') || 'không có lịch'}`}
                className={`flex min-h-16 min-w-0 flex-col gap-0.5 p-0.5 hover:bg-slate-50 md:min-h-20 md:p-1 ${
                  n === c.hn ? 'bg-blue-50' : n.startsWith(thang) ? 'bg-white' : 'bg-slate-50 opacity-60'
                } ${tuanDoi.has(t) ? 'border-t-2 border-amber-400' : ''}`}
              >
                <span
                  className={`self-start rounded px-1 text-[11px] tabular-nums ${n === c.hn ? 'bg-blue-600 font-semibold text-white' : 'text-slate-500'}`}
                >
                  {Number(n.slice(8))}
                </span>
                {muc.map(({ o, buoi }) => {
                  const mau = c.mauCua(o.b.lop_id);
                  return (
                    <span
                      key={o.b.id + buoi}
                      title={`${o.b.ten_sheet} — ${o.b.hoc_phan} · ${buoi}`}
                      className={`truncate rounded border px-0.5 text-center text-[11px] leading-4 md:px-1 md:text-left ${
                        buoi === 'Cả ngày' ? 'py-1.5 md:py-2' : ''
                      } ${o.daDay ? mau.dam : `border-dashed ${mau.nhat}`} ${c.noi !== null && c.noi !== o.b.lop_id ? 'opacity-20' : ''}`}
                    >
                      <b>{buoi === 'Cả ngày' ? 'S+C' : buoi === 'Sáng' ? 'S' : buoi === 'Chiều' ? 'C' : '?'}</b>
                      <span className="hidden md:inline"> {o.b.ten_sheet}</span>
                    </span>
                  );
                })}
              </Link>
            );
          }),
        )}
      </div>
    </div>
  );
}

export function LichDay() {
  const hn = homNay();
  const [kieu, setKieu] = useState<'tuan' | 'thang'>('tuan');
  const [moc, setMoc] = useState(hn); // một ngày nằm trong khoảng đang xem
  const [noi, setNoi] = useState<number | null>(null);
  const { data: dsLop } = useDsLop();

  const thang = moc.slice(0, 7);
  const dau = kieu === 'tuan' ? dauTuan(moc) : dauTuan(dauThang(thang));
  const cuoi = kieu === 'tuan' ? congNgay(dau, 13) : congNgay(dauTuan(cuoiThang(thang)), 6);
  // Lấy thêm 5 tuần trước để so xem lớp nào đổi lịch
  const loc = { tu: congNgay(dau, -35), den: cuoi };
  const { data, error } = useQuery({ queryKey: khoa.buoi(loc), queryFn: () => api.buoi.ds(loc), placeholderData: keepPreviousData });

  // Màu theo thứ tự tạo lớp nên không đổi khi chuyển tuần
  const mauCua = useMemo(() => {
    const thuTu = new Map((dsLop ?? []).map((l) => l.id).sort((a, b) => a - b).map((id, i) => [id, i]));
    return (id: number) => MAU[(thuTu.get(id) ?? id) % MAU.length];
  }, [dsLop]);

  const theoNgay = useMemo(() => xepTheoNgay(data ?? [], hn), [data, hn]);
  const doiLich = useMemo(() => {
    const tuanDau = new Map((dsLop ?? []).flatMap((l) => (l.ngay_bat_dau ? [[l.id, dauTuan(l.ngay_bat_dau)] as const] : [])));
    const ds = (data ?? []).flatMap((b) => {
      // Ngày đã chấm thì theo buổi dạy thật, chưa chấm thì theo dự kiến
      const buoi = b.sang && b.chieu ? 'SC' : b.sang ? 'S' : b.chieu ? 'C' : duKienCuaBuoi(b, b);
      return buoi ? [{ lop_id: b.lop_id, tuan: dauTuan(b.ngay), thu: soThu(b.ngay), buoi } as const] : [];
    });
    return timDoiLich(ds, tuanDau).filter((d) => d.tuan >= dau && d.tuan <= cuoi);
  }, [data, dsLop, dau, cuoi]);

  const lopTrongLich = useMemo(() => {
    const m = new Map<number, BuoiDayDu>();
    for (const b of data ?? []) if (b.ngay >= dau && b.ngay <= cuoi) m.set(b.lop_id, b);
    return [...m.values()].sort((a, b) => a.lop_id - b.lop_id);
  }, [data, dau, cuoi]);
  // Lớp đang làm nổi không có trong khoảng đang xem thì bỏ làm nổi
  const noiThat = lopTrongLich.some((l) => l.lop_id === noi) ? noi : null;
  const c: ChungLich = { theoNgay, mauCua, noi: noiThat, hn };

  const doi = (chieu: 1 | -1) =>
    setMoc(kieu === 'tuan' ? congNgay(moc, chieu * 7) : dayjs(dauThang(thang)).add(chieu, 'month').format('YYYY-MM-DD'));
  const tenTuan = (t: string) => {
    const lech = dayjs(t).diff(dauTuan(hn), 'day') / 7;
    return lech === 0 ? 'Tuần này' : lech === 1 ? 'Tuần tới' : lech === -1 ? 'Tuần trước' : 'Tuần';
  };
  const dangHienTai = kieu === 'tuan' ? dau === dauTuan(hn) : thang === hn.slice(0, 7);

  return (
    <section className="the">
      <div className="the-dau flex-wrap">
        <h2 className="font-medium">Lịch dạy{kieu === 'thang' && ` tháng ${thang.slice(5)}/${thang.slice(0, 4)}`}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
            {(['tuan', 'thang'] as const).map((k) => (
              <button
                key={k}
                aria-pressed={kieu === k}
                className={`rounded px-3 py-1.5 text-sm md:py-1 ${kieu === k ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
                onClick={() => setKieu(k)}
              >
                {k === 'tuan' ? 'Tuần' : 'Tháng'}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            <button className="btn-phu" onClick={() => doi(-1)} aria-label={kieu === 'tuan' ? 'Lùi một tuần' : 'Tháng trước'}>
              ‹
            </button>
            <button className="btn-phu" onClick={() => setMoc(hn)} disabled={dangHienTai}>
              Hôm nay
            </button>
            <button className="btn-phu" onClick={() => doi(1)} aria-label={kieu === 'tuan' ? 'Tiến một tuần' : 'Tháng sau'}>
              ›
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <div className="p-4">
          <BaoLoiTai loi={error} />
        </div>
      ) : !data ? (
        <DangTai />
      ) : (
        <div className="space-y-4 p-3 md:p-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {lopTrongLich.map((l) => (
              <button
                key={l.lop_id}
                aria-pressed={noiThat === l.lop_id}
                title="Bấm để chỉ làm nổi lớp này"
                className={`inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border px-2.5 md:min-h-0 md:py-0.5 ${
                  noiThat === l.lop_id ? 'border-slate-700 bg-slate-100 font-semibold' : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
                onClick={() => setNoi(noiThat === l.lop_id ? null : l.lop_id)}
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${mauCua(l.lop_id).cham}`} />
                <span className="truncate">{l.ten_sheet}</span>
              </button>
            ))}
            <span className="flex items-center gap-1.5 text-slate-500 md:ml-auto">
              <span className="h-3 w-4 rounded-sm bg-slate-500" /> đã dạy
              <span className="ml-1 h-3 w-4 rounded-sm border-2 border-dashed border-slate-400 bg-slate-50" /> dự kiến
            </span>
          </div>

          {doiLich.length > 0 && <BaoDoiLich ds={doiLich} ten={new Map(lopTrongLich.map((l) => [l.lop_id, l.ten_sheet]))} mauCua={mauCua} />}

          {kieu === 'tuan' ? (
            [dau, congNgay(dau, 7)].map((t) => <BangTuan key={t} batDau={t} tieuDe={tenTuan(t)} c={c} />)
          ) : (
            <BangThang thang={thang} tuanDoi={new Set(doiLich.map((d) => d.tuan))} c={c} />
          )}
        </div>
      )}
    </section>
  );
}

function BaoDoiLich({ ds, ten, mauCua }: { ds: DoiLich[]; ten: Map<number, string>; mauCua: (id: number) => Mau }) {
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <div className="font-medium">Có lớp đổi lịch</div>
      <ul className="mt-1 space-y-1">
        {ds.map((d) => (
          <li key={`${d.lop_id}-${d.tuan}`}>
            <span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full ${mauCua(d.lop_id).cham}`} />
            <b>{ten.get(d.lop_id)}</b>, từ tuần {ngayNgan(d.tuan)}: {moTaThu(d.truoc)} → <b>{moTaThu(d.sau)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
