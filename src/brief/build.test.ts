import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createBlock } from '@/model/factory';
import { FISH_TEXT } from '@/model/fish';
import { accentStep, derivedNotes, docFromPlan, originOf, planFromBrief } from './build';
import { cleanBrief, readBriefFile } from './clean';
import { EXAMPLE_RULES, exampleFiles, hasExamples, readExample } from './fixtures/examples';
import { parseBrief, type Brief } from './parse';

// синтетическое ТЗ промо: картинка с текстом, две кнопки, приветствие, шаги, таймер, сноска, пуш
const weekend = parseBrief(cleanBrief(readFileSync(new URL('./fixtures/synthetic/weekend.txt', import.meta.url), 'utf8')));

const base: Brief = { client: null, title: 'Тест', subject: 'Тема', preheader: '', kind: 'sport', league: '', matches: [], sections: [], signature: null, notes: [] };

// Эталон правил сборки по ТЗ клиентов (examples/, только локально): блоки (тип/происхождение), название,
// заметки (по алфавиту). Меняется только намеренно — вместе с правилами. Новые ТЗ, которых нет в эталоне, — «todo».
const rules: Record<string, { plan: string; name: string; notes: string[] }> =
  existsSync(EXAMPLE_RULES) ? JSON.parse(readFileSync(EXAMPLE_RULES, 'utf8')) : {};
const examples = exampleFiles();
for (const f of examples.filter((x) => !rules[x])) test.todo(`${f}: нет в эталоне правил сборки (examples/build-rules.json)`);

test.skipIf(!hasExamples)('правила сборки — как в эталоне (ТЗ клиентов)', async () => {
  for (const f of examples.filter((x) => rules[x])) {
    const brief = parseBrief(await readBriefFile(f, readExample(f)));
    const plan = planFromBrief(brief, brief.client ?? '20bet');
    expect(plan.blocks.map((p) => `${p.block.type}/${p.origin}`).join(' '), f).toBe(rules[f].plan);
    expect(plan.name, f).toBe(rules[f].name);
    expect([...docFromPlan(plan).brief!.notes].sort(), f).toEqual(rules[f].notes);
  }
});

test('план не тянет выводимые заметки — только заметки ТЗ', () =>
  expect(planFromBrief(weekend, 'vave').notes).toEqual(['Пуш (в письмо не идёт): Фрибет 10 EUR ждёт тебя']));

test('игроки из матча попадают в заметки, если модель их туда не положила', () => {
  const p = planFromBrief({ ...base, matches: [{ date: '', team1: 'Spain', team2: 'England', players: 'Игрок A - Игрок B' }] }, 'vave');
  expect(p.notes).toEqual(['Игроки для картинки Spain – England: Игрок A - Игрок B']);
});

test('настоящие коэффициенты и «Рекомендуем» из ТЗ', () => {
  const p = planFromBrief({ ...base, matches: [{ date: '15.11', team1: 'Spain', team2: 'England', players: '', odds: '1.9 / 3.4 / 4.2', pick: 'П1', coef: '1.9' }] }, 'vave');
  const odds = p.blocks.find((x) => x.block.type === 'odds')!;
  expect([odds.block.data.odds, odds.origin]).toEqual(['1.9 / 3.4 / 4.2', 'tz']);
  const rec = p.blocks.find((x) => x.block.type === 'recodds')!;
  expect([rec.block.data.pick, rec.block.data.coef, rec.origin]).toEqual(['П1', '1.9', 'tz']);
  expect(derivedNotes(p.blocks.map((x) => x.block)).join()).not.toMatch(/примерные/);
});

