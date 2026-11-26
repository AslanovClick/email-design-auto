import { expect, test } from 'vitest';
import { diffPage, matchImages, presetId, prop, slug, stateOf, type FigmaNode } from './figma-lib';

const set = (id: string, name: string, kids: [string, string][]): FigmaNode =>
  ({ id, name, type: 'COMPONENT_SET', children: kids.map(([i, n]) => ({ id: i, name: n, type: 'COMPONENT' })) });

test('имена из Figma сводятся к id пресетов', () => {
  expect(slug('Real_Madrid.png')).toBe('real-madrid');
  expect(slug('[Flag] Saudi Arabia')).toBe('saudi-arabia');
  expect(slug('Al‑Hilal')).toBe('al-hilal');
  expect(slug('Primeira Liga (Portugal)')).toBe('primeira-liga');
  expect(presetId('Italian Serie A')).toBe('serie-a');
  expect(presetId('KoiFortune')).toBe('koi');
  expect(prop('Logo=Laliga, Dark=Yes', 'Dark')).toBe('Yes');
  expect(prop('Category=Football, Name=1_Sharp Lightning', 'Name')).toBe('1_Sharp Lightning');
});

test('сверка с прошлой синхронизацией: новые и пропавшие варианты, картинки вне наборов', () => {
  const v1 = [set('1:1', '[cta_button] Button 0', [['1:2', 'Type=1 Var'], ['1:3', 'Type=2 Var']]), { id: '9:9', name: 'PlayBAZE logo', type: 'RECTANGLE' }];
  const state = stateOf(v1, '2026-11-26');
  const v2 = [set('1:1', '[cta_button] Button 0', [['1:2', 'Type=1 Var'], ['1:4', 'Type=Var 15']]), v1[1], { id: '9:10', name: 'Copa logo', type: 'RECTANGLE' }, set('2:1', 'Новый набор', [])];
  const d = diffPage(v2, state);
  expect(d.sets[0]).toMatchObject({ site: 'cta', total: 2, added: [{ id: '1:4', name: 'Type=Var 15' }], removed: ['1:3'] });
  expect(d.loose.map((n) => n.name)).toEqual(['Copa logo']);
  expect(d.unknownSets).toEqual(['Новый набор']);
  // без состояния — всё новое
  expect(diffPage(v1, null).sets[0].added).toHaveLength(2);
});

test('картинки: светлые и тёмные варианты — одна запись, сверка по id', () => {
  const leagues = set('5:1', 'Soccer Leagues', [['5:2', 'Logo=Laliga, Dark=No'], ['5:3', 'Logo=Laliga, Dark=Yes'], ['5:4', 'Logo=DFB Pokal, Dark=No']]);
  expect(matchImages(leagues, 'Logo', ['laliga', 'epl'])).toEqual({ onlyFigma: ['DFB Pokal'], onlySite: ['epl'] });
});
