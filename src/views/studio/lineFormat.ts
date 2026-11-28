/**
 * Line-based editing for list blocks. Studio users type one item per line
 * with " | " between fields, which is faster than nested forms on a phone.
 */
import type { Block, BlockType } from '../../core/pack';

export function slug(text: string, fallback: string): string {
  const s = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return s || fallback;
}

export function uniqueSlugs(labels: string[], prefix: string): string[] {
  const used = new Set<string>();
  return labels.map((l, i) => {
    const base = slug(l, `${prefix}${i + 1}`);
    let id = base;
    let n = 2;
    while (used.has(id)) id = `${base}-${n++}`;
    used.add(id);
    return id;
  });
}

const split = (line: string, sep: string) => line.split(sep).map((p) => p.trim());
const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
const opt = (s: string | undefined) => (s ? s : undefined);

export type ListBlock = Extract<Block, { items: unknown[] }>;

export function itemsToText(b: ListBlock): string {
  switch (b.type) {
    case 'checklist':
      return b.items.map((i) => i.label).join('\n');
    case 'schedule':
      return b.items.map((i) => [i.time, i.title, i.place ?? '', i.note ?? ''].join(' | ').replace(/( \| )+$/, '')).join('\n');
    case 'faq':
      return b.items.map((i) => `${i.q} :: ${i.a}`).join('\n');
    case 'contacts':
      return b.items.map((i) => [i.name, i.role ?? '', i.detail].join(' | ')).join('\n');
  }
}

export function textToItems<B extends ListBlock>(b: B, text: string): B {
  switch (b.type) {
    case 'checklist': {
      const labels = lines(text);
      const ids = uniqueSlugs(labels, 'item');
      return { ...b, items: labels.map((label, i) => ({ id: ids[i], label })) };
    }
    case 'schedule':
      return {
        ...b,
        items: lines(text).map((l) => {
          const [time = '', title = '', place, note] = split(l, '|');
          return Object.fromEntries(Object.entries({ time, title, place: opt(place), note: opt(note) }).filter(([, v]) => v !== undefined));
        }),
      } as B;
    case 'faq':
      return {
        ...b,
        items: lines(text).map((l) => {
          const at = l.indexOf('::');
          return at < 0 ? { q: l, a: '' } : { q: l.slice(0, at).trim(), a: l.slice(at + 2).trim() };
        }),
      };
    case 'contacts':
      return {
        ...b,
        items: lines(text).map((l) => {
          const parts = split(l, '|');
          const [name = '', role, detail] = parts.length >= 3 ? parts : [parts[0], undefined, parts[1] ?? ''];
          return opt(role) ? { name, role, detail: detail ?? '' } : { name, detail: detail ?? '' };
        }),
      } as B;
  }
  return b;
}

export const LINE_HINT: Record<ListBlock['type'], string> = {
  checklist: 'One item per line',
  schedule: 'time | title | place | note',
  faq: 'Question :: Answer',
  contacts: 'name | role | how to reach',
};

export function newBlock(type: BlockType, existingIds: string[]): Block {
  switch (type) {
    case 'text':
      return { type, text: 'Write something. **Bold** works, and lines starting with "- " become a list.' };
    case 'callout':
      return { type, tone: 'info', text: 'Important note' };
    case 'checklist': {
      let n = existingIds.length + 1;
      while (existingIds.includes(`list${n}`)) n++;
      return { type, id: `list${n}`, title: 'Checklist', items: [{ id: 'first', label: 'First thing' }] };
    }
    case 'schedule':
      return { type, title: 'Schedule', items: [{ time: '09:00', title: 'Doors open' }] };
    case 'faq':
      return { type, items: [{ q: 'Question?', a: 'Answer.' }] };
    case 'contacts':
      return { type, items: [{ name: 'Help desk', detail: 'Front entrance' }] };
  }
}