test('ссылка кнопки, окончание таймера, картинка баннера', () => {
  const p = planFromBrief({ ...base, kind: 'promo', heroImage: 'https://img/x.png', sections: [{ k: 'button', text: 'Go', link: 'https://x' }, { k: 'timer', title: 'До конца:', until: '22.11.2026 23:59' }] }, 'planbet');
  expect(p.blocks[0].block.data).toMatchObject({ image: 'https://img/x.png', imageOn: true });
  expect(p.blocks.find((x) => x.block.type === 'cta')!.block.data.link).toBe('https://x');
  expect(p.blocks.find((x) => x.block.type === 'timer')!.block.data.date).toBe('22.11.2026 23:59');
  const notes = derivedNotes(p.blocks.map((x) => x.block)).join('\n');
  expect(notes).not.toMatch(/Картинка hero/);
  expect(notes).not.toMatch(/дату окончания/);
});

test('гербы и лого по id, названия — как в ТЗ', () => {
  const p = planFromBrief({ ...base, league: 'Лига наций УЕФА', leagueId: 'uefa-nations', matches: [{ date: '', team1: 'Реал', team1Id: 'real-madrid', team2: 'Барса', team2Id: 'fc-barcelona', players: '' }] }, '20bet');
  expect(p.blocks[0].block.data).toMatchObject({
    team1: 'Реал', team2: 'Барса', league: 'Лига наций УЕФА',
    team1Logo: expect.stringContaining('real-madrid'), team2Logo: expect.stringContaining('fc-barcelona'), leagueLogo: expect.stringContaining('uefa-nations'),
  });
});

test('текст на картинке шапки — поле hero, в заметках — для дизайнера', () => {
  const p = planFromBrief({ ...base, kind: 'promo', sections: [{ k: 'top', lines: ['Зажигайте', '100 EUR'] }] }, 'planbet');
  expect(p.blocks[0].block.data.picText).toBe('Зажигайте / 100 EUR');
  expect(derivedNotes(p.blocks.map((x) => x.block))).toContain('Текст для картинки hero: «Зажигайте / 100 EUR»');
});

test('выводимые заметки следуют за блоками', () => {
  const p = planFromBrief(weekend, 'vave');
  expect(derivedNotes(p.blocks.map((x) => x.block))).toContain('Таймер: проставьте значения и дату окончания акции');
  const noTimer = p.blocks.filter((x) => x.block.type !== 'timer').map((x) => x.block);
  expect(derivedNotes(noTimer).join()).not.toMatch(/Таймер/);
});

test('происхождение блока узнаётся по данным', () => {
  const sport = planFromBrief({ ...base, matches: [{ date: '15.11.2026', team1: 'Spain', team2: 'England', players: '' }] }, 'vave');
  for (const p of [planFromBrief(weekend, 'vave'), sport]) {
    for (const x of p.blocks) expect(originOf(x.block), x.block.type).toBe(x.origin);
  }
  expect(sport.blocks.map((x) => x.origin)).toContain('design');
  expect(originOf(createBlock('text', 0, { text: FISH_TEXT }))).toBe('fish');
  expect(originOf(createBlock('footer', 1, { manager: 'Alex' }))).toBe('tz');
});

test('письмо из плана: клиент, тема, порядок, заметки ТЗ', () => {
  const doc = docFromPlan(planFromBrief(weekend, 'vave'));
  expect([doc.client, doc.subject, doc.blocks[0].type, doc.blocks.at(-1)!.type]).toEqual(['vave', 'Пятничный фрибет для вас', 'hero', 'footer']);
  expect(doc.brief!.notes).toEqual(expect.arrayContaining(weekend.notes));
});

test('письмо из плана: hero первым, футер последним, остальное — как в плане', () => {
  const p = planFromBrief(weekend, 'vave');
  const [hero, ...rest] = p.blocks;
  const footer = rest.pop()!;
  const shuffled = { ...p, blocks: [footer, rest[1], hero, rest[0]] };
  expect(docFromPlan(shuffled).blocks.map((b) => b.type)).toEqual(['hero', rest[1].block.type, rest[0].block.type, 'footer']);
});

