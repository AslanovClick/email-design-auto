// Сборка письма из разобранного ТЗ — в два шага: план (блоки по порядку, с пометкой происхождения)
// и письмо из плана. Порядок и набор блоков — как в макетах Figma: то, чего нет в ТЗ, но есть в дизайне
// по умолчанию (коэффициенты, кнопки, приветствие), ставим с рыбным текстом или примерными значениями.
// Визуал за дизайнером: картинка hero, гербы, которых нет в библиотеке, картинки слотов — оставляем пустыми;
// заметки об этом выводятся из самих блоков (derivedNotes), поэтому не устаревают после правок плана.
// В конце — «Случайный стиль», чтобы макет сразу выглядел живее.

import { randomizeStyle } from '@/editor/randomize';
import { fieldsFor } from '@/model/catalog';
import { createBlock, createEmail } from '@/model/factory';
import { FISH_GREETING, FISH_SHORT, FISH_TEXT } from '@/model/fish';
import { itemsValue } from '@/model/items';
import { CLIENT_PRESETS, LEAGUE_PRESETS, TEAM_PRESETS, type ImagePreset } from '@/model/presets';
import type { Block, BlockData, BlockType, EmailDoc } from '@/model/types';
import { SOLO_SPORTS, norm, splitDate, type Brief, type BriefKind, type Match, type Section, type SportKind } from './parse';

/** «Рекомендуем» без ставки в ТЗ — у не футбольных матчей заглушка, её заполняют перед отправкой. */
export const REC_STUB = 'Рекомендуем ставку: XXX';
/** Кэфы на два исхода (бой, теннис), когда в ТЗ их нет: дизайнеры ставят ряд W1 / W2 с заглушкой. */
export const ODDS2_STUB = '7.77 / — / 7.77';

/** Заглушки футбола (кэфов и ставки в ТЗ нет) — как в шаблонах дизайнеров клиента (docs/design-rules.md, пары 1–47). */
interface SportStub { oddsV: number; odds: string; recV: number; pick: (team: string) => string; coef: string; suffix: string }
const TB_PICK = 'Рекомендуем ставку: ТБ4.3+ Обе забьют';
const win = (t: string) => `Победа ${t}`;
const handicap = (t: string) => `Фора ${t} (0)`;
const SPORT_STUBS: Record<string, SportStub> = {
  granawin: { oddsV: 2, odds: '2.22 / 1.11 / 2.22', recV: 5, pick: win, coef: 'XXX', suffix: '' },
  vave: { oddsV: 4, odds: '2.8 / 4.0 / 1.3', recV: 5, pick: handicap, coef: 'XXX', suffix: 'в линии {{brand}}.' },
  betlabel: { oddsV: 6, odds: '2.8 / 4.0 / 1.3', recV: 5, pick: handicap, coef: 'XXX', suffix: '' },
  planbet: { oddsV: 4, odds: '2.8 / 4.0 / 1.3', recV: 5, pick: handicap, coef: 'XXX', suffix: '' },
  '22bet': { oddsV: 2, odds: '2.22 / 1.11 / 2.22', recV: 2, pick: () => TB_PICK, coef: '4.8', suffix: '' },
  '20bet': { oddsV: 6, odds: '2.22 / 1.11 / 2.22', recV: 6, pick: handicap, coef: 'XXX', suffix: '' },
  ivibet: { oddsV: 11, odds: '2.22 / 1.11 / 2.22', recV: 4, pick: () => TB_PICK, coef: '7.77', suffix: '' },
};
const DEFAULT_STUB: SportStub = { oddsV: 0, odds: '2.22 / 1.11 / 2.22', recV: 1, pick: () => TB_PICK, coef: '7.77', suffix: '' };
const STUB_ODDS = new Set([ODDS2_STUB, ...Object.values(SPORT_STUBS).map((x) => x.odds)]);
const STUB_PICK = /^(Рекомендуем ставку: ТБ4\.3\+ Обе забьют|Победа .+|Фора .+ \(0\))$/;
const STUB_COEF = new Set(['XXX', '4.8', '7.77']);
/** Кнопка VIP-письма, когда в ТЗ её нет (у всех дизайнеров — «GET A GIFT»). */
export const GIFT_CTA = 'GET A GIFT';
/** Заголовок раздела перед карточками в дайджесте слотов. */
export const SLOTS_TITLE = 'Дайджест популярных слотов';

