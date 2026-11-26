// Сверка сайта с Figma-файлом Mail-Autocode (страница «Компоненти»): чистые функции без сети — для figma-sync.ts и тестов.
// Сайт не связан с Figma напрямую: блоки, пресеты и картинки лежат в коде. Скрипт показывает, что изменилось в Figma
// с прошлой синхронизации (src/model/figma-sync.json — id перенесённых узлов), и что из картинок есть только в Figma.

export const FILE_KEY = 'O0o1GaCLt0T04EaE079NXR';
export const COMPONENTS_PAGE = '0:1';

export interface FigmaNode { id: string; name: string; type: string; children?: FigmaNode[] }

/** Перенесённые на сайт узлы: по наборам компонентов (имя набора → id вариантов) и картинки вне наборов. */
export interface SyncState { file: string; syncedAt: string; sets: Record<string, string[]>; loose: string[] }

/** Для сравнения имён из Figma с id пресетов: «Real_Madrid.png» → real-madrid, «[Flag] Qatar» → qatar. */
export const slug = (s: string) => s
  .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/\.png$/, '').replace(/\[flag\]\s*/g, '').replace(/\(.*?\)/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Значение свойства варианта: «Logo=Laliga, Dark=No» → prop(…, 'Logo') = 'Laliga'. */
export function prop(name: string, key: string): string {
  for (const part of name.split(',')) {
    const [k, ...v] = part.split('=');
    if (k.trim() === key) return v.join('=').trim();
  }
  return '';
}

// имена в Figma, которые не сводятся к id пресета простым slug
const ALIASES: Record<string, string> = {
  koifortune: 'koi', 'italian-serie-a': 'serie-a', 'al-wahda-abu-dabi': 'al-wahda-abu-dhabi',
};
export const presetId = (figmaName: string) => { const s = slug(figmaName); return ALIASES[s] ?? s; };

/** Какой набор компонентов Figma чему на сайте соответствует. */
export const SETS: Record<string, { site: string; note?: string }> = {
  '[cta_button] Button 0': { site: 'cta' },
  '[text] Body Text': { site: 'text', note: 'типы текста — настройки вариантов (заголовок, абзацы), а не отдельные варианты' },
  '[odds] Recomended Odds': { site: 'recodds' },
  '[block] Separate 0': { site: 'separator' },
  '[text] Game Facts': { site: 'facts' },
  '[text] Bullet points': { site: 'bullets', note: 'на сайте есть и свои варианты' },
  '[odds] Match Odds': { site: 'odds' },
  '[text] Soccer league': { site: 'league' },
  '[block] Inner': { site: 'inner' },
  '[odds] Mulibet': { site: 'multibet' },
  '[hero] Top Banner': { site: 'hero', note: 'раскладки команд + «без команд»' },
  '[text] Timer': { site: 'timer' },
  Body: { site: 'body (скрытый)' },
  '[text] date': { site: 'DATE_STYLES' },
  header: { site: 'HERO_HEADERS' },
  '[footer] Footer': { site: 'футеры клиентов (presets)' },
  'BG color': { site: 'цвета фона' },
  '[logo] Client Logo': { site: 'CLIENT_PRESETS' },
  'Soccer Leagues': { site: 'LEAGUE_PRESETS' },
  'Icon - Team': { site: 'TEAM_PRESETS' },
  '[background] Pattern': { site: 'PATTERN_LIBRARY (src/model/patterns.json)' },
};

/** Варианты набора (у одиночного компонента — он сам). */
export const variants = (n: FigmaNode) => (n.type === 'COMPONENT_SET' ? n.children ?? [] : [n]);

export interface SetDiff { name: string; site: string; note?: string; total: number; added: FigmaNode[]; removed: string[] }

/** Что в наборах появилось и пропало с прошлой синхронизации; узлы страницы вне наборов — отдельно. */
export function diffPage(page: FigmaNode[], state: SyncState | null): { sets: SetDiff[]; unknownSets: string[]; loose: FigmaNode[] } {
  const sets: SetDiff[] = [];
  const unknownSets: string[] = [];
  const loose: FigmaNode[] = [];
  for (const n of page) {
    if (n.type !== 'COMPONENT_SET' && n.type !== 'COMPONENT') {
      if (!state?.loose.includes(n.id)) loose.push(n);
      continue;
    }
    const map = SETS[n.name];
    if (!map) unknownSets.push(n.name);
    const known = new Set(state?.sets[n.name] ?? []);
    const vs = variants(n);
    sets.push({
      name: n.name, site: map?.site ?? '?', note: map?.note, total: vs.length,
      added: vs.filter((v) => !known.has(v.id)),
      removed: [...known].filter((id) => !vs.some((v) => v.id === id)),
    });
  }
  return { sets, unknownSets, loose };
}

/** Состояние «всё перенесено» по текущей странице — для --accept. */
export function stateOf(page: FigmaNode[], at: string): SyncState {
  const sets: Record<string, string[]> = {};
  const loose: string[] = [];
  for (const n of page) {
    if (n.type === 'COMPONENT_SET' || n.type === 'COMPONENT') sets[n.name] = variants(n).map((v) => v.id);
    else loose.push(n.id);
  }
  return { file: FILE_KEY, syncedAt: at, sets, loose };
}

/** Картинки из набора, которых нет среди пресетов сайта (по id), и пресеты, которых нет в Figma. */
export function matchImages(set: FigmaNode, key: string, siteIds: string[]): { onlyFigma: string[]; onlySite: string[] } {
  const figma = [...new Set(variants(set).filter((v) => prop(v.name, 'Dark') !== 'Yes').map((v) => prop(v.name, key) || v.name))];
  const ids = new Set(figma.map(presetId));
  return {
    onlyFigma: figma.filter((f) => !siteIds.includes(presetId(f))),
    onlySite: siteIds.filter((id) => !ids.has(id)),
  };
}