test('выделение: суммы в любой валюте, множители, ники, название слота — как у дизайнера', () => {
  expect(accentStep('Игрок lex*** сделал небольшую ставку 2 BRL, поймал множитель x2105,25 и забрал 4,210.50 BRL в слоте Dragon Fortune Deluxe.'))
    .toBe('Игрок /lex***/ сделал небольшую ставку /2 BRL/, поймал множитель /x2105,25/ и забрал /4,210.50 BRL/ в слоте /Dragon Fortune Deluxe/.');
  expect(accentStep('игрок с ником kim*** поставил 0.50 EUR, поймал множитель x10,420.80 и выиграл 5,210.40 EUR в слоте Lucky Lantern.'))
    .toBe('игрок с ником /kim***/ поставил /0.50 EUR/, поймал множитель /x10,420.80/ и выиграл /5,210.40 EUR/ в слоте /Lucky Lantern/.');
});

test('выделение: уже размеченное, часовой пояс и английский текст — не трогаем', () => {
  expect(accentStep('Получите 50% до 500 EUR / USD')).toBe('Получите 50% до 500 EUR / USD');
  expect(accentStep('Spin Lucky Lantern and win 100 EUR')).toBe('Spin Lucky Lantern and win /100 EUR/');
  expect(accentStep('Пополните счёт от 20 EUR')).toBe('Пополните счёт от /20 EUR/');
  expect(accentStep('Активируйте до воскресенья, 23:59 UTC.')).toBe('Активируйте до воскресенья, 23:59 UTC.');
});

test('оффер под картинкой (Mailer top) — блок «Подзаголовок и оффер», кнопка после него', () => {
  const p = planFromBrief({ ...base, kind: 'casino', sections: [
    { k: 'offer', lines: ['Ставка: 2 EUR', 'Выигрыш: 4,210.50 EUR', 'Удача ждёт вас!'] }, { k: 'button', text: 'Try Now' },
    { k: 'text', title: '', paras: ['Игрок lex*** выиграл 4,210.50 EUR'] },
  ] }, 'koi');
  expect(p.blocks.map((x) => `${x.block.type}/${x.block.v}`)).toEqual(['hero/0', 'text/4', 'cta/0', 'text/0', 'footer/0']);
  expect(p.blocks[1].block.data).toMatchObject({ kicker: 'Ставка: 2 EUR', offer: 'Выигрыш: 4,210.50 EUR', tagline: 'Удача ждёт вас!' });
  expect(p.blocks[0].block.data.picText ?? '').toBe('');
  const one = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'offer', lines: ['Приз: 100 EUR'] }] }, 'koi');
  expect(one.blocks[1].block.data).toMatchObject({ kicker: '', offer: 'Приз: 100 EUR', tagline: '' });
});

test('текст из ТЗ: без приветствия по умолчанию, суммы и названия выделены', () => {
  const p = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'text', title: '', paras: ['Игрок lex*** выиграл 4,210.50 EUR в слоте Lucky Lantern.'] }] }, 'koi');
  const t = p.blocks.find((x) => x.block.type === 'text')!.block;
  expect(t.data).toMatchObject({ titleOn: false, text: 'Игрок /lex***/ выиграл /4,210.50 EUR/ в слоте /Lucky Lantern/.' });
  expect(derivedNotes(p.blocks.map((x) => x.block)).join()).not.toMatch(/Приветствия в ТЗ нет/);
  const empty = planFromBrief({ ...base, kind: 'casino', sections: [] }, 'koi');
  expect(empty.blocks.find((x) => x.block.type === 'text')).toMatchObject({ origin: 'fish' });
});

