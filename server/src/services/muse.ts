// Gọi Muse (Meta) qua Meta Model API, kiểu Chat Completions giống OpenAI.
// Tài liệu: https://dev.meta.ai/docs — chỉ cần fetch, không cần thêm thư viện.

const DIA_CHI = 'https://api.meta.ai/v1/chat/completions';

// Đổi được bằng MUSE_MODEL trong .env, VD muse-ember-1.1 (rẻ hơn nhiều)
export const moHinhMuse = () => process.env.MUSE_MODEL?.trim() || 'muse-spark-1.3';

export class LoiMuse extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'LoiMuse';
  }
}

export interface GoiCongCuMuse {
  id: string;
  type: 'function';
  function: { name: string; arguments: string }; // arguments là chuỗi JSON
}

export type TinMuse =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: GoiCongCuMuse[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface YeuCauMuse {
  messages: TinMuse[];
  reasoning_effort?: 'minimal' | 'low' | 'medium' | 'high';
  response_format?: { type: 'json_schema'; json_schema: { name: string; strict?: boolean; schema: Record<string, unknown> } };
  // Muse chỉ nhận tool_choice "auto" (mặc định), gửi "none" / "required" sẽ bị lỗi 400
  tools?: { type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }[];
}

export interface TraLoiMuse {
  content: string | null;
  refusal?: string | null;
  tool_calls?: GoiCongCuMuse[];
  finish_reason: string | null;
}

export async function goiMuse(khoa: string, yeuCau: YeuCauMuse, thoiGianCho: number): Promise<TraLoiMuse> {
  const r = await fetch(DIA_CHI, {
    method: 'POST',
    headers: { Authorization: `Bearer ${khoa}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: moHinhMuse(), ...yeuCau }),
    signal: AbortSignal.timeout(thoiGianCho),
  });
  const chu = await r.text();
  let du: { error?: { message?: string }; choices?: { message?: Omit<TraLoiMuse, 'finish_reason'>; finish_reason?: string | null }[] } | null = null;
  try {
    du = JSON.parse(chu);
  } catch {
    // Lỗi từ cổng mạng có thể không phải JSON
  }
  if (!r.ok) throw new LoiMuse(r.status, du?.error?.message ?? `HTTP ${r.status}`);
  const c = du?.choices?.[0];
  if (!c?.message) throw new LoiMuse(502, 'Phản hồi không có nội dung');
  return { ...c.message, finish_reason: c.finish_reason ?? null };
}
