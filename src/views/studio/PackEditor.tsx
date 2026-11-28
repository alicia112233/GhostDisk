import { type ReactNode, useState } from 'react';
import { BLOCK_TYPES, type Block, type BlockType, type CalloutTone, type GhostPack, type Page } from '../../core/pack';
import { Button } from '../../components/ui';
import { itemsToText, LINE_HINT, type ListBlock, newBlock, textToItems, uniqueSlugs } from './lineFormat';

const ACCENTS = ['#39ff88', '#b48cff', '#ffb347', '#ff5470', '#4cc9f0', '#f4f1ea'];
const BLOCK_LABEL: Record<BlockType, string> = {
  text: 'Text',
  callout: 'Callout',
  checklist: 'Checklist',
  schedule: 'Schedule',
  faq: 'FAQ',
  contacts: 'Contacts',
};

const input =
  'w-full rounded-lg border border-fog/20 bg-black/30 px-3 py-2 text-sm text-bone placeholder:text-fog/50 focus:border-phosphor/60 focus:outline-none';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[11px] uppercase tracking-widest text-fog">{label}</span>
      {children}
    </label>
  );
}

function ListEditor({ block, onChange }: { block: ListBlock; onChange: (b: Block) => void }) {
  // Local text so half-typed lines are not normalised away while editing.
  const [text, setText] = useState(() => itemsToText(block));
  return (
    <Field label={LINE_HINT[block.type]}>
      <textarea
        className={`${input} min-h-28 font-mono text-xs`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(textToItems(block, e.target.value));
        }}
      />
    </Field>
  );
}