test('карточка слота из ТЗ: подводка над ней, характеристики в ней; своя кнопка в ТЗ — без кнопки в карточке', () => {
  const slot = { name: 'Dragon Fortune Deluxe', provider: 'Hacksaw Gaming', about: 'Огненные драконы.', features: ['Free Spins', 'Hold and Win'] };
  const p = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'slots', slots: [slot] }, { k: 'button', text: 'Spin Now' }] }, 'koi');
  const after = p.blocks.slice(p.blocks.findIndex((x) => x.block.data.text === 'Огненные драконы.'));
  expect(after.map((x) => `${x.block.type}/${x.block.v}`)).toEqual(['text/0', 'bullets/4', 'cta/0', 'footer/0']);
  expect(after[1].block.data).toMatchObject({ title: slot.name, sub: '', text: 'Провайдер: /Hacksaw Gaming/\nFree Spins\nHold and Win', image: '' });
  expect(after[2].block.data.text).toBe('Spin Now');
  expect(derivedNotes(p.blocks.map((x) => x.block))).toContain('Картинки слотов — за дизайнером');
  // кнопки после слота в ТЗ нет — кнопка в карточке, как в шаблоне «Топ слотов»
  const own = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'slots', slots: [slot] }] }, 'koi');
  expect(own.blocks.find((x) => x.block.type === 'bullets')!.block).toMatchObject({ v: 6, data: expect.objectContaining({ text: 'Free Spins\nHold and Win', cta: 'Play now' }) });
});

test('оффер — не рыба: абзацы по умолчанию у этого варианта не показываются', () => {
  const offer = createBlock('text', 4, { kicker: 'Ставка: 2 EUR', offer: 'Приз: 100 EUR' });
  expect(originOf(offer)).toBe('tz');
  expect(derivedNotes([offer])).toEqual([]);
});

test('новые лиги из Figma узнаются по названию', async () => {
  const { findLeague } = await import('./build');
  expect(findLeague('DFB-Pokal')?.id).toBe('dfb-pokal');
  expect(findLeague('Кубок Германии')?.id).toBe('dfb-pokal');
  expect(findLeague('Copa Sudamericana')?.id).toBe('conmebol-sudamericana');
});

const FURY = { date: '11.12', team1: 'Tyson Fury', team2: 'Anthony Joshua', players: 'Tyson Fury - Anthony Joshua' };
const factsText = { k: 'facts' as const, title: 'Факты боя:', details: false, rows: [{ t: 'text', text: 'Пять побед подряд.' }, { t: 'text', text: 'Последний бой — в апреле.' }] };

test('бокс: без футбольных умолчаний — кэфы W1 / W2 заглушкой, нейтральное «Рекомендуем», имена без гербов, факты нумеруются', () => {
  const p = planFromBrief({ ...base, sport: 'boxing', league: 'WBA Super Heavyweight', matches: [FURY], sections: [factsText] }, 'vave');
  expect(p.sport).toBe('boxing');
  expect(p.blocks.map((x) => `${x.block.type}/${x.block.v}`)).toEqual(['hero/2', 'odds/8', 'cta/1', 'text/0', 'recodds/5', 'cta/1', 'facts/1', 'cta/1', 'footer/0']);
  expect(p.blocks[0].block.data).toMatchObject({ crestsOn: false, team1: 'Tyson Fury', team2: 'Anthony Joshua' });
  const rec = p.blocks.find((x) => x.block.type === 'recodds')!;
  expect([rec.block.data.pick, rec.block.data.coef, rec.origin]).toEqual(['Рекомендуем ставку: XXX', 'XXX', 'design']);
  expect(originOf(rec.block)).toBe('design');
  const facts = p.blocks.find((x) => x.block.type === 'facts')!.block;
  expect(JSON.parse(String(facts.data.rows)).map((r: { t: string }) => r.t)).toEqual(['fact', 'fact']);
  expect(p.name).toBe('Tyson Fury – Anthony Joshua WBA Super Heavyweight');
  expect(p.notes).toEqual([]);
  expect(derivedNotes(p.blocks.map((x) => x.block)).join()).not.toMatch(/Гербов нет/);
});

test('теннис: коэффициенты из ТЗ на два исхода — вариант «Две ставки крупно»', () => {
  const p = planFromBrief({ ...base, sport: 'tennis', matches: [{ date: '', team1: 'Sinner', team2: 'Alcaraz', players: '', odds: '1.85 / 1.95' }] }, 'vave');
  expect(p.blocks.find((x) => x.block.type === 'odds')!.block).toMatchObject({ v: 8, data: expect.objectContaining({ odds: '1.85 / — / 1.95' }) });
});

