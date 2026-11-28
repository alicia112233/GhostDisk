import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { GhostPack } from '../core/pack';

export type DiskSource = 'camera' | 'image' | 'simulated' | 'studio';

export interface StoredDisk {
  id: string;
  pack: GhostPack;
  /** Pristine sector set (after resurrection) so the disk can be reprinted. */
  frames: string[];
  k: number;
  m: number;
  source: DiskSource;
  resurrected: number;
  scannedAt: number;
}

interface ProgressRecord {
  diskId: string;
  checked: Record<string, boolean>;
}

interface GhostDB extends DBSchema {
  disks: { key: string; value: StoredDisk; indexes: { scannedAt: number } };
  progress: { key: string; value: ProgressRecord };
}

let dbPromise: Promise<IDBPDatabase<GhostDB>> | null = null;

function db() {
  dbPromise ??= openDB<GhostDB>('ghostdisk', 1, {
    upgrade(d) {
      const disks = d.createObjectStore('disks', { keyPath: 'id' });
      disks.createIndex('scannedAt', 'scannedAt');
      d.createObjectStore('progress', { keyPath: 'diskId' });
    },
  });
  return dbPromise;
}

export async function saveDisk(disk: StoredDisk): Promise<void> {
  await (await db()).put('disks', disk);
  window.dispatchEvent(new Event('ghostdisk:library'));
}

export async function getDisk(id: string): Promise<StoredDisk | undefined> {
  return (await db()).get('disks', id);
}

export async function listDisks(): Promise<StoredDisk[]> {
  const all = await (await db()).getAllFromIndex('disks', 'scannedAt');
  return all.reverse();
}

export async function deleteDisk(id: string): Promise<void> {
  const d = await db();
  await d.delete('disks', id);
  await d.delete('progress', id);
  window.dispatchEvent(new Event('ghostdisk:library'));
}

export async function getProgress(diskId: string): Promise<Record<string, boolean>> {
  return (await (await db()).get('progress', diskId))?.checked ?? {};
}

export async function setProgress(diskId: string, checked: Record<string, boolean>): Promise<void> {
  await (await db()).put('progress', { diskId, checked });
}