function BlockEditor({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  switch (block.type) {
    case 'text':
      return <textarea className={`${input} min-h-24`} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} aria-label="Text" />;
    case 'callout':
      return (
        <div className="space-y-2">
          <div className="flex gap-1" role="radiogroup" aria-label="Callout tone">
            {(['info', 'warn', 'ghost'] as CalloutTone[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={block.tone === t}
                onClick={() => onChange({ ...block, tone: t })}
                className={`rounded-md px-2 py-1 font-mono text-xs ${block.tone === t ? 'bg-phosphor/20 text-phosphor' : 'text-fog hover:text-bone'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <textarea className={`${input} min-h-16`} value={block.text} onChange={(e) => onChange({ ...block, text: e.target.value })} aria-label="Callout text" />
        </div>
      );
    default:
      return (
        <div className="space-y-2">
          <input
            className={input}
            placeholder="Heading (optional)"
            aria-label="Block heading"
            value={block.title ?? ''}
            onChange={(e) => onChange({ ...block, title: e.target.value || undefined } as Block)}
          />
          <ListEditor block={block} onChange={onChange} />
        </div>
      );
  }
}

function PageEditor({
  page,
  index,
  count,
  langs,
  onChange,
  onMove,
  onRemove,
  allChecklistIds,
}: {
  page: Page;
  index: number;
  count: number;
  langs: string[];
  onChange: (p: Page) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  allChecklistIds: string[];
}) {
  const setBlock = (i: number, b: Block) => onChange({ ...page, blocks: page.blocks.map((x, j) => (j === i ? b : x)) });
  return (
    <details className="group rounded-xl border border-fog/15 bg-black/20" open={index === 0}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5">
        <span className="text-lg" aria-hidden>
          {page.icon ?? '📄'}
        </span>
        <span className="flex-1 truncate font-medium">{page.title || 'Untitled page'}</span>
        {page.lang && <span className="rounded bg-white/5 px-1.5 font-mono text-[10px] text-fog">{page.lang}</span>}
        <span className="font-mono text-[10px] text-fog">{page.blocks.length} blocks</span>
        <span className="text-fog transition group-open:rotate-90" aria-hidden>
          ▸
        </span>
      </summary>
      <div className="space-y-3 border-t border-fog/10 p-3">
        <div className="grid grid-cols-[1fr_4.5rem_5rem] gap-2">
          <Field label="Page title">
            <input className={input} value={page.title} onChange={(e) => onChange({ ...page, title: e.target.value })} />
          </Field>
          <Field label="Icon">
            <input className={input} value={page.icon ?? ''} maxLength={8} onChange={(e) => onChange({ ...page, icon: e.target.value || undefined })} />
          </Field>
          <Field label="Lang">
            <select className={input} value={page.lang ?? ''} onChange={(e) => onChange({ ...page, lang: e.target.value || undefined })}>
              <option value="">all</option>
              {langs.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {page.blocks.map((b, i) => (
          <div key={i} className="rounded-lg border border-fog/10 p-2.5">
            <div className="mb-2 flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-widest text-phosphor">{BLOCK_LABEL[b.type]}</span>
              <button
                type="button"
                className="ml-auto font-mono text-xs text-fog hover:text-bone disabled:opacity-30"
                disabled={i === 0}
                onClick={() => {
                  const blocks = [...page.blocks];
                  [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]];
                  onChange({ ...page, blocks });
                }}
                aria-label="Move block up"
              >
                ↑
              </button>
              <button
                type="button"
                className="font-mono text-xs text-blood/80 hover:text-blood"
                onClick={() => onChange({ ...page, blocks: page.blocks.filter((_, j) => j !== i) })}
                aria-label={`Remove ${BLOCK_LABEL[b.type]} block`}
              >
                ✕
              </button>
            </div>
            <BlockEditor block={b} onChange={(nb) => setBlock(i, nb)} />
          </div>
        ))}

        <div className="flex flex-wrap gap-1.5">
          {BLOCK_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onChange({ ...page, blocks: [...page.blocks, newBlock(t, allChecklistIds)] })}
              className="rounded-md border border-dashed border-fog/25 px-2 py-1 font-mono text-[11px] text-fog hover:border-phosphor/50 hover:text-phosphor"
            >
              + {BLOCK_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="flex gap-2 border-t border-fog/10 pt-2">
          <Button className="px-2 py-1 text-xs" disabled={index === 0} onClick={() => onMove(-1)}>
            Move up
          </Button>
          <Button className="px-2 py-1 text-xs" disabled={index === count - 1} onClick={() => onMove(1)}>
            Move down
          </Button>
          <Button variant="danger" className="ml-auto px-2 py-1 text-xs" disabled={count === 1} onClick={onRemove}>
            Delete page
          </Button>
        </div>
      </div>
    </details>
  );
}

export function PackEditor({ pack, onChange }: { pack: GhostPack; onChange: (p: GhostPack) => void }) {
  const langs = pack.langs ?? [];
  const checklistIds = pack.pages.flatMap((p) => p.blocks.flatMap((b) => (b.type === 'checklist' ? [b.id] : [])));
  const setPage = (i: number, p: Page) => onChange({ ...pack, pages: pack.pages.map((x, j) => (j === i ? p : x)) });

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Disk title">
          <input className={input} value={pack.title} onChange={(e) => onChange({ ...pack, title: e.target.value })} />
        </Field>
        <Field label="Subtitle">
          <input className={input} value={pack.subtitle ?? ''} onChange={(e) => onChange({ ...pack, subtitle: e.target.value || undefined })} />
        </Field>
        <Field label="Author">
          <input className={input} value={pack.author ?? ''} onChange={(e) => onChange({ ...pack, author: e.target.value || undefined })} />
        </Field>
        <Field label="Languages (comma separated)">
          <input
            className={input}
            placeholder="en, es"
            defaultValue={langs.join(', ')}
            onBlur={(e) => {
              const list = [...new Set(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 8);
              onChange({ ...pack, langs: list.length ? list : undefined });
            }}
          />
        </Field>
      </div>
      <div>
        <span className="mb-1 block font-mono text-[11px] uppercase tracking-widest text-fog">Label colour</span>
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Label colour">
          {ACCENTS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={pack.accent === c}
              aria-label={c}
              onClick={() => onChange({ ...pack, accent: c })}
              className={`h-7 w-7 rounded-md border-2 ${pack.accent === c ? 'border-bone' : 'border-transparent'}`}
              style={{ background: c }}
            />
          ))}
          <input
            type="color"
            aria-label="Custom label colour"
            value={pack.accent ?? '#39ff88'}
            onChange={(e) => onChange({ ...pack, accent: e.target.value })}
            className="h-7 w-10 cursor-pointer rounded bg-transparent"
          />
        </div>
      </div>

      <div className="space-y-2">
        {pack.pages.map((p, i) => (
          <PageEditor
            key={`${i}-${p.id}`}
            page={p}
            index={i}
            count={pack.pages.length}
            langs={langs}
            allChecklistIds={checklistIds}
            onChange={(np) => setPage(i, np)}
            onMove={(dir) => {
              const pages = [...pack.pages];
              [pages[i], pages[i + dir]] = [pages[i + dir], pages[i]];
              onChange({ ...pack, pages });
            }}
            onRemove={() => onChange({ ...pack, pages: pack.pages.filter((_, j) => j !== i) })}
          />
        ))}
        <Button
          className="w-full border-dashed"
          onClick={() => {
            const [id] = uniqueSlugs([`page-${pack.pages.length + 1}`], 'page').filter((s) => !pack.pages.some((p) => p.id === s));
            onChange({ ...pack, pages: [...pack.pages, { id: id ?? `page-${Date.now() % 100000}`, title: 'New page', icon: '✨', blocks: [newBlock('text', [])] }] });
          }}
        >
          + Add page
        </Button>
      </div>
    </div>
  );
}