test('футбол — как раньше: примерные коэффициенты и «Рекомендуем» по макету, гербы', () => {
  const p = planFromBrief({ ...base, matches: [{ date: '15.11', team1: 'Spain', team2: 'England', players: '' }] }, 'vave');
  expect(p.sport).toBe('football');
  expect(p.blocks.map((x) => x.block.type).slice(0, 3)).toEqual(['hero', 'odds', 'cta']);
  expect(p.blocks[0].block.data.crestsOn).not.toBe(false);
  expect(p.name).toBe('Spain – England');
});

test('факт «Заголовок. Текст»: если ИИ повторил заголовок в тексте — в тексте он не дублируется', () => {
  const rows = [{ t: 'fact', lead: 'Серия побед.', text: 'Серия побед. Пять матчей без поражений.' }, { t: 'fact', lead: 'Дома.', text: 'В гостях слабее.' }];
  const p = planFromBrief({ ...base, matches: [M('Team A', 'Team B')], sections: [{ k: 'facts', title: 'Факты:', details: false, rows }] }, 'vave');
  const facts = p.blocks.find((x) => x.block.type === 'facts')!.block;
  expect(JSON.parse(String(facts.data.rows))).toEqual([
    { t: 'fact', lead: 'Серия побед.', text: 'Пять матчей без поражений.' },
    { t: 'fact', lead: 'Дома.', text: 'В гостях слабее.' },
  ]);
});

test('«Детали»: «Строки в рамках», заголовок «Детали матча:», «Разница голов X:Y» — строкой цифр, ничьи — посередине', () => {
  const rows: Record<string, string>[] = [
    { t: 'stat', l: '16', label: 'Место в лиге', r: '3', ls: '', rs: '' },
    { t: 'h2h', title: '5 последних личных встреч:', vals: '3 / 2 / 0', labels: 'победы A / победы B / ничьи' },
    { t: 'text', text: 'Разница голов 10:5' },
  ];
  const p = planFromBrief({ ...base, matches: [M('Team A', 'Team B')], sections: [{ k: 'facts', title: 'Детали:', details: true, rows }] }, 'granawin');
  const facts = p.blocks.find((x) => x.block.type === 'facts')!.block;
  expect(facts.v).toBe(5);
  expect(facts.data.title).toBe('Детали матча:');
  expect(JSON.parse(String(facts.data.rows)).slice(1)).toEqual([
    { t: 'h2h', title: '5 последних личных встреч:', vals: '3 / 0 / 2', labels: 'победы A / ничьи / победы B' },
    { t: 'stat', l: '10', label: 'Разница голов', r: '5', ls: '', rs: '' },
  ]);
});

test('список фактов без заголовка в ТЗ — «Факты:», как у дизайнеров', () => {
  const p = planFromBrief({ ...base, matches: [M('Team A', 'Team B')], sections: [{ k: 'facts', title: '', details: false, rows: [{ t: 'text', text: 'Пять побед подряд.' }] }] }, 'vave');
  expect(p.blocks.find((x) => x.block.type === 'facts')!.block.data.title).toBe('Факты:');
});

test('баскетбол и крикет без кэфов в ТЗ — ряд W1 / W2 с заглушкой; хоккей — три исхода', () => {
  for (const sport of ['basketball', 'cricket'] as const) {
    const p = planFromBrief({ ...base, sport, matches: [M('Team A', 'Team B')] }, '22bet');
    expect(p.blocks[1].block).toMatchObject({ type: 'odds', v: 8, data: expect.objectContaining({ odds: '7.77 / — / 7.77' }) });
  }
  const h = planFromBrief({ ...base, sport: 'hockey', matches: [M('Team A', 'Team B')] }, '22bet');
  expect(h.blocks[1].block).toMatchObject({ type: 'odds', v: 0 });
});

