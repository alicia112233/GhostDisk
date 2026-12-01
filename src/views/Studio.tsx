import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { DiskSheets } from '../components/DiskSheet';
import { Button, Panel, Stat } from '../components/ui';
import { type EncodedDisk, encodePack, packToBytes } from '../core/codec';
import { type GhostPack, validatePack } from '../core/pack';
import { ORIENTATION_PACK, TEMPLATES } from '../core/templates';
import { setSimulatedScan } from '../lib/handoff';
import { storeEncoded } from '../lib/library';
import { href, navigate } from '../lib/router';
import { largestSheet, planSheets } from '../lib/sheetLayout';
import { downloadSheetPngs } from '../lib/sheetPng';
import { PackEditor } from './studio/PackEditor';

const DRAFT_KEY = 'ghostdisk.studio.draft';
const REDUNDANCY = [
  { value: 0.25, label: 'Light', hint: 'lose 1 in 5' },
  { value: 0.5, label: 'Standard', hint: 'lose 1 in 3' },
  { value: 1, label: 'Heavy', hint: 'lose half' },
] as const;

function loadDraft(): GhostPack {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return validatePack(JSON.parse(raw));
  } catch {
    /* fall through to the demo pack */
  }
  return ORIENTATION_PACK;
}

type Encoded = { ok: true; disk: EncodedDisk; compressed: number; pack: GhostPack } | { ok: false; error: string };

