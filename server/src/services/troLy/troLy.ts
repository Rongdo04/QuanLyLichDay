import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dayjs from 'dayjs';
import { GoogleGenAI, FunctionCallingConfigMode, type Content, type GenerateContentConfig, type GenerateContentResponse } from '@google/genai';
import { z as z4 } from 'zod/v4';
import { layCaiDat } from '../../repositories/caiDat.js';
import { LoiApp } from '../../utils/loi.js';
import { goiLanLuot, loiAi, MO_HINH_GEMINI, nhaCungCapTroLy } from '../aiSoanCau.js';
import { goiMuse, type TinMuse } from '../muse.js';
import { CHI_SO, CHIEU, danhMuc, duKienHoanThanh, LoiTruyVan, TRANG_THAI, truyVanSoLieu, type ChiSo, type Chieu } from './soLieu.js';

// Trợ lý hỏi đáp: Gemini (hoặc Muse, nếu đang chọn trong Cài đặt) + function calling trên "semantic layer" (soLieu.ts).
// AI không tự tính tiền: nó chọn công cụ và điền tham số, server tính bằng đúng quy tắc của trang Tổng quan.
// Câu hỏi cách dùng phần mềm: trả lời từ tài liệu hướng dẫn đặt sẵn trong system prompt.

const TEP_HUONG_DAN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../huong-dan/huong-dan.md');
const HUONG_DAN = fs.existsSync(TEP_HUONG_DAN) ? fs.readFileSync(TEP_HUONG_DAN, 'utf8') : '';

const SO_VONG_TOI_DA = 6; // số lượt gọi công cụ tối đa cho một câu hỏi
const THOI_GIAN_CHO = 60_000;

// ---- Tham số của các công cụ (zod: vừa sinh JSON Schema cho Gemini, vừa kiểm tra tham số Gemini gửi về) ----

const zNgay = z4.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có dạng YYYY-MM-DD');
const zLoc = z4
  .object({
    tu: zNgay.optional().describe('Từ ngày (YYYY-MM-DD), tính cả ngày này'),
    den: zNgay.optional().describe('Đến ngày (YYYY-MM-DD), tính cả ngày này'),
    truong: z4.string().optional().describe('Mã hoặc tên trường, gần đúng'),
    lop: z4.string().optional().describe('Tên lớp / mã lớp / tên học phần, gần đúng'),
    dia_diem: z4.string().optional().describe('Tên địa điểm / cơ sở, gần đúng'),
    ky_hoc: z4.string().optional().describe('Tên kỳ học, VD HK1_2026-2027 (xem danh_muc)'),
    trang_thai: z4.enum(Object.keys(TRANG_THAI) as [keyof typeof TRANG_THAI]).optional().describe('Trạng thái lớp'),
    da_thanh_toan: z4.boolean().optional().describe('true = chỉ lớp trường đã thanh toán, false = chỉ lớp chưa thanh toán'),
  })
  .describe('Bộ lọc, bỏ trống = tất cả');

const zHoiSoLieu = z4.object({
  chi_so: z4
    .array(z4.enum(Object.keys(CHI_SO) as [ChiSo]))
    .optional()
    .describe('Các chỉ số cần lấy. ' + Object.entries(CHI_SO).map(([k, v]) => `${k}: ${v}`).join('; ')),
  nhom_theo: z4
    .array(z4.enum(Object.keys(CHIEU) as [Chieu]))
    .optional()
    .describe('Nhóm kết quả theo các chiều này (bỏ trống = một dòng tổng). ' + Object.entries(CHIEU).map(([k, v]) => `${k}: ${v}`).join('; ')),
  loc: zLoc.optional(),
  sap_xep: z4
    .object({ chi_so: z4.enum(Object.keys(CHI_SO) as [ChiSo]), giam_dan: z4.boolean().optional() })
    .optional()
    .describe('Sắp xếp theo một chỉ số (phải có trong chi_so); mặc định giảm dần'),
  gioi_han: z4.number().int().min(1).max(200).optional().describe('Số dòng tối đa (VD 3 cho "top 3")'),
});

const zDuKien = z4.object({ loc: zLoc.omit({ tu: true, den: true }).optional() });
const zDanhMuc = z4.object({});

