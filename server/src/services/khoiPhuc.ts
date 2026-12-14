import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import dayjs from 'dayjs';
import PizZip from 'pizzip';
import { layDb } from '../db/connection.js';
import { chayMigration } from '../db/migrate.js';
import { thuMucMauTaiLen } from '../repositories/mauDe.js';
import { LoiApp } from '../utils/loi.js';
import { saoLuuNgay, type BanSaoLuu } from './saoLuu.js';

// Chuyển dữ liệu sang máy khác:
//  - taoGoiDuLieu(): file .zip gồm giangday.db (bản chụp nhất quán) + các mẫu đề Word đã tải lên
//  - khoiPhuc(): nhận lại file .zip đó, hoặc một file .db cũ (giangday.db, data/backups/giangday_*.db),
//    rồi thay toàn bộ dữ liệu của người đang dùng. Trước khi thay luôn sao lưu dữ liệu hiện tại.

const TEN_DB_TRONG_GOI = 'giangday.db';
const THU_MUC_MAU_TRONG_GOI = 'mau-de/';
const DAU_SQLITE = Buffer.from('SQLite format 3\0', 'latin1');
// Cài đặt gắn với máy đang chạy, không lấy từ máy cũ
const CAI_DAT_GIU_LAI = ['thu_muc_sao_luu'];

function tepTam(duoi: string): string {
  return path.join(os.tmpdir(), `giangday_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${duoi}`);
}

function xoaTep(p: string) {
  for (const t of [p, `${p}-wal`, `${p}-shm`, `${p}-journal`]) fs.rmSync(t, { force: true });
}

export function tenGoiDuLieu(): string {
  return `du-lieu-giang-day_${dayjs().format('YYYYMMDD_HHmmss')}.zip`;
}

export function taoGoiDuLieu(): Buffer {
  const tam = tepTam('.db');
  try {
    layDb().prepare('VACUUM INTO ?').run(tam);
    const zip = new PizZip();
    zip.file(TEN_DB_TRONG_GOI, fs.readFileSync(tam));
    const thuMucMau = thuMucMauTaiLen();
    if (fs.existsSync(thuMucMau))
      for (const ten of fs.readdirSync(thuMucMau)) {
        const p = path.join(thuMucMau, ten);
        if (fs.statSync(p).isFile()) zip.file(THU_MUC_MAU_TRONG_GOI + ten, fs.readFileSync(p));
      }
    return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  } finally {
    xoaTep(tam);
  }
}

// Tách file tải lên thành DB + các mẫu đề kèm theo
function moGoi(noiDung: Buffer): { db: Buffer; mau: { ten: string; noiDung: Buffer }[] } {
  if (noiDung.subarray(0, DAU_SQLITE.length).equals(DAU_SQLITE)) return { db: noiDung, mau: [] };
  if (noiDung.subarray(0, 2).toString('latin1') !== 'PK')
    throw new LoiApp(400, 'File không phải dữ liệu của phần mềm. Hãy chọn file .zip đã tải về, hoặc file .db sao lưu.');
  let zip: PizZip;
  try {
    zip = new PizZip(noiDung);
  } catch {
    throw new LoiApp(400, 'File .zip bị hỏng, không mở được');
  }
  const tepDb = zip.file(TEN_DB_TRONG_GOI);
  if (!tepDb) throw new LoiApp(400, `File .zip không có ${TEN_DB_TRONG_GOI}, không phải gói dữ liệu của phần mềm`);
  const mau = Object.values(zip.files)
    .filter((f) => !f.dir && f.name.startsWith(THU_MUC_MAU_TRONG_GOI))
    .map((f) => ({ ten: f.name.slice(THU_MUC_MAU_TRONG_GOI.length), noiDung: Buffer.from(f.asUint8Array()) }))
    // Chỉ nhận tên file đơn giản, không cho ghi ra ngoài thư mục mẫu đề
    .filter((m) => m.ten && path.basename(m.ten) === m.ten && !m.ten.startsWith('.'));
  return { db: Buffer.from(tepDb.asUint8Array()), mau };
}