test('22Bet: дайджест и на 2 матча — короткий набор второго матча (без кнопки после кэфов)', () => {
  const two = { ...base, league: 'Serie A', matches: [M('Team A', 'Team B'), M('Team C', 'Team D')] };
  expect(seq(planFromBrief(two, '22bet'))).toBe('hero odds cta text recodds cta inner odds text recodds cta footer');
  expect(seq(planFromBrief(two, 'planbet'))).toBe('hero odds cta text recodds cta inner odds cta text recodds cta footer');
});

// ---------- правила по парам «ТЗ → макет дизайнера» (docs/design-rules.md)

const M = (team1: string, team2: string) => ({ date: '13.12', team1, team2, players: '' });
const seq = (p: ReturnType<typeof planFromBrief>) => p.blocks.map((x) => x.block.type).join(' ');

test('дайджест на 2 матча: у каждого матча полный набор — кэфы, кнопка, текст, «Рекомендуем», кнопка', () => {
  const p = planFromBrief({ ...base, matches: [M('Roma', 'Juventus'), M('Lazio', 'Milan')] }, 'ivibet');
  expect(seq(p)).toBe('hero odds cta text recodds cta inner odds cta text recodds cta footer');
  const second = p.blocks.filter((x) => x.block.type === 'text')[1];
  expect(second.block.data).toMatchObject({ titleOn: false, text: FISH_TEXT });
});

test('дайджест на 3+ матча: у второго и дальше набор короче — одна кнопка', () => {
  const p = planFromBrief({ ...base, matches: [M('Bayern', 'Werder'), M('Lazio', 'Milan'), M('Roma', 'Inter')] }, '22bet');
  expect(seq(p)).toBe('hero odds cta text recodds cta inner odds text recodds cta inner odds text recodds cta footer');
});

test('шаблон: «три переменных блока» — недостающие блоки матчей копией последнего, с заметкой', () => {
  const p = planFromBrief({ ...base, matchBlocks: 3, matches: [M('Lazio', 'Roma'), M('Napoli', 'Milan')] }, '20bet');
  const inner = p.blocks.filter((x) => x.block.type === 'inner');
  expect(inner.map((x) => x.block.data.team1)).toEqual(['Napoli', 'Napoli', 'Napoli']);
  expect(seq(p).endsWith('inner odds text recodds cta footer')).toBe(true);
  expect(p.notes.join('\n')).toMatch(/Блоки матчей 2–3 — рыба/);
});

test('варианты шапки: в письме один матч, остальные варианты и зеркальные копии — заметкой дизайнеру', () => {
  const p = planFromBrief({ ...base, headerVariants: { mirror: true }, matches: [{ ...M('Team A', 'Team B'), players: 'A – B' }, { ...M('Team A', 'Team C'), players: 'A – C' }] }, '22bet');
  expect(seq(p)).toBe('hero odds cta text recodds cta footer');
  expect(p.blocks[0].block.data).toMatchObject({ team1: 'Team A', team2: 'Team B' });
  const notes = p.notes.join('\n');
  expect(notes).toContain('Варианты шапки (2): Team A – Team B; Team A – Team C');
  expect(notes).toMatch(/зеркальн/);
  expect(notes).toContain('Игроки для картинки Team A – Team C: A – C');
});

test('VIP без кнопки в ТЗ: кнопка «GET A GIFT» перед VIP-футером, как у дизайнеров', () => {
  const p = planFromBrief({ ...base, kind: 'vip', sections: [{ k: 'text', title: 'Hey, {{name}}!', paras: ['Merry Christmas!'] }], signature: { manager: 'Alex', email: 'alex@20bet.com', hours: '' } }, '20bet');
  expect(p.blocks.map((x) => `${x.block.type}/${x.block.v}`)).toEqual(['hero/0', 'text/0', 'cta/0', 'footer/1']);
  expect(p.blocks[2]).toMatchObject({ origin: 'design', block: { data: expect.objectContaining({ text: 'GET A GIFT' }) } });
  expect(originOf(p.blocks[2].block)).toBe('design');
  // своя кнопка в ТЗ — вторую не добавляем
  const own = planFromBrief({ ...base, kind: 'vip', sections: [{ k: 'text', title: '', paras: ['Hi'] }, { k: 'button', text: 'Claim' }], signature: null }, '20bet');
  expect(own.blocks.filter((x) => x.block.type === 'cta')).toHaveLength(1);
});

