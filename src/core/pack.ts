/**
 * The GhostPack schema: the structured "app" stored on a GhostDisk.
 * Everything read from paper is untrusted, so `validatePack` rebuilds a
 * clean object containing only known fields within size limits.
 */

export const PACK_VERSION = 1;

export interface ChecklistItem {
  id: string;
  label: string;
}
export interface ScheduleItem {
  time: string;
  title: string;
  place?: string;
  note?: string;
}
export interface FaqItem {
  q: string;
  a: string;
}
export interface ContactItem {
  name: string;
  role?: string;
  detail: string;
}

export type CalloutTone = 'info' | 'warn' | 'ghost';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'callout'; tone: CalloutTone; text: string }
  | { type: 'checklist'; id: string; title?: string; items: ChecklistItem[] }
  | { type: 'schedule'; title?: string; items: ScheduleItem[] }
  | { type: 'faq'; title?: string; items: FaqItem[] }
  | { type: 'contacts'; title?: string; items: ContactItem[] };

export type BlockType = Block['type'];
export const BLOCK_TYPES: readonly BlockType[] = ['text', 'callout', 'checklist', 'schedule', 'faq', 'contacts'];

export interface Page {
  id: string;
  title: string;
  icon?: string;
  lang?: string;
  blocks: Block[];
}

export interface GhostPack {
  v: 1;
  title: string;
  subtitle?: string;
  author?: string;
  accent?: string;
  langs?: string[];
  pages: Page[];
}

export const LIMITS = {
  shortText: 120,
  longText: 4000,
  pages: 40,
  blocksPerPage: 40,
  itemsPerBlock: 100,
  langs: 8,
} as const;

export class PackValidationError extends Error {
  constructor(
    public readonly path: string,
    message: string,
  ) {
    super(`${path}: ${message}`);
    this.name = 'PackValidationError';
  }
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function obj(v: unknown, path: string): Obj {
  if (!isObj(v)) throw new PackValidationError(path, 'expected an object');
  return v;
}

function str(v: unknown, path: string, max: number): string {
  if (typeof v !== 'string') throw new PackValidationError(path, 'expected a string');
  if (v.length > max) throw new PackValidationError(path, `longer than ${max} characters`);
  return v;
}

function optStr(v: unknown, path: string, max: number): string | undefined {
  return v === undefined ? undefined : str(v, path, max);
}

function nonEmpty(v: unknown, path: string, max: number): string {
  const s = str(v, path, max);
  if (s.trim().length === 0) throw new PackValidationError(path, 'must not be empty');
  return s;
}

function arr(v: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(v)) throw new PackValidationError(path, 'expected an array');
  if (v.length > max) throw new PackValidationError(path, `more than ${max} entries`);
  return v;
}

const ID_RE = /^[a-z0-9][a-z0-9-_]{0,47}$/i;
function id(v: unknown, path: string): string {
  const s = str(v, path, 48);
  if (!ID_RE.test(s)) throw new PackValidationError(path, 'ids use letters, digits, - and _ only');
  return s;
}

function uniqueIds<T extends { id: string }>(items: T[], path: string): T[] {
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) throw new PackValidationError(path, `duplicate id "${it.id}"`);
    seen.add(it.id);
  }
  return items;
}

/** Drop undefined keys so validated objects compare cleanly and serialize compactly. */
function clean<T extends Obj>(o: T): T {
  for (const key of Object.keys(o)) if (o[key] === undefined) delete o[key];
  return o;
}

const { shortText: S, longText: L, itemsPerBlock: N } = LIMITS;

