import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { validatePack } from '../../core/pack';
import { itemsToText, slug, textToItems, uniqueSlugs } from './lineFormat';

const field = fc.string({ minLength: 1, maxLength: 20 }).filter((s) => !/[|\n]|::/.test(s) && s.trim() === s && s.length > 0);

describe('Studio line format', () => {
  it('slugs are valid pack ids', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(slug(s, 'x')).toMatch(/^[a-z0-9][a-z0-9-]*$/);
      }),
    );
  });

  it('unique slugs never collide', () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom('a', 'A', 'b', '', '!!'), { maxLength: 20 }), (labels) => {
        const ids = uniqueSlugs(labels, 'i');
        expect(new Set(ids).size).toBe(ids.length);
      }),
    );
  });

  it('Property: schedule text round-trips', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ time: field, title: field, place: field }), { maxLength: 6 }), (items) => {
        const b = { type: 'schedule' as const, items };
        expect(textToItems(b, itemsToText(b)).items).toEqual(items);
      }),
    );
  });

  it('checklist output always validates', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ maxLength: 30 }), { maxLength: 10 }), (labels) => {
        const b = textToItems({ type: 'checklist', id: 'c', items: [] }, labels.join('\n'));
        expect(() => validatePack({ v: 1, title: 't', pages: [{ id: 'p', title: 'P', blocks: [b] }] })).not.toThrow();
      }),
    );
  });

  it('faq splits on the first ::', () => {
    const b = textToItems({ type: 'faq', items: [] }, 'Time? :: 10:00 :: sharp');
    expect(b.items).toEqual([{ q: 'Time?', a: '10:00 :: sharp' }]);
  });
});