// Kiểm tra file DB tải lên và nâng cấp cấu trúc bảng lên phiên bản hiện tại
function chuanBiDb(duongDan: string) {
  let db: Database.Database;
  try {
    db = new Database(duongDan);
  } catch {
    throw new LoiApp(400, 'File dữ liệu bị hỏng, không mở được');
  }
  try {
    let ok: string;
    try {
      ok = db.pragma('quick_check', { simple: true }) as string;
    } catch {
      throw new LoiApp(400, 'File dữ liệu bị hỏng, không đọc được');
    }
    if (ok !== 'ok') throw new LoiApp(400, 'File dữ liệu bị hỏng (kiểm tra không đạt)');
    const bang = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name),
    );
    if (!bang.has('_migrations') || !bang.has('truong') || !bang.has('lop'))
      throw new LoiApp(400, 'File không phải dữ liệu của phần mềm quản lý giảng dạy');
    // Bản lấy từ phần mềm mới hơn: có bước nâng cấp máy này chưa biết → không nhận
    const mau = new Database(':memory:');
    const hienCo = new Set(chayMigration(mau));
    mau.close();
    const la = (db.prepare('SELECT ten FROM _migrations').all() as { ten: string }[]).filter((r) => !hienCo.has(r.ten));
    if (la.length)
      throw new LoiApp(400, 'Dữ liệu này từ phiên bản phần mềm mới hơn. Hãy cập nhật phần mềm trên máy này rồi khôi phục lại.');
    db.pragma('journal_mode = DELETE');
    chayMigration(db);
  } finally {
    db.close();
  }
}

export interface KetQuaKhoiPhuc {
  ban_truoc: BanSaoLuu; // bản sao lưu dữ liệu cũ, tạo ngay trước khi khôi phục
  so_mau_de: number;
}

export function khoiPhuc(noiDung: Buffer): KetQuaKhoiPhuc {
  const goi = moGoi(noiDung);
  const tam = tepTam('.db');
  try {
    fs.writeFileSync(tam, goi.db);
    chuanBiDb(tam);

    const banTruoc = saoLuuNgay();
    const db = layDb();
    const giuLai = db
      .prepare(`SELECT khoa, gia_tri FROM cai_dat WHERE khoa IN (${CAI_DAT_GIU_LAI.map(() => '?').join(',')})`)
      .all(...CAI_DAT_GIU_LAI) as { khoa: string; gia_tri: string }[];

    db.prepare('ATTACH DATABASE ? AS nguon').run(tam);
    db.pragma('foreign_keys = OFF'); // không có tác dụng trong transaction → tắt trước
    try {
      db.transaction(() => {
        const dsBang = (
          db
            .prepare("SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
            .all() as { name: string }[]
        ).map((r) => r.name);
        const coNguon = new Set(
          (db.prepare("SELECT name FROM nguon.sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(
            (r) => r.name,
          ),
        );
        const q = (s: string) => `"${s.replaceAll('"', '""')}"`;
        for (const bang of dsBang) {
          db.exec(`DELETE FROM main.${q(bang)}`);
          if (!coNguon.has(bang)) continue;
          const cotNguon = new Set(
            (db.prepare(`PRAGMA nguon.table_info(${q(bang)})`).all() as { name: string }[]).map((c) => c.name),
          );
          const cot = (db.prepare(`PRAGMA main.table_info(${q(bang)})`).all() as { name: string }[])
            .map((c) => c.name)
            .filter((c) => cotNguon.has(c))
            .map(q)
            .join(', ');
          if (cot) db.exec(`INSERT INTO main.${q(bang)} (${cot}) SELECT ${cot} FROM nguon.${q(bang)}`);
        }
        // Bộ đếm AUTOINCREMENT
        if (coNguon.has('sqlite_sequence')) {
          db.exec('DELETE FROM main.sqlite_sequence');
          db.exec('INSERT INTO main.sqlite_sequence (name, seq) SELECT name, seq FROM nguon.sqlite_sequence');
        }
        const caiDat = db.prepare(
          'INSERT INTO cai_dat (khoa, gia_tri) VALUES (?, ?) ON CONFLICT(khoa) DO UPDATE SET gia_tri = excluded.gia_tri',
        );
        db.prepare(`DELETE FROM cai_dat WHERE khoa IN (${CAI_DAT_GIU_LAI.map(() => '?').join(',')})`).run(...CAI_DAT_GIU_LAI);
        for (const r of giuLai) caiDat.run(r.khoa, r.gia_tri);
        if ((db.pragma('foreign_key_check') as unknown[]).length)
          throw new LoiApp(400, 'Dữ liệu trong file không nhất quán (liên kết giữa các bảng bị lỗi), không khôi phục');
      })();
    } finally {
      db.pragma('foreign_keys = ON');
      db.exec('DETACH DATABASE nguon');
    }

    if (goi.mau.length) {
      const thuMuc = thuMucMauTaiLen();
      fs.mkdirSync(thuMuc, { recursive: true });
      for (const m of goi.mau) fs.writeFileSync(path.join(thuMuc, m.ten), m.noiDung);
    }
    return { ban_truoc: banTruoc, so_mau_de: goi.mau.length };
  } finally {
    xoaTep(tam);
  }
}
