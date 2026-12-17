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

test('hero без гербов (бокс): имена без кружков-инициалов', async () => {
  const { renderHero } = await import('./hero');
  const doc = createEmail('vave', 'blank');
  const html = renderHero(createBlock('hero', 2, { teamsOn: true, crestsOn: false, team1: 'Tyson Fury', team2: 'Anthony Joshua', team1Logo: '', team2Logo: '' }), doc);
  expect(html).toContain('Tyson Fury');
  expect(html).not.toContain('e-cr');
});

test('нумерованные факты: номер — акцентом', async () => {
  const { renderFacts } = await import('./sport');
  const html = renderFacts(createBlock('facts', 1, { rows: JSON.stringify([{ t: 'fact', lead: '', text: 'Пять побед подряд.' }]) }));
  expect(html).toContain('<b class="n">1.</b> Пять побед подряд.');
});

test('карточка слота: выделение /…/ в строках — акцентом, как в тексте', async () => {
  const { renderContent } = await import('./content');
  const html = renderContent(createBlock('bullets', 4, { title: 'Dragon Hot', sub: '', text: 'Провайдер: /Pragmatic Play/\n5 линий' }));
  expect(html).toContain('Провайдер: <b class="hl">Pragmatic Play</b><br>5 линий');
  expect(html).not.toContain('/Pragmatic');
});
