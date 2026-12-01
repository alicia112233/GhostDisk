import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { PixelFloppy } from '../components/PixelFloppy';
import { Button, LinkButton } from '../components/ui';
import { blockText, type GhostPack } from '../core/pack';
import { getDisk, getProgress, setProgress, type StoredDisk } from '../lib/db';
import { href } from '../lib/router';
import { speakableText, useReadAloud } from '../lib/speech';
import { BlockView } from './runtime/Blocks';

function visiblePages(pack: GhostPack, lang: string | null) {
  return pack.pages.filter((p) => !p.lang || !lang || p.lang === lang);
}

export function Runtime({ id }: { id: string }) {
  const [disk, setDisk] = useState<StoredDisk | null | undefined>(undefined);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [lang, setLang] = useState<string | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([getDisk(id), getProgress(id)]).then(([d, p]) => {
      if (!live) return;
      setDisk(d ?? null);
      setChecked(p);
      if (d) {
        const langs = d.pack.langs ?? [];
        const preferred = langs.find((l) => navigator.language.toLowerCase().startsWith(l.toLowerCase())) ?? langs[0] ?? null;
        setLang(preferred);
      }
    });
    return () => {
      live = false;
    };
  }, [id]);

  const pages = useMemo(() => (disk ? visiblePages(disk.pack, lang) : []), [disk, lang]);
  const page = pages.find((p) => p.id === pageId) ?? pages[0];
  const speech = useReadAloud(page?.lang ?? lang);
  const { stop } = speech;
  // Never keep reading a page that is no longer on screen.
  useEffect(() => stop(), [page?.id, lang, stop]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle || !disk) return [];
    return pages.flatMap((p) =>
      p.blocks
        .map((b, i) => ({ page: p, index: i, text: blockText(b) }))
        .filter((r) => r.text.toLowerCase().includes(needle) || r.page.title.toLowerCase().includes(needle)),
    );
  }, [q, pages, disk]);

  if (disk === undefined) return <p className="p-10 text-center font-pixel text-2xl text-fog">Spinning up disk…</p>;
  if (disk === null) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <PixelFloppy ghost size={80} className="mx-auto" />
        <p className="mt-4 text-fog">This disk is not in your library. Scan it first.</p>
        <LinkButton href={href({ name: 'scan' })} variant="primary" className="mt-4">
          Open scanner
        </LinkButton>
      </div>
    );
  }

  const toggle = (key: string) => {
    const next = { ...checked, [key]: !checked[key] };
    setChecked(next);
    void setProgress(id, next);
  };

  const { pack } = disk;
  const accent = pack.accent ?? '#39ff88';

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <header className="capsule flex items-center gap-4 rounded-2xl p-4" style={{ borderColor: `${accent}55` }}>
        <PixelFloppy accent={accent} size={64} className="shrink-0" />
        <div className="min-w-0 flex-1">
          {/* Wrap rather than truncate: on a phone "Riverside F…" loses the one thing the header is for. */}
          <h1 className="line-clamp-2 font-pixel text-3xl leading-[0.95] text-bone [overflow-wrap:anywhere] sm:text-4xl">{pack.title}</h1>
          {pack.subtitle && <p className="line-clamp-2 text-sm text-fog sm:text-base">{pack.subtitle}</p>}
          <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-[11px] text-fog">
            <span className="text-phosphor">✓ integrity verified</span>
            <span>{disk.frames.length} sectors</span>
            {disk.resurrected > 0 && <span className="text-ecto">👻 {disk.resurrected} resurrected</span>}
            {pack.author && <span>by {pack.author}</span>}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <LinkButton href={href({ name: 'beam', id })} className="min-h-10 px-3 py-1.5 text-xs" aria-label="Beam this disk to another phone">
            Beam
          </LinkButton>
          <LinkButton href={href({ name: 'print', id })} className="hidden px-3 py-1.5 text-xs sm:inline-flex">
            Reprint
          </LinkButton>
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search this disk</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search this disk…"
            className="w-full rounded-xl border border-fog/20 bg-black/30 px-4 py-2.5 text-sm text-bone placeholder:text-fog/60 focus:border-phosphor/60 focus:outline-none"
          />
        </label>
        {(pack.langs?.length ?? 0) > 1 && (
          <div className="flex gap-1 rounded-xl bg-black/30 p-1" role="radiogroup" aria-label="Language">
            {pack.langs!.map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={lang === l}
                onClick={() => {
                  setLang(l);
                  setPageId(null);
                }}
                className={`rounded-lg px-2.5 py-1.5 font-mono text-xs uppercase ${lang === l ? 'bg-phosphor/15 text-phosphor' : 'text-fog'}`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
      </div>

      {q.trim() ? (
        <section className="mt-5 space-y-4" aria-label="Search results">
          <p className="font-mono text-xs text-fog" aria-live="polite">
            {results.length} result{results.length === 1 ? '' : 's'}
          </p>
          {results.map((r) => (
            <div key={`${r.page.id}-${r.index}`} className="panel p-4">
              <button type="button" onClick={() => { setPageId(r.page.id); setQ(''); }} className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ecto hover:underline">
                {r.page.icon} {r.page.title} →
              </button>
              <BlockView block={r.page.blocks[r.index]} q={q.trim()} checked={checked} onToggle={toggle} />
            </div>
          ))}
        </section>
      ) : (
        <>
          <nav className="-mx-4 mt-4 overflow-x-auto px-4" aria-label="Pages">
            <ul className="flex gap-1.5">
              {pages.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setPageId(p.id)}
                    aria-current={p.id === page?.id ? 'page' : undefined}
                    className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm transition ${p.id === page?.id ? 'bg-phosphor text-void' : 'bg-white/5 text-fog hover:text-bone'}`}
                  >
                    {p.icon && <span className="mr-1" aria-hidden>{p.icon}</span>}
                    {p.title}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <AnimatePresence mode="wait">
            {page && (
              <motion.article
                key={page.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18 }}
                className="panel mt-4 space-y-5 p-5"
                aria-label={page.title}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-pixel text-3xl text-bone">{page.title}</h2>
                  {speech.voice && (
                    <Button
                      onClick={() => (speech.speaking ? speech.stop() : speech.speak(speakableText(page)))}
                      aria-pressed={speech.speaking}
                      className="min-h-10 shrink-0 px-3 py-1.5 text-xs"
                    >
                      <span aria-hidden>{speech.speaking ? '■' : '🔊'}</span>
                      {speech.speaking ? 'Stop' : 'Read aloud'}
                    </Button>
                  )}
                </div>
                {speech.failed && (
                  <p className="rounded-lg bg-amber/10 p-2 text-sm text-amber" role="alert">
                    This device's voice for this language isn't working offline. Download it in your phone's text-to-speech
                    settings (often under Accessibility), then try again.
                  </p>
                )}
                {page.blocks.map((b, i) => (
                  <BlockView key={i} block={b} q="" checked={checked} onToggle={toggle} />
                ))}
                {page.blocks.length === 0 && <p className="text-fog">This page is empty.</p>}
              </motion.article>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
