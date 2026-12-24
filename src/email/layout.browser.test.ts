// Раскладка блоков в настоящем Chromium: то, что видно только по координатам.
import { expect, test } from 'vitest';
import { itemsValue } from '@/model/items';
import { createBlock, createEmail } from '@/model/factory';
import type { Block } from '@/model/types';
import { mountEmail } from './plan/raster';

async function mounted(block: Block, client = 'vave') {
  const doc = { ...createEmail(client, 'blank'), blocks: [block] };
  return mountEmail(doc);
}

// ряды коэффициентов в рамке с разделителями: строка делится на равные части, кэф — по центру своей части
test.each([1, 4, 6, 7])('коэффициенты «%s»: три равные части, каждая — по центру', async (v) => {
  const f = await mounted(createBlock('odds', v, { odds: '2.8 / 4.0 / 1.3' }));
  try {
    const row = f.em.querySelector<HTMLElement>('.e-od')!;
    const cells = [...row.children].filter((c) => !c.classList.contains('sep')) as HTMLElement[];
    expect(cells).toHaveLength(3);
    const w = cells.map((c) => c.getBoundingClientRect().width);
    expect(Math.max(...w) - Math.min(...w)).toBeLessThan(2);
    // части вместе с разделителями занимают всю ширину ряда (за вычетом полей)
    const r = row.getBoundingClientRect();
    const first = cells[0].getBoundingClientRect(), last = cells[2].getBoundingClientRect();
    expect(last.right - first.left).toBeGreaterThan(r.width - 80);
    // содержимое части (подпись и кэф) — по её центру
    for (const c of cells) {
      const box = c.getBoundingClientRect();
      const kids = [...c.children].map((k) => k.getBoundingClientRect());
      const mid = (Math.min(...kids.map((k) => k.left)) + Math.max(...kids.map((k) => k.right))) / 2;
      expect(Math.abs(mid - (box.left + box.width / 2))).toBeLessThan(2);
    }
  } finally { f.remove(); }
});

// нумерованный список фактов: номер в одной строке с текстом
test.each([1, 3, 6, 7])('факты «%s»: номер в строке с текстом, пункт по левому краю', async (v) => {
  const rows = itemsValue([{ t: 'fact', lead: '', text: 'Короткий факт.' }, { t: 'fact', lead: 'Заголовок.', text: 'Текст.' }]);
  const f = await mounted(createBlock('facts', v, { title: 'Факты:', rows }));
  try {
    for (const p of f.em.querySelectorAll<HTMLElement>('.r-fact p')) {
      const n = p.querySelector<HTMLElement>('.n')!.getBoundingClientRect();
      const range = f.doc.createRange();
      range.selectNodeContents(p.lastChild!);
      const t = range.getClientRects()[0];
      expect(Math.abs(n.top - t.top)).toBeLessThan(6);
      expect(n.right).toBeLessThanOrEqual(t.left + 1);
      // факты — по левому краю: номер у левого края строки (с учётом полей)
      const pad = parseFloat(f.win.getComputedStyle(p.parentElement!).paddingLeft);
      expect(n.left - p.parentElement!.getBoundingClientRect().left - pad).toBeLessThan(3);
    }
  } finally { f.remove(); }
});
