import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api, khoa } from '../api';
import type { TinNhanTroLy } from '../api/types';
import { Markdown } from './Markdown';

// Trợ lý AI: nút tròn góc phải dưới, mở khung chat hỏi về lịch dạy, tiền, cách dùng phần mềm.
// Lịch sử chat chỉ giữ trong trang (đóng / tải lại trang là mất), server không lưu.

const GOI_Y = [
  'Nếu dạy xong tất cả các lớp thì tôi nhận được bao nhiêu?',
  'Tiền di chuyển ở từng cơ sở là bao nhiêu?',
  'Tháng này tôi được bao nhiêu tiền?',
  'Lớp nào sắp dạy xong?',
  'Còn bao nhiêu tiền trường chưa thanh toán?',
];

const TEN_CONG_CU: Record<string, string> = {
  hoi_so_lieu: 'số liệu đã dạy',
  du_kien_hoan_thanh: 'dự kiến khi dạy xong',
  danh_muc: 'danh mục trường, cơ sở, lớp',
};

interface TinHienThi extends TinNhanTroLy {
  tra_cuu?: string[];
  loi?: boolean;
}

export function TroLyAi() {
  const [mo, setMo] = useState(false);
  const [ds, setDs] = useState<TinHienThi[]>([]);
  const [chu, setChu] = useState('');
  const cuon = useRef<HTMLDivElement>(null);
  const oNhap = useRef<HTMLTextAreaElement>(null);
  const { data: trangThai } = useQuery({ queryKey: khoa.troLy, queryFn: api.troLy.trangThai, enabled: mo, staleTime: 60_000 });

  const hoi = useMutation({
    mutationFn: ({ cau, lichSu }: { cau: string; lichSu: TinNhanTroLy[] }) => api.troLy.hoi(cau, lichSu),
    onSuccess: (kq) =>
      setDs((d) => [
        ...d,
        { vai: 'tro_ly', noi_dung: kq.tra_loi, tra_cuu: [...new Set(kq.cong_cu.filter((c) => !c.loi).map((c) => TEN_CONG_CU[c.ten] ?? c.ten))] },
      ]),
    onError: (e: Error) => setDs((d) => [...d, { vai: 'tro_ly', noi_dung: e.message, loi: true }]),
  });

  useEffect(() => {
    cuon.current?.scrollTo({ top: cuon.current.scrollHeight, behavior: 'smooth' });
  }, [ds, hoi.isPending]);
  useEffect(() => {
    if (mo) oNhap.current?.focus();
  }, [mo]);

  const gui = (cau: string) => {
    cau = cau.trim();
    if (!cau || hoi.isPending) return;
    // Lịch sử gửi kèm: bỏ các tin báo lỗi
    const lichSu = ds.filter((t) => !t.loi).map(({ vai, noi_dung }) => ({ vai, noi_dung }));
    setDs((d) => [...d, { vai: 'nguoi_dung', noi_dung: cau }]);
    setChu('');
    hoi.mutate({ cau, lichSu });
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    gui(chu);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      gui(chu);
    }
  };

  if (!mo)
    return (
      <button
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700"
        title="Trợ lý AI: hỏi về lịch dạy, tiền, cách dùng phần mềm"
        aria-label="Mở trợ lý AI"
        onClick={() => setMo(true)}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </button>
    );

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden border-slate-200 bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(640px,calc(100dvh-2.5rem))] sm:w-[min(420px,calc(100vw-2.5rem))] sm:rounded-xl sm:border">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
        <div>
          <div className="font-medium">Trợ lý AI</div>
          <div className="text-xs text-slate-500">Hỏi về lịch dạy, tiền, cách dùng phần mềm</div>
        </div>
        <div className="flex items-center gap-1">
          {ds.length > 0 && (
            <button className="btn-phu btn-nho" onClick={() => setDs([])} disabled={hoi.isPending} title="Xóa cuộc trò chuyện">
              Làm mới
            </button>
          )}
          <button className="rounded p-2 text-slate-500 hover:bg-slate-100 sm:p-1" onClick={() => setMo(false)} aria-label="Đóng trợ lý">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      </div>

      <div ref={cuon} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {trangThai && !trangThai.co_khoa && (
          <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
            Trợ lý cần API key của {trangThai.ten}. Người quản trị máy chủ thêm dòng <code className="font-mono">{trangThai.bien_moi_truong}=…</code> vào file{' '}
            <code className="font-mono">.env</code> rồi khởi động lại phần mềm.
          </div>
        )}
        {ds.length === 0 && (
          <div className="space-y-2">
            <p className="text-sm text-slate-600">Thử hỏi:</p>
            {GOI_Y.map((g) => (
              <button
                key={g}
                className="block w-full rounded-md border border-slate-200 px-3 py-2 text-left text-sm hover:border-blue-300 hover:bg-blue-50"
                onClick={() => gui(g)}
              >
                {g}
              </button>
            ))}
            <p className="pt-1 text-xs text-slate-400">
              Câu hỏi và số liệu liên quan được gửi tới {trangThai?.ten ?? 'AI'} để trả lời. Số tiền do phần mềm tính, AI chỉ diễn đạt lại.
            </p>
          </div>
        )}
        {ds.map((t, i) =>
          t.vai === 'nguoi_dung' ? (
            <div key={i} className="ml-8 whitespace-pre-wrap rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">
              {t.noi_dung}
            </div>
          ) : (
            <div key={i} className={`mr-4 rounded-lg px-3 py-2 ${t.loi ? 'bg-red-50 text-sm text-red-700' : 'bg-slate-100'}`}>
              {t.loi ? t.noi_dung : <Markdown noiDung={t.noi_dung} />}
              {!!t.tra_cuu?.length && <div className="mt-1 text-[11px] text-slate-400">Đã tra cứu: {t.tra_cuu.join(', ')}</div>}
            </div>
          ),
        )}
        {hoi.isPending && <div className="mr-4 animate-pulse rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-500">Đang tra cứu…</div>}
      </div>

      <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-slate-200 p-3">
        <textarea
          ref={oNhap}
          rows={1}
          className="o-nhap max-h-32 resize-none"
          placeholder="Nhập câu hỏi…"
          value={chu}
          maxLength={2000}
          onChange={(e) => setChu(e.target.value)}
          onKeyDown={onKey}
        />
        <button className="btn-chinh" disabled={!chu.trim() || hoi.isPending}>
          Gửi
        </button>
      </form>
    </div>
  );
}
