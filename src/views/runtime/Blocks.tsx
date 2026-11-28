import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Block } from '../../core/pack';

/** Tiny safe formatter: **bold**, "- " bullets, paragraphs. Never injects HTML. */
function inline(text: string, highlight: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i} className="text-bone">{mark(part.slice(2, -2), highlight)}</strong>;
    }
    return <span key={i}>{mark(part, highlight)}</span>;
  });
}

function mark(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-phosphor/30 px-0.5 text-bone">{text.slice(i, i + q.length)}</mark>
      {mark(text.slice(i + q.length), q)}
    </>
  );
}

function RichText({ text, q }: { text: string; q: string }) {
  const out: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      out.push(
        <ul key={out.length} className="my-2 list-disc space-y-1 pl-5 marker:text-phosphor">
          {bullets.map((b, i) => (
            <li key={i}>{inline(b, q)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const line of text.split('\n')) {
    if (/^\s*[-*] /.test(line)) bullets.push(line.replace(/^\s*[-*] /, ''));
    else {
      flush();
      if (line.trim()) out.push(<p key={out.length} className="my-2">{inline(line, q)}</p>);
    }
  }
  flush();
  return <div className="leading-relaxed text-bone/90">{out}</div>;
}

const TONE = {
  info: 'border-[#4cc9f0]/40 bg-[#4cc9f0]/10',
  warn: 'border-amber/50 bg-amber/10',
  ghost: 'border-ecto/50 bg-ecto/10',
};
const TONE_ICON = { info: 'ℹ️', warn: '⚠️', ghost: '👻' };

function Heading({ children }: { children?: string }) {
  return children ? <h3 className="mb-2 font-pixel text-2xl text-phosphor">{children}</h3> : null;
}

interface Props {
  block: Block;
  q: string;
  checked: Record<string, boolean>;
  onToggle: (key: string) => void;
}

export function BlockView({ block, q, checked, onToggle }: Props) {
  switch (block.type) {
    case 'text':
      return <RichText text={block.text} q={q} />;
    case 'callout':
      return (
        <div className={`flex gap-3 rounded-xl border p-3 ${TONE[block.tone]}`} role="note">
          <span aria-hidden>{TONE_ICON[block.tone]}</span>
          <RichText text={block.text} q={q} />
        </div>
      );
    case 'checklist': {
      const done = block.items.filter((it) => checked[`${block.id}/${it.id}`]).length;
      const pct = block.items.length ? Math.round((done / block.items.length) * 100) : 0;
      return (
        <div>
          <div className="flex items-baseline justify-between">
            <Heading>{block.title}</Heading>
            <span className="font-mono text-xs text-fog">
              {done}/{block.items.length}
            </span>
          </div>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/5" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${block.title ?? 'Checklist'} progress`}>
            <motion.div className="h-full bg-phosphor" animate={{ width: `${pct}%` }} />
          </div>
          <ul className="space-y-1.5">
            {block.items.map((it) => {
              const key = `${block.id}/${it.id}`;
              const on = !!checked[key];
              return (
                <li key={it.id}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition ${on ? 'border-phosphor/40 bg-phosphor/10' : 'border-fog/15 hover:border-fog/35'}`}>
                    <input type="checkbox" className="h-4 w-4 accent-[#39ff88]" checked={on} onChange={() => onToggle(key)} />
                    <span className={on ? 'text-fog line-through' : ''}>{mark(it.label, q)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      );
    }
    case 'schedule':
      return (
        <div>
          <Heading>{block.title}</Heading>
          <ol className="relative space-y-3 border-l border-phosphor/25 pl-5">
            {block.items.map((it, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-phosphor bg-void" aria-hidden />
                <div className="font-mono text-xs text-phosphor">{mark(it.time, q)}</div>
                <div className="font-medium">{mark(it.title, q)}</div>
                {it.place && <div className="text-sm text-fog">📍 {mark(it.place, q)}</div>}
                {it.note && <div className="text-sm text-fog">{mark(it.note, q)}</div>}
              </li>
            ))}
          </ol>
        </div>
      );
    case 'faq':
      return (
        <div>
          <Heading>{block.title}</Heading>
          <div className="space-y-2">
            {block.items.map((it, i) => (
              <details key={i} className="group rounded-lg border border-fog/15 px-3 py-2 open:border-phosphor/30" open={!!q}>
                <summary className="cursor-pointer list-none font-medium">
                  <span className="mr-2 text-phosphor group-open:hidden" aria-hidden>+</span>
                  <span className="mr-2 hidden text-phosphor group-open:inline" aria-hidden>−</span>
                  {mark(it.q, q)}
                </summary>
                <div className="pt-1 text-fog">
                  <RichText text={it.a} q={q} />
                </div>
              </details>
            ))}
          </div>
        </div>
      );
    case 'contacts':
      return (
        <div>
          <Heading>{block.title}</Heading>
          <ul className="grid gap-2 sm:grid-cols-2">
            {block.items.map((it, i) => (
              <li key={i} className="rounded-lg border border-fog/15 p-3">
                <div className="font-medium">{mark(it.name, q)}</div>
                {it.role && <div className="text-xs text-fog">{mark(it.role, q)}</div>}
                <div className="mt-1 font-mono text-sm text-phosphor">{mark(it.detail, q)}</div>
              </li>
            ))}
          </ul>
        </div>
      );
  }
}
