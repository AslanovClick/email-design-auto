// Насколько наши планы похожи на письма дизайнеров: пары «ТЗ → макет» из локальной папки (в git её нет).
//   node --import ./n8n/tools/alias.mjs n8n/tools/score-designer.ts [--dir examples/designer] [--only 01,05] < /dev/null
// В папке: ТЗ (NN-*.txt), answers/NN-*.json (ответы ИИ: eval-brief.ts --dir … --record),
// expected.json (структура письма дизайнера: «hero odds cta … footer/0»). План собирается как в приложении:
// ответ ИИ → validateBrief → fillFromRules (правила по тексту ТЗ) → planFromBrief. Пишет ours/NN-*.txt.
// Сходство — по общей подпоследовательности типов блоков: 2·LCS / (наших + дизайнера), 100% — один в один.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fillFromRules } from '@/brief/ai';
import { planFromBrief } from '@/brief/build';
import { cleanBrief } from '@/brief/clean';
import { parseBrief } from '@/brief/parse';
import { planToText } from '@/brief/planText';
import { validateBrief } from '@/brief/schema';

const args = process.argv.slice(2);
const opt = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const DIR = new URL(`../../${(opt('--dir') ?? 'examples/designer').replace(/\/?$/, '/')}`, import.meta.url);
const only = opt('--only')?.split(',').map((x) => x.trim());
if (!existsSync(new URL('expected.json', DIR))) {
  console.error('Нет expected.json в папке пар');
  process.exit(2);
}
const expected: Record<string, string> = JSON.parse(readFileSync(new URL('expected.json', DIR), 'utf8'));
mkdirSync(new URL('ours/', DIR), { recursive: true });

/** «type/v» дизайнера совпадает с нашим блоком по типу, а если вариант указан — и по варианту. */
const same = (want: string, got: string) => (want.includes('/') ? want === got : want === got.split('/')[0]);

function lcs(a: string[], b: string[]): { len: number; missing: string[]; extra: string[] } {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    t[i][j] = same(a[i], b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  }
  const missing: string[] = [], extra: string[] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (same(a[i], b[j])) { i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) missing.push(`${a[i++]}@${j}`); else extra.push(`${b[j++]}@${j}`);
  }
  while (i < a.length) missing.push(`${a[i++]}@${j}`);
  while (j < b.length) extra.push(`${b[j++]}@${j}`);
  return { len: t[0][0], missing, extra };
}

let sum = 0, n = 0;
for (const f of readdirSync(DIR).filter((f) => /^\d\d-.*\.txt$/.test(f)).sort()) {
  const id = f.slice(0, 2);
  if (only && !only.includes(id)) continue;
  const want = expected[id]?.split(/\s+/).filter(Boolean);
  const answer = new URL(`answers/${f.replace(/\.txt$/, '.json')}`, DIR);
  if (!existsSync(answer)) { console.log(`${id}  — нет ответа ИИ`); continue; }
  const text = cleanBrief(readFileSync(new URL(f, DIR), 'utf8'));
  const { brief } = validateBrief(JSON.parse(JSON.parse(readFileSync(answer, 'utf8')).content));
  fillFromRules(brief, parseBrief(text));
  const plan = planFromBrief(brief, brief.client ?? '20bet');
  writeFileSync(new URL(`ours/${f}`, DIR), planToText(plan));
  const got = plan.blocks.map((p) => `${p.block.type}/${p.block.v}`);
  // эталона ещё нет — только наш план (ours/), без оценки
  if (!want) { console.log(`${id}    —  ${(brief.client ?? '?').padEnd(9)} ${got.join(' ')}`); continue; }
  const { len, missing, extra } = lcs(want, got);
  const score = (2 * len) / (want.length + got.length);
  sum += score; n++;
  const diff = [...missing.map((x) => `−${x}`), ...extra.map((x) => `+${x}`)].join(' ');
  console.log(`${id}  ${String(Math.round(score * 100)).padStart(3)}%  ${(brief.client ?? '?').padEnd(9)} ${got.join(' ')}${diff ? `\n      ${diff}` : ''}`);
}
if (n) console.log(`\nСреднее: ${Math.round((sum / n) * 100)}% по ${n} парам  (− нет у нас, + лишнее у нас; @ — позиция в нашем плане)`);
