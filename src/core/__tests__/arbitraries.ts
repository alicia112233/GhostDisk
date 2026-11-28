import fc from 'fast-check';
import type { Block, GhostPack, Page } from '../pack';

const text = (max: number) => fc.string({ unit: 'grapheme', maxLength: max });
const nonEmptyText = (max: number) =>
  fc.string({ unit: 'grapheme', minLength: 1, maxLength: max }).filter((s) => s.trim().length > 0);
const ident = fc.stringMatching(/^[a-z0-9][a-z0-9_-]{0,11}$/);

function uniqueById<T extends { id: string }>(arb: fc.Arbitrary<T>, max: number) {
  return fc.uniqueArray(arb, { selector: (x) => x.id, maxLength: max });
}

export const blockArb: fc.Arbitrary<Block> = fc.oneof(
  fc.record({ type: fc.constant('text' as const), text: text(200) }),
  fc.record({ type: fc.constant('callout' as const), tone: fc.constantFrom('info' as const, 'warn' as const, 'ghost' as const), text: text(100) }),
  fc.record(
    {
      type: fc.constant('checklist' as const),
      id: ident,
      title: text(30),
      items: uniqueById(fc.record({ id: ident, label: text(40) }), 8),
    },
    { requiredKeys: ['type', 'id', 'items'] },
  ),
  fc.record(
    {
      type: fc.constant('schedule' as const),
      title: text(30),
      items: fc.array(
        fc.record({ time: text(8), title: text(40), place: text(20), note: text(60) }, { requiredKeys: ['time', 'title'] }),
        { maxLength: 6 },
      ),
    },
    { requiredKeys: ['type', 'items'] },
  ),
  fc.record(
    { type: fc.constant('faq' as const), title: text(30), items: fc.array(fc.record({ q: text(60), a: text(120) }), { maxLength: 5 }) },
    { requiredKeys: ['type', 'items'] },
  ),
  fc.record(
    {
      type: fc.constant('contacts' as const),
      title: text(30),
      items: fc.array(fc.record({ name: text(30), role: text(20), detail: text(40) }, { requiredKeys: ['name', 'detail'] }), {
        maxLength: 4,
      }),
    },
    { requiredKeys: ['type', 'items'] },
  ),
);

export const pageArb: fc.Arbitrary<Page> = fc.record(
  {
    id: ident,
    title: nonEmptyText(30),
    icon: fc.constantFrom('👻', '📼', '💾', 'A'),
    lang: fc.constantFrom('en', 'es', 'mi', 'zh'),
    blocks: fc.array(blockArb, { maxLength: 5 }),
  },
  { requiredKeys: ['id', 'title', 'blocks'] },
);

export const packArb: fc.Arbitrary<GhostPack> = fc.record(
  {
    v: fc.constant(1 as const),
    title: nonEmptyText(40),
    subtitle: text(60),
    author: text(30),
    accent: fc.constantFrom('#39ff88', '#b48cff', '#ffb347', '#00AAFF'),
    langs: fc.uniqueArray(fc.constantFrom('en', 'es', 'mi', 'zh'), { maxLength: 4 }),
    pages: uniqueById(pageArb, 4).filter((p) => p.length > 0),
  },
  { requiredKeys: ['v', 'title', 'pages'] },
);

/** A random subset of `n` indices of size `size`. */
export function subsetArb(n: number, size: number) {
  return fc.shuffledSubarray(
    Array.from({ length: n }, (_, i) => i),
    { minLength: size, maxLength: size },
  );
}
