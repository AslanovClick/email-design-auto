// Сверка сайта с Figma (Mail-Autocode, страница «Компоненти») и выгрузка картинок. Связи в реальном времени нет:
// сайт берёт блоки и пресеты из кода, этот скрипт показывает, что поменялось в Figma, и выгружает картинки.
//   node --import ./n8n/tools/alias.mjs n8n/tools/figma-sync.ts                  — отчёт: что нового в Figma
//   … figma-sync.ts --export patterns | leagues                                     — выгрузить картинки в public/assets
//   … figma-sync.ts --accept [«имя набора» …]                                       — отметить перенесённым (всё или наборы)
// Токен — FIGMA_TOKEN в .env.local (Figma → Settings → Security → Personal access tokens, File content: read).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CLIENT_PRESETS, LEAGUE_PRESETS, TEAM_PRESETS } from '@/model/presets';
import { COMPONENTS_PAGE, FILE_KEY, diffPage, matchImages, presetId, prop, slug, stateOf, variants, type FigmaNode, type SyncState } from './figma-lib.ts';

const ROOT = new URL('../../', import.meta.url);
const STATE = new URL('src/model/figma-sync.json', ROOT);
const PATTERNS = new URL('src/model/patterns.json', ROOT);
const ASSETS = new URL('public/assets/', ROOT);

const args = process.argv.slice(2);
const envFile = new URL('.env.local', ROOT);
const env = existsSync(envFile)
  ? Object.fromEntries(readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]))
  : {};
const TOKEN = process.env.FIGMA_TOKEN || env.FIGMA_TOKEN;
if (!TOKEN) { console.error('Нет FIGMA_TOKEN: впишите его в .env.local'); process.exit(2); }

