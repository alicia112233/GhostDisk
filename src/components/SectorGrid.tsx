import { motion } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';

export type SectorPhase = 'scanning' | 'resurrecting' | 'done';

interface Props {
  total: number;
  k: number;
  received: ReadonlySet<number>;
  phase: SectorPhase;
  lastAccepted?: number | null;
}

const HEX = '0123456789ABCDEF';
function randomHex() {
  return HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0];
}

function Flicker() {
  const [v, setV] = useState(randomHex);
  useEffect(() => {
    const t = setInterval(() => setV(randomHex()), 70);
    return () => clearInterval(t);
  }, []);
  return <span className="font-pixel text-lg text-ecto glow-ecto">{v}</span>;
}

/** One cell per sector: read, missing, being rebuilt, or rebuilt. */
export function SectorGrid({ total, k, received, phase, lastAccepted }: Props) {
  if (total === 0) {
    return (
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} className="aspect-square rounded-md border border-dashed border-fog/15" />
        ))}
      </div>
    );
  }
  return (
    <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-9" aria-label={`${received.size} of ${total} sectors read`}>
      {Array.from({ length: total }, (_, i) => {
        const have = received.has(i);
        const parity = i >= k;
        const label = `${parity ? 'P' : 'D'}${(parity ? i - k : i) + 1}`;
        let cls = 'border border-dashed border-fog/25 text-fog/50';
        let content: ReactNode = '?';
        let state = 'missing';
        if (have) {
          cls = parity ? 'bg-phosphor/55 text-void' : 'bg-phosphor text-void';
          content = label;
          state = 'read';
        } else if (phase === 'resurrecting') {
          cls = 'border border-ecto/60 bg-ecto/10';
          content = <Flicker />;
          state = 'rebuilding';
        } else if (phase === 'done') {
          cls = 'bg-ecto text-void shadow-[0_0_14px_rgb(180_140_255/0.7)]';
          content = label;
          state = 'resurrected';
        }
        return (
          <motion.li
            key={i}
            data-state={state}
            aria-label={`Sector ${label}: ${state}`}
            initial={false}
            animate={lastAccepted === i ? { scale: [1, 1.25, 1] } : phase === 'done' && !have ? { scale: [0.6, 1.1, 1] } : {}}
            transition={{ duration: 0.35, delay: phase === 'done' && !have ? (i % 9) * 0.04 : 0 }}
            className={`flex aspect-square items-center justify-center rounded-md font-mono text-[11px] font-bold ${cls}`}
          >
            {content}
          </motion.li>
        );
      })}
    </ol>
  );
}
