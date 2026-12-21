import { describe, expect, it } from 'vitest';
import { timDoiLich, type BuoiTrongTuan, type MauTuan } from '../src/services/doiLichTuan.js';

const TUAN = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'];
const taoDs = (...mau: MauTuan[]): BuoiTrongTuan[] =>
  mau.flatMap((m, i) => Object.entries(m).map(([thu, buoi]) => ({ lop_id: 1, tuan: TUAN[i], thu: Number(thu), buoi: buoi! })));
const tim = (...mau: MauTuan[]) => timDoiLich(taoDs(...mau), new Map([[1, TUAN[0]]]));

describe('Phát hiện đổi lịch theo tuần', () => {
  it('chiều T2, T4 chuyển sang cả ngày T7: báo đúng một lần, ở tuần bắt đầu đổi', () => {
    const cu: MauTuan = { 2: 'C', 4: 'C' };
    expect(tim(cu, cu, { 7: 'SC' }, { 7: 'SC' })).toEqual([{ lop_id: 1, tuan: TUAN[2], truoc: cu, sau: { 7: 'SC' } }]);
  });
  it('giữ thứ nhưng đổi sáng/chiều hoặc thành cả ngày cũng báo', () => {
    expect(tim({ 2: 'S' }, { 2: 'S' }, { 2: 'C' })).toHaveLength(1);
    expect(tim({ 2: 'C' }, { 2: 'C' }, { 2: 'SC' })).toHaveLength(1);
  });
  it('không báo: lịch đều; bắt đầu giữa tuần; nghỉ lễ rồi dạy lại; tuần cuối thiếu buổi', () => {
    const m: MauTuan = { 2: 'C', 4: 'C' };
    expect(tim(m, m, m)).toEqual([]);
    expect(tim({ 4: 'C' }, m, m)).toEqual([]);
    expect(tim(m, m, { 4: 'C' }, m)).toEqual([]);
    expect(tim(m, m, { 2: 'C' })).toEqual([]);
  });
  it('lớp khác nhau không lẫn vào nhau', () => {
    const ds = [...taoDs({ 2: 'S' }, { 2: 'S' }), ...taoDs({ 7: 'SC' }, { 7: 'SC' }).map((b) => ({ ...b, lop_id: 2 }))];
    expect(timDoiLich(ds, new Map())).toEqual([]);
  });
});
