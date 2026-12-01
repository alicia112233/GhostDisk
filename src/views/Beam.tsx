import { useEffect, useRef, useState } from 'react';
import { PixelFloppy } from '../components/PixelFloppy';
import { QrCode } from '../components/QrCode';
import { Button, LinkButton } from '../components/ui';
import { getDisk, type StoredDisk } from '../lib/db';
import { qrMatrix } from '../lib/qr';
import { href } from '../lib/router';
import { sectorLabel } from '../lib/sheetLayout';

/**
 * Time each sector stays on screen. About 1.7 changes per second: slow enough for a
 * ZXing camera sweep to catch every code, and well under the WCAG limit of 3 flashes per second.
 */
export const BEAM_INTERVAL_MS = 600;

/** Screens are read at an angle and through glare, so use the full 4-module quiet zone from the QR spec. */
const BEAM_QUIET = 4;

/** Width of an element in CSS pixels, kept up to date as the window resizes. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  });
  return [ref, width] as const;
}

/** Keep the screen awake while beaming, where the browser allows it. Fails quietly. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let released = false;
    navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (released) void l.release();
        else lock = l;
      })
      .catch(() => {});
    return () => {
      released = true;
      void lock?.release();
    };
  }, [active]);
}

/**
 * Share a disk device to device: show its sectors one at a time on screen so another
 * phone's Scanner can read them. Nothing leaves the device except light.
 */
export function Beam({ id }: { id: string }) {
  const [disk, setDisk] = useState<StoredDisk | null | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [slot, slotWidth] = useWidth<HTMLDivElement>();

  useEffect(() => {
    getDisk(id).then((d) => setDisk(d ?? null));
  }, [id]);

  const total = disk?.frames.length ?? 0;
  useEffect(() => {
    if (!playing || total === 0) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % total), BEAM_INTERVAL_MS);
    return () => clearInterval(t);
  }, [playing, total]);

  useWakeLock(playing && total > 0);

  if (disk === undefined) return null;
  if (disk === null) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <PixelFloppy ghost size={80} className="mx-auto" />
        <p className="mt-4 text-fog">This disk is not in your library, so there is nothing to beam.</p>
      </div>
    );
  }

  const step = (d: number) => {
    setPlaying(false);
    setIndex((i) => (i + d + total) % total);
  };
  const label = sectorLabel(index, disk.k);
  // Whole CSS pixels per module so every module renders the same size; fractional scaling blurs edges.
  const modules = qrMatrix(disk.frames[index]).size + 2 * BEAM_QUIET;
  const moduleSize = Math.max(2, Math.floor(slotWidth / modules));

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 pb-24 pt-6 text-center">
      <div>
        <p className="font-pixel text-lg text-ecto">// Beam</p>
        <h1 className="font-pixel text-3xl text-bone">{disk.pack.title}</h1>
        <p className="mt-1 text-sm text-fog">
          On the other phone, open GhostDisk and tap <em>Scan</em>, then point it at this screen. It needs any {disk.k} of the {total} sectors.
        </p>
      </div>

      <div ref={slot} className="w-full max-w-[26rem]">
        {slotWidth > 0 && (
          <figure className="mx-auto w-fit rounded-xl border-2 border-phosphor/40 bg-white" data-testid="beam-frame">
            <QrCode text={disk.frames[index]} label={`Sector ${label}`} quiet={BEAM_QUIET} moduleSize={moduleSize} className="block" />
            <figcaption className="sr-only">
              Sector {label}, {index + 1} of {total}
            </figcaption>
          </figure>
        )}
      </div>

      <p className="font-pixel text-3xl text-phosphor" data-testid="beam-position">
        {label} · {String(index + 1).padStart(2, '0')}/{total}
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => step(-1)} aria-label="Previous sector" className="min-w-12">
          ◀
        </Button>
        <Button variant={playing ? 'ghost' : 'primary'} onClick={() => setPlaying((p) => !p)} className="min-w-28">
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button onClick={() => step(1)} aria-label="Next sector" className="min-w-12">
          ▶
        </Button>
      </div>
      <p className="text-xs text-fog" aria-live="polite">
        {playing ? 'Cycling through every sector. Turn the screen brightness up.' : 'Paused. Step through the sectors by hand.'}
      </p>
      <LinkButton href={href({ name: 'disk', id })}>Back to disk</LinkButton>
    </div>
  );
}
