import type { ReactNode } from 'react';

// Hiển thị Markdown đơn giản cho câu trả lời của trợ lý AI: tiêu đề, đoạn, danh sách, bảng, đường kẻ,
// **đậm**, *nghiêng*, `mã`. Chỉ tạo phần tử React (không dùng innerHTML) nên nội dung AI không chèn được mã HTML.

function dongChu(s: string, khoa = 0): ReactNode[] {
  const kq: ReactNode[] = [];
  // Không hỗ trợ _nghiêng_ để tên lớp kiểu Web_CM_2 không bị hiểu nhầm
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let cuoi = 0;
  let i = 0;
  for (const m of s.matchAll(re)) {
    if (m.index! > cuoi) kq.push(s.slice(cuoi, m.index));
    const t = m[0];
    const k = `${khoa}-${i++}`;
    if (t.startsWith('**')) kq.push(<strong key={k}>{dongChu(t.slice(2, -2), i)}</strong>);
    else if (t.startsWith('`')) kq.push(<code key={k} className="rounded bg-slate-100 px-1 font-mono text-[0.9em]">{t.slice(1, -1)}</code>);
    else kq.push(<em key={k}>{t.slice(1, -1)}</em>);
    cuoi = m.index! + t.length;
  }
  if (cuoi < s.length) kq.push(s.slice(cuoi));
  return kq;
}

const laDongBang = (d: string) => /^\s*\|.*\|\s*$/.test(d);
const laDongKe = (d: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(d);
const tachO = (d: string) => d.trim().replace(/^\||\|$/g, '').split('|').map((o) => o.trim());

export function Markdown({ noiDung }: { noiDung: string }) {
  const dong = noiDung.replace(/\r/g, '').split('\n');
  const khoi: ReactNode[] = [];
  let i = 0;
  while (i < dong.length) {
    const d = dong[i];
    if (!d.trim()) {
      i++;
      continue;
    }
    // Bảng
    if (laDongBang(d) && i + 1 < dong.length && laDongKe(dong[i + 1])) {
      const dau = tachO(d);
      const than: string[][] = [];
      i += 2;
      while (i < dong.length && laDongBang(dong[i])) than.push(tachO(dong[i++]));
      khoi.push(
        <div key={khoi.length} className="overflow-x-auto">
          <table className="my-1 w-full border-collapse text-xs">
            <thead>
              <tr>
                {dau.map((o, j) => (
                  <th key={j} className="border border-slate-200 bg-slate-50 px-1.5 py-1 text-left font-medium">
                    {dongChu(o)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {than.map((h, r) => (
                <tr key={r}>
                  {h.map((o, j) => (
                    <td key={j} className="border border-slate-200 px-1.5 py-1 align-top">
                      {dongChu(o)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    // Đường kẻ
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(d)) {
      khoi.push(<hr key={khoi.length} className="my-2 border-slate-200" />);
      i++;
      continue;
    }
    // Tiêu đề
    const td = /^\s*#{1,6}\s+(.*)$/.exec(d);
    if (td) {
      khoi.push(
        <p key={khoi.length} className="mt-2 font-semibold text-slate-900">
          {dongChu(td[1])}
        </p>,
      );
      i++;
      continue;
    }
    // Danh sách (gạch đầu dòng hoặc đánh số), cho phép thụt lề một cấp
    if (/^\s*([-*•]|\d+[.)])\s+/.test(d)) {
      const coSo = /^\s*\d+[.)]\s+/.test(d);
      const muc: { chu: string; thut: boolean }[] = [];
      while (i < dong.length && /^\s*([-*•]|\d+[.)])\s+/.test(dong[i])) {
        muc.push({ chu: dong[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''), thut: /^\s{2,}/.test(dong[i]) });
        i++;
      }
      const The = coSo ? 'ol' : 'ul';
      khoi.push(
        <The key={khoi.length} className={`my-1 space-y-0.5 pl-5 ${coSo ? 'list-decimal' : 'list-disc'}`}>
          {muc.map((m, j) => (
            <li key={j} className={m.thut ? 'ml-4' : ''}>
              {dongChu(m.chu)}
            </li>
          ))}
        </The>,
      );
      continue;
    }
    // Đoạn văn: gom các dòng liền nhau
    const doan: string[] = [];
    while (i < dong.length && dong[i].trim() && !laDongBang(dong[i]) && !/^\s*(#{1,6}\s|[-*•]\s|\d+[.)]\s|-{3,})/.test(dong[i])) doan.push(dong[i++]);
    if (!doan.length) doan.push(dong[i++]);
    khoi.push(
      <p key={khoi.length} className="my-1">
        {doan.flatMap((x, j) => (j ? [<br key={`br${j}`} />, ...dongChu(x, j)] : dongChu(x, j)))}
      </p>,
    );
  }
  return <div className="text-sm leading-relaxed">{khoi}</div>;
}
