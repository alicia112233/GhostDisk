import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SectorGrid, type SectorPhase } from '../components/SectorGrid';
import { Button, Panel, Stat } from '../components/ui';
import { DiskAssembler, IntegrityError, type Recovery } from '../core/codec';
import { crc32, hex32 } from '../core/crc32';
import type { DiskSource } from '../lib/db';
import { clearSimulatedScan, peekSimulatedScan } from '../lib/handoff';
import { storeRecovery } from '../lib/library';
import { navigate } from '../lib/router';
import { CameraError, type CameraSession, scanImageFile, startCamera } from '../lib/scanner';

type Mode = 'camera' | 'image' | 'simulated';

interface LogLine {
  id: number;
  tone: 'ok' | 'warn' | 'bad' | 'ghost';
  text: string;
}

function useAssembler() {
  const asm = useRef(new DiskAssembler());
  const [state, setState] = useState(asm.current.state);
  const [last, setLast] = useState<number | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const logId = useRef(0);

  const say = useCallback((tone: LogLine['tone'], text: string) => {
    setLog((l) => [{ id: logId.current++, tone, text }, ...l].slice(0, 6));
  }, []);

  const push = useCallback(
    (text: string) => {
      const r = asm.current.push(text);
      switch (r.kind) {
        case 'accepted': {
          const s = asm.current.state;
          const label = r.index >= s.k ? `P${r.index - s.k + 1}` : `D${r.index + 1}`;
          say('ok', `Sector ${label} read (${s.received.length}/${s.k} needed)`);
          setLast(r.index);
          if ('vibrate' in navigator) navigator.vibrate?.(15);
          break;
        }
        case 'rejected':
          if (r.code === 'not-ghostdisk') return; // ordinary QR codes in view are ignored quietly
          say('bad', `Damaged sector rejected: ${r.message}`);
          break;
        case 'foreign':
          say('warn', `Ignored a sector from another disk (${hex32(r.diskId)})`);
          break;
        case 'duplicate':
          return;
      }
      setState(asm.current.state);
    },
    [say],
  );

  const reset = useCallback(() => {
    asm.current.reset();
    setState(asm.current.state);
    setLast(null);
    setLog([]);
  }, []);

  return { asm, state, push, reset, last, log, say };
}

function Viewfinder({ onText, active }: { onText: (t: string) => void; active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngine] = useState<CameraSession['engine'] | null>(null);
  const cb = useRef(onText);
  cb.current = onText;

  useEffect(() => {
    if (!active || !video.current) return;
    let session: CameraSession | null = null;
    let cancelled = false;
    const abort = new AbortController();
    startCamera(video.current, (t) => cb.current(t), abort.signal)
      .then((s) => {
        if (cancelled) s.stop();
        else {
          session = s;
          setEngine(s.engine);
        }
      })
      .catch((e) => {
        if (e instanceof CameraError && e.code === 'aborted') return;
        setError(e instanceof CameraError ? e.message : 'Could not start the camera.');
      });
    return () => {
      cancelled = true;
      abort.abort();
      session?.stop();
    };
  }, [active]);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-phosphor/20 bg-black">
      <video ref={video} className="h-full w-full object-cover" playsInline muted aria-label="Camera preview" />
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="scan-line absolute inset-x-0 h-1/3" />
        {['left-3 top-3 border-l-2 border-t-2', 'right-3 top-3 border-r-2 border-t-2', 'left-3 bottom-3 border-l-2 border-b-2', 'right-3 bottom-3 border-r-2 border-b-2'].map((c) => (
          <span key={c} className={`absolute h-8 w-8 border-phosphor ${c}`} />
        ))}
      </div>
      {engine && (
        <span className="absolute left-3 top-3 ml-10 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-phosphor">
          {engine === 'native' ? 'multi-code detector' : 'zxing sweep'}
        </span>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-6 text-center text-sm text-amber" role="alert">
          {error} You can use “Photo” instead.
        </div>
      )}
    </div>
  );
}