test('бокс с текстом: эмодзи убраны, строка-заголовок — заголовок текста, оффер на депозит — отдельным блоком с кнопкой', () => {
  const p = planFromBrief({ ...base, sport: 'boxing', matches: [FURY], sections: [
    { k: 'top', lines: ['🥊 Бой года: начинаем!'] },
    { k: 'text', title: '', paras: ['📆 Соперники выйдут в ринг в субботу!', 'Ставь с Granawin и получай $ххх на первый депозит!'] },
  ] }, 'granawin');
  expect(p.blocks.map((x) => `${x.block.type}/${x.block.v}`)).toEqual(['hero/2', 'odds/8', 'cta/1', 'text/0', 'text/4', 'cta/1', 'footer/0']);
  expect(p.blocks[1]).toMatchObject({ origin: 'design', block: { data: expect.objectContaining({ odds: '7.77 / — / 7.77' }) } });
  expect(originOf(p.blocks[1].block)).toBe('design');
  expect(p.blocks[3].block.data).toMatchObject({ title: 'Бой года: начинаем!', titleOn: true, text: 'Соперники выйдут в ринг в субботу!' });
  expect(p.blocks[4].block.data).toMatchObject({ kicker: 'Ставь с Granawin и получай', offer: '$ххх', tagline: 'на первый депозит!' });
  expect(p.blocks[0].block.data.picText ?? '').toBe('');
});

test('топ слотов: заголовок раздела перед карточками', () => {
  const slots = ['A', 'B', 'C'].map((name) => ({ name, provider: 'BGaming' }));
  const p = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'slots', slots }] }, '20bet');
  const i = p.blocks.findIndex((x) => x.block.type === 'bullets');
  expect(p.blocks[i - 1].block).toMatchObject({ type: 'text', v: 1, data: expect.objectContaining({ title: 'Дайджест популярных слотов' }) });
  expect(p.blocks[i - 1].origin).toBe('design');
  // один слот (топ-выигрыш) — без заголовка
  const one = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'slots', slots: slots.slice(0, 1) }] }, '20bet');
  expect(one.blocks.some((x) => x.block.type === 'text' && x.block.v === 1)).toBe(false);
});

test('карточка слота: «Провайдер» — первой строкой списка, имя провайдера выделено', () => {
  const slot = { name: 'Dragon Hot', provider: 'Pragmatic Play', features: ['5 линий', 'Hold and Spin'] };
  const p = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'slots', slots: [slot] }, { k: 'button', text: 'Play Now' }] }, '20bet');
  expect(p.blocks.find((x) => x.block.type === 'bullets')!.block.data).toMatchObject({ sub: '', text: 'Провайдер: /Pragmatic Play/\n5 линий\nHold and Spin' });
  // провайдер уже есть среди характеристик — не дублируем
  const dup = planFromBrief({ ...base, kind: 'casino', sections: [{ k: 'slots', slots: [{ ...slot, features: ['Провайдер: Pragmatic Play', '5 линий'] }] }, { k: 'button', text: 'Go' }] }, '20bet');
  expect(dup.blocks.find((x) => x.block.type === 'bullets')!.block.data.text).toBe('Провайдер: /Pragmatic Play/\n5 линий');
});

test('VIP: «Sincerely yours,» и «18+ и safe&secure» — уже в VIP-футере, текстом не дублируем', () => {
  const p = planFromBrief({ ...base, kind: 'vip', sections: [
    { k: 'text', title: 'Hey, {{name}},', paras: ['Merry Christmas!', 'Sincerely yours,'] },
    { k: 'text', title: '', paras: ['18+ и safe&secure'] },
  ], signature: { manager: 'Alex VIP manager', email: 'alex@granawin.com', hours: '' } }, 'granawin');
  expect(p.blocks.map((x) => x.block.type)).toEqual(['hero', 'text', 'cta', 'footer']);
  expect(p.blocks[1].block.data.text).toBe('Merry Christmas!');
  // «VIP manager» футер дописывает сам
  expect(p.blocks.at(-1)!.block.data.manager).toBe('Alex');
});

