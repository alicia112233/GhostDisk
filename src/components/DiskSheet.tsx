import { motion } from 'motion/react';
import { hex32 } from '../core/crc32';
import type { GhostPack } from '../core/pack';
import { PixelFloppy } from './PixelFloppy';
import { QrCode } from './QrCode';

interface Props {
  pack: GhostPack;
  frames: string[];
  diskId: number;
  k: number;
  m: number;
  torn?: ReadonlySet<number>;
  onToggleTear?: (index: number) => void;
}

export function gridColumns(n: number): number {
  if (n <= 9) return 3;
  if (n <= 16) return 4;
  if (n <= 25) return 5;
  return 6;
}

/**
 * The printable GhostDisk: an A4 "floppy" with a label and a grid of sectors.
 * In tear mode each sector can be clicked to rip it off the virtual page.
 */
export function DiskSheet({ pack, frames, diskId, k, m, torn, onToggleTear }: Props) {
  const accent = pack.accent ?? '#39ff88';
  const cols = gridColumns(frames.length);
  return (
    <div
      className="print-sheet mx-auto flex aspect-[210/297] w-full max-w-[794px] flex-col overflow-hidden rounded-sm bg-[#f4f1ea] p-[4%] text-[#111] shadow-[0_30px_80px_-30px_rgb(57_255_136/0.45)]"
      data-testid="disk-sheet"
    >
      <header className="flex items-center gap-[3%] border-b-2 border-dashed border-black/30 pb-[2.5%]">
        <PixelFloppy accent={accent} size={56} glow={false} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-[clamp(10px,1.6vw,14px)] uppercase tracking-[0.2em] text-black/55">GhostDisk · offline app</p>
          <h2 className="truncate font-pixel text-[clamp(20px,4vw,38px)] leading-none">{pack.title}</h2>
          {pack.subtitle && <p className="truncate text-[clamp(9px,1.5vw,13px)] text-black/70">{pack.subtitle}</p>}
        </div>
        <div className="shrink-0 text-right font-mono text-[clamp(7px,1.2vw,10px)] leading-tight text-black/60">
          <div>ID {hex32(diskId)}</div>
          <div>
            {k} data + {m} parity
          </div>
          <div className="font-bold" style={{ color: '#0a7d3c' }}>
            Lose up to {m}
          </div>
        </div>
      </header>

      <ol
        className="mt-[3%] grid flex-1 content-start gap-[1.6%]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        aria-label={`${frames.length} sectors`}
      >
        {frames.map((f, i) => {
          const isTorn = torn?.has(i) ?? false;
          const parity = i >= k;
          const label = `${parity ? 'P' : 'D'}${(parity ? i - k : i) + 1}`;
          const body = (
            <>
              <QrCode text={f} label={`Sector ${label}`} className="block w-full" />
              <span className="mt-0.5 flex justify-between font-mono text-[clamp(6px,1vw,9px)] text-black/55">
                <span>{String(i + 1).padStart(2, '0')}/{frames.length}</span>
                <span>{label}</span>
              </span>
            </>
          );
          return (
            <li key={i} className="relative border border-dashed border-black/20 p-[6%]" data-torn={isTorn || undefined}>
              {onToggleTear ? (
                <button
                  type="button"
                  onClick={() => onToggleTear(i)}
                  aria-pressed={isTorn}
                  aria-label={`${isTorn ? 'Restore' : 'Tear off'} sector ${label}`}
                  className="block w-full cursor-pointer"
                >
                  <motion.div
                    animate={isTorn ? { opacity: 0.08, rotate: -6, y: 6, scale: 0.94 } : { opacity: 1, rotate: 0, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    className={isTorn ? 'torn' : ''}
                  >
                    {body}
                  </motion.div>
                </button>
              ) : (
                body
              )}
              {isTorn && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-pixel text-[clamp(10px,2vw,18px)] text-[#b0002a]">
                  TORN
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <footer className="mt-[2%] border-t-2 border-dashed border-black/30 pt-[2%] text-[clamp(7px,1.25vw,11px)] leading-snug text-black/70">
        <strong>How to read:</strong> open the GhostDisk reader, tap <em>Scan</em>, sweep the camera over the codes in any order.
        No internet needed. Any {k} of these {frames.length} codes rebuild the whole disk.
      </footer>
    </div>
  );
}
