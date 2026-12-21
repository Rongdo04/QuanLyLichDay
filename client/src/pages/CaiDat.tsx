import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, khoa } from '../api';
import type { CaiDat, MaNhaCungCap, NgayNghi } from '../api/types';
import { BaoLoiTai, DangTai, TieuDeTrang } from '../components/ChungUI';
import { useNguoiDung } from '../components/CongDangNhap';
import { dinhDangDungLuong, dinhDangNgay } from '../lib/format';
import { thongBao } from '../lib/thongBao';

export function TrangCaiDat() {
  const qc = useQueryClient();
  const toi = useNguoiDung();
  const { data, isLoading, error } = useQuery({ queryKey: khoa.caiDat, queryFn: api.caiDat.lay });
  const [form, setForm] = useState<CaiDat | null>(null);
  useEffect(() => {
    if (data && !form) setForm(data);
  }, [data, form]);

  const luu = useMutation({
    mutationFn: (f: CaiDat) =>
      api.caiDat.ghi({ ...f, ngay_nghi: f.ngay_nghi.filter((n) => n.tu).map((n) => ({ ...n, den: n.den || null, ten: n.ten || null })) }),
    onSuccess: (d) => {
      qc.setQueryData(khoa.caiDat, d);
      qc.invalidateQueries({ queryKey: khoa.saoLuu });
      setForm(d);
      thongBao('Đã lưu cài đặt');
    },
  });

  if (isLoading || (!form && !error)) return <DangTai />;
  if (error || !form) return <BaoLoiTai loi={error} />;

  const doi = <K extends keyof CaiDat>(k: K, v: CaiDat[K]) => setForm({ ...form, [k]: v });
  const doiNgayNghi = (i: number, n: Partial<NgayNghi>) =>
    doi('ngay_nghi', form.ngay_nghi.map((x, j) => (j === i ? { ...x, ...n } : x)));
  const guiForm = (e: FormEvent) => {
    e.preventDefault();
    luu.mutate(form);
  };

  return (
    <>
      <TieuDeTrang tieuDe="Cài đặt" />
      <form onSubmit={guiForm} className="space-y-4">
        <div className="the">
          <div className="the-dau">
            <h2 className="font-medium">Thông tin giáo viên</h2>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-3">
            <O nhan="Họ tên" id="ten-gv">
              <input id="ten-gv" className="o-nhap" required value={form.ten_gv} onChange={(e) => doi('ten_gv', e.target.value)} />
            </O>
            <O nhan="Mã giáo viên" id="ma-gv">
              <input id="ma-gv" className="o-nhap" value={form.ma_gv} onChange={(e) => doi('ma_gv', e.target.value)} />
            </O>
            <O nhan="Số điện thoại" id="sdt">
              <input id="sdt" className="o-nhap" value={form.sdt} onChange={(e) => doi('sdt', e.target.value)} />
            </O>
            <O nhan="Giờ vào lớp buổi sáng" id="gio-sang">
              <input id="gio-sang" className="o-nhap" value={form.gio_sang} placeholder="07h30" onChange={(e) => doi('gio_sang', e.target.value)} />
            </O>
            <O nhan="Giờ vào lớp buổi chiều" id="gio-chieu">
              <input id="gio-chieu" className="o-nhap" value={form.gio_chieu} placeholder="13h30" onChange={(e) => doi('gio_chieu', e.target.value)} />
            </O>
            <O nhan="Năm học" id="nam-hoc">
              <input
                id="nam-hoc"
                className="o-nhap"
                value={form.nam_hoc}
                placeholder="2026-2027"
                pattern="\d{4}-\d{4}"
                title="Dạng 2026-2027"
                onChange={(e) => doi('nam_hoc', e.target.value)}
              />
            </O>
            <O nhan="Số tiết một buổi (mặc định cho lớp mới)" id="tiet-moi-buoi">
              <input
                id="tiet-moi-buoi"
                type="number"
                min={1}
                max={20}
                required
                className="o-nhap"
                value={form.tiet_moi_buoi || ''}
                onChange={(e) => doi('tiet_moi_buoi', Number(e.target.value))}
              />
            </O>
          </div>
          <p className="px-4 pb-4 text-xs text-slate-500">
            Dòng cuối khối thông tin trong file Excel: Giáo viên: :{form.ma_gv} {form.ten_gv}: {form.sdt}
          </p>
        </div>

        <div className="the">
          <div className="the-dau">
            <div>
              <h2 className="font-medium">Ngày nghỉ lễ</h2>
              <p className="text-xs text-slate-500">Trình sinh lịch sẽ bỏ qua các ngày này. Nghỉ nhiều ngày (Tết) thì nhập cả "Đến ngày".</p>
            </div>
            <button
              type="button"
              className="btn-phu btn-nho"
              onClick={() => doi('ngay_nghi', [...form.ngay_nghi, { tu: '', den: null, ten: '' }])}
            >
              + Thêm ngày nghỉ
            </button>
          </div>
          {form.ngay_nghi.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">Chưa có ngày nghỉ nào.</p>
          ) : (
            <table className="bang bang-the">
              <thead>
                <tr>
                  <th className="w-44">Từ ngày</th>
                  <th className="w-44">Đến ngày</th>
                  <th>Tên</th>
                  <th className="w-16" />
                </tr>
              </thead>
              <tbody>
                {form.ngay_nghi.map((n, i) => (
                  <tr key={i}>
                    <td data-nhan="Từ ngày">
                      <input
                        type="date"
                        className="o-nhap"
                        aria-label="Từ ngày"
                        required
                        value={n.tu}
                        onChange={(e) => doiNgayNghi(i, { tu: e.target.value })}
                      />
                    </td>
                    <td data-nhan="Đến ngày" className="o-rong">
                      <input
                        type="date"
                        className="o-nhap"
                        aria-label="Đến ngày"
                        min={n.tu || undefined}
                        value={n.den ?? ''}
                        onChange={(e) => doiNgayNghi(i, { den: e.target.value || null })}
                      />
                    </td>
                    <td data-nhan="Tên" className="o-rong">
                      <input
                        className="o-nhap"
                        aria-label="Tên ngày nghỉ"
                        placeholder="VD: Tết Nguyên đán"
                        value={n.ten ?? ''}
                        onChange={(e) => doiNgayNghi(i, { ten: e.target.value })}
                      />
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-nguy btn-nho"
                        onClick={() => doi('ngay_nghi', form.ngay_nghi.filter((_, j) => j !== i))}
                      >
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="the">
          <div className="the-dau">
            <h2 className="font-medium">Sao lưu</h2>
          </div>
          <div className="p-4">
            {toi?.la_quan_tri ? (
              <O nhan="Thư mục sao lưu" id="thu-muc">
                <input
                  id="thu-muc"
                  className="o-nhap"
                  value={form.thu_muc_sao_luu}
                  placeholder="Để trống = thư mục data/backups của phần mềm"
                  onChange={(e) => doi('thu_muc_sao_luu', e.target.value)}
                />
              </O>
            ) : null}
            <p className="mt-1 text-xs text-slate-500">
              Mỗi lần mở phần mềm sẽ tự sao lưu nếu bản gần nhất đã quá 24 giờ. Giữ lại 30 bản mới nhất. Có thể đặt thư mục
              trong OneDrive / Google Drive để có thêm bản trên mạng.
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button className="btn-chinh" disabled={luu.isPending}>
            {luu.isPending ? 'Đang lưu…' : 'Lưu cài đặt'}
          </button>
        </div>
      </form>

      <SaoLuu />
      <ChuyenDuLieu />
      <DoiMatKhau />
      <KhoaAi />
    </>
  );
}

function DoiMatKhau() {
  const rong = { cu: '', moi: '', nhapLai: '' };
  const [f, setF] = useState(rong);
  const [loi, setLoi] = useState('');
  // Mở từ link "Đổi mật khẩu" ở trang Hồ sơ → cuộn tới đây
  useEffect(() => {
    if (window.location.hash === '#doi-mat-khau') document.getElementById('mk-cu')?.focus();
  }, []);
  const doiMk = useMutation({
    mutationFn: () => api.taiKhoan.doiMatKhau({ mat_khau_cu: f.cu, mat_khau_moi: f.moi }),
    onSuccess: () => {
      setF(rong);
      thongBao('Đã đổi mật khẩu. Các nơi khác đang đăng nhập tài khoản này đã bị đăng xuất.');
    },
  });
  const gui = (e: FormEvent) => {
    e.preventDefault();
    if (f.moi !== f.nhapLai) return setLoi('Hai lần nhập mật khẩu mới không giống nhau');
    setLoi('');
    doiMk.mutate();
  };
  return (
    <form onSubmit={gui} id="doi-mat-khau" className="the mt-4 scroll-mt-4">
      <div className="the-dau">
        <h2 className="font-medium">Đổi mật khẩu</h2>
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-3">
        <O nhan="Mật khẩu hiện tại" id="mk-cu">
          <input id="mk-cu" type="password" className="o-nhap" required autoComplete="current-password" value={f.cu} onChange={(e) => setF({ ...f, cu: e.target.value })} />
        </O>
        <O nhan="Mật khẩu mới (ít nhất 6 ký tự)" id="mk-moi">
          <input id="mk-moi" type="password" className="o-nhap" required minLength={6} autoComplete="new-password" value={f.moi} onChange={(e) => setF({ ...f, moi: e.target.value })} />
        </O>
        <O nhan="Nhập lại mật khẩu mới" id="mk-nhap-lai">
          <input id="mk-nhap-lai" type="password" className="o-nhap" required autoComplete="new-password" value={f.nhapLai} onChange={(e) => setF({ ...f, nhapLai: e.target.value })} />
        </O>
      </div>
      <div className="flex items-center justify-end gap-3 px-4 pb-4">
        {loi && <span className="text-sm text-red-600">{loi}</span>}
        <button className="btn-chinh" disabled={doiMk.isPending}>
          {doiMk.isPending ? 'Đang đổi…' : 'Đổi mật khẩu'}
        </button>
      </div>
    </form>
  );
}

function O({ nhan, id, children }: { nhan: string; id: string; children: ReactNode }) {
  return (
    <div>
      <label className="nhan" htmlFor={id}>
        {nhan}
      </label>
      {children}
    </div>
  );
}

function SaoLuu() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: khoa.saoLuu, queryFn: api.saoLuu.ds });
  const saoLuu = useMutation({
    mutationFn: api.saoLuu.tao,
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: khoa.saoLuu });
      thongBao(`Đã sao lưu: ${b.ten}`);
    },
  });
  return (
    <div className="the mt-4">
      <div className="the-dau">
        <div>
          <h2 className="font-medium">Các bản sao lưu</h2>
          {data && <p className="break-all text-xs text-slate-500">{data.thu_muc}</p>}
        </div>
        <button className="btn-chinh" onClick={() => saoLuu.mutate()} disabled={saoLuu.isPending}>
          {saoLuu.isPending ? 'Đang sao lưu…' : 'Sao lưu ngay'}
        </button>
      </div>
      {!data?.ban.length ? (
        <p className="px-4 py-6 text-center text-sm text-slate-500">Chưa có bản sao lưu nào.</p>
      ) : (
        <table className="bang bang-the">
          <thead>
            <tr>
              <th>Thời điểm</th>
              <th>Tên file</th>
              <th className="text-right">Dung lượng</th>
            </tr>
          </thead>
          <tbody>
            {data.ban.slice(0, 10).map((b) => (
              <tr key={b.ten}>
                <td className="tabular-nums">
                  {dinhDangNgay(b.luc.slice(0, 10))} {b.luc.slice(11, 16)}
                </td>
                <td className="o-rong break-all text-slate-600">{b.ten}</td>
                <td className="text-right tabular-nums text-slate-600">{dinhDangDungLuong(b.kich_thuoc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data && data.ban.length > 10 && (
        <p className="px-4 py-2 text-xs text-slate-500">… và {data.ban.length - 10} bản cũ hơn</p>
      )}
    </div>
  );
}

// Mang dữ liệu sang máy khác: tải gói .zip về, hoặc khôi phục từ gói .zip / file .db cũ
function ChuyenDuLieu() {
  const chonFile = useRef<HTMLInputElement>(null);
  const khoiPhuc = useMutation({
    mutationFn: api.saoLuu.khoiPhuc,
    onSuccess: (kq) => {
      thongBao(`Đã khôi phục dữ liệu. Dữ liệu trước đó được sao lưu tại ${kq.ban_truoc.ten}`);
      // Nạp lại toàn bộ trang để mọi màn hình hiện dữ liệu mới
      setTimeout(() => window.location.reload(), 1200);
    },
  });

  function daChon(file: File | undefined) {
    if (chonFile.current) chonFile.current.value = '';
    if (!file) return;
    const dongY = confirm(
      `Khôi phục từ "${file.name}"?\n\nToàn bộ dữ liệu hiện tại của bạn (trường, lớp, buổi dạy, đề thi…) sẽ được thay bằng dữ liệu trong file. ` +
        'Phần mềm sẽ tự sao lưu dữ liệu hiện tại trước khi thay.',
    );
    if (dongY) khoiPhuc.mutate(file);
  }

  return (
    <div className="the mt-4">
      <div className="the-dau">
        <div>
          <h2 className="font-medium">Chuyển dữ liệu sang máy khác</h2>
          <p className="text-xs text-slate-500">
            Tải dữ liệu về (file .zip) rồi khôi phục trên máy kia. Cũng khôi phục được từ file .db cũ (giangday.db hoặc
            file trong thư mục backups).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <a className="btn-phu" href={api.saoLuu.urlTaiVe()} download>
            Tải dữ liệu về
          </a>
          <button className="btn-chinh" onClick={() => chonFile.current?.click()} disabled={khoiPhuc.isPending}>
            {khoiPhuc.isPending ? 'Đang khôi phục…' : 'Khôi phục từ file…'}
          </button>
          <input
            ref={chonFile}
            type="file"
            accept=".zip,.db"
            className="hidden"
            onChange={(e) => daChon(e.target.files?.[0])}
          />
        </div>
      </div>
    </div>
  );
}

// AI soạn câu hỏi: chọn Gemini (miễn phí), Claude hoặc Muse (chọn Muse thì Trợ lý AI cũng dùng Muse). API key đặt trong file .env của máy chủ, giao diện chỉ hiện trạng thái.
const HUONG_DAN_KEY: Record<MaNhaCungCap, { url: string; chu: string }> = {
  gemini: { url: 'https://aistudio.google.com/apikey', chu: 'Lấy key miễn phí tại Google AI Studio (aistudio.google.com/apikey), đăng nhập bằng tài khoản Google.' },
  claude: { url: 'https://console.anthropic.com/settings/keys', chu: 'Tạo key tại console.anthropic.com (trả phí theo lượt dùng).' },
  muse: { url: 'https://dev.meta.ai/', chu: 'Tạo key tại dev.meta.ai → API keys (trả phí theo lượt dùng). Chọn Muse thì Trợ lý AI cũng chạy bằng Muse.' },
};

function KhoaAi() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: khoa.ai, queryFn: api.ai.lay });
  const ghi = useMutation({
    mutationFn: (ma: MaNhaCungCap) => api.ai.chon(ma),
    onSuccess: (d, ma) => {
      qc.setQueryData(khoa.ai, d);
      void qc.invalidateQueries({ queryKey: khoa.troLy });
      thongBao(`Đã chuyển sang dùng ${d.nha_cung_cap.find((n) => n.ma === ma)?.ten}`);
    },
  });
  const thu = useMutation({
    mutationFn: (ma: MaNhaCungCap) => api.ai.kiemTra(ma),
    onSuccess: (d, ma) => {
      qc.setQueryData(khoa.ai, d);
      thongBao(`API key ${d.nha_cung_cap.find((n) => n.ma === ma)?.ten} dùng được`);
    },
  });
  if (!data) return null;
  return (
    <div className="the mt-4" id="ai">
      <div className="the-dau">
        <div>
          <h2 className="font-medium">AI soạn câu hỏi</h2>
          <p className="text-xs text-slate-500">Soạn câu hỏi tự luận kèm đáp án cho ngân hàng đề thi. Cần có Internet.</p>
        </div>
        <span className={`text-sm ${data.co_khoa ? 'text-emerald-700' : 'text-amber-700'}`}>
          Đang dùng: {data.ten}
          {data.co_khoa ? '' : ' (chưa có key)'}
        </span>
      </div>
      <div className="grid gap-3 p-4 md:grid-cols-2">
        {data.nha_cung_cap.map((n) => {
          const dangDung = data.dang_dung === n.ma;
          return (
            <div
              key={n.ma}
              className={`space-y-2 rounded-lg border p-3 ${dangDung ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200'}`}
            >
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="nha-cung-cap"
                  checked={dangDung}
                  disabled={ghi.isPending}
                  onChange={() => ghi.mutate(n.ma)}
                />
                <span className="font-medium">{n.ten}</span>
                <span className={`rounded px-1.5 py-0.5 text-xs ${n.mien_phi ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                  {n.mien_phi ? 'Miễn phí' : 'Trả phí'}
                </span>
              </label>
              <div className="text-xs text-slate-500">
                Mô hình {n.mo_hinh} ·{' '}
                {n.co_khoa ? (
                  <span className="text-emerald-700">đã có key {n.khoa_an}</span>
                ) : (
                  <span className="text-amber-700">
                    chưa có key: thêm dòng <code className="font-mono">{n.bien_moi_truong}=…</code> vào file .env
                  </span>
                )}
              </div>
              {n.co_khoa && (
                <button type="button" className="btn-phu text-xs" disabled={thu.isPending} onClick={() => thu.mutate(n.ma)}>
                  {thu.isPending && thu.variables === n.ma ? 'Đang gọi thử…' : 'Gọi thử key'}
                </button>
              )}
              <p className="text-xs text-slate-500">
                <a className="lien-ket" href={HUONG_DAN_KEY[n.ma].url} target="_blank" rel="noreferrer">
                  {HUONG_DAN_KEY[n.ma].chu}
                </a>
              </p>
            </div>
          );
        })}
        <p className="text-xs text-slate-500 md:col-span-2">
          API key đặt trong file <code className="font-mono">.env</code> ở thư mục gốc của máy chủ (file này không đưa lên GitHub), sửa xong
          thì khởi động lại phần mềm. Key không lưu trong dữ liệu nên không nằm trong bản sao lưu. Gói miễn phí của Gemini có giới hạn số
          lần gọi mỗi phút / mỗi ngày; nếu báo hết lượt thì chờ một lát rồi thử lại.
        </p>
      </div>
    </div>
  );
}
