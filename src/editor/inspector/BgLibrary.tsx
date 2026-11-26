// Библиотека фонов из Figma: категории и сетка превью. Клик — фон письма целиком (режим «Картинка», повтор вниз).

import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { BG_CATEGORIES, loadBgLibrary, type BgPattern } from '@/model/patterns';
import type { Background } from '@/model/types';

export function BgLibrary({ value, onPick }: { value: string; onPick: (bg: Partial<Background>) => void }) {
  const [lib, setLib] = useState<BgPattern[] | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  useEffect(() => { let on = true; loadBgLibrary().then((l) => on && setLib(l)); return () => { on = false; }; }, []);
  if (!lib) return <div className="bg-lib hint">Загружаю фоны…</div>;
  const active = cat ?? lib.find((p) => p.file === value)?.category ?? BG_CATEGORIES[0][0];
  const list = lib.filter((p) => p.category === active);
  return (
    <div className="bg-lib">
      <div className="bg-lib-cats" role="tablist" aria-label="Категории фонов">
        {BG_CATEGORIES.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={active === id} className={clsx('bg-cat', active === id && 'on')} onClick={() => setCat(id)}>
            {label}<small>{lib.filter((p) => p.category === id).length}</small>
          </button>
        ))}
      </div>
      <div className="bg-lib-grid">
        {list.map((p) => (
          <button key={p.id} type="button" title={p.name} aria-label={`Фон «${p.name}»`} className={clsx(value === p.file && 'on')}
            onClick={() => onPick({ image: p.file, imageName: p.name, fit: 'repeat-y', opacity: 100 })}>
            <img src={p.thumb} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  );
}
