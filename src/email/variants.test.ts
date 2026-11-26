// Варианты блоков, добавленные из Figma (Mail-Autocode, 26.11): кнопка с фактурой, разделители, «Рекомендуем» с лигой.
import { expect, test } from 'vitest';
import { catalogOf, fieldsFor } from '@/model/catalog';
import { createBlock, createEmail } from '@/model/factory';
import { renderRecodds } from './content';
import { renderCtaButton, renderSeparator } from './elements';

test('кнопка «С фактурой» (Var 15)', () => {
  expect(catalogOf('cta').variants[14]).toBe('С фактурой');
  expect(renderCtaButton(14, 'Play Now', '')).toContain('class="e-cta k14');
});

test('разделители «Пунктир» (8 Var) и «Медальон» (9 Var)', () => {
  expect(catalogOf('separator').variants.slice(7)).toEqual(['Пунктир', 'Медальон']);
  expect(renderSeparator(createBlock('separator', 7))).toMatch(/class="e-sp s7".*class="dots"/);
  expect(renderSeparator(createBlock('separator', 8))).toMatch(/class="e-sp s8".*class="medal"/);
});

test('«Рекомендуем · С логотипом лиги» (With image): логотип из поля лиги над рамкой', () => {
  expect(catalogOf('recodds').variants[7]).toBe('С логотипом лиги');
  expect(fieldsFor('recodds', 7).map((f) => f.key)).toEqual(['pick', 'coef', 'league']);
  const doc = createEmail('20bet', 'blank');
  const b = createBlock('recodds', 7, { pick: 'Фора Bayern (0)', coef: 'XXX' });
  const html = renderRecodds(b, doc);
  expect(html).toContain(`<img class="lg" src="${b.data.leagueLogo}"`);
  expect(html).toMatch(/Фора Bayern \(0\).*с коэффициентом <span>XXX<\/span>/s);
  // без логотипа — без картинки
  expect(renderRecodds(createBlock('recodds', 7, { leagueLogo: '' }), doc)).not.toContain('<img');
});

test('«Рекомендуем · Линия сверху»: подпись снизу, как в макете («в линии Vave.»)', () => {
  expect(fieldsFor('recodds', 5).map((f) => f.key)).toContain('suffix');
  const html = renderRecodds(createBlock('recodds', 5, { suffix: 'в линии {{brand}}.' }), createEmail('vave', 'blank'));
  expect(html).toContain('в линии Vave.');
});
