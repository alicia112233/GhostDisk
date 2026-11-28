import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

const LINES = [
  'GHOST-BIOS v3.5 (C) 1987-2026 Haunted Systems Inc.',
  'Memory test ......................... 640K OK',
  'Detecting drives ....... A: GhostDisk 1.44M (optical)',
  'Network ............................. NOT REQUIRED',
  'Loading Reed-Solomon resurrection kernel ... OK',
  'Mounting disk library (IndexedDB) .......... OK',
  '',
  'A:\\> GHOSTDISK.EXE',
];

/** Retro boot sequence. Any key, click or tap skips it. */
export function BootScreen({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onDone();
      return;
    }
    if (shown < LINES.length) {
      const t = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 250 : 170);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onDone, 650);
    return () => clearTimeout(t);
  }, [shown, onDone]);

  useEffect(() => {
    const skip = () => onDone();
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [onDone]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex cursor-pointer items-start justify-start bg-void p-6 sm:p-12"
      onClick={onDone}
      exit={{ opacity: 0, scale: 1.04, filter: 'blur(6px)' }}
      transition={{ duration: 0.35 }}
      role="dialog"
      aria-label="Booting GhostDisk. Press any key to skip."
    >
      <pre className="font-pixel text-xl leading-snug text-phosphor glow sm:text-2xl">
        {LINES.slice(0, shown).join('\n')}
        <span className="cursor-blink">█</span>
      </pre>
      <p className="absolute bottom-6 right-6 font-pixel text-lg text-fog">press any key</p>
    </motion.div>
  );
}