function block(v: unknown, path: string): Block {
  const b = obj(v, path);
  switch (b.type) {
    case 'text':
      return { type: 'text', text: str(b.text, `${path}.text`, L) };
    case 'callout': {
      const tone = b.tone;
      if (tone !== 'info' && tone !== 'warn' && tone !== 'ghost') {
        throw new PackValidationError(`${path}.tone`, 'expected info, warn or ghost');
      }
      return { type: 'callout', tone, text: str(b.text, `${path}.text`, L) };
    }
    case 'checklist':
      return clean({
        type: 'checklist' as const,
        id: id(b.id, `${path}.id`),
        title: optStr(b.title, `${path}.title`, S),
        items: uniqueIds(
          arr(b.items, `${path}.items`, N).map((it, i) => {
            const o = obj(it, `${path}.items[${i}]`);
            return { id: id(o.id, `${path}.items[${i}].id`), label: str(o.label, `${path}.items[${i}].label`, S * 2) };
          }),
          `${path}.items`,
        ),
      });
    case 'schedule':
      return clean({
        type: 'schedule' as const,
        title: optStr(b.title, `${path}.title`, S),
        items: arr(b.items, `${path}.items`, N).map((it, i) => {
          const p = `${path}.items[${i}]`;
          const o = obj(it, p);
          return clean({
            time: str(o.time, `${p}.time`, 40),
            title: str(o.title, `${p}.title`, S),
            place: optStr(o.place, `${p}.place`, S),
            note: optStr(o.note, `${p}.note`, S * 4),
          });
        }),
      });
    case 'faq':
      return clean({
        type: 'faq' as const,
        title: optStr(b.title, `${path}.title`, S),
        items: arr(b.items, `${path}.items`, N).map((it, i) => {
          const p = `${path}.items[${i}]`;
          const o = obj(it, p);
          return { q: str(o.q, `${p}.q`, S * 3), a: str(o.a, `${p}.a`, L) };
        }),
      });
    case 'contacts':
      return clean({
        type: 'contacts' as const,
        title: optStr(b.title, `${path}.title`, S),
        items: arr(b.items, `${path}.items`, N).map((it, i) => {
          const p = `${path}.items[${i}]`;
          const o = obj(it, p);
          return clean({
            name: str(o.name, `${p}.name`, S),
            role: optStr(o.role, `${p}.role`, S),
            detail: str(o.detail, `${p}.detail`, S * 2),
          });
        }),
      });
    default:
      throw new PackValidationError(`${path}.type`, `unknown block type ${JSON.stringify(b.type)}`);
  }
}

function page(v: unknown, path: string): Page {
  const p = obj(v, path);
  return clean({
    id: id(p.id, `${path}.id`),
    title: nonEmpty(p.title, `${path}.title`, S),
    icon: optStr(p.icon, `${path}.icon`, 8),
    lang: optStr(p.lang, `${path}.lang`, 12),
    blocks: arr(p.blocks, `${path}.blocks`, LIMITS.blocksPerPage).map((b, i) => block(b, `${path}.blocks[${i}]`)),
  });
}

const COLOR_RE = /^#[0-9a-f]{6}$/i;

export function validatePack(input: unknown): GhostPack {
  const p = obj(input, 'pack');
  if (p.v !== PACK_VERSION) throw new PackValidationError('pack.v', `unsupported pack version ${JSON.stringify(p.v)}`);
  const accent = optStr(p.accent, 'pack.accent', 7);
  if (accent !== undefined && !COLOR_RE.test(accent)) throw new PackValidationError('pack.accent', 'expected #rrggbb');
  const langs =
    p.langs === undefined
      ? undefined
      : arr(p.langs, 'pack.langs', LIMITS.langs).map((l, i) => nonEmpty(l, `pack.langs[${i}]`, 12));
  const pages = uniqueIds(
    arr(p.pages, 'pack.pages', LIMITS.pages).map((pg, i) => page(pg, `pack.pages[${i}]`)),
    'pack.pages',
  );
  if (pages.length === 0) throw new PackValidationError('pack.pages', 'a disk needs at least one page');
  return clean({
    v: 1 as const,
    title: nonEmpty(p.title, 'pack.title', S),
    subtitle: optStr(p.subtitle, 'pack.subtitle', S * 2),
    author: optStr(p.author, 'pack.author', S),
    accent,
    langs,
    pages,
  });
}

/** Flattened plain text of a block, used by offline search. */
export function blockText(b: Block): string {
  switch (b.type) {
    case 'text':
    case 'callout':
      return b.text;
    case 'checklist':
      return [b.title, ...b.items.map((i) => i.label)].filter(Boolean).join('\n');
    case 'schedule':
      return [b.title, ...b.items.map((i) => [i.time, i.title, i.place, i.note].filter(Boolean).join(' '))]
        .filter(Boolean)
        .join('\n');
    case 'faq':
      return [b.title, ...b.items.map((i) => `${i.q}\n${i.a}`)].filter(Boolean).join('\n');
    case 'contacts':
      return [b.title, ...b.items.map((i) => [i.name, i.role, i.detail].filter(Boolean).join(' '))]
        .filter(Boolean)
        .join('\n');
  }
}