function jsonSchema(s: z4.ZodType) {
  const { $schema: _bo, ...con } = z4.toJSONSchema(s) as Record<string, unknown>;
  return con;
}

interface CongCu {
  mo_ta: string;
  schema: z4.ZodType;
  chay: (args: never) => unknown;
}

const CONG_CU: Record<string, CongCu> = {
  hoi_so_lieu: {
    mo_ta:
      'Truy vấn số liệu ĐÃ DẠY (các buổi đã tích): số buổi, số ngày, tiền dạy, tiền di chuyển, thuế, tiền nhận về. ' +
      'Nhóm theo trường / lớp / địa điểm / kỳ học / tháng / tuần / ngày / thứ / trạng thái / đã thanh toán, lọc theo khoảng ngày và các thuộc tính. ' +
      'Dùng cho mọi câu hỏi về số tiền, số buổi đã dạy, so sánh, xếp hạng.',
    schema: zHoiSoLieu,
    chay: (a: z4.infer<typeof zHoiSoLieu>) => truyVanSoLieu(a),
  },
  du_kien_hoan_thanh: {
    mo_ta:
      'Dự kiến khi dạy HẾT số buổi kế hoạch của các lớp: phần đã dạy, số buổi và tiền còn lại, tổng tiền khi xong (từng lớp và tổng, chia theo trạng thái). ' +
      'Dùng cho câu hỏi "dạy xong / hoàn thành thì được bao nhiêu", "còn bao nhiêu buổi / bao nhiêu tiền nữa".',
    schema: zDuKien,
    chay: (a: z4.infer<typeof zDuKien>) => duKienHoanThanh(a.loc ?? {}),
  },
  danh_muc: {
    mo_ta:
      'Danh mục: các trường (kèm % thuế), địa điểm (kèm tiền di chuyển mỗi ngày), kỳ học, và tất cả lớp (học phần, trạng thái, số buổi kế hoạch, giá một buổi, lịch, ngày bắt đầu/kết thúc). ' +
      'Dùng để hỏi thông tin cấu hình, hoặc để tra đúng tên trước khi lọc.',
    schema: zDanhMuc,
    chay: () => danhMuc(),
  },
};

const KHAI_BAO_CONG_CU = [
  {
    functionDeclarations: Object.entries(CONG_CU).map(([ten, c]) => ({ name: ten, description: c.mo_ta, parametersJsonSchema: jsonSchema(c.schema) })),
  },
];

// Cùng các công cụ đó, khai báo theo kiểu của Muse
const CONG_CU_MUSE = Object.entries(CONG_CU).map(([ten, c]) => ({
  type: 'function' as const,
  function: { name: ten, description: c.mo_ta, parameters: jsonSchema(c.schema) },
}));

// AI đôi khi gửi null cho tham số bỏ trống
function boNull(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(boNull);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, boNull(x)]));
  return v;
}

export function chayCongCu(ten: string | undefined, args: unknown): Record<string, unknown> {
  const c = ten ? CONG_CU[ten] : undefined;
  if (!c) return { loi: `Không có công cụ ${ten}. Các công cụ: ${Object.keys(CONG_CU).join(', ')}` };
  const kt = c.schema.safeParse(boNull(args ?? {}));
  if (!kt.success) return { loi: `Tham số không hợp lệ: ${kt.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}` };
  try {
    return { ket_qua: c.chay(kt.data as never) };
  } catch (e) {
    if (e instanceof LoiTruyVan) return { loi: e.message };
    throw e;
  }
}

// ---- System prompt ----

