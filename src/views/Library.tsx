import { motion } from 'motion/react';
import { PixelFloppy } from '../components/PixelFloppy';
import { Button, LinkButton } from '../components/ui';
import { deleteDisk } from '../lib/db';
import { href } from '../lib/router';
import { useLibrary } from '../lib/useLibrary';

function Hero() {
  return (
    <section className="relative overflow-hidden py-10 sm:py-16">
      <div className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="font-pixel text-xl text-ecto glow-ecto">// resurrecting the floppy disk</p>
          <h1 className="mt-2 font-pixel text-5xl leading-[0.95] text-bone sm:text-7xl">
            The internet <span className="text-phosphor glow">you can print.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-fog">
            A GhostDisk is a sheet of paper that holds a whole interactive app: schedules, checklists, FAQs, who to call. Scan it and the app comes back to life on your phone. No link, no server, no signal. Tear a piece off and it
            still rebuilds itself.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LinkButton href={href({ name: 'scan' })} variant="primary">
              Scan a GhostDisk
            </LinkButton>
            <LinkButton href={href({ name: 'studio' })} variant="ghost">
              Burn your own disk
            </LinkButton>
          </div>
        </div>
        <div className="relative mx-auto" aria-hidden>
          <motion.div
            animate={{ y: [0, -10, 0], rotate: [-4, -2, -4] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <PixelFloppy size={220} />
          </motion.div>
          <motion.div
            className="absolute -right-16 -bottom-10"
            animate={{ y: [0, -14, 0], opacity: [0.35, 0.7, 0.35] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
          >
            <PixelFloppy size={110} ghost accent="#b48cff" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

const SOURCE_LABEL = { camera: 'camera scan', image: 'photo scan', simulated: 'virtual scan', studio: 'burned in Studio' } as const;

export function Library() {
  const { disks, loading } = useLibrary();
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24">
      <Hero />
      <section aria-labelledby="lib-title">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="lib-title" className="font-pixel text-3xl text-bone">
            Disk Library
          </h2>
          <span className="font-mono text-xs text-fog">{disks.length} stored on this device</span>
        </div>
        {!loading && disks.length === 0 && (
          <div className="panel flex flex-col items-center gap-3 px-6 py-12 text-center">
            <PixelFloppy size={56} ghost />
            <p className="text-fog">No disks yet. Scan one, or burn a demo disk in the Studio and tear it apart.</p>
          </div>
        )}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {disks.map((d, i) => (
            <motion.li
              key={d.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="capsule group relative rounded-2xl p-4"
            >
              <a href={href({ name: 'disk', id: d.id })} className="flex gap-4" aria-label={`Open ${d.pack.title}`}>
                <PixelFloppy size={72} accent={d.pack.accent} className="shrink-0 transition group-hover:-rotate-6" />
                <div className="min-w-0">
                  <h3 className="truncate font-pixel text-2xl leading-tight text-bone">{d.pack.title}</h3>
                  {d.pack.subtitle && <p className="truncate text-sm text-fog">{d.pack.subtitle}</p>}
                  <p className="mt-2 font-mono text-[11px] text-fog">
                    {d.frames.length} sectors · {SOURCE_LABEL[d.source]} · {new Date(d.scannedAt).toLocaleDateString()}
                  </p>
                  {d.resurrected > 0 && (
                    <p className="mt-1 inline-block rounded-full bg-ecto/15 px-2 py-0.5 font-mono text-[11px] text-ecto">
                      👻 {d.resurrected} sector{d.resurrected === 1 ? '' : 's'} resurrected
                    </p>
                  )}
                </div>
              </a>
              <div className="mt-3 flex gap-2">
                <LinkButton href={href({ name: 'print', id: d.id })} className="min-h-10 px-3 py-1.5 text-xs">
                  Reprint
                </LinkButton>
                <Button
                  variant="danger"
                  className="min-h-10 px-3 py-1.5 text-xs"
                  onClick={() => {
                    if (confirm(`Delete "${d.pack.title}" from this device? Your printed copy is unaffected.`)) void deleteDisk(d.id);
                  }}
                >
                  Delete
                </Button>
              </div>
            </motion.li>
          ))}
        </ul>
      </section>
    </div>
  );
}
