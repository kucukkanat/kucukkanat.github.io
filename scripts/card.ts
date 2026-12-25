// The 1200×630 picture that LinkedIn, Slack and others show when a page is shared.
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const files = join(import.meta.dir, '../node_modules/@fontsource/barlow/files');
const font = async (subset: string, weight: 400 | 500) => ({
  name: subset, weight, style: 'normal' as const, data: await Bun.file(join(files, `barlow-${subset}-${weight}-normal.woff`)).arrayBuffer(),
});
const fonts = await Promise.all([font('latin', 400), font('latin', 500), font('latin-ext', 400), font('latin-ext', 500)]);

type Style = Record<string, string | number>;
const box = (style: Style, children?: unknown) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export async function card(title: string, below: string, year: string): Promise<Uint8Array> {
  const ticks = Array.from({ length: 61 }, (_, i) =>
    box({ position: 'absolute', left: i * 20, bottom: 0, width: 2, height: i % 5 === 0 ? 34 : 20, background: '#fff', opacity: 0.35 + 0.65 * (1 - Math.abs(i - 30) / 30) }));
  const svg = await satori(box({ width: 1200, height: 630, flexDirection: 'column', background: '#fff', color: '#000', fontFamily: 'latin, latin-ext' }, [
    box({ flexDirection: 'column', flexGrow: 1, justifyContent: 'center', padding: '0 72px' }, [
      box({ fontSize: title.length > 40 ? 72 : 96, fontWeight: 500, lineHeight: 1.08, letterSpacing: '-0.02em' }, title),
      box({ marginTop: 28, fontSize: 36, lineHeight: 1.35, maxWidth: 940 }, below),
    ]),
    box({ position: 'relative', height: 150, width: 1200, background: '#000', color: '#fff', justifyContent: 'center' }, [
      ...ticks,
      box({ position: 'absolute', top: 0, left: 597, width: 6, height: 30, background: '#ff3b24' }),
      box({ marginTop: 42, fontSize: 44, fontWeight: 500 }, year || 'kucukkanat.com'),
    ]),
  ]) as never, { width: 1200, height: 630, fonts });
  return new Resvg(svg).render().asPng();
}