const TEN_THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export function heThong(homNay = dayjs()): string {
  const cd = layCaiDat();
  return `Bạn là trợ lý của phần mềm "Quản lý giảng dạy" dành cho giáo viên thỉnh giảng ${cd.ten_gv ? `(người dùng: ${cd.ten_gv})` : ''}.
Hôm nay là ${TEN_THU[homNay.day()]}, ${homNay.format('DD/MM/YYYY')} (${homNay.format('YYYY-MM-DD')}). Năm học trong cài đặt: ${cd.nam_hoc}.

Nguyên tắc:
- Trả lời bằng tiếng Việt, ngắn gọn, lịch sự, đi thẳng vào câu hỏi.
- MỌI con số về tiền, số buổi, số lớp phải lấy từ công cụ. Không tự đoán, không tự tính lại từ quy tắc khi công cụ đã tính sẵn. Chỉ được cộng / trừ / so sánh đơn giản giữa các kết quả công cụ trả về.
- Quy đổi thời gian tương đối ("tháng này", "tuần trước", "năm nay") ra ngày cụ thể dựa trên hôm nay. Năm học chạy từ 01/09 đến 31/08 năm sau. "Học kỳ này" thì tra danh_muc để lấy đúng tên kỳ học.
- Lọc theo tên mà công cụ báo không tìm thấy thì dùng danh sách nó gợi ý để thử lại, hoặc hỏi lại người dùng.
- Câu hỏi chưa rõ phạm vi (VD "tất cả các lớp") thì vẫn trả lời theo cách hợp lý nhất và nói rõ phạm vi đã dùng. Phần nào là ước tính (tien_dc_la_uoc_tinh = true, lớp chưa có số buổi kế hoạch) phải nói rõ.
- Viết tiền dạng 1.234.000 đ. "Tiền nhận về" chưa gồm thuế; nếu có thuế thì nêu thêm "kể cả thuế".
- Nhiều dòng số liệu thì trình bày bằng bảng Markdown hoặc gạch đầu dòng; dùng **in đậm** cho con số chính.
- Câu hỏi về cách dùng phần mềm: trả lời theo tài liệu hướng dẫn bên dưới; tài liệu không nói tới thì nói là chưa rõ, không bịa.
- Câu hỏi không liên quan tới phần mềm, lịch dạy hay tiền dạy: từ chối nhẹ nhàng.

<tai_lieu_huong_dan>
${HUONG_DAN}
</tai_lieu_huong_dan>`;
}

// ---- Gọi mô hình (thay được trong test) ----

type GoiMoHinh = (khoa: string, contents: Content[], config: GenerateContentConfig) => Promise<GenerateContentResponse>;

const goiThat: GoiMoHinh = (khoa, contents, config) => {
  const ai = new GoogleGenAI({ apiKey: khoa });
  return goiLanLuot(MO_HINH_GEMINI, (model) =>
    ai.models.generateContent({ model, contents, config: { ...config, abortSignal: AbortSignal.timeout(THOI_GIAN_CHO) } }),
  );
};
let goiMoHinh: GoiMoHinh = goiThat;

export function datGoiMoHinhTroLy(fn: GoiMoHinh | null) {
  goiMoHinh = fn ?? goiThat;
}

// ---- Hỏi đáp ----

export interface TinNhan {
  vai: 'nguoi_dung' | 'tro_ly';
  noi_dung: string;
}

export interface KetQuaTroLy {
  tra_loi: string;
  cong_cu: { ten: string; tham_so: unknown; loi?: string }[]; // để hiện "đã tra cứu…" và để debug
}

export async function hoiTroLy(lichSu: TinNhan[], cauHoi: string): Promise<KetQuaTroLy> {
  const { ma, ten, bien_moi_truong, khoa } = nhaCungCapTroLy();
  if (!khoa)
    throw new LoiApp(400, `Trợ lý cần API key của ${ten}. Người quản trị máy chủ cần đặt ${bien_moi_truong} trong file .env rồi khởi động lại.`);
  return ma === 'muse' ? hoiMuse(khoa, lichSu, cauHoi) : hoiGemini(khoa, lichSu, cauHoi);
}