export function Studio() {
  const [draft, setDraft] = useState<GhostPack>(loadDraft);
  const [rev, setRev] = useState(0);
  const [redundancy, setRedundancy] = useState<number>(0.5);
  const [tab, setTab] = useState<'form' | 'json'>('form');
  const [json, setJson] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [torn, setTorn] = useState<Set<number>>(new Set());
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    setSaved(false);
  }, [draft]);

  const encoded: Encoded = useMemo(() => {
    try {
      const pack = validatePack(draft);
      const disk = encodePack(pack, { redundancy });
      return { ok: true, disk, compressed: packToBytes(pack).compressed.length, pack };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, [draft, redundancy]);

  const total = encoded.ok ? encoded.disk.frames.length : 0;
  const sheets = useMemo(() => planSheets(total), [total]);
  useEffect(() => setTorn(new Set()), [total, encoded.ok && encoded.disk.diskId]);

  const replace = (p: GhostPack) => {
    setDraft(p);
    setRev((r) => r + 1);
  };

  const randomTear = () => {
    if (!encoded.ok) return;
    const idx = Array.from({ length: total }, (_, i) => i);
    // Tear a contiguous strip (like a real rip), as wide as the disk can survive.
    const start = Math.floor(Math.random() * total);
    setTorn(new Set(idx.slice(0, encoded.disk.m).map((i) => (start + i) % total)));
  };

  const simulateScan = () => {
    if (!encoded.ok) return;
    const remaining = encoded.disk.frames.filter((_, i) => !torn.has(i));
    setSimulatedScan({ frames: remaining, total, torn: [...torn] });
    navigate({ name: 'scan' });
  };

  const tooDamaged = encoded.ok && torn.size > encoded.disk.m;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-6">
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div>
          <p className="font-pixel text-lg text-ecto">// GhostDisk Studio</p>
          <h1 className="font-pixel text-4xl text-bone">Burn a disk</h1>
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-fog">
          Template
          <select
            className="rounded-lg border border-fog/20 bg-black/30 px-2 py-1.5 text-bone"
            value=""
            onChange={(e) => {
              const t = TEMPLATES.find((x) => x.id === e.target.value);
              if (t) replace(structuredClone(t.pack));
            }}
          >
            <option value="">Load…</option>
            {TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="space-y-4 print:hidden">
          <Panel>
            <div className="mb-4 flex gap-1 rounded-lg bg-black/30 p-1" role="tablist">
              {(['form', 'json'] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  onClick={() => {
                    if (t === 'json') setJson(JSON.stringify(draft, null, 2));
                    setJsonError(null);
                    setTab(t);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-sm ${tab === t ? 'bg-phosphor/15 text-phosphor' : 'text-fog'}`}
                >
                  {t === 'form' ? 'Editor' : 'JSON'}
                </button>
              ))}
            </div>
            {tab === 'form' ? (
              <PackEditor key={rev} pack={draft} onChange={setDraft} />
            ) : (
              <div className="space-y-2">
                <textarea
                  className="min-h-[28rem] w-full rounded-lg border border-fog/20 bg-black/40 p-3 font-mono text-xs text-bone"
                  value={json}
                  onChange={(e) => setJson(e.target.value)}
                  aria-label="Pack JSON"
                  spellCheck={false}
                />
                {jsonError && <p className="text-sm text-blood" role="alert">{jsonError}</p>}
                <Button
                  variant="primary"
                  onClick={() => {
                    try {
                      replace(validatePack(JSON.parse(json)));
                      setJsonError(null);
                      setTab('form');
                    } catch (e) {
                      setJsonError((e as Error).message);
                    }
                  }}
                >
                  Apply JSON
                </Button>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="print:hidden">
            {encoded.ok ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Stat label="App size" value={`${(encoded.disk.rawBytes / 1024).toFixed(1)}K`} />
                  <Stat label="Compressed" value={`${(encoded.compressed / 1024).toFixed(1)}K`} tone="phosphor" />
                  <Stat label="Sectors" value={`${encoded.disk.k}+${encoded.disk.m}`} />
                  <Stat label="Tear-proof" value={`${encoded.disk.m} codes`} tone="ecto" />
                </div>
                {sheets.length > 1 && (
                  <p className="mt-3 text-sm text-fog" data-testid="sheet-summary">
                    This disk needs {sheets.length} A4 sheets.{' '}
                    {largestSheet(sheets) <= encoded.disk.m ? (
                      <span className="text-ecto">Losing any one whole sheet is survivable.</span>
                    ) : (
                      <span className="text-amber">
                        Losing a whole sheet ({largestSheet(sheets)} codes) is more than the {encoded.disk.m} it can rebuild. Choose Heavy redundancy to survive that.
                      </span>
                    )}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-widest text-fog">Redundancy</span>
                  <div className="flex gap-1 rounded-lg bg-black/30 p-1" role="radiogroup" aria-label="Redundancy">
                    {REDUNDANCY.map((r) => (
                      <button
                        key={r.value}
                        type="button"
                        role="radio"
                        aria-checked={redundancy === r.value}
                        onClick={() => setRedundancy(r.value)}
                        className={`rounded-md px-2.5 py-1 text-xs ${redundancy === r.value ? 'bg-ecto/20 text-ecto' : 'text-fog hover:text-bone'}`}
                        title={r.hint}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => window.print()}>
                    🖨 Print disk
                  </Button>
                  <Button
                    onClick={async () => {
                      const { disk, pack } = encoded;
                      const base = `ghostdisk-${pack.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
                      await downloadSheetPngs(pack, disk.frames, disk.diskId, disk.k, disk.m, base);
                    }}
                  >
                    {sheets.length > 1 ? `Download ${sheets.length} PNGs` : 'Download PNG'}
                  </Button>
                  <Button
                    onClick={async () => {
                      await storeEncoded(encoded.pack, encoded.disk);
                      setSaved(true);
                    }}
                  >
                    {saved ? 'Saved ✓' : 'Save to library'}
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-sm text-blood" role="alert">
                This disk can't be burned yet: {encoded.error}
              </p>
            )}
          </Panel>

          {encoded.ok && (
            <>
              <Panel className="capsule print:hidden">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-pixel text-2xl text-ecto glow-ecto">Resurrection test</h2>
                    <p className="text-sm text-fog">
                      Tap codes on the sheet to tear them off, then scan what is left. Up to {encoded.disk.m} can go missing.
                    </p>
                  </div>
                  <span
                    className={`font-pixel text-2xl ${tooDamaged ? 'text-blood' : torn.size ? 'text-amber' : 'text-fog'}`}
                    aria-live="polite"
                    data-testid="torn-count"
                  >
                    {torn.size}/{encoded.disk.m} torn
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={randomTear}>Rip a strip</Button>
                  {sheets.length > 1 &&
                    sheets.map((s, n) => (
                      <Button key={n} onClick={() => setTorn(new Set(s))}>
                        Lose sheet {n + 1}
                      </Button>
                    ))}
                  <Button onClick={() => setTorn(new Set())} disabled={torn.size === 0}>
                    Mend
                  </Button>
                  <Button variant="ecto" onClick={simulateScan} className="ml-auto">
                    Scan what's left →
                  </Button>
                </div>
                {tooDamaged && (
                  <p className="mt-2 text-sm text-blood">
                    Too much damage: the scanner will refuse to guess. That is the point. Try it.
                  </p>
                )}
              </Panel>

              <motion.div layout>
                <DiskSheets
                  pack={encoded.pack}
                  frames={encoded.disk.frames}
                  diskId={encoded.disk.diskId}
                  k={encoded.disk.k}
                  m={encoded.disk.m}
                  torn={torn}
                  onToggleTear={(i) =>
                    setTorn((prev) => {
                      const next = new Set(prev);
                      if (next.has(i)) next.delete(i);
                      else next.add(i);
                      return next;
                    })
                  }
                />
              </motion.div>
              <p className="text-center font-mono text-xs text-fog print:hidden">
                Print on A4 at 100% scale. Phones read each code from about 15 cm. <a className="underline" href={href({ name: 'scan' })}>Open scanner</a>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