/** Эмодзи из ТЗ дизайнеры убирают (©, ®, ™ — оставляем). */
export const noEmoji = (s: string) =>
  s.replace(/(?![©®™])\p{Extended_Pictographic}|[\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\s{2,}/g, ' ').trim();

const OFFER_WORD = /депозит|deposit|бонус|bonus|фрибет|free\s?bet|кэшбэк|cashback/iu;
const STUB_AMOUNT = /[$€£]\s?[хx]{2,}|[хx]{2,}\s?(?:[$€£]|EUR|USD)/iu;
/** Фраза «…получи $ххх на первый депозит» → строка над суммой, сумма, строка под ней (блок «Подзаголовок и оффер»). */
export function splitOffer(p: string): { kicker: string; offer: string; tagline: string } | null {
  if (p.length > 140 || !OFFER_WORD.test(p)) return null;
  AMOUNT.lastIndex = 0;
  const m = STUB_AMOUNT.exec(p) ?? AMOUNT.exec(p);
  if (!m) return null;
  return { kicker: p.slice(0, m.index).trim(), offer: m[0].trim(), tagline: p.slice(m.index + m[0].length).trim() };
}

/** Откуда текст блока — для превью перед созданием. */
export type Origin = 'tz' | 'fish' | 'design';
export interface Planned { block: Block; origin: Origin }

/** План письма: шапка, блоки по порядку и заметки из самого ТЗ (выводимые из блоков — derivedNotes). */
export interface PlanDoc {
  client: string;
  kind: BriefKind;
  /** Вид спорта, если в письме матч или бой. */
  sport?: SportKind;
  name: string;
  subject: string;
  preheader: string;
  blocks: Planned[];
  notes: string[];
}

// ---------- библиотека гербов и лиг

const TEAM_ALIASES: Record<string, string> = {
  mancity: 'manchester-city', manutd: 'man-utd', manunited: 'man-utd', bayern: 'bayern-munich', barca: 'fc-barcelona',
  barcelona: 'fc-barcelona', intermilan: 'inter', milan: 'ac-milan', leipzig: 'rb-leipzig', juve: 'juventus',
  реалмадрид: 'real-madrid', реал: 'real-madrid', барселона: 'fc-barcelona', ливерпуль: 'liverpool', челси: 'chelsea',
  арсенал: 'arsenal', манчестерсити: 'manchester-city', манчестерюнайтед: 'man-utd', астонвилла: 'aston-villa',
  бавария: 'bayern-munich', лейпциг: 'rb-leipzig', ювентус: 'juventus', интер: 'inter', милан: 'ac-milan', наполи: 'napoli',
  бетис: 'real-betis', лидс: 'leeds-united',
};
const bare = (s: string) => norm(s).replace(/^(fc|cf|afc|sc)(?=\p{L}{3})|(fc|cf)$/u, '');

export function findTeam(name: string): ImagePreset | null {
  const n = bare(name);
  if (!n) return null;
  const alias = TEAM_ALIASES[n];
  if (alias) return TEAM_PRESETS.find((t) => t.id === alias) ?? null;
  return TEAM_PRESETS.find((t) => bare(t.name) === n) ?? null;
}

const LEAGUE_ALIASES: [string, string][] = [
  ['primeradivision', 'laliga'], ['laliga', 'laliga'], ['лалига', 'laliga'], ['чемпионатиспании', 'laliga'],
  ['premierleague', 'epl'], ['апл', 'epl'], ['английскаяпремьерлига', 'epl'], ['epl', 'epl'],
  ['championsleague', 'uefa-champions'], ['лигачемпионов', 'uefa-champions'], ['ucl', 'uefa-champions'],
  ['europaleague', 'uefa-europa'], ['лигаевропы', 'uefa-europa'], ['conferenceleague', 'uefa-conference'], ['лигаконференций', 'uefa-conference'],
  ['nationsleague', 'uefa-nations'], ['лиганаций', 'uefa-nations'], ['europeanqualifiers', 'uefa-qualifying'],
  ['carabaocup', 'carabao-cup'], ['eflcup', 'carabao-cup'], ['кубоканглийскойлиги', 'carabao-cup'], ['facup', 'fa-cup'],
  ['bundesliga', 'bundesliga'], ['бундеслига', 'bundesliga'], ['seriea', 'serie-a'], ['серияа', 'serie-a'],
  ['ligue1', 'ligue-1'], ['лига1', 'ligue-1'], ['primeiraliga', 'primeira-liga'], ['copadelrey', 'copa-del-rey'],
  ['dfbpokal', 'dfb-pokal'], ['кубокгермании', 'dfb-pokal'], ['sudamericana', 'conmebol-sudamericana'], ['южноамериканскийкубок', 'conmebol-sudamericana'],
  ['coppaitalia', 'coppa-italia'], ['coupedefrance', 'coupe-de-france'], ['libertadores', 'conmebol-libertadores'],
  ['clubworldcup', 'fifa-world-2025'], ['worldcup', 'fifa-2026'], ['чемпионатмира', 'fifa-2026'],
];
export function findLeague(name: string): ImagePreset | null {
  const n = norm(name);
  if (!n) return null;
  const hit = LEAGUE_ALIASES.find(([k]) => n.includes(k));
  const id = hit?.[1];
  return (id && LEAGUE_PRESETS.find((l) => l.id === id)) || LEAGUE_PRESETS.find((l) => norm(l.name) === n) || null;
}

/** Герб: по id из библиотеки (его узнала модель), иначе по названию. */
const teamOf = (name: string, id?: string) => (id && TEAM_PRESETS.find((t) => t.id === id)) || findTeam(name);

const CURRENCY = 'EUR|USD|USDT|CAD|AUD|BRL|GBP|PLN|INR|KZT|UAH|RUB|TRY|MXN|ARS|CLP|PEN|COP|NZD|CHF|JPY|NOK|SEK|DKK|CZK|HUF|BTC|ETH';
const AMOUNT = new RegExp(`(?<![\\p{L}\\p{N}/.,])(\\d+(?:[.,]\\d+)*\\s?(?:${CURRENCY}|€|\\$|£|₽|₴|₸|%))(?![\\p{L}\\p{N}])`, 'giu');
const MULTIPLIER = /(?<![\p{L}\p{N}/])([xх×]\d+(?:[.,]\d+)*)(?![\p{L}\p{N}])/giu;
const NICK = /(?<![\p{L}\p{N}/*.])(\p{L}[\p{L}\p{N}_.]*\*{2,})(?![\p{L}\p{N}*])/gu;
/** Латиница, которую не выделяем: коды валют и часовые пояса («23:59 UTC»). */
const CODE = new RegExp(`^(?:${CURRENCY}|UTC|GMT|CET|CEST|EET|EEST|MSK)$`);

/** Выделяем то, что обычно выделено в макетах: суммы («15 EUR», «3 BRL», «50%»), множители («x5052,20»),
 *  ники игроков («abc***») и латинские названия в русском тексте (слот, промокод).
 *  Выделение — слешами, его видно и можно поправить в редакторе. */
export function accentStep(s: string): string {
  if (s.includes('/')) return s; // уже размечено в ТЗ
  let out = s.replace(AMOUNT, '/$1/').replace(MULTIPLIER, '/$1/').replace(NICK, '/$1/');
  if (/\p{Script=Cyrillic}/u.test(s)) {
    out = out.replace(/(?<![\p{L}\p{N}/])([A-Z][\w'’]*(?:\s+(?:[A-Z][\w'’]*|in|of|the|and|x\d+))*!?)(?![\p{L}\p{N}/])/gu,
      (m) => (CODE.test(m) ? m : `/${m}/`));
  }
  return out;
}

// ---------- план

const SIGN_OFF = /^(sincerely(\s+yours)?|yours\s+truly|best\s+regards|kind\s+regards|regards|с\s+уважением)[,.!]?$/iu;
const SAFE_BADGE = /^18\+.*(safe|secure)|^(100%\s*)?safe\s*(&|and|и)\s*secure\.?$/iu;
const VIP_SUFFIX = /[\s,]*(vip[\s-]?manager|vip[\s-]?менеджер|менеджер)\s*$/iu;

/** Подпись для VIP-футера: «VIP manager» футер дописывает сам; почта с доменом другого клиента (копия из чужого ТЗ) —
 *  на домен клиента письма, как исправляют дизайнеры. */
function vipSignature(s: { manager: string; email: string; hours: string }, clientId: string, notes: string[]) {
  const manager = s.manager.replace(VIP_SUFFIX, '').trim();
  let email = s.email;
  const at = email.lastIndexOf('@');
  const own = CLIENT_PRESETS.find((c) => c.id === clientId);
  const other = at > 0 && CLIENT_PRESETS.find((c) => c.id !== clientId && c.domain === email.slice(at + 1).toLowerCase());
  if (other && own) {
    email = `${email.slice(0, at)}@${own.domain}`;
    notes.push(`Почта менеджера в ТЗ — ${s.email} (домен ${other.name}): заменена на ${email}, уточните у клиента`);
  }
  return { manager, managerEmail: email, hours: s.hours };
}

/** Секции ТЗ перед сборкой: без эмодзи; в спорте одна строка «картинки» перед текстом без заголовка —
 *  это заголовок текста (у дизайнеров на картинке шапки — команды и дата, а не фраза). */
export const FACTS_TITLE = 'Факты:';
export const DETAILS_TITLE = 'Детали матча:';

/** «Детали» как у дизайнеров: заголовок «Детали матча:», «Разница голов X:Y» — строкой цифр, ничьи в «трёх значениях» — посередине. */
function prepDetails(s: Extract<Section, { k: 'facts' }>): Section {
  const title = !s.title || /^детали\s*:?$/i.test(s.title.trim()) ? DETAILS_TITLE : s.title;
  const rows = s.rows.map((r) => {
    if (r.t === 'text') {
      const m = /^(\p{L}[\p{L}\s]*?)\s+(\d+)\s*:\s*(\d+)$/u.exec(r.text.trim());
      return m ? { t: 'stat', l: m[2], label: m[1], r: m[3], ls: '', rs: '' } : r;
    }
    if (r.t === 'form' && !r.label && r.sub) return { ...r, label: r.sub, sub: '' };
    if (r.t === 'h2h') {
      const vals = r.vals.split('/').map((x) => x.trim()), labels = r.labels.split('/').map((x) => x.trim());
      const draw = labels.findIndex((t) => /нич|draw/i.test(t));
      if (vals.length !== 3 || labels.length !== 3 || draw < 0 || draw === 1) return r;
      const mid = <T,>(a: T[]) => { const b = [...a]; b.splice(1, 0, b.splice(draw, 1)[0]); return b.join(' / '); };
      return { ...r, vals: mid(vals), labels: mid(labels) };
    }
    return r;
  });
  return { ...s, title, rows };
}

function prepSections(brief: Brief): Section[] {
  const out: Section[] = brief.sections.map((s) => {
    switch (s.k) {
      case 'text': return { ...s, title: noEmoji(s.title), paras: s.paras.map(noEmoji).filter(Boolean) };
      case 'top': case 'offer': return { ...s, lines: s.lines.map(noEmoji).filter(Boolean) };
      // ИИ иногда повторяет выделенное начало пункта в тексте — в письме оно вышло бы дважды
      case 'facts': return s.details ? prepDetails(s) : { ...s, title: s.title || FACTS_TITLE, rows: s.rows.map((r) => (r.t === 'fact' && r.lead && r.text.startsWith(r.lead) ? { ...r, text: r.text.slice(r.lead.length).trim() } : r)) };
      default: return s;
    }
  });
  // подпись «Sincerely yours,» и значок «18+ / safe & secure» рисует VIP-футер — абзацами не дублируем
  if (brief.signature) {
    const inFooter = (p: string) => SIGN_OFF.test(p) || SAFE_BADGE.test(p);
    for (let i = out.length - 1; i >= 0; i--) {
      const s = out[i];
      if (s.k !== 'text') continue;
      const paras = s.paras.filter((p) => !inFooter(p));
      if (paras.length || s.title) out[i] = { ...s, paras };
      else out.splice(i, 1);
    }
  }
  if (!brief.matches.length) return out;
  for (let i = 0; i < out.length - 1; i++) {
    const s = out[i], next = out[i + 1];
    if (s.k === 'top' && s.lines.length === 1 && next.k === 'text' && !next.title) {
      out.splice(i, 2, { ...next, title: s.lines[0] });
    }
  }
  return out;
}

/** Строки карточки слота: «Провайдер: X» — первой, имя провайдера выделено (у всех дизайнеров «топ-выигрыша»). */
function slotLines(sl: { provider: string; features?: string[] }): { sub: string; text: string } {
  if (!sl.features?.length) return { sub: sl.provider, text: FISH_SHORT };
  const PROVIDER = /^(провайдер|provider)\s*:\s*(.+)$/iu;
  const own = sl.features.map((f) => PROVIDER.exec(f)).find(Boolean);
  const name = own?.[2].trim() || sl.provider;
  const rest = sl.features.filter((f) => !PROVIDER.test(f));
  return { sub: '', text: [name ? `${own?.[1] ?? 'Провайдер'}: /${name}/` : '', ...rest].filter(Boolean).join('\n') };
}

export function planFromBrief(brief: Brief, clientId: string): PlanDoc {
  const blocks: Planned[] = [];
  const notes = [...brief.notes];
  const add = (type: BlockType, v: number, data: BlockData = {}, origin: Origin = 'tz') => {
    const block = createBlock(type, v, data);
    blocks.push({ block, origin });
    return block;
  };
  const teamData = (m: Match) => {
    const t1 = teamOf(m.team1, m.team1Id), t2 = teamOf(m.team2, m.team2Id);
    return { team1: m.team1, team2: m.team2, team1Logo: t1?.file ?? '', team2Logo: t2?.file ?? '' };
  };
  // вид спорта: футбол — по макету «Матч дня» (примерные кэфы и «Рекомендуем»), остальное — только то, что в ТЗ;
  // бокс, ММА, теннис — один на один, гербов нет
  const sport: SportKind | undefined = brief.sport ?? (brief.matches.length ? 'football' : undefined);
  const football = sport === 'football';
  const crestsOn = !(sport && SOLO_SPORTS.has(sport));
  const stub = SPORT_STUBS[clientId] ?? DEFAULT_STUB;
  // настоящие коэффициенты из ТЗ (два исхода — «Две ставки крупно»), иначе у футбола — примерные по макету
  const odds = (m: Match) => {
    const vals = (m.odds ?? '').split('/').map((x) => x.trim()).filter(Boolean);
    if (vals.length === 2) return add('odds', 8, { odds: `${vals[0]} / — / ${vals[1]}` });
    if (vals.length) return add('odds', 0, { odds: m.odds ?? '' });
    if (football) return add('odds', stub.oddsV, { odds: stub.odds }, 'design');
    // хоккей — три исхода, как футбол; остальные (бой, теннис, баскетбол, крикет…) — ряд W1 / W2 с заглушкой:
    // дизайнеры ставят коэффициенты, даже когда в ТЗ их нет
    if (sport === 'hockey') return add('odds', 0, {}, 'design');
    return add('odds', 8, { odds: ODDS2_STUB }, 'design');
  };
  // «Рекомендуем» из ТЗ; без него у футбола — по макету, у остальных — нейтральная заглушка, как у дизайнеров
  const recodds = (m: Match) => (m.pick || m.coef
    ? add('recodds', 1, { ...(m.pick && { pick: m.pick }), ...(m.coef && { coef: m.coef }) })
    : football ? add('recodds', stub.recV, { pick: stub.pick(m.team1), coef: stub.coef, suffix: stub.suffix }, 'design') : add('recodds', 5, { pick: REC_STUB, coef: 'XXX' }, 'design'));

  // варианты шапки (финалисты не известны): в письме — первый вариант, остальные — заметкой дизайнеру
  const variants = brief.headerVariants && brief.matches.length > 1;
  const matches = variants ? brief.matches.slice(0, 1) : brief.matches;
  if (variants) {
    const list = brief.matches.map((m) => `${m.team1} – ${m.team2}`).join('; ');
    notes.push(`Варианты шапки (${brief.matches.length}): ${list} — в письме первый, остальные картинки шапки — отдельным экспортом`);
    if (brief.headerVariants!.mirror) notes.push('К каждому варианту шапки — зеркальная копия: игроки, гербы и названия команд поменяны местами');
  }

  // игроки для картинки — заметка дизайнеру (разбор правилами кладёт её сам, модель — не всегда)
  for (const m of brief.matches) {
    // у одиночных видов «игроки» — сами участники: заметка ничего не добавит
    const self = norm(m.players) === norm(m.team1 + m.team2);
    if (m.players && !self && !notes.some((n) => n.includes(m.players))) {
      notes.push(`Игроки для картинки ${m.team1}${m.team2 ? ` – ${m.team2}` : ''}: ${m.players}`);
    }
  }

  // hero: картинку рисует дизайнер — оставляем пустой слот, если в ТЗ нет готовой
  const image = brief.heroImage ?? '';
  const match = brief.matches[0];
  let hero: Block;
  if (match) {
    const league = (brief.leagueId && LEAGUE_PRESETS.find((l) => l.id === brief.leagueId)) || findLeague(brief.league);
    const { dm, year } = splitDate(match.date);
    const hv = brief.league ? (match.date ? 0 : 3) : match.date ? 1 : 2;
    hero = add('hero', football ? 0 : 2, {
      hv, dateStyle: 0, imageOn: true, image, teamsOn: true, crestsOn, date: dm, year: year || '2026',
      league: brief.league, leagueLogo: league?.file ?? '', leagueLogoLight: league?.fileOnLight ?? '',
      ...teamData(match),
    });
  } else {
    hero = add('hero', 0, { hv: 4, imageOn: true, image, teamsOn: false });
  }

  const sections = prepSections(brief);
  // приветствие — только из ТЗ (у дизайнеров его нет, если нет в ТЗ); текста в ТЗ нет совсем — рыбный блок целиком
  const hasText = sections.some((s) => s.k === 'text');
  // своя кнопка в ТЗ сразу после слотов — в карточках слотов кнопок нет
  const buttonAfter = new Set(sections.filter((s, i) => s.k === 'slots' && sections[i + 1]?.k === 'button'));
  const intro = () => add('text', 0, { title: FISH_GREETING, titleOn: true, text: FISH_TEXT }, 'fish');
  const footer = () => {
    const s = brief.signature;
    if (s) add('footer', 1, vipSignature(s, clientId, notes));
    else add('footer', 0, {}, 'design');
  };
  const betNow = () => add('cta', 1, { text: 'Bet Now' }, 'design');
  // в спорте фраза-оффер в конце текста («…получи $ххх на первый депозит») — отдельным блоком с кнопкой
  let offerOut = false;
  const slotCount = sections.reduce((n, s) => n + (s.k === 'slots' ? s.slots.length : 0), 0);
  let slotsTitled = false;

  const put = (s: Section) => {
    switch (s.k) {
      case 'top':
        // текст шапки рисуется на самой картинке hero — блоком его не ставим, он поле hero
        hero.data.picText = [hero.data.picText, ...s.lines].filter(Boolean).join(' / ');
        break;
      case 'offer': {
        // Mailer top: подзаголовок, крупный оффер и строка под ним; одна строка — это сам оффер.
        // Строки после третьей — в ту же строку под оффером (поле в тексте плана однострочное)
        const [a = '', b, ...rest] = s.lines;
        add('text', 4, b === undefined ? { kicker: '', offer: a, tagline: '' } : { kicker: a, offer: b, tagline: rest.join(' ') });
        break;
      }
      case 'text': {
        const offer = match && s.paras.length > 1 ? splitOffer(s.paras[s.paras.length - 1]) : null;
        const paras = offer ? s.paras.slice(0, -1) : s.paras;
        add('text', 0, { title: s.title, titleOn: !!s.title, text: paras.map(accentStep).join('\n\n') });
        if (offer) { add('text', 4, offer); betNow(); offerOut = true; }
        break;
      }
      case 'button':
        add('cta', 0, { text: s.text, caps: false, ...(s.link && { link: s.link }) });
        break;
      case 'steps':
        add('text', 1, { title: s.title, titleOn: true, text: '' });
        // картинки шагов (иконки) подставит дизайнер; суммы и названия латиницей сразу выделяем.
        // Длинные шаги — в вариант на всю ширину: в колонке 400 они растягиваются на 4–5 строк
        if (s.steps.length) {
          const long = s.steps.some((t) => t.length > 50);
          add('bullets', long ? 11 : 3, { steps: itemsValue(s.steps.map((text) => ({ image: '', text: accentStep(text) }))) });
        }
        break;
      case 'timer':
        add('timer', 0, { ...(s.title && { title: s.title }), ...(s.until && { date: s.until }) });
        break;
      case 'note':
        add('text', 3, { note: s.note, text: s.text });
        break;
      case 'cards':
        add('bullets', 10, { cards: itemsValue(s.cards.slice(0, 4)) });
        break;
      case 'slots':
        // дайджест слотов: заголовок раздела перед карточками
        if (slotCount >= 3 && !slotsTitled) { add('text', 1, { title: SLOTS_TITLE, titleOn: true, text: '' }, 'design'); slotsTitled = true; }
        for (const sl of s.slots) {
          // подводка — абзацем над карточкой, характеристики — строками в карточке; картинки слотов — за дизайнером
          if (sl.about) add('text', 0, { title: '', titleOn: false, text: sl.about });
          if (buttonAfter.has(s)) add('bullets', 4, { image: '', title: sl.name, ...slotLines(sl) });
          else add('bullets', 6, { image: '', title: sl.name, sub: sl.provider, text: sl.features?.length ? sl.features.join('\n') : FISH_SHORT, cta: 'Play now', caps: true, btn: 8 });
        }
        break;
      case 'facts':
        // список фактов нумеруется (вариант «Нумерованный список»): абзацы — пункты без выделенного начала
        add('facts', s.details ? 5 : 1, { title: s.title, rows: itemsValue(s.details ? s.rows : s.rows.map((r) => (r.t === 'text' ? { t: 'fact', lead: '', text: r.text } : r))) });
        break;
    }
  };

  if (match) {
    // спорт по макету «Матч дня»: коэффициенты, кнопка, приветствие, «Рекомендуем», кнопка, факты, кнопка
    odds(match);
    betNow();
    const facts = sections.filter((s) => s.k === 'facts');
    const rest = sections.filter((s) => s.k !== 'facts');
    if (!hasText) intro();
    rest.forEach(put);
    // оффер со своей кнопкой уже закрывает текст — «Рекомендуем» не нужен (как у дизайнера в событийке)
    if (!offerOut) { recodds(match); betNow(); }
    // дайджест: у каждого следующего матча свой набор; в шаблоне недостающие блоки — копией последнего матча
    const others = matches.slice(1);
    const want = Math.max(others.length, brief.matchBlocks ?? 0);
    if (want > others.length) {
      const last = others[others.length - 1] ?? match;
      notes.push(`Блоки матчей ${others.length + 1}–${want} — рыба (копия последнего матча): клиент заменит или удалит лишние`);
      while (others.length < want) others.push(last);
    }
    // с трёх матчей набор у следующих короче — одна кнопка после «Рекомендуем»; у 22Bet — всегда
    const short = others.length >= 2 || clientId === '22bet';
    for (const m of others) {
      add('inner', 0, { image: '', teamsOn: true, crestsOn, ...teamData(m) });
      odds(m);
      if (!short) betNow();
      add('text', 0, { title: '', titleOn: false, text: FISH_TEXT }, 'fish');
      recodds(m);
      betNow();
    }
    for (const f of facts) { put(f); betNow(); }
  } else {
    // приветствие идёт после шапки (текст шапки + кнопка), если в ТЗ его нет — рыбное
    let i = 0;
    while (i < sections.length && ['top', 'offer', 'button'].includes(sections[i].k)) put(sections[i++]);
    const slots = sections.some((s) => s.k === 'slots');
    if (slots && !blocks.some((p) => p.block.type === 'cta')) add('cta', 8, { text: 'Play now', caps: true }, 'design');
    if (!hasText) intro();
    sections.slice(i).forEach(put);
    // VIP-поздравление без кнопки в ТЗ: дизайнеры всегда ставят «GET A GIFT» перед подписью
    if (brief.kind === 'vip' && !blocks.some((p) => p.block.type === 'cta')) add('cta', 0, { text: GIFT_CTA }, 'design');
  }
  footer();

  const t1 = match?.team1, t2 = match?.team2;
  const name = match
    ? `${t1}${t2 ? ` – ${t2}` : ''}${brief.league ? ` ${brief.league}` : ''}`
    : brief.title || brief.subject || 'Письмо по ТЗ';
  return { client: clientId, kind: brief.kind, ...(sport && { sport }), name, subject: brief.subject, preheader: brief.preheader, blocks, notes };
}

// ---------- что следует из блоков

/** Поля блока совпадают с умолчаниями его варианта — значит, данные «по макету», не из ТЗ. */
const isDefault = (b: Block, keys: string[]) => {
  const def = createBlock(b.type, b.v).data;
  return keys.every((k) => (b.data[k] ?? '') === (def[k] ?? ''));
};
const DESIGN_CTA = new Set(['Bet Now', 'Play now', GIFT_CTA]);
/** Рыбные абзацы — только у вариантов, где абзацы видны (у «Подзаголовка и оффера» их нет). */
const fishText = (b: Block) => b.type === 'text' && b.data.text === FISH_TEXT && fieldsFor('text', b.v).some((f) => f.key === 'text');
const FOOTER_KEYS = ['logoLink', 'manager', 'managerEmail', 'hours', 'supportEmail', 'unsub', 'appleLink', 'androidLink'];

/** Происхождение блока по его данным: рыба, умолчания макета или текст из ТЗ. */
export function originOf(b: Block): Origin {
  const d = b.data;
  if (fishText(b)) return 'fish';
  if (b.type === 'odds' && (isDefault(b, ['odds']) || STUB_ODDS.has(String(d.odds ?? '')))) return 'design';
  if (b.type === 'text' && d.title === SLOTS_TITLE && !d.text) return 'design';
  if (b.type === 'recodds' && (isDefault(b, ['pick', 'coef']) || d.coef === 'XXX' || (STUB_PICK.test(String(d.pick ?? '')) && STUB_COEF.has(String(d.coef ?? ''))))) return 'design';
  if (b.type === 'cta' && DESIGN_CTA.has(String(d.text ?? ''))) return 'design';
  if (b.type === 'footer' && b.v === 0 && isDefault(b, FOOTER_KEYS)) return 'design';
  return 'tz';
}

/** Заметки дизайнеру, которые следуют из блоков: что осталось пустым, примерным или рыбным. */
export function derivedNotes(blocks: Block[]): string[] {
  const notes = new Set<string>();
  const crests: string[] = [];
  const teams = (b: Block) => {
    if (!b.data.teamsOn || b.data.crestsOn === false) return;
    for (const [t, logo] of [['team1', 'team1Logo'], ['team2', 'team2Logo']]) {
      const name = String(b.data[t] ?? '');
      if (name && !b.data[logo] && !crests.includes(name)) crests.push(name);
    }
  };
  for (const b of blocks) {
    const d = b.data;
    switch (b.type) {
      case 'hero':
        if (d.imageOn && !d.image) notes.add('Картинка hero — за дизайнером');
        if (d.picText) notes.add(`Текст для картинки hero: «${d.picText}»`);
        if (d.league && !d.leagueLogo) notes.add(`Логотипа «${d.league}» нет в библиотеке — в хедере стоит название, лого добавьте вручную`);
        teams(b);
        break;
      case 'inner':
        if (!d.image) notes.add('Inner-блоки: картинки с датой для остальных матчей — за дизайнером');
        teams(b);
        break;
      case 'text':
        if (fishText(b)) notes.add('Рыбный текст в приветствии — заменится текстом из ТЗ позже');
        break;
      case 'timer':
        notes.add(isDefault(b, ['date']) ? 'Таймер: проставьте значения и дату окончания акции' : `Таймер: проставьте значения до ${d.date}`);
        break;
      case 'odds':
      case 'recodds':
        if (originOf(b) === 'design') notes.add('Коэффициенты и «Рекомендуем» — примерные, уточните перед отправкой');
        break;
      case 'bullets':
        if ((b.v === 4 || b.v === 6) && !d.image) {
          notes.add(d.text === FISH_SHORT ? 'Картинки слотов — за дизайнером; описания слотов — рыбный текст' : 'Картинки слотов — за дизайнером');
        }
        break;
    }
  }
  if (crests.length) notes.add(`Гербов нет в библиотеке: ${crests.join(', ')} — названия вписаны, гербы добавьте вручную`);
  return [...notes];
}

// ---------- письмо

/** Письмо из плана: клиент, мета, блоки (hero — первым, футер — последним) и случайный стиль. */
export function docFromPlan(plan: PlanDoc): EmailDoc {
  const doc = createEmail(plan.client, 'blank');
  doc.name = plan.name || 'Письмо по ТЗ';
  doc.subject = plan.subject;
  doc.preheader = plan.preheader;
  const rank = (b: Block) => (b.type === 'hero' ? 0 : b.type === 'footer' ? 2 : 1);
  const blocks = plan.blocks.map((p) => structuredClone(p.block)).sort((a, b) => rank(a) - rank(b));
  // заметки — до случайного стиля: он меняет варианты, а заметки считаются по вариантам из плана
  const notes = [...plan.notes, ...derivedNotes(blocks)];
  if (!plan.subject) notes.push('В ТЗ нет темы письма');
  doc.blocks = blocks;
  Object.assign(doc, randomizeStyle(doc));
  doc.brief = { source: '', notes: [...new Set(notes)] };
  return doc;
}