async function hoiMuse(khoa: string, lichSu: TinNhan[], cauHoi: string): Promise<KetQuaTroLy> {
  const he = heThong();
  const tin: TinMuse[] = [
    ...lichSu.map((t): TinMuse => ({ role: t.vai === 'tro_ly' ? 'assistant' : 'user', content: t.noi_dung })),
    { role: 'user', content: cauHoi },
  ];
  const daGoi: KetQuaTroLy['cong_cu'] = [];

  for (let vong = 0; vong < SO_VONG_TOI_DA; vong++) {
    // Muse không cho cấm gọi công cụ (tool_choice "none" bị lỗi 400) → lượt cuối dặn trong system prompt
    const cuoi = vong === SO_VONG_TOI_DA - 1;
    const dan = cuoi ? '\n\nĐã hết lượt tra cứu: KHÔNG gọi công cụ nữa, trả lời ngay bằng số liệu đã có.' : '';
    let r;
    try {
      r = await goiMuse(khoa, { messages: [{ role: 'system', content: he + dan }, ...tin], tools: CONG_CU_MUSE, reasoning_effort: 'low' }, THOI_GIAN_CHO);
    } catch (e) {
      throw loiAi(e, 'muse');
    }
    if (r.refusal || r.finish_reason === 'content_filter') throw new LoiApp(422, 'AI từ chối trả lời câu này. Hãy hỏi theo cách khác.');

    const goi = r.tool_calls ?? [];
    if (!goi.length) {
      const text = r.content?.trim();
      if (!text) break;
      return { tra_loi: text, cong_cu: daGoi };
    }

    tin.push({ role: 'assistant', content: r.content ?? '', tool_calls: goi });
    for (const g of goi) {
      let args: unknown = {};
      let kq: Record<string, unknown>;
      try {
        args = JSON.parse(g.function.arguments || '{}');
        kq = chayCongCu(g.function.name, args);
      } catch (e) {
        if (!(e instanceof SyntaxError)) throw e;
        kq = { loi: 'Tham số không phải JSON hợp lệ' };
      }
      daGoi.push({ ten: g.function.name, tham_so: args, ...(kq.loi ? { loi: String(kq.loi) } : {}) });
      tin.push({ role: 'tool', tool_call_id: g.id, content: JSON.stringify(kq) });
    }
  }
  throw new LoiApp(502, 'AI không trả lời được câu này. Hãy thử hỏi lại.');
}

async function hoiGemini(khoa: string, lichSu: TinNhan[], cauHoi: string): Promise<KetQuaTroLy> {

  const contents: Content[] = [
    ...lichSu.map((t) => ({ role: t.vai === 'tro_ly' ? 'model' : 'user', parts: [{ text: t.noi_dung }] })),
    { role: 'user', parts: [{ text: cauHoi }] },
  ];
  const daGoi: KetQuaTroLy['cong_cu'] = [];
  const he = heThong();

  for (let vong = 0; vong < SO_VONG_TOI_DA; vong++) {
    const cuoi = vong === SO_VONG_TOI_DA - 1; // lượt cuối: bắt buộc trả lời, không gọi công cụ nữa
    let r: GenerateContentResponse;
    try {
      r = await goiMoHinh(khoa, contents, {
        systemInstruction: he,
        tools: KHAI_BAO_CONG_CU,
        toolConfig: { functionCallingConfig: { mode: cuoi ? FunctionCallingConfigMode.NONE : FunctionCallingConfigMode.AUTO } },
      });
    } catch (e) {
      throw loiAi(e, 'gemini');
    }
    const lyDo = r.candidates?.[0]?.finishReason;
    if (lyDo === 'SAFETY' || lyDo === 'PROHIBITED_CONTENT' || r.promptFeedback?.blockReason)
      throw new LoiApp(422, 'AI từ chối trả lời câu này. Hãy hỏi theo cách khác.');

    const goi = r.functionCalls ?? [];
    if (!goi.length) {
      const text = r.text?.trim();
      if (!text) throw new LoiApp(502, 'AI không trả lời được câu này. Hãy thử hỏi lại.');
      return { tra_loi: text, cong_cu: daGoi };
    }

    // Giữ nguyên nội dung của mô hình (có cả chữ ký suy luận) rồi trả kết quả từng công cụ
    contents.push(r.candidates![0].content!);
    contents.push({
      role: 'user',
      parts: goi.map((g) => {
        const kq = chayCongCu(g.name, g.args);
        daGoi.push({ ten: g.name ?? '?', tham_so: g.args ?? {}, ...(kq.loi ? { loi: String(kq.loi) } : {}) });
        return { functionResponse: { id: g.id, name: g.name, response: kq } };
      }),
    });
  }
  throw new LoiApp(502, 'AI không trả lời được câu này. Hãy thử hỏi lại.');
}
