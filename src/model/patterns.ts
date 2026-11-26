// Библиотека фонов письма из Figma (Mail-Autocode: «[background] Pattern» и «BG color»): целые фоны 600 px по ширине.
// Список и картинки выгружает n8n/tools/figma-sync.ts --export patterns; в письме фон — режим «Картинка», повтор вниз.
// Список грузится отдельным чанком — только когда открывают выбор фона, в основной бандл не входит.
import { ASSET } from './presets';

export interface BgPattern { id: string; category: string; name: string; file: string; thumb: string }

/** Категории в порядке показа: id из Figma → подпись. */
export const BG_CATEGORIES: [string, string][] = [
  ['Football', 'Футбол'], ['Shapes', 'Узоры'], ['Holidays', 'Праздники'], ['Images', 'Картинки'], ['Colors', 'Цвета'],
];

let cache: Promise<BgPattern[]> | null = null;
export function loadBgLibrary(): Promise<BgPattern[]> {
  cache ??= import('./patterns.json').then((m) => (m.default as BgPattern[])
    .map(({ id, category, name, file, thumb }) => ({ id, category, name, file: ASSET(file), thumb: ASSET(thumb) })));
  return cache;
}
