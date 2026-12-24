import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { catalogOf } from './catalog';
import { TEMPLATES } from './templates';

const onDisk = (url: string) => existsSync(new URL(`../../public${url}`, import.meta.url));

test.each(TEMPLATES.map((t) => [t.id, t] as const))('шаблон %s: картинки на месте, варианты блоков существуют', (_id, t) => {
  const urls: string[] = [];
  const collect = (v: unknown) => {
    if (typeof v === 'string') {
      if (v.startsWith('/assets/')) urls.push(v);
      if (v.startsWith('[')) { try { collect(JSON.parse(v)); } catch { /* не список */ } }
    } else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  for (const [type, v, data] of t.blocks) {
    expect(v, `${type}/${v}`).toBeLessThan(catalogOf(type).variants.length);
    collect(data);
  }
  collect(t.bg);
  for (const u of urls) expect(onDisk(u), u).toBe(true);
});

test('id шаблонов уникальны, есть шаблоны каждого вида', () => {
  expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  for (const tag of ['Sport', 'Casino', 'VIP', 'Promo']) expect(TEMPLATES.some((t) => t.tag === tag), tag).toBe(true);
});

// промо-серия GranaWin (docs/design-rules.md, раздел 6): оффер сразу под шапкой, шаги, сноска, таймер — в конце
test.each([
  ['promo-first-deposit', 'hero text/4 cta text cta text/1 bullets/3 cta text/3 separator footer/0'],
  ['promo-weekly-timer', 'hero text/4 cta text cta text/1 bullets/3 cta timer footer/0'],
  ['promo-unlimited', 'hero text/4 cta text separator text/1 bullets/2 cta text/1 bullets/3 cta text/3 separator footer/0'],
  ['promo-app', 'hero text/4 cta text text/1 bullets/2 text cta footer/0'],
])('промо-шаблон %s — структура как у дизайнеров', (id, want) => {
  const t = TEMPLATES.find((x) => x.id === id)!;
  expect(t, id).toBeDefined();
  expect(t.tag).toBe('Promo');
  const keep = new Set(want.split(' ').filter((w) => w.includes('/')));
  expect(t.blocks.map(([type, v]) => (keep.has(`${type}/${v}`) ? `${type}/${v}` : type)).join(' ')).toBe(want);
  // оффер — крупная строка без сумм на картинке; кнопок 2–3, тексты капсом
  const offer = t.blocks.find(([type, v]) => type === 'text' && v === 4)![2]!;
  expect(String(offer.offer)).not.toBe('');
  const ctas = t.blocks.filter(([type]) => type === 'cta');
  expect(ctas.length).toBeGreaterThanOrEqual(2);
  for (const [, , d] of ctas) expect(d?.caps).toBe(true);
});
