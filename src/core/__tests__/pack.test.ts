import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { blockText, PackValidationError, validatePack } from '../pack';
import { TEMPLATES } from '../templates';
import { packArb } from './arbitraries';

describe('validatePack', () => {
  it('accepts every template', () => {
    for (const t of TEMPLATES) expect(validatePack(t.pack)).toEqual(t.pack);
  });

  it('Property: validation is idempotent', () => {
    fc.assert(
      fc.property(packArb, (p) => {
        expect(validatePack(validatePack(p))).toEqual(validatePack(p));
      }),
    );
  });

  it('Property: survives a JSON round trip', () => {
    fc.assert(
      fc.property(packArb, (p) => {
        expect(validatePack(JSON.parse(JSON.stringify(p)))).toEqual(validatePack(p));
      }),
    );
  });

  it('strips unknown fields such as injected scripts', () => {
    const p = validatePack({ v: 1, title: 'x', onload: 'alert(1)', pages: [{ id: 'a', title: 'A', blocks: [], html: '<script>' }] });
    expect(p).not.toHaveProperty('onload');
    expect(p.pages[0]).not.toHaveProperty('html');
  });

  it.each([
    ['null', null],
    ['wrong version', { v: 2, title: 'x', pages: [{ id: 'a', title: 'A', blocks: [] }] }],
    ['no pages', { v: 1, title: 'x', pages: [] }],
    ['blank title', { v: 1, title: '   ', pages: [{ id: 'a', title: 'A', blocks: [] }] }],
    ['bad color', { v: 1, title: 'x', accent: 'red', pages: [{ id: 'a', title: 'A', blocks: [] }] }],
    ['bad id', { v: 1, title: 'x', pages: [{ id: '../etc', title: 'A', blocks: [] }] }],
    ['dup page id', { v: 1, title: 'x', pages: [{ id: 'a', title: 'A', blocks: [] }, { id: 'a', title: 'B', blocks: [] }] }],
    ['unknown block', { v: 1, title: 'x', pages: [{ id: 'a', title: 'A', blocks: [{ type: 'iframe' }] }] }],
    ['huge text', { v: 1, title: 'x', pages: [{ id: 'a', title: 'A', blocks: [{ type: 'text', text: 'x'.repeat(5000) }] }] }],
  ])('rejects %s', (_name, input) => {
    expect(() => validatePack(input)).toThrow(PackValidationError);
  });

  it('blockText includes searchable content', () => {
    expect(blockText({ type: 'faq', items: [{ q: 'Where?', a: 'Hall' }] })).toContain('Hall');
  });
});
