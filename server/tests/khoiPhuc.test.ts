import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import PizZip from 'pizzip';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { taoApp } from '../src/app.js';
import { datDb, layDb, moDb } from '../src/db/connection.js';
import { ghiCaiDat, layCaiDat } from '../src/repositories/caiDat.js';
import { khoiPhuc, taoGoiDuLieu } from '../src/services/khoiPhuc.js';
import { dsBanSaoLuu } from '../src/services/saoLuu.js';

let thuMuc: string;

beforeEach(() => {
  datDb(moDb(':memory:'));
  thuMuc = fs.mkdtempSync(path.join(os.tmpdir(), 'khoiphuc-'));
  ghiCaiDat({ thu_muc_sao_luu: thuMuc, ten_gv: 'Máy mới' });
});

const soTruong = () => (layDb().prepare('SELECT count(*) n FROM truong').get() as { n: number }).n;

// Tạo file .db "máy cũ" có dữ liệu riêng
function taoDbCu(): Buffer {
  const p = path.join(thuMuc, 'cu.db');
  const db = moDb(p);
  db.prepare("INSERT INTO truong (ma, ten) VALUES ('CU', 'Trường máy cũ')").run();
  db.prepare("INSERT INTO cai_dat (khoa, gia_tri) VALUES ('ten_gv', 'Máy cũ'), ('thu_muc_sao_luu', 'C:/khong-ton-tai') ON CONFLICT(khoa) DO UPDATE SET gia_tri = excluded.gia_tri").run();
  db.pragma('wal_checkpoint(TRUNCATE)');
  db.close();
  return fs.readFileSync(p);
}

describe('khoiPhuc', () => {
  it('khôi phục từ file .db cũ, sao lưu dữ liệu hiện tại trước, giữ thư mục sao lưu của máy này', () => {
    const truoc = soTruong();
    const kq = khoiPhuc(taoDbCu());
    expect(soTruong()).toBe(truoc + 1);
    expect(layDb().prepare("SELECT ten FROM truong WHERE ma = 'CU'").get()).toEqual({ ten: 'Trường máy cũ' });
    expect(layCaiDat().ten_gv).toBe('Máy cũ');
    expect(layCaiDat().thu_muc_sao_luu).toBe(thuMuc);
    expect(fs.existsSync(kq.ban_truoc.duong_dan)).toBe(true);
    expect(dsBanSaoLuu()).toHaveLength(1);
    // Bộ đếm id vẫn đúng: thêm mới không trùng
    layDb().prepare("INSERT INTO truong (ma, ten) VALUES ('MOI', 'Mới')").run();
  });

  it('từ chối dữ liệu của phiên bản mới hơn', () => {
    const p = path.join(thuMuc, 'moi.db');
    const db = moDb(p);
    db.prepare("INSERT INTO _migrations (ten) VALUES ('999_tuong_lai.sql')").run();
    db.close();
    expect(() => khoiPhuc(fs.readFileSync(p))).toThrow(/phiên bản phần mềm mới hơn/);
  });

  it('từ chối file không phải dữ liệu, không đụng dữ liệu hiện tại', () => {
    const truoc = soTruong();
    expect(() => khoiPhuc(Buffer.from('xin chào'))).toThrow(/không phải dữ liệu/);
    const p = path.join(thuMuc, 'la.db');
    const db = new Database(p);
    db.exec('CREATE TABLE abc (x)');
    db.close();
    expect(() => khoiPhuc(fs.readFileSync(p))).toThrow(/không phải dữ liệu/);
    expect(soTruong()).toBe(truoc);
    expect(dsBanSaoLuu()).toHaveLength(0);
  });

  it('gói .zip tải về khôi phục lại được, kèm mẫu đề', () => {
    const goi = taoGoiDuLieu();
    const zip = new PizZip(goi);
    expect(zip.file('giangday.db')).toBeTruthy();
    zip.file('mau-de/mau_1.docx', 'noi dung mau');
    zip.file('mau-de/../thoat.docx', 'xau');
    layDb().prepare('DELETE FROM lop').run();
    layDb().prepare("INSERT INTO truong (ma, ten) VALUES ('TAM', 'Tạm')").run();
    const truoc = soTruong();
    const kq = khoiPhuc(zip.generate({ type: 'nodebuffer' }));
    expect(soTruong()).toBe(truoc - 1);
    expect(kq.so_mau_de).toBe(1);
  });

  it('API tải về và khôi phục', async () => {
    const app = taoApp({ boQuaDangNhap: true });
    const tai = await request(app)
      .get('/api/sao-luu/tai-ve')
      .buffer(true)
      .parse((res, cb) => {
        const phan: Buffer[] = [];
        res.on('data', (c: Buffer) => phan.push(c));
        res.on('end', () => cb(null, Buffer.concat(phan)));
      })
      .expect(200);
    expect(tai.headers['content-disposition']).toMatch(/du-lieu-giang-day_.*\.zip/);
    const r = await request(app).post('/api/sao-luu/khoi-phuc').attach('file', tai.body as Buffer, 'du-lieu.zip').expect(200);
    expect(r.body.ban_truoc.ten).toMatch(/^giangday_/);
    await request(app).post('/api/sao-luu/khoi-phuc').attach('file', Buffer.from('abc'), 'x.db').expect(400);
  });
});
