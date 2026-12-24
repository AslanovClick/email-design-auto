// Шаблоны писем по макетам из Figma: Casino, Sport, VIP, Promo.
// Картинки — примеры из макетов (лого на некоторых нарисовано прямо в картинке, поэтому у hero нет хедера);
// дизайнер меняет их на свои.

import { FISH_GREETING, FISH_TEXT } from './fish';
import { itemsValue } from './items';
import type { Item } from './items';
import { ASSET, LEAGUE_PRESETS } from './presets';
import type { BlockData, Template } from './types';

const T = (f: string) => ASSET(`samples/tpl/${f}`);
const items = (xs: Item[]) => itemsValue(xs);
const NO_TEAMS = { teamsOn: false };
// hero — только картинка, без хедера поверх
const heroPic = (file: string, over: BlockData = {}): BlockData => ({ ...NO_TEAMS, imageOn: true, hv: 7, image: T(file), ...over });
const text = (title: string, text: string, over: BlockData = {}): BlockData => ({ title, text, titleOn: !!title, ...over });
const btn = (text: string, caps = true): BlockData => ({ text, caps });

// рыбный текст первого абзаца: дизайнер собирает макет, тексты приходят из ТЗ
const intro = () => text(FISH_GREETING, FISH_TEXT);

// фон из библиотеки Figma (src/model/patterns.json)
const BGP = (id: string) => ASSET(`patterns/${id}.webp`);
// блок лиги «Лига по центру»: логотип из библиотеки, заголовок, текст, кнопка
const league = (id: string, title: string, text: string): BlockData => {
  const l = LEAGUE_PRESETS.find((x) => x.id === id)!;
  return { league: l.name, leagueLogo: l.file, leagueLogoLight: l.fileOnLight ?? '', title, text, cta: 'get bonus', caps: false };
};

// палитра промо-серии GranaWin: тёмно-фиолетовый фон, мятный акцент
const PROMO_THEME = { bg: '#150c36', card: '#221452', accent: '#00ffad', text: '#ffffff' };

const SLOT_TEXT ='Провайдер: BGaming · 243 линии · Hold and Win · Bonus Game · Джекпоты';

