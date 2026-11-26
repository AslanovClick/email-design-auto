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
