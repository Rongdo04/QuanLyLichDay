import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, khoa } from '../api';
import { useDsKyHoc } from '../lib/hooks';
import { thongBao } from '../lib/thongBao';
import { useNguoiDung, useVaoTaiKhoan } from './CongDangNhap';
import { Toasts } from './Toasts';
import { TroLyAi } from './TroLyAi';

const MENU = [
  { to: '/', nhan: 'Tổng quan', end: true },
  { to: '/cham-buoi', nhan: 'Chấm buổi' },
  { to: '/lop', nhan: 'Lớp học' },
  { to: '/truong', nhan: 'Trường' },
  { to: '/dia-diem', nhan: 'Địa điểm' },
  { to: '/excel', nhan: 'Xuất / Nhập Excel' },
  { to: '/de-thi', nhan: 'Đề thi' },
  { to: '/cai-dat', nhan: 'Cài đặt' },
];

const lopMenu = (dangChon: boolean) =>
  `block rounded-md px-3 py-3 text-sm lg:py-2 ${dangChon ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-700 hover:bg-slate-100'}`;

const lopMenuCon = (dangChon: boolean) =>
  `flex items-center justify-between gap-2 rounded-md py-2.5 pl-6 pr-3 text-sm lg:py-1.5 ${
    dangChon ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-600 hover:bg-slate-100'
  }`;

// "Lớp học" mở ra các kỳ học: chọn một kỳ thì trang Lớp học chỉ hiện lớp của kỳ đó (/lop?ky=<id>)
function MenuLopHoc() {
  const { pathname, search } = useLocation();
  const ky = new URLSearchParams(search).get('ky') ?? '';
  const trongMuc = pathname === '/lop' || pathname === '/ky-hoc';
  const [mo, setMo] = useState(trongMuc);
  const { data: dsKy } = useDsKyHoc();
  useEffect(() => {
    if (trongMuc) setMo(true);
  }, [trongMuc]);

  const con = (den: string, nhan: string, dangChon: boolean, soLop?: number) => (
    <Link key={den} to={den} className={lopMenuCon(dangChon)}>
      <span className="truncate">{nhan}</span>
      {soLop !== undefined && <span className="shrink-0 text-xs tabular-nums text-slate-400">{soLop}</span>}
    </Link>
  );

  return (
    <div>
      <div className="flex items-center">
        <Link to="/lop" className={`flex-1 ${lopMenu(pathname === '/lop' && !ky)}`} onClick={() => setMo(true)}>
          Lớp học
        </Link>
        <button
          type="button"
          className="rounded-md px-4 py-3 text-slate-500 hover:bg-slate-100 lg:px-2 lg:py-2"
          aria-label={mo ? 'Thu gọn kỳ học' : 'Mở danh sách kỳ học'}
          aria-expanded={mo}
          onClick={() => setMo(!mo)}
        >
          <span className={`inline-block text-xs transition-transform ${mo ? 'rotate-90' : ''}`}>▶</span>
        </button>
      </div>
      {mo && (
        <div className="mt-0.5 space-y-0.5">
          {dsKy?.map((k) => con(`/lop?ky=${k.id}`, k.ten, pathname === '/lop' && ky === String(k.id), k.so_lop))}
          {con('/lop?ky=chua', 'Chưa xếp kỳ', pathname === '/lop' && ky === 'chua')}
          {con('/ky-hoc', dsKy?.length ? 'Quản lý kỳ học' : '+ Tạo kỳ học', pathname === '/ky-hoc')}
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { data: caiDat } = useQuery({ queryKey: khoa.caiDat, queryFn: api.caiDat.lay });
  const toi = useNguoiDung();
  const vao = useVaoTaiKhoan();
  const navigate = useNavigate();
  const dangXuat = useMutation({
    mutationFn: api.taiKhoan.dangXuat,
    onSuccess: () => {
      navigate('/');
      vao(null);
      thongBao('Đã đăng xuất');
    },
  });
  // Màn hình nhỏ: menu là ngăn kéo, mở bằng nút ☰
  const [moMenu, setMoMenu] = useState(false);
  const nutMenu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!moMenu) return;
    const phim = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMoMenu(false);
      nutMenu.current?.focus();
    };
    window.addEventListener('keydown', phim);
    document.body.style.overflow = 'hidden'; // không cuộn trang phía sau ngăn kéo
    return () => {
      window.removeEventListener('keydown', phim);
      document.body.style.overflow = '';
    };
  }, [moMenu]);
  const menu = toi?.la_quan_tri ? [...MENU, { to: '/tai-khoan', nhan: 'Tài khoản' }] : MENU;
  return (
    <div className="min-h-screen lg:flex">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200 bg-white px-2 py-1.5 lg:hidden">
        <button
          ref={nutMenu}
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
          aria-label="Mở menu"
          aria-expanded={moMenu}
          aria-controls="menu-chinh"
          onClick={() => setMoMenu(true)}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <Link to="/" className="font-semibold text-slate-900">
          Quản lý giảng dạy
        </Link>
      </header>
      {moMenu && <div className="fixed inset-0 z-50 bg-slate-900/40 lg:hidden" onClick={() => setMoMenu(false)} aria-hidden />}
      <aside
        id="menu-chinh"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white transition-[transform,visibility] duration-200 motion-reduce:transition-none lg:visible lg:sticky lg:bottom-auto lg:z-auto lg:h-screen lg:w-52 lg:shrink-0 lg:translate-x-0 lg:transition-none ${
          moMenu ? 'translate-x-0 shadow-xl lg:shadow-none' : 'invisible -translate-x-full'
        }`}
        // Chọn một trang trong menu thì đóng ngăn kéo
        onClick={(e) => (e.target as HTMLElement).closest('a') && setMoMenu(false)}
      >
        <div className="border-b border-slate-200 px-4 py-4">
          <div className="font-semibold text-slate-900">Quản lý giảng dạy</div>
          <div className="mt-0.5 truncate text-xs text-slate-500">
            {caiDat ? `${caiDat.ten_gv} · ${caiDat.ma_gv}` : ' '}
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {menu.map((m) =>
            m.to === '/lop' ? (
              <MenuLopHoc key={m.to} />
            ) : (
              <NavLink key={m.to} to={m.to} end={m.end} className={({ isActive }) => lopMenu(isActive)}>
                {m.nhan}
              </NavLink>
            ),
          )}
        </nav>
        <div className="space-y-1.5 border-t border-slate-200 px-4 py-3 text-xs">
          {toi && (
            <div className="flex items-center justify-between gap-2">
              <NavLink
                to="/ho-so"
                title="Hồ sơ của bạn"
                className={({ isActive }) => `truncate hover:underline ${isActive ? 'font-medium text-blue-700' : 'text-slate-600'}`}
              >
                {toi.ho_ten}
              </NavLink>
              <button className="shrink-0 py-2 text-blue-700 hover:underline lg:py-0" onClick={() => dangXuat.mutate()} disabled={dangXuat.isPending}>
                Đăng xuất
              </button>
            </div>
          )}
          <div className="text-slate-400">{caiDat?.nam_hoc ? `Năm học ${caiDat.nam_hoc}` : ''}</div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pb-24 pt-4 lg:px-6 lg:py-5">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
      <TroLyAi />
      <Toasts />
    </div>
  );
}