async function api<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://api.figma.com/v1/${path}`, { headers: { 'X-Figma-Token': TOKEN } });
    if (res.status === 429 && attempt < 5) { await new Promise((r) => setTimeout(r, 2000 * (attempt + 1))); continue; }
    if (!res.ok) throw new Error(`Figma ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res.json() as Promise<T>;
  }
}

async function page(): Promise<FigmaNode[]> {
  const j = await api<{ nodes: Record<string, { document: FigmaNode }> }>(`files/${FILE_KEY}/nodes?ids=${COMPONENTS_PAGE}&depth=2`);
  return j.nodes[COMPONENTS_PAGE].document.children ?? [];
}

const readJson = <T>(u: URL, def: T): T => (existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) as T : def);

/** Картинки узлов: { id → файл }. Большие кадры — пачками поменьше. */
async function exportImages(items: { id: string; file: URL }[], format: 'jpg' | 'png', scale: number, batch: number) {
  for (let i = 0; i < items.length; i += batch) {
    const part = items.slice(i, i + batch);
    const { images } = await api<{ images: Record<string, string | null> }>(`images/${FILE_KEY}?ids=${part.map((p) => p.id).join(',')}&format=${format}&scale=${scale}`);
    await Promise.all(part.map(async (p) => {
      const url = images[p.id];
      if (!url) { console.warn(`  нет картинки для ${p.id}`); return; }
      const res = await fetch(url);
      if (!res.ok) throw new Error(`скачивание ${p.id}: ${res.status}`);
      mkdirSync(new URL('.', p.file), { recursive: true });
      writeFileSync(p.file, Buffer.from(await res.arrayBuffer()));
    }));
    console.log(`  ${Math.min(i + batch, items.length)} / ${items.length}`);
  }
}

/** PNG → WebP в Chromium из Playwright (своих библиотек картинок в проекте нет). */
async function toWebp(jobs: { src: URL; out: URL; width?: number; quality: number }[]) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [i, j] of jobs.entries()) {
    const b64 = readFileSync(j.src).toString('base64');
    const webp = await page.evaluate(async ({ b64, width, quality }) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const w = width ?? bmp.width, h = Math.round((bmp.height * w) / bmp.width);
      const c = new OffscreenCanvas(w, h);
      c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
      const buf = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality })).arrayBuffer());
      let s = '';
      for (let k = 0; k < buf.length; k += 0x8000) s += String.fromCharCode(...buf.subarray(k, k + 0x8000));
      return btoa(s);
    }, { b64, width: j.width, quality: j.quality });
    mkdirSync(new URL('.', j.out), { recursive: true });
    writeFileSync(j.out, Buffer.from(webp, 'base64'));
    if ((i + 1) % 50 === 0) console.log(`  ${i + 1} / ${jobs.length}`);
  }
  await browser.close();
}

export interface PatternEntry { id: string; node: string; category: string; name: string; file: string; thumb: string }

const nodes = await page();
const byName = (name: string) => nodes.find((n) => n.name === name);

if (args[0] === '--accept') {
  const names = args.slice(1);
  const now = stateOf(nodes, new Date().toISOString().slice(0, 10));
  const prev = readJson<SyncState | null>(STATE, null);
  const next: SyncState = names.length && prev
    ? { ...prev, syncedAt: now.syncedAt, sets: { ...prev.sets, ...Object.fromEntries(names.map((n) => [n, now.sets[n] ?? []])) } }
    : now;
  writeFileSync(STATE, JSON.stringify(next, null, 2) + '\n');
  console.log(`Отмечено перенесённым: ${names.length ? names.join(', ') : 'всё'} → src/model/figma-sync.json`);
} else if (args[0] === '--export' && args[1] === 'patterns') {
  // паттерны (Category / Name) и цветные фоны «BG color» (Color) — одна библиотека фонов
  const set = byName('[background] Pattern');
  if (!set) throw new Error('нет набора «[background] Pattern»');
  const have = readJson<PatternEntry[]>(PATTERNS, []);
  // WebP: держит прозрачность (часть паттернов — белые линии на прозрачном, кладутся поверх цвета фона)
  // и в 2–3 раза легче JPEG. В письмо фон всё равно уходит растеризованным (src/email/plan/raster.ts)
  const entry = (v: FigmaNode, category: string, name: string): PatternEntry => {
    const id = `${slug(category)}-${slug(name)}`;
    return { id, node: v.id, category, name: name.replace(/^\d+_/, ''), file: `patterns/${id}.webp`, thumb: `patterns/thumbs/${id}.webp` };
  };
  const entries = [
    ...variants(set).map((v) => entry(v, prop(v.name, 'Category'), prop(v.name, 'Name'))),
    ...variants(byName('BG color') ?? { id: '', name: '', type: 'COMPONENT_SET', children: [] }).map((v) => entry(v, 'Colors', prop(v.name, 'Color'))),
  ];
  const fresh = entries.filter((e) => !have.some((h) => h.node === e.node) || !existsSync(new URL(e.file, ASSETS)));
  console.log(`Фоны: ${entries.length} в Figma, выгружаю ${fresh.length}`);
  const png = (e: PatternEntry) => new URL(`n8n/out/figma-cache/${e.id}.png`, ROOT);
  await exportImages(fresh.filter((e) => !existsSync(png(e))).map((e) => ({ id: e.node, file: png(e) })), 'png', 1, 10);
  console.log('WebP и превью:');
  await toWebp(fresh.flatMap((e) => [
    { src: png(e), out: new URL(e.file, ASSETS), quality: 0.72 },
    { src: png(e), out: new URL(e.thumb, ASSETS), width: 120, quality: 0.7 },
  ]));
  writeFileSync(PATTERNS, JSON.stringify(entries, null, 1) + '\n');
  console.log('Список → src/model/patterns.json');
} else if (args[0] === '--export' && args[1] === 'leagues') {
  const set = byName('Soccer Leagues')!;
  const { onlyFigma } = matchImages(set, 'Logo', LEAGUE_PRESETS.map((l) => l.id));
  const items = variants(set).filter((v) => onlyFigma.includes(prop(v.name, 'Logo')))
    .map((v) => ({ id: v.id, file: new URL(`leagues/${presetId(prop(v.name, 'Logo'))}${prop(v.name, 'Dark') === 'Yes' ? '-dark' : ''}.png`, ASSETS) }));
  console.log(`Новые лиги: ${onlyFigma.join(', ') || 'нет'}`);
  await exportImages(items, 'png', 2, 20);
  for (const n of onlyFigma) console.log(`  league('${presetId(n)}', '${n}')`);
} else {
  const state = readJson<SyncState | null>(STATE, null);
  const d = diffPage(nodes, state);
  console.log(`Figma Mail-Autocode → сайт${state ? ` (прошлая синхронизация ${state.syncedAt})` : ' (синхронизаций ещё не было — всё «новое»)'}\n`);
  for (const s of d.sets) {
    if (s.name === '[background] Pattern') continue;
    const head = `${s.name} → ${s.site}: ${s.total}`;
    if (!s.added.length && !s.removed.length) { console.log(`  ✓ ${head}`); continue; }
    console.log(`  • ${head}${s.note ? ` (${s.note})` : ''}`);
    if (s.added.length) console.log(`      новые: ${s.added.map((v) => `${v.name} [${v.id}]`).join('; ')}`);
    if (s.removed.length) console.log(`      пропали из Figma: ${s.removed.join(', ')}`);
  }
  if (d.unknownSets.length) console.log(`\n  Наборы, которых сайт не знает: ${d.unknownSets.join(', ')}`);
  if (d.loose.length) console.log(`\n  Картинки на странице вне наборов: ${d.loose.map((n) => `${n.name} [${n.id}]`).join('; ')}`);
  console.log('\nКартинки:');
  const images: [string, string, string[]][] = [
    ['[logo] Client Logo', 'Logo', CLIENT_PRESETS.map((c) => c.logo)],
    ['Soccer Leagues', 'Logo', LEAGUE_PRESETS.map((l) => l.id)],
    ['Icon - Team', 'Flag', TEAM_PRESETS.map((t) => t.id)],
  ];
  for (const [name, key, ids] of images) {
    const set = byName(name);
    if (!set) continue;
    const m = matchImages(set, key, ids);
    console.log(`  ${name}: только в Figma — ${m.onlyFigma.join(', ') || 'нет'}; только на сайте — ${m.onlySite.join(', ') || 'нет'}`);
  }
  const patterns = byName('[background] Pattern');
  if (patterns) {
    const have = new Set(readJson<PatternEntry[]>(PATTERNS, []).map((p) => p.node));
    const fresh = variants(patterns).filter((v) => !have.has(v.id));
    console.log(`  Фоны: ${variants(patterns).length} в Figma, не выгружено ${fresh.length}${fresh.length ? ' → --export patterns' : ''}`);
  }
}
