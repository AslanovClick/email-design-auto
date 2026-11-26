import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BG_CATEGORIES, loadBgLibrary } from './patterns';

const onDisk = (url: string) => existsSync(new URL(`../../public${url}`, import.meta.url));

test('библиотека фонов из Figma: файлы и превью на месте, id уникальны, категории известны', async () => {
  const BG_LIBRARY = await loadBgLibrary();
  expect(BG_LIBRARY.length).toBeGreaterThan(250);
  expect(new Set(BG_LIBRARY.map((p) => p.id)).size).toBe(BG_LIBRARY.length);
  const cats = BG_CATEGORIES.map(([id]) => id);
  for (const p of BG_LIBRARY) {
    expect(cats, p.id).toContain(p.category);
    expect(onDisk(p.file), p.file).toBe(true);
    expect(onDisk(p.thumb), p.thumb).toBe(true);
  }
  // в каждой категории что-то есть
  for (const c of cats) expect(BG_LIBRARY.some((p) => p.category === c), c).toBe(true);
});
