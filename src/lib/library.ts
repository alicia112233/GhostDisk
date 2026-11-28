import type { EncodedDisk, Recovery } from '../core/codec';
import { hex32 } from '../core/crc32';
import type { GhostPack } from '../core/pack';
import { type DiskSource, saveDisk, type StoredDisk } from './db';

export function diskKey(diskId: number): string {
  return hex32(diskId);
}

export async function storeRecovery(rec: Recovery, k: number, m: number, source: DiskSource): Promise<StoredDisk> {
  const disk: StoredDisk = {
    id: diskKey(rec.diskId),
    pack: rec.pack,
    frames: rec.frames,
    k,
    m,
    source,
    resurrected: rec.resurrected.length,
    scannedAt: Date.now(),
  };
  await saveDisk(disk);
  return disk;
}

export async function storeEncoded(pack: GhostPack, enc: EncodedDisk): Promise<StoredDisk> {
  const disk: StoredDisk = {
    id: diskKey(enc.diskId),
    pack,
    frames: enc.frames,
    k: enc.k,
    m: enc.m,
    source: 'studio',
    resurrected: 0,
    scannedAt: Date.now(),
  };
  await saveDisk(disk);
  return disk;
}