test('VIP: почта менеджера с доменом другого клиента — домен клиента письма, с заметкой', () => {
  const p = planFromBrief({ ...base, kind: 'vip', sections: [{ k: 'text', title: '', paras: ['Hi'] }], signature: { manager: 'Alex', email: 'alex@22bet.com', hours: '' } }, 'granawin');
  expect(p.blocks.at(-1)!.block.data.managerEmail).toBe('alex@granawin.com');
  expect(p.notes.join('\n')).toContain('alex@22bet.com');
});

test('выделение: ник с точкой — целиком', () => {
  expect(accentStep('игрок q.w***. Поставил 100 CZK')).toBe('игрок /q.w***/. Поставил /100 CZK/');
});

test('«Детали»: форма без названия, но с подписью — подпись становится названием (у дизайнеров одна надпись в 2 строки)', () => {
  const rows = [{ t: 'form', l: '0 / 2 / 3', label: '', sub: 'Динамика 5 последних матчей', r: '3 / 1 / 1' }];
  const p = planFromBrief({ ...base, matches: [M('Team A', 'Team B')], sections: [{ k: 'facts', title: 'Детали:', details: true, rows }] }, 'granawin');
  const facts = p.blocks.find((x) => x.block.type === 'facts')!.block;
  expect(JSON.parse(String(facts.data.rows))).toEqual([{ t: 'form', l: '0 / 2 / 3', label: 'Динамика 5 последних матчей', sub: '', r: '3 / 1 / 1' }]);
});

test('футбол без кэфов и ставки в ТЗ — заглушки по шаблону дизайнеров клиента', () => {
  const stub = (client: string) => {
    const p = planFromBrief({ ...base, matches: [M('Team A', 'Team B')] }, client);
    const o = p.blocks.find((x) => x.block.type === 'odds')!, r = p.blocks.find((x) => x.block.type === 'recodds')!;
    expect([o.origin, originOf(o.block), r.origin, originOf(r.block)]).toEqual(['design', 'design', 'design', 'design']);
    return [o.block.v, o.block.data.odds, r.block.v, r.block.data.pick, r.block.data.coef, r.block.data.suffix ?? ''];
  };
  expect(stub('granawin')).toEqual([2, '2.22 / 1.11 / 2.22', 5, 'Победа Team A', 'XXX', '']);
  expect(stub('vave')).toEqual([4, '2.8 / 4.0 / 1.3', 5, 'Фора Team A (0)', 'XXX', 'в линии {{brand}}.']);
  expect(stub('betlabel')).toEqual([6, '2.8 / 4.0 / 1.3', 5, 'Фора Team A (0)', 'XXX', '']);
  expect(stub('planbet')).toEqual([4, '2.8 / 4.0 / 1.3', 5, 'Фора Team A (0)', 'XXX', '']);
  expect(stub('22bet')).toEqual([2, '2.22 / 1.11 / 2.22', 2, 'Рекомендуем ставку: ТБ4.3+ Обе забьют', '4.8', '']);
  expect(stub('20bet')).toEqual([6, '2.22 / 1.11 / 2.22', 6, 'Фора Team A (0)', 'XXX', '']);
  expect(stub('ivibet')).toEqual([11, '2.22 / 1.11 / 2.22', 4, 'Рекомендуем ставку: ТБ4.3+ Обе забьют', '7.77', '']);
});

test('заглушка «Рекомендуем» в дайджесте — с командой своего матча', () => {
  const p = planFromBrief({ ...base, matches: [M('Team A', 'Team B'), M('Team C', 'Team D')] }, 'granawin');
  expect(p.blocks.filter((x) => x.block.type === 'recodds').map((x) => x.block.data.pick)).toEqual(['Победа Team A', 'Победа Team C']);
});