function ResurrectionOverlay({ recovery, k, total, onOpen }: { recovery: Recovery; k: number; total: number; onOpen: () => void }) {
  const [step, setStep] = useState(0);
  const lines = [
    `> ${total - recovery.resurrected.length}/${total} sectors present, ${recovery.resurrected.length} missing`,
    recovery.resurrected.length
      ? `> solving GF(256) Cauchy system for ${k} unknowns...`
      : '> disk intact, no resurrection needed',
    `> rebuilt ${recovery.payload.length} bytes`,
    `> CRC-32 ${hex32(crc(recovery))} ............ MATCH`,
    `> schema check ................... OK`,
    recovery.resurrected.length ? `> ${recovery.resurrected.length} sector(s) RISEN FROM THE DEAD` : '> disk mounted',
  ];
  useEffect(() => {
    if (step >= lines.length) return;
    const t = setTimeout(() => setStep((s) => s + 1), step === 1 ? 700 : 320);
    return () => clearTimeout(t);
  }, [step, lines.length]);
  const done = step >= lines.length;
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="panel capsule p-5" role="status" aria-live="polite">
      <pre className="whitespace-pre-wrap font-pixel text-lg leading-snug text-phosphor">
        {lines.slice(0, step).join('\n')}
        {!done && <span className="cursor-blink">█</span>}
      </pre>
      <AnimatePresence>
        {done && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-4 flex flex-wrap items-center gap-4">
            <h2 className="font-pixel text-4xl text-ecto glow-ecto">{recovery.resurrected.length ? 'DISK RESURRECTED' : 'DISK MOUNTED'}</h2>
            <Button variant="primary" onClick={onOpen} autoFocus>
              Open “{recovery.pack.title}” →
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function crc(r: Recovery) {
  return crc32(r.payload);
}

export function Scanner() {
  const { asm, state, push, reset, last, log, say } = useAssembler();
  const [mode, setMode] = useState<Mode>('camera');
  const [phase, setPhase] = useState<SectorPhase>('scanning');
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [imageProgress, setImageProgress] = useState<string | null>(null);
  const [source, setSource] = useState<DiskSource>('camera');
  const sim = useRef(peekSimulatedScan());
  const fileInput = useRef<HTMLInputElement>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => () => clearSimulatedScan(), []);

  // Virtual scan from Studio: feed surviving sectors in a shuffled order.
  useEffect(() => {
    const s = sim.current;
    if (!s) return;
    setMode('simulated');
    setSource('simulated');
    const order = [...s.frames].sort(() => Math.random() - 0.5);
    let i = 0;
    const t = setInterval(() => {
      if (i >= order.length) {
        clearInterval(t);
        return;
      }
      push(order[i++]);
    }, 140);
    return () => clearInterval(t);
  }, [push]);

  const resurrect = useCallback(() => {
    setFailure(null);
    try {
      const rec = asm.current.recover();
      setPhase('resurrecting');
      setTimeout(() => {
        setPhase('done');
        setRecovery(rec);
        saving.current = storeRecovery(rec, state.k, state.m, source).catch(() => say('bad', 'Could not save to the library'));
      }, 1400);
    } catch (e) {
      setFailure(e instanceof IntegrityError ? e.message : `Recovery failed: ${(e as Error).message}`);
      say('bad', 'Integrity check failed. Nothing was loaded.');
    }
  }, [asm, state.k, state.m, source, say]);

  // Auto-resurrect simulated scans once all surviving sectors are in.
  const simDone = mode === 'simulated' && sim.current && state.received.length === sim.current.frames.length;
  useEffect(() => {
    if (simDone && state.canRecover && phase === 'scanning') {
      const t = setTimeout(resurrect, 500);
      return () => clearTimeout(t);
    }
  }, [simDone, state.canRecover, phase, resurrect]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setMode('image');
    setSource('image');
    for (const f of Array.from(files)) {
      setImageProgress(`Reading ${f.name}…`);
      try {
        await scanImageFile(f, push, {
          shouldStop: () => asm.current.state.missing.length === 0 && asm.current.state.total > 0,
          onProgress: ({ done, total }) => setImageProgress(`Reading ${f.name}: ${Math.round((done / total) * 100)}%`),
        });
      } catch {
        say('bad', `Could not read ${f.name} as an image`);
      }
    }
    setImageProgress(null);
  };

  const received = new Set(state.received);
  const needMore = Math.max(0, state.k - state.received.length);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-6">
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <div>
          <p className="font-pixel text-lg text-ecto">// Ghost Scanner</p>
          <h1 className="font-pixel text-4xl text-bone">Read a disk</h1>
        </div>
        {phase === 'scanning' && (
          <div className="ml-auto flex gap-1 rounded-lg bg-black/30 p-1" role="tablist" aria-label="Input">
            {(['camera', 'image'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setSource(m);
                  if (m === 'image') fileInput.current?.click();
                }}
                className={`rounded-md px-3 py-1.5 text-sm ${mode === m ? 'bg-phosphor/15 text-phosphor' : 'text-fog'}`}
              >
                {m === 'camera' ? 'Camera' : 'Photo'}
              </button>
            ))}
          </div>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          data-testid="image-input"
          aria-label="Choose photos of a GhostDisk"
          onChange={(e) => {
            void onFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <div className="grid gap-5 md:grid-cols-[1.15fr_1fr]">
        <div className="space-y-3">
          {mode === 'camera' && phase === 'scanning' && <Viewfinder onText={push} active />}
          {mode === 'image' && phase === 'scanning' && (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-phosphor/30 bg-black/30 text-fog hover:text-phosphor"
            >
              <span className="font-pixel text-3xl">Drop in photos</span>
              <span className="text-sm">One photo of the whole sheet, or several close-ups</span>
              {imageProgress && <span className="font-mono text-xs text-phosphor">{imageProgress}</span>}
            </button>
          )}
          {mode === 'simulated' && phase === 'scanning' && (
            <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border border-ecto/30 bg-ecto/5 text-center">
              <span className="font-pixel text-3xl text-ecto glow-ecto">Virtual sweep</span>
              <span className="max-w-xs text-sm text-fog">
                Reading the {sim.current?.frames.length} surviving sectors in random order. {sim.current?.torn.length} were torn off.
              </span>
            </div>
          )}
          {phase !== 'scanning' && recovery && (
            <ResurrectionOverlay
              recovery={recovery}
              k={state.k}
              total={state.total}
              onOpen={() => void saving.current.then(() => navigate({ name: 'disk', id: hex32(recovery.diskId) }))}
            />
          )}
          {phase === 'resurrecting' && (
            <div className="panel flex aspect-[4/3] items-center justify-center">
              <motion.span
                className="font-pixel text-4xl text-ecto glow-ecto"
                animate={{ opacity: [0.3, 1, 0.3], letterSpacing: ['0.1em', '0.3em', '0.1em'] }}
                transition={{ duration: 1.2, repeat: Infinity }}
              >
                RESURRECTING
              </motion.span>
            </div>
          )}
          <ul className="space-y-1 font-mono text-xs" aria-live="polite" aria-label="Scan log">
            {log.map((l) => (
              <li
                key={l.id}
                className={{ ok: 'text-phosphor', warn: 'text-amber', bad: 'text-blood', ghost: 'text-ecto' }[l.tone]}
              >
                {l.text}
              </li>
            ))}
          </ul>
        </div>

        <Panel>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Read" value={`${state.received.length}/${state.total || '?'}`} tone="phosphor" />
            <Stat label="Need" value={state.total ? needMore : '?'} tone={needMore ? 'amber' : 'phosphor'} />
            <Stat label="Rejected" value={state.rejected} tone={state.rejected ? 'amber' : 'bone'} />
          </div>
          <div className="mt-4">
            <SectorGrid total={state.total} k={state.k} received={received} phase={phase} lastAccepted={last} />
          </div>
          <p className="mt-3 text-sm text-fog">
            {state.total === 0
              ? 'Point the camera at any code on a GhostDisk. Order does not matter.'
              : state.canRecover
                ? state.missing.length
                  ? `Enough sectors. ${state.missing.length} missing sector(s) can be resurrected.`
                  : 'Every sector read. Disk intact.'
                : `Keep sweeping: ${needMore} more sector(s) needed. Any ${needMore} will do.`}
          </p>
          {failure && (
            <p className="mt-2 rounded-lg bg-blood/10 p-2 text-sm text-blood" role="alert">
              {failure}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {phase === 'scanning' && (
              <Button variant="ecto" disabled={!state.canRecover} onClick={resurrect} className="flex-1" data-testid="resurrect">
                {state.missing.length && state.canRecover ? '👻 Resurrect disk' : 'Mount disk'}
              </Button>
            )}
            <Button
              onClick={() => {
                reset();
                setPhase('scanning');
                setRecovery(null);
                setFailure(null);
                sim.current = null;
                if (mode === 'simulated') setMode('camera');
              }}
            >
              Reset
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
