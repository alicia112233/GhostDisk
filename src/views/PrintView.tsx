import { useEffect, useState } from 'react';
import { DiskSheets } from '../components/DiskSheet';
import { Button, LinkButton } from '../components/ui';
import { parseFrame } from '../core/frame';
import { getDisk, type StoredDisk } from '../lib/db';
import { href } from '../lib/router';
import { planSheets } from '../lib/sheetLayout';
import { downloadSheetPngs } from '../lib/sheetPng';

/** Reprint a pristine copy of any disk in the library, including resurrected ones. */
export function PrintView({ id }: { id: string }) {
  const [disk, setDisk] = useState<StoredDisk | null | undefined>(undefined);
  useEffect(() => {
    getDisk(id).then((d) => setDisk(d ?? null));
  }, [id]);

  if (disk === undefined) return null;
  if (disk === null) return <p className="p-10 text-center text-fog">Disk not found.</p>;
  const diskId = parseFrame(disk.frames[0]).diskId;
  const sheetCount = planSheets(disk.frames.length).length;

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-24 pt-6">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-lg text-ecto">// Reprint</p>
          <h1 className="font-pixel text-3xl text-bone">{disk.pack.title}</h1>
          {disk.resurrected > 0 && (
            <p className="text-sm text-fog">
              Rebuilt from a damaged copy. All {disk.frames.length} sectors are restored, including the {disk.resurrected} that were lost.
            </p>
          )}
          {sheetCount > 1 && <p className="text-sm text-fog">Prints on {sheetCount} A4 sheets.</p>}
        </div>
        <Button variant="primary" onClick={() => window.print()}>
          🖨 Print
        </Button>
        <Button onClick={() => downloadSheetPngs(disk.pack, disk.frames, diskId, disk.k, disk.m, `ghostdisk-${id}`)}>
          {sheetCount > 1 ? `${sheetCount} PNGs` : 'PNG'}
        </Button>
        <LinkButton href={href({ name: 'beam', id })}>Beam</LinkButton>
        <LinkButton href={href({ name: 'disk', id })}>Open</LinkButton>
      </div>
      <DiskSheets pack={disk.pack} frames={disk.frames} diskId={diskId} k={disk.k} m={disk.m} />
    </div>
  );
}