export const TEMPLATES: Template[] = [
  { id: 'blank', name: 'Пустое письмо', tag: 'С нуля', blocks: [['hero', 0, NO_TEAMS], ['footer', 0]] },

  {
    id: 'sport-match', name: 'Матч дня', tag: 'Sport',
    theme: { bg: '#0b0b0b', card: '#1a0f22', accent: '#c21dd0', text: '#ffffff' },
    bg: { mode: 'pattern', pattern: 'chevron', scale: 48, opacity: 5 },
    blocks: [
      ['hero', 0, heroPic('sport1-hero.png')],
      ['odds', 0, { odds: '7.77 / 7.77 / 7.77' }],
      ['cta', 1, btn('Bet Now', false)],
      ['text', 0, intro()],
      ['recodds', 1, { pick: 'Рекомендуем ставку: ТБ 4.5 + обе забьют', coef: '7.77' }],
      ['cta', 1, btn('Bet Now', false)],
      ['facts', 1, { title: 'Факты матча:', sep: 4, rows: items([
        { t: 'fact', lead: '', text: 'После бодрого старта под руководством Лиама Росеньора синие рухнули: 4 поражения подряд без единого забитого мяча.' },
        { t: 'fact', lead: '', text: 'Вылет из Лиги чемпионов перечеркнул шансы Ливерпуля на трофеи в этом сезоне. Теперь программа-максимум для Арне Слота — зацепиться за топ-5.' },
        { t: 'fact', lead: '', text: 'На фоне кризиса Челси Фернандес тащит команду на себе: он лидер синих по ударам в створ (27) и созданным моментам (51).' },
        { t: 'fact', lead: '', text: 'Уго Экитике, главный снайпер Ливерпуля, порвал ахилл и выбыл до конца сезона.' },
        { t: 'fact', lead: '', text: 'Против МЮ футболисты Челси нанесли 21 удар по воротам, но их качество ужасает: всего 1,55 xG.' },
      ]) }],
      ['cta', 1, btn('Bet Now', false)],
      ['footer', 0],
    ],
  },

  {
    id: 'sport-details', name: 'Детали матча', tag: 'Sport',
    theme: { bg: '#090909', card: '#101a16', accent: '#00ffad', text: '#ffffff' },
    bg: { mode: 'pattern', pattern: 'waves', scale: 52, opacity: 5 },
    blocks: [
      ['hero', 2, heroPic('sport2-hero.png', { teamsOn: true, team1: 'Barcelona', team2: 'Atletic Bilbao', team1Logo: T('sport2-team1.png'), team2Logo: T('sport2-team2.png') })],
      ['odds', 1, { odds: '2.22 / 1.11 / 2.22' }],
      ['cta', 4, btn('Bet now!'), { radius: 24 }],
      ['text', 0, intro()],
      ['recodds', 5, { pick: 'Фора Crystal Palace (0)', coef: '1.85' }],
      ['cta', 4, btn('Bet now!'), { radius: 24 }],
      ['facts', 2, { title: 'Детали матча:', rows: items([
        { t: 'stat', l: '1', label: 'Место в Ла Лиге 25/26', r: '12' },
        { t: 'stat', l: '50%', label: 'Процент побед в предсезонных матчах', r: '50%' },
        { t: 'stat', l: '100%', label: 'Матчи на Тотал больше 2.5', r: '67%' },
        { t: 'stat', l: '4', label: 'Голов пропущено в предсезонных матчах', r: '6' },
        { t: 'h2h', title: '5 последних личных встреч:', vals: '5 / 0 / 0', labels: 'побед Барселоны / ничьих / побед Атлетик' },
      ]) }],
      ['cta', 4, btn('Bet now!'), { radius: 24 }],
      ['footer', 1, { manager: 'Nina', managerEmail: 'nina@granawin.com', hours: 'Working hours from Monday to Friday 9:00 - 17:00 GMT' }],
    ],
  },

  {
    id: 'casino-slots', name: 'Топ слотов', tag: 'Casino',
    theme: { bg: '#121212', card: '#1b1f1e', accent: '#1fc99a', text: '#ffffff' },
    bg: { mode: 'pattern', pattern: 'diag', scale: 40, opacity: 5 },
    blocks: [
      ['hero', 0, heroPic('casino1-hero.png')],
      ['cta', 8, btn('Play now')],
      ['text', 0, intro()],
      ['bullets', 6, { image: T('casino1-pic1.png'), title: 'Wild West Trueways', sub: 'BGaming', text: SLOT_TEXT, cta: 'Play now', caps: true, btn: 8 }, { borderW: [3, 3, 3, 3], radius: 12 }],
      ['bullets', 6, { image: T('casino1-pic2.png'), title: 'Ultra win forever 777', sub: 'BGaming', text: SLOT_TEXT, cta: 'Play now', caps: true, btn: 8 }, { borderW: [3, 3, 3, 3], radius: 12 }],
      ['bullets', 6, { image: T('casino1-pic3.png'), title: 'Big cosmic win', sub: 'BGaming', text: SLOT_TEXT, cta: 'Play now', caps: true, btn: 8 }, { borderW: [3, 3, 3, 3], radius: 12 }],
      ['text', 3, { note: 'Обратите внимание!', text: 'Подробные правила VIP-программы можно найти на сайте в разделе «Промо».' }],
      ['footer', 0],
    ],
  },

  {
    id: 'casino-bonus', name: 'Бонус для казино', tag: 'Casino',
    theme: { bg: '#000736', card: '#0c1550', accent: '#eeaf00', text: '#ffffff' },
    bg: { mode: 'pattern', pattern: 'diamond', scale: 44, opacity: 5 },
    blocks: [
      ['hero', 0, heroPic('casino2-hero.png')],
      ['text', 4, { kicker: 'Бонус для казино', offer: '50% до 3.500 USDT' }],
      ['cta', 2, btn('Get bonus')],
      ['text', 0, intro()],
      ['cta', 2, btn('Get bonus')],
      ['bullets', 2, { items: items([
        { image: T('casino2-pic2.png'), title: 'Слоты', text: 'Зарядитесь энергией удачи и откройте для себя лучшие слоты! Вас ждут как полюбившиеся тысячам игроков хиты, так и самые горячие новинки.' },
        { image: T('casino2-pic1.png'), title: 'LIVE-игры', text: 'Незабываемые эмоции и реальные дилеры — выбирайте стол и наслаждайтесь уютной атмосферой! Продолжайте игру с бонусом 50% до 3.500 USDT.' },
      ]) }],
      ['cta', 2, btn('Get bonus')],
      ['text', 1, text('Как активировать бонус:', '')],
      ['bullets', 3, { steps: items([
        { image: T('casino2-step1.png'), text: 'Войдите в ваш аккаунт' },
        { image: T('casino2-step2.png'), text: 'Выберите бонус' },
        { image: T('casino2-step3.png'), text: 'Сделайте первый депозит от 20 USDT' },
        { image: T('casino2-step4.png'), text: 'Получите казино-бонус 50% до 5.000 USDT!' },
      ]) }],
      ['cta', 2, btn('Claim bonus')],
      ['text', 3, { note: '*Обратите внимание!', text: 'Все бонусы за депозит подлежат x40 отыгрышу суммы пополнения в течение 30 дней после внесения депозита. Подробные бонусные условия вы можете найти на сайте.' }],
      ['footer', 0],
    ],
  },

  {
    id: 'vip-boost', name: 'VIP-буст', tag: 'VIP',
    theme: { bg: '#100804', card: '#1d130c', accent: '#00d9a3', text: '#ffffff' },
    bg: { mode: 'pattern', pattern: 'grid', scale: 44, opacity: 4 },
    blocks: [
      ['hero', 0, heroPic('vip-hero.png')],
      ['text', 0, intro()],
      ['bullets', 10, { cards: items([
        { title: 'Casino bonus', big: '55%', sub: 'up to 500 EUR / USD', text: 'To claim the casino promo, the minimum deposit needs to be 20 EUR / 20 USD.' },
        { title: 'Sports: free bet', big: '50%', sub: 'up to 100 EUR / USD', text: 'To claim the sports promo bonus, the minimum deposit needs to be 20 EUR / 20 USD.' },
      ]) }],
      ['text', 0, text('', 'The wagering requirement is 5x the bonus amount in accumulator or single bets. Each bet must contain at least one selection with total odds of 1.8 or higher.')],
      ['cta', 9, btn('Deposit now')],
      ['text', 0, text('', 'The maximum winnings to be paid out resulting from a bonus are 10,000 EUR / USD or equivalent. *General bonus terms and conditions must be observed.\n\nTo use this promotion, click on Cashier in your account and choose “My Promotion” when depositing.')],
      ['footer', 1, { manager: 'Eren', managerEmail: 'eren@ivibet.com', hours: 'Working hours from Monday to Friday 8:00 - 16:00 GMT' }],
    ],
  },

  {
    id: 'promo-deposit', name: 'Бонус на депозит', tag: 'Promo',
    theme: { bg: '#000000', card: '#141414', accent: '#00e69c', text: '#ffffff' },
    bg: { mode: 'pattern', pattern: 'circles', scale: 56, opacity: 4 },
    blocks: [
      ['hero', 0, heroPic('promo-hero.png')],
      ['text', 0, intro()],
      ['bullets', 4, { image: T('promo-pic1.png'), title: 'Casino: 50% bonus', sub: 'up to 500 EUR / USD / CAD', text: 'The minimum deposit to claim the bonus is 20 EUR / 20 USD / 25 CAD.' }],
      ['bullets', 4, { image: T('promo-pic2.png'), title: 'Sport: free bet 50%', sub: 'up to 100 EUR / USD / CAD', text: 'The minimum deposit to claim the sports promo bonus is 20 EUR / 20 USD / 25 CAD.' }],
      ['text', 0, text('', 'The wagering requirement is 5x the bonus amount in accumulator or single bets. Only unique bets count towards the wagering requirements.')],
      ['cta', 0, btn('Make a deposit')],
      ['text', 0, text('', 'The maximum winnings to be paid out resulting from a bonus are 10,000 EUR / USD / CAD / AUD or equivalent.\n\nTo use this promotion, click on Cashier in your account and choose “My Promotion” when depositing.')],
      ['separator', 2],
      ['footer', 1, { manager: 'Nina', managerEmail: 'nina@granawin.com', hours: 'Working hours from Monday to Friday 9:00 - 17:00 GMT' }],
    ],
  },

  // ---------- из «Готових шаблонів» Figma (26.11): по одному на каждую новую структуру письма

  {
    id: 'sport-stats', name: 'Матч со статистикой', tag: 'Sport',
    theme: { bg: '#0d0d10', card: '#1c1714', accent: '#ff7a1a', text: '#ffffff' },
    bg: { mode: 'image', image: BGP('football-13-dark-letterpress'), imageName: 'Dark Letterpress', fit: 'repeat-y', opacity: 60 },
    blocks: [
      ['hero', 0, heroPic('sport3-hero.png')],
      ['odds', 0, { odds: '7.77 / 7.77 / 7.77' }],
      ['cta', 5, btn('Bet now!')],
      ['text', 0, text('Lorem ipsum dolor!', FISH_TEXT)],
      ['recodds', 1, { pick: 'Рекомендуем ставку: ТБ 4.3 + обе забьют', coef: '4.8' }],
      ['cta', 5, btn('Bet now!')],
      ['facts', 0, { title: 'Детали матча:', rows: items([
        { t: 'stat', l: '2', label: 'Место в Лиге 2024/25', r: '5', ls: '', rs: '' },
        { t: 'stat', l: '1.89', label: 'Средняя результативность', r: '1.93', ls: '', rs: '' },
        { t: 'stat', l: '11', label: 'Матчи Лиги 2024/25 на Тотал больше 2.5', r: '18', ls: '(41%)', rs: '(67%)' },
        { t: 'stat', l: '10 очков', label: 'Динамика 5 последних матчей', r: '6 очков', ls: 'Разница мячей 8:2', rs: 'Разница мячей 8:9' },
        { t: 'h2h', title: '5 последних личных встреч:', vals: '4 / 0 / 1', labels: 'победы хозяев / ничьих / победа гостей' },
        { t: 'stat', l: '2.6', label: 'Средняя разница мячей', r: '1', ls: '', rs: '' },
      ]) }],
      ['cta', 5, btn('Bet now!')],
      ['footer', 0],
    ],
  },

  {
    id: 'sport-short', name: 'Короткий матч', tag: 'Sport',
    theme: { bg: '#07140c', card: '#0f2416', accent: '#3fd36b', text: '#ffffff' },
    bg: { mode: 'image', image: BGP('football-7-blue-star-lines'), imageName: 'Blue Star Lines', fit: 'repeat-y', opacity: 30 },
    blocks: [
      // хедер — лого, дата и турнир текстом («1st ODI»): лого турнира нет — пишется название
      ['hero', 0, { imageOn: true, image: T('cricket-hero.jpg'), hv: 0, dateStyle: 0, date: '14.07', year: '2026', league: '1st ODI', leagueLogo: '', leagueLogoLight: '',
        teamsOn: true, team1: 'England', team2: 'India', team1Logo: T('cricket-team1.png'), team2Logo: T('cricket-team2.png') }],
      ['odds', 8, { odds: '7.77 / — / 7.77' }],
      ['cta', 2, btn('Bet now', false)],
      ['text', 0, intro()],
      ['cta', 2, btn('Bet now', false)],
      ['footer', 0],
    ],
  },

  {
    id: 'cashback-steps', name: 'Кэшбэк с шагами', tag: 'Sport',
    theme: { bg: '#0a1016', card: '#121c24', accent: '#f2b23a', text: '#ffffff' },
    blocks: [
      ['hero', 0, heroPic('cashback-hero.png')],
      ['text', 4, { kicker: 'Ставьте на американские лиги', offer: 'Забирайте 10% кэшбэк', tagline: '' }],
      ['cta', 3, btn('Get cashback')],
      ['text', 0, intro()],
      ['text', 1, text('Как получить бонус:', '')],
      ['bullets', 3, { steps: items([
        { image: T('cashback-step1.png'), text: 'Войдите в свой аккаунт' },
        { image: T('cashback-step2.png'), text: 'Делайте ставки на матчи /NBA/, /NHL/, /MLB/, /MLS/ и /NFL/' },
        { image: T('cashback-step3.png'), text: 'Получайте /10%/ фрибет каждые две недели по четвергам!' },
      ]) }],
      ['cta', 3, btn('Bet now')],
      ['text', 3, { note: 'Please note!', text: 'The detailed terms of using the Cashback can be found here.' }],
      ['footer', 0],
    ],
  },

  {
    id: 'casino-reload', name: 'Reload-бонус', tag: 'Casino',
    theme: { bg: '#12091f', card: '#22123a', accent: '#e8203a', text: '#ffffff' },
    blocks: [
      ['hero', 0, heroPic('reload-hero.png')],
      ['cta', 4, btn('Get bonus')],
      ['text', 2, intro()],
      ['cta', 4, btn('Get bonus')],
      ['text', 1, text('Как получить бонус?', '')],
      ['bullets', 11, { steps: items([
        { image: T('reload-step1.png'), text: 'Войдите в свой аккаунт' },
        { image: T('reload-step2.png'), text: 'Активируйте бонус-код /RELOAD/' },
        { image: T('reload-step3.png'), text: 'Пополните счёт на сумму от /20 EUR/' },
        { image: T('reload-step4.png'), text: 'Бонус и фриспины /ваши!/' },
      ]) }],
      ['text', 3, { note: 'Обратите внимание!', text: 'Первые 25 бонусных фриспинов вы получите в момент пополнения счёта, остальные 25 — через 24 часа.' }],
      ['text', 0, text('', 'Ознакомиться с полными правилами начисления бонуса вы можете на специальной странице.')],
      ['footer', 0],
    ],
  },

  {
    id: 'casino-topwin', name: 'Топ-выигрыш', tag: 'Casino',
    theme: { bg: '#0b1712', card: '#132a1f', accent: '#5bee00', text: '#ffffff' },
    blocks: [
      ['hero', 0, heroPic('topwin-hero.png')],
      ['text', 4, { kicker: 'Ставка: 1 EUR', offer: 'Выигрыш: 5,000 EUR', tagline: 'Время побеждать!' }],
      ['cta', 14, btn('Let’s Try', false)],
      ['text', 0, intro()],
      ['text', 0, text('', 'Снежный сезон в сахарном королевстве: ловите выигрыши до /x5,000/, собирайте множители и наслаждайтесь победами!')],
      ['bullets', 4, { image: T('topwin-slot.png'), title: 'Sugar Rush Xmas', sub: 'Pragmatic Play', text: 'Bonus Feature\nМакс. выигрыш: x5,000\nAvalanche\nМножители' }],
      ['cta', 14, btn('Play Now', false)],
      ['footer', 0],
    ],
  },

  {
    id: 'promo-simple', name: 'Простое промо', tag: 'Promo',
    theme: { bg: '#0d0f1a', card: '#181b2c', accent: '#ff8a00', text: '#ffffff' },
    blocks: [
      ['hero', 0, heroPic('predict-hero.png')],
      ['cta', 7, btn('Snag 100 EUR')],
      ['text', 0, intro()],
      ['cta', 7, btn('Get 100 EUR!')],
      ['text', 0, text('', 'Подробные правила вы найдёте на странице акции.')],
      ['footer', 0],
    ],
  },

  {
    id: 'sport-leagues', name: 'Фрибет и лиги недели', tag: 'Sport',
    theme: { bg: '#061416', card: '#0c2427', accent: '#18c6c0', text: '#ffffff' },
    bg: { mode: 'image', image: BGP('football-12-teal-emblems'), imageName: 'Teal Emblems', fit: 'repeat-y', opacity: 35 },
    blocks: [
      ['hero', 0, heroPic('leagues-hero.png')],
      ['text', 4, { kicker: 'Ставьте на большой футбол', offer: 'С фрибетом 50%', tagline: 'до 200 EUR' }],
      ['cta', 3, btn('Get bonus', false)],
      ['text', 0, intro()],
      ['text', 1, text('Лучшие лиги для ставок на этой неделе:', '')],
      ['league', 1, league('serie-a', 'Серия А: спокойной прогулки не будет?', 'Интер сохранил лидеров и проводит яркую трансферную кампанию, Наполи и Милан перестраиваются под новых тренеров. Кто заберёт скудетто?')],
      ['league', 1, league('ligue-1', 'Лига 1: сумеет ли ПСЖ удержать преимущество?', 'ПСЖ снова штурмует чемпионат Франции, но соперники не планируют снижать обороты — борьба за титул обещает быть жаркой.')],
      ['league', 1, league('bundesliga', 'Бундеслига: погоня в горячей крови', 'Бавария открывает сезон в привычной роли лидера, остальные пытаются догнать — интригу подкрепляет упорство соперников.')],
      ['league', 1, league('epl', 'Премьер-лига: лидер не определён', 'АПЛ подходит к новому сезону в режиме редкого равновесия: каждый из фаворитов усилился, и ни у кого нет явного преимущества.')],
      ['text', 0, text('', 'У вас /3 дня/, чтобы получить фрибет к открытию сезона! Пополняйте счёт и наслаждайтесь ставками на главные футбольные турниры Европы.')],
      ['text', 1, text('Как активировать бонус:', '')],
      ['bullets', 3, { steps: items([
        { image: T('leagues-step1.png'), text: 'Выберите доступную бонусную карту в окне депозита' },
        { image: T('leagues-step2.png'), text: 'Сделайте депозит от /20 EUR/' },
        { image: T('leagues-step3.png'), text: 'Делайте ставки с фрибетом /50%/ до /200 EUR/!' },
      ]) }],
      ['cta', 3, btn('Get bonus', false)],
      ['text', 3, { note: 'Обратите внимание!', text: 'Бонус можно активировать 1 раз. Подробные условия — на сайте в разделе «Промо».' }],
      ['footer', 1, { manager: 'Nina', managerEmail: 'nina@granawin.com', hours: 'Working hours from Monday to Friday 9:00 - 17:00 GMT' }],
    ],
  },

  {
    id: 'vip-letter', name: 'Письмо VIP-менеджера', tag: 'VIP',
    theme: { bg: '#0c1220', card: '#16203a', accent: '#f2c14e', text: '#ffffff' },
    blocks: [
      ['hero', 0, heroPic('vip-letter-hero.png')],
      ['text', 0, text('Hello,', 'Imagine a world where every week brings a little surprise — and one of them is already waiting for you. Hit me a message, and I will make sure it gets unwrapped.\n\nAs your VIP manager, I am always here to make your time with us brighter.')],
      ['footer', 1, { manager: 'Remi', managerEmail: 'remi@22bet.com', hours: 'Working hours from Monday to Friday 09:00 - 17:00 GMT' }],
    ],
  },

  // ---- промо-серия по макетам GranaWin (docs/design-rules.md, раздел 6): шапка без текста → оффер → кнопка →
  // приветствие → кнопка → шаги → кнопка → сноска; суммы — живым текстом, не на картинке
  {
    id: 'promo-first-deposit', name: 'Бонус на первый депозит', tag: 'Promo',
    theme: PROMO_THEME,
    blocks: [
      ['hero', 0, heroPic('reload-hero.png')],
      ['text', 4, { kicker: '', offer: '50% бонус до 100 EUR', tagline: '+ 50 фриспинов' }],
      ['cta', 9, btn('Получить бонус')],
      ['text', 0, text('Привет!', FISH_TEXT)],
      ['cta', 9, btn('Получить бонус')],
      ['text', 1, text('Как активировать бонус:', '')],
      ['bullets', 3, { steps: items([
        { image: T('reload-step1.png'), text: 'Войдите в свой аккаунт' },
        { image: T('reload-step2.png'), text: 'Выберите бонус /казино/ в кассе' },
        { image: T('reload-step3.png'), text: 'Пополните счёт на сумму от /20 EUR/' },
        { image: T('reload-step4.png'), text: 'Бонус и фриспины /ваши!/' },
      ]) }],
      ['cta', 9, btn('Забрать бонус')],
      ['text', 3, { note: 'Обратите внимание!', text: 'Подробные правила бонуса — на странице акции.' }],
      ['separator', 1],
      ['footer', 0],
    ],
  },

  {
    id: 'promo-weekly-timer', name: 'Акция недели с таймером', tag: 'Promo',
    theme: PROMO_THEME,
    blocks: [
      ['hero', 0, heroPic('promo-hero.png')],
      ['text', 4, { kicker: 'Бонус среды', offer: '50% бонус', tagline: 'до 50 EUR + 50 фриспинов' }],
      ['cta', 2, btn('Активировать')],
      ['text', 0, text('Привет!', FISH_TEXT)],
      ['cta', 2, btn('Активировать')],
      ['text', 1, text('Как активировать бонус:', '')],
      ['bullets', 3, { steps: items([
        { image: T('casino2-step1.png'), text: 'Выберите бонус /Midweek Boost/ в кассе' },
        { image: T('casino2-step2.png'), text: 'Пополните счёт на сумму от /20 EUR/' },
        { image: T('casino2-step3.png'), text: 'Бонус и фриспины начислятся /сразу/' },
      ]) }],
      ['cta', 2, btn('Получить бонус')],
      // таймер у акции с дедлайном — в самом конце, перед футером
      ['timer', 0, { title: 'Акция закончится через:' }],
      ['footer', 0],
    ],
  },

  {
    id: 'promo-unlimited', name: 'Бонус на каждый депозит', tag: 'Promo',
    theme: PROMO_THEME,
    blocks: [
      ['hero', 0, heroPic('casino2-hero.png')],
      ['text', 4, { kicker: '', offer: 'Безлимитный бонус', tagline: 'на каждый депозит' }],
      ['cta', 9, btn('Получить бонус')],
      ['text', 0, text('Привет!', FISH_TEXT)],
      ['separator', 1],
      ['text', 1, text('Уровни бонуса:', '')],
      ['bullets', 2, { items: items([
        { title: 'Мин. депозит: 30 EUR', text: '30 фриспинов, ставка 0.2 EUR' },
        { title: 'Мин. депозит: 60 EUR', text: '60 фриспинов, ставка 0.2 EUR' },
        { title: 'Мин. депозит: 120 EUR', text: '100 фриспинов, ставка 0.3 EUR' },
        { title: 'Мин. депозит: 250 EUR', text: '150 фриспинов, ставка 0.5 EUR' },
      ]) }],
      ['cta', 9, btn('Сделать депозит')],
      ['text', 1, text('Как активировать бонус:', '')],
      ['bullets', 3, { steps: items([
        { image: T('reload-step2.png'), text: 'Выберите бонус в кассе' },
        { image: T('reload-step3.png'), text: 'Пополните счёт на сумму уровня' },
        { image: T('reload-step4.png'), text: 'Фриспины начислятся /автоматически/' },
      ]) }],
      ['cta', 9, btn('Получить бонус')],
      ['text', 3, { note: 'Обратите внимание!', text: 'Подробные правила бонуса — на странице акции.' }],
      ['separator', 1],
      ['footer', 0],
    ],
  },

  {
    id: 'promo-app', name: 'Приглашение в приложение', tag: 'Promo',
    theme: PROMO_THEME,
    blocks: [
      ['hero', 0, heroPic('promo-hero.png')],
      ['text', 4, { kicker: 'Максимум удобства', offer: '+ 10 фриспинов', tagline: 'за установку приложения' }],
      ['cta', 9, btn('Скачать приложение')],
      ['text', 0, text('Привет!', FISH_TEXT)],
      ['text', 1, text('Зачем приложение?', '')],
      ['bullets', 2, { items: items([
        { title: 'Вход в один клик', text: 'без браузера и паролей' },
        { title: 'Уведомления', text: 'о бонусах и турнирах' },
        { title: 'Быстрые депозиты', text: 'и выводы' },
        { title: 'Эксклюзивные акции', text: 'только в приложении' },
      ]) }],
      ['text', 0, text('', 'Установите приложение и заберите фриспины уже сегодня.')],
      ['cta', 9, btn('Установить приложение')],
      ['footer', 0],
    ],
  },
];
