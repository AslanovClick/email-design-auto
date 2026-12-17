import { expect, test } from 'vitest';
import { parseBrief, type Section } from './parse';

// синтетическое ТЗ «top win» в виде, как его отдаёт Google Docs (.docx)
const TOP_WIN = `KOI Fortune top win Casino November 2026
Title: Звёздный выигрыш недели
Mailer top:

Ставка: 2 EUR
Выигрыш: 4,210.50 EUR
Удача ждёт вас!
button (Try Now)
Text:
Немного удачи — и слоты дарят большие выигрыши!
Загляните в мир драконов — сокровища ждут смелых!
Dragon Fortune Deluxe
Огненные драконы и золотые множители.
- Провайдер: Hacksaw Gaming
- Free Spins
- Hold and Win
- Макс. выигрыш: x10,000
button (Spin Now)`;

test('Mailer top — оффер под картинкой, кнопка после него', () => {
  const s = parseBrief(TOP_WIN).sections;
  expect(s.slice(0, 2)).toEqual([
    { k: 'offer', lines: ['Ставка: 2 EUR', 'Выигрыш: 4,210.50 EUR', 'Удача ждёт вас!'] },
    { k: 'button', text: 'Try Now' },
  ]);
});

test('Image / Картинка — по-прежнему текст на картинке шапки', () => {
  const s = parseBrief('Vave\nImage:\n\nПятница с фрибетом\n10 EUR без депозита\n\nText:\nПривет, name!').sections;
  expect(s[0]).toEqual({ k: 'top', lines: ['Пятница с фрибетом', '10 EUR без депозита'] });
});

test('карточка слота: название, подводка, провайдер и характеристики — из ТЗ', () => {
  const s = parseBrief(TOP_WIN).sections;
  expect(s.slice(2)).toEqual([
    { k: 'text', title: '', paras: ['Немного удачи — и слоты дарят большие выигрыши!', 'Загляните в мир драконов — сокровища ждут смелых!'] },
    { k: 'slots', slots: [{
      name: 'Dragon Fortune Deluxe', provider: 'Hacksaw Gaming',
      about: 'Огненные драконы и золотые множители.',
      features: ['Free Spins', 'Hold and Win', 'Макс. выигрыш: x10,000'],
    }] },
    { k: 'button', text: 'Spin Now' },
  ]);
});

test('бокс по правилам: вид спорта, «Боксёры», «Дата боя», «Факты боя» — нумерованные факты', () => {
  const b = parseBrief('Турнир: WBA Super Heavyweight\nДата боя: 11.12\nБоксеры: Tyson Fury - Anthony Joshua\n\nФакты боя:\n1. Пять побед подряд.\n2. Последний бой — в апреле.');
  expect(b.sport).toBe('boxing');
  expect(b.matches).toEqual([expect.objectContaining({ date: '11.12', team1: 'Tyson Fury', team2: 'Anthony Joshua' })]);
  expect(b.sections).toEqual([expect.objectContaining({ k: 'facts', title: 'Факты боя:', details: false })]);
  const rows = (b.sections[0] as Extract<Section, { k: 'facts' }>).rows;
  expect(rows.map((r) => r.t)).toEqual(['fact', 'fact']);
});

test('вид спорта по словам ТЗ', async () => {
  const { detectSport } = await import('./parse');
  expect(detectSport('Wimbledon: Sinner – Alcaraz')).toBe('tennis');
  expect(detectSport('UFC 320: Pereira vs Ankalaev')).toBe('mma');
  expect(detectSport('NBA: Lakers – Warriors')).toBe('basketball');
  expect(detectSport('NHL Rangers – Bruins')).toBe('hockey');
  expect(detectSport('England vs India 1st ODI')).toBe('cricket');
  expect(detectSport('Premier League: Arsenal – Chelsea')).toBe('football');
  expect(detectSport('Просто бонус на депозит')).toBeUndefined();
});

test('варианты шапки и зеркальные копии', () => {
  const b = parseBrief('22Bet\nТурнир: Кубок\nДата матча: 19.12\n\nВарианты для шапок:\nКоманды: Team A - Team B\n\nКоманды: Team A - Team C\n\nК каждому варианту — зеркальная копия');
  expect(b.headerVariants).toEqual({ mirror: true });
  expect(parseBrief('22Bet\nКоманды: A - B').headerVariants).toBeUndefined();
});

test('шаблон: число переменных блоков с матчами', () => {
  expect(parseBrief('20Bet\nКоманды: A - B\nНужно три переменных блока с матчами').matchBlocks).toBe(3);
  expect(parseBrief('20Bet\nКоманды: A - B\n4 переменных блока').matchBlocks).toBe(4);
});

test('клиент с опечаткой в первой строке: «vibet» — IviBet', () => {
  expect(parseBrief('vibet. Рассылка на выходные\nКоманды: Roma - Juventus').client).toBe('ivibet');
});
