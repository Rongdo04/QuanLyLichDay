import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { taoApp } from '../src/app.js';
import { datDb, layDb, moDb } from '../src/db/connection.js';
import { xoaLuotHoi } from '../src/routes/troLy.js';

// Muse (Meta): giả lập fetch để kiểm tra đúng yêu cầu gửi đi và cách đọc phản hồi
const api = () => request(taoApp({ boQuaDangNhap: true }));
type ThanGui = { model: string; messages: Record<string, unknown>[]; [k: string]: unknown };
let daGui: ThanGui[];

function giaLap(...phanHoi: { status?: number; message?: unknown; finish_reason?: string; error?: unknown }[]) {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    expect(url).toBe('https://api.meta.ai/v1/chat/completions');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer LLM_thu_bimat1234' });
    daGui.push(JSON.parse(String(init.body)));
    const p = phanHoi[Math.min(daGui.length, phanHoi.length) - 1];
    const than = p.error ? { error: p.error } : { choices: [{ message: p.message, finish_reason: p.finish_reason ?? 'stop' }] };
    return new Response(JSON.stringify(than), { status: p.status ?? 200 });
  });
}
const goiCongCu = (name: string, args: string) => ({
  message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name, arguments: args } }] },
  finish_reason: 'tool_calls',
});

beforeEach(async () => {
  datDb(moDb(':memory:'));
  xoaLuotHoi();
  daGui = [];
  vi.stubEnv('MUSE_API_KEY', ' LLM_thu_bimat1234 ');
  vi.stubEnv('MUSE_MODEL', '');
  await api().put('/api/ai').send({ nha_cung_cap: 'muse' }).expect(200);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Muse', () => {
  it('trạng thái: chọn được, key không lộ, đổi mô hình bằng MUSE_MODEL', async () => {
    let r = await api().get('/api/ai').expect(200);
    expect(r.body).toMatchObject({ dang_dung: 'muse', co_khoa: true, mo_hinh: 'muse-spark-1.3' });
    expect(JSON.stringify(r.body)).not.toContain('bimat');
    vi.stubEnv('MUSE_MODEL', 'muse-ember-1.1');
    r = await api().get('/api/ai').expect(200);
    expect(r.body.mo_hinh).toBe('muse-ember-1.1');
    giaLap({ message: { content: 'OK' } });
    await api().post('/api/ai/kiem-tra').send({ nha_cung_cap: 'muse' }).expect(200);
    expect(daGui[0].model).toBe('muse-ember-1.1');
  });

  it('soạn câu hỏi: gửi JSON schema, đọc đúng kết quả', async () => {
    const monId = Number(layDb().prepare("INSERT INTO mon (ten) VALUES ('Thiết kế Web')").run().lastInsertRowid);
    const cau = { chu_de: 'CSS', muc_do: 'tb', diem: 3, noi_dung: 'Trình bày CSS', dap_an: '- Ý (3 điểm)' };
    giaLap({ message: { content: JSON.stringify({ cau_hoi: [cau] }) } });
    const r = await api().post(`/api/mon/${monId}/ai-soan`).send({ so_cau: 1, diem: [3] }).expect(200);
    expect(r.body).toEqual([cau]);
    expect(daGui[0].response_format).toMatchObject({
      type: 'json_schema',
      json_schema: { strict: true, schema: { type: 'object', additionalProperties: false, required: ['cau_hoi'] } },
    });
  });

  it('trợ lý: gọi công cụ rồi trả lời, gửi lại đúng lời gọi và kết quả', async () => {
    giaLap(goiCongCu('danh_muc', '{}'), { message: { content: 'Có **4** trường.' } });
    const r = await api().post('/api/tro-ly').send({ cau_hoi: 'Có mấy trường?' }).expect(200);
    expect(r.body).toEqual({ tra_loi: 'Có **4** trường.', cong_cu: [{ ten: 'danh_muc', tham_so: {} }] });
    expect(daGui[1].messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'tool']);
    expect(daGui[1].messages[3]).toMatchObject({ tool_call_id: 'c1', content: expect.stringContaining('ket_qua') });
    expect(daGui[0]).not.toHaveProperty('tool_choice');
  });

  it('trợ lý: tham số hỏng thì báo lại cho AI; gọi mãi thì dừng sau 6 lượt', async () => {
    giaLap(goiCongCu('danh_muc', '{hỏng'));
    await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(502);
    expect(daGui).toHaveLength(6);
    expect(daGui[1].messages[3].content).toContain('JSON');
    expect(daGui[5].messages[0].content).toContain('KHÔNG gọi công cụ nữa');
  });

  it('lỗi từ Muse thành thông báo tiếng Việt', async () => {
    for (const [status, ma, chu] of [[401, 400, 'không đúng'], [402, 402, 'thanh toán'], [404, 400, 'MUSE_MODEL'], [429, 429, 'quá nhiều'], [503, 502, 'quá tải']] as const) {
      giaLap({ status, error: { message: 'x' } });
      expect((await api().post('/api/ai/kiem-tra').send({ nha_cung_cap: 'muse' }).expect(ma)).body.loi).toContain(chu);
    }
    vi.stubEnv('MUSE_API_KEY', '');
    expect((await api().get('/api/tro-ly').expect(200)).body).toEqual({ co_khoa: false, ten: 'Muse (Meta)', bien_moi_truong: 'MUSE_API_KEY' });
    expect((await api().post('/api/tro-ly').send({ cau_hoi: 'x' }).expect(400)).body.loi).toContain('MUSE_API_KEY');
  });
});
