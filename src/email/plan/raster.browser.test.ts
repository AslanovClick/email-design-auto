import { expect, test } from 'vitest';
import { createBlock, createEmail } from '@/model/factory';
import { itemsValue } from '@/model/items';
import { SAMPLE_HERO } from '@/model/presets';
import { mountEmail, relRect, shadowRect, shoot, shootBackground } from './raster';

const doc = createEmail('20bet', 'sport-match');

test('письмо смонтировано в 600px', async () => {
  const f = await mountEmail(doc);
  expect(f.emRect.width).toBe(600);
  expect(f.em.querySelectorAll(':scope > .em-blk').length).toBe(doc.blocks.length);
  expect(f.css).not.toContain("url('/assets/");
  f.remove();
});

test('кнопка: PNG 2×', async () => {
  const f = await mountEmail(doc);
  const el = f.em.querySelector('.e-cta')!;
  const s = await shoot(el, f, { mode: 'whole' });
  const bmp = await createImageBitmap(s.blob);
  expect(s.type).toBe('image/png');
  expect(bmp.width).toBe(Math.round(s.rect.w) * 2);
  expect(s.hash).toMatch(/^[0-9a-f]{6}$/);
  f.remove();
});

test('nobg отличается от whole, одинаковое — одинаковый hash', async () => {
  const f = await mountEmail(doc);
  const [a, b] = [...f.em.querySelectorAll('.e-cta')];
  const whole = await shoot(a, f, { mode: 'whole' });
  const nobg = await shoot(a, f, { mode: 'nobg' });
  expect(nobg.hash).not.toBe(whole.hash);
  expect((await shoot(b, f, { mode: 'nobg' })).hash).toBe(nobg.hash);
  f.remove();
});

test('own: без содержимого, но со своей отрисовкой', async () => {
  const f = await mountEmail(doc);
  const el = f.em.querySelector('.e-cta')!;
  const own = await shoot(el, f, { mode: 'own' });
  const nobg = await shoot(el, f, { mode: 'nobg' });
  expect(own.hash).toBe(nobg.hash);   // у кнопки внутри только надпись
  f.remove();
});

test('бортик: shadowRect ниже рамки кнопки', async () => {
  const f = await mountEmail(doc);
  const el = f.em.querySelector('.e-cta.k1')!;
  const r = relRect(el, f), s = shadowRect(el, f);
  expect(s.h).toBe(r.h + 8);
  expect([s.x, s.y, s.w]).toEqual([r.x, r.y, r.w]);
  const shot = await shoot(el, f, { mode: 'nobg', rect: s });
  expect(shot.rect).toEqual({ x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.w), h: Math.round(s.h) });
  f.remove();
});

test('фон-паттерн снимается, цветной фон — null', async () => {
  const f = await mountEmail(doc);
  const s = await shootBackground(f, doc);
  expect(s!.type).toBe('image/png');
  expect(Math.round(s!.rect.h)).toBe(Math.round(f.emRect.height));
  expect((await createImageBitmap(s!.blob)).width).toBe(1200);
  f.remove();
  const plain = { ...doc, bg: { ...doc.bg, mode: 'color' as const } };
  const g = await mountEmail(plain);
  expect(await shootBackground(g, plain)).toBeNull();
  g.remove();
});

test('фото-фон — 1×', async () => {
  const photo = { ...doc, bg: { ...doc.bg, mode: 'image' as const, image: SAMPLE_HERO.url, opacity: 100, fit: 'cover' as const } };
  const f = await mountEmail(photo);
  const s = await shootBackground(f, photo);
  expect((await createImageBitmap(s!.blob)).width).toBe(600);
  expect(s!.type).toBe('image/jpeg');
  f.remove();
});

test('крупное фото hero — JPEG', async () => {
  const hero = createBlock('hero', 0, { image: SAMPLE_HERO.url, imageOn: true });
  const d = { ...createEmail('20bet', 'blank'), blocks: [hero] };
  const f = await mountEmail(d);
  const s = await shoot(f.em.querySelector('.em-blk')!, f, { mode: 'whole' });
  expect(s.type).toBe('image/jpeg');
  f.remove();
});

test('hero без фото — PNG с прозрачностью', async () => {
  const hero = createBlock('hero', 0, { imageOn: false });
  const d = { ...createEmail('20bet', 'blank'), blocks: [hero] };
  const f = await mountEmail(d);
  expect((await shoot(f.em.querySelector('.em-blk')!, f, { mode: 'whole' })).type).toBe('image/png');
  f.remove();
});

// кнопки сторов в футере: рамка 1px не срезается снимком (нижний и правый край видны в картинке)
test('кнопки сторов: рамка целиком в картинке', async () => {
  const base = createEmail('vave', 'blank');
  // как в письме, где пожаловались: скругление кнопок 24, Verdana
  // выше футера — факты в рамках: их строки в снимке выходят на доли пикселя другой высоты, и раньше
  // это сдвигало всё ниже — у кнопок срезался нижний край рамки
  const facts = createBlock('facts', 2, { sep: 3, rows: itemsValue(Array.from({ length: 5 }, (_, i) => ({ t: 'fact', lead: '', text: `Факт номер ${i + 1}: короткий текст строки.` }))) });
  const theme = { ...base.theme, bg: '#1d0f3a', card: '#2a1857', accent: '#2bd45a', text: '#f3efff', font: 'Verdana' as const, radius: 24, preset: 1, btnRadius: 24 };
  const d = { ...base, theme, bg: { ...base.bg, mode: 'pattern' as const, pattern: 'dots' as const, scale: 41, opacity: 8 }, blocks: [facts, createBlock('footer', 0)] };
  const f = await mountEmail(d);
  try {
    for (const el of f.em.querySelectorAll('.e-ft .app')) {
      const s = await shoot(el, f, { mode: 'whole' });
      const bmp = await createImageBitmap(s.blob);
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      const alpha = (x: number, y: number, w: number, h: number) => Math.max(...g.getImageData(x, y, w, h).data.filter((_, i) => i % 4 === 3));
      // середина нижнего края и середина правого края — непрозрачные пиксели рамки
      expect(alpha(bmp.width / 2 - 10, bmp.height - 3, 20, 3), 'низ').toBeGreaterThan(120);
      expect(alpha(bmp.width - 3, bmp.height / 2 - 5, 3, 10), 'право').toBeGreaterThan(120);
      expect(alpha(bmp.width / 2 - 10, 0, 20, 3), 'верх').toBeGreaterThan(120);
      expect(alpha(0, bmp.height / 2 - 5, 3, 10), 'лево').toBeGreaterThan(120);
    }
  } finally { f.remove(); }
});

// снимок элемента не зависит от блоков выше: на экране с масштабом 125% Chrome округляет рамки строк до пикселей
// экрана, а в снимке они целые — раньше сдвиг копился по письму и срезал низ кнопок футера
test('снимок кнопки сторов одинаков с блоками выше и без них', async () => {
  const facts = createBlock('facts', 2, { rows: itemsValue(Array.from({ length: 5 }, (_, i) => ({ t: 'fact', lead: '', text: `Факт ${i + 1}.` }))) });
  const hashOf = async (blocks: ReturnType<typeof createBlock>[]) => {
    const f = await mountEmail({ ...createEmail('vave', 'blank'), blocks });
    try { return (await shoot(f.em.querySelector('.e-ft .app')!, f, { mode: 'whole' })).hash; } finally { f.remove(); }
  };
  expect(await hashOf([facts, createBlock('text', 0), facts, createBlock('footer', 0)])).toBe(await hashOf([createBlock('footer', 0)]));
});
