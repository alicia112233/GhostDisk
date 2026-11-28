/**
 * GhostDisk codec.
 *
 *   pack -> JSON -> UTF-8 -> deflate -> split into k data shards
 *        -> + m Reed-Solomon parity shards -> k + m sectors -> QR text
 *
 * Any k of the k + m sectors, scanned in any order, rebuild the pack.
 */
import { deflate, inflate } from 'pako';
import { crc32 } from './crc32';
import { encodeParity, MAX_TOTAL_SHARDS, reconstructData } from './erasure';
import { type Frame, type FrameHeader, FrameError, type FrameErrorCode, parseFrame, sameDisk, serializeFrame } from './frame';
import { type GhostPack, validatePack } from './pack';

export interface EncodeOptions {
  /** Parity sectors as a fraction of data sectors. 0.5 means "tear off a third and still recover". */
  redundancy?: number;
  /** Max shard bytes per QR code. Smaller means more but easier-to-scan codes. */
  maxShardBytes?: number;
  /** Minimum number of data sectors, so tiny disks still have something to tear. */
  minDataShards?: number;
}

export const DEFAULT_ENCODE_OPTIONS: Required<EncodeOptions> = {
  redundancy: 0.5,
  maxShardBytes: 150,
  minDataShards: 4,
};

export interface EncodedDisk {
  diskId: number;
  k: number;
  m: number;
  shardSize: number;
  payloadLength: number;
  payloadCrc: number;
  rawBytes: number;
  frames: string[];
}

export class IntegrityError extends Error {
  constructor(
    public readonly code: 'payload-crc' | 'decompress' | 'utf8' | 'json' | 'schema' | 'insufficient',
    message: string,
  ) {
    super(message);
    this.name = 'IntegrityError';
  }
}

export class CapacityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CapacityError';
  }
}

export function planShards(length: number, opts: EncodeOptions = {}): { k: number; m: number; shardSize: number } {
  const o = { ...DEFAULT_ENCODE_OPTIONS, ...opts };
  if (!(o.redundancy >= 0)) throw new RangeError('redundancy must be >= 0');
  if (!(o.maxShardBytes >= 1)) throw new RangeError('maxShardBytes must be >= 1');
  const k = Math.max(1, Math.min(Math.max(o.minDataShards, Math.ceil(length / o.maxShardBytes)), length));
  const shardSize = Math.ceil(length / k);
  const m = o.redundancy === 0 ? 0 : Math.max(1, Math.ceil(k * o.redundancy));
  if (k + m > MAX_TOTAL_SHARDS) {
    throw new CapacityError(`payload needs ${k + m} sectors; the maximum is ${MAX_TOTAL_SHARDS}`);
  }
  return { k, m, shardSize };
}

/** Encode arbitrary bytes into sector texts. Deterministic for identical input. */
export function encodeBytes(payload: Uint8Array, opts: EncodeOptions = {}): EncodedDisk {
  if (payload.length === 0) throw new RangeError('payload must not be empty');
  const { k, m, shardSize } = planShards(payload.length, opts);
  const padded = new Uint8Array(k * shardSize);
  padded.set(payload);
  const data = Array.from({ length: k }, (_, i) => padded.subarray(i * shardSize, (i + 1) * shardSize));
  const parity = encodeParity(data, m);
  const payloadCrc = crc32(payload);
  // Disk id: a different CRC seed over the payload plus the layout, so identical packs
  // encoded with different redundancy get different ids.
  const diskId = crc32(Uint8Array.of(k, m, shardSize >> 8, shardSize & 0xff), crc32(payload, 0x6d6f6f62));
  const header: Omit<FrameHeader, 'index'> = { diskId, k, m, shardSize, payloadLength: payload.length, payloadCrc };
  const frames = [...data, ...parity].map((shard, index) => serializeFrame({ ...header, index, shard }));
  return { ...header, rawBytes: payload.length, frames };
}

export function packToBytes(pack: GhostPack): { raw: Uint8Array; compressed: Uint8Array } {
  const raw = new TextEncoder().encode(JSON.stringify(validatePack(pack)));
  return { raw, compressed: deflate(raw, { level: 9 }) };
}

export function encodePack(pack: GhostPack, opts: EncodeOptions = {}): EncodedDisk {
  const { raw, compressed } = packToBytes(pack);
  return { ...encodeBytes(compressed, opts), rawBytes: raw.length };
}

export function bytesToPack(payload: Uint8Array): GhostPack {
  let raw: Uint8Array;
  try {
    raw = inflate(payload);
  } catch (e) {
    throw new IntegrityError('decompress', `payload failed to decompress: ${(e as Error).message ?? e}`);
  }
  let json: string;
  try {
    json = new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    throw new IntegrityError('utf8', 'payload is not valid UTF-8');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new IntegrityError('json', 'payload is not valid JSON');
  }
  try {
    return validatePack(parsed);
  } catch (e) {
    throw new IntegrityError('schema', (e as Error).message);
  }
}

export type PushResult =
  | { kind: 'accepted'; index: number }
  | { kind: 'duplicate'; index: number }
  | { kind: 'rejected'; code: FrameErrorCode | 'inconsistent'; message: string }
  | { kind: 'foreign'; diskId: number };

export interface AssemblerState {
  diskId: number | null;
  k: number;
  m: number;
  total: number;
  received: number[];
  missing: number[];
  canRecover: boolean;
  rejected: number;
  foreign: number;
}

export interface Recovery {
  pack: GhostPack;
  payload: Uint8Array;
  diskId: number;
  /** Indices that were not scanned and were rebuilt mathematically. */
  resurrected: number[];
  /** Complete, pristine sector set, suitable for reprinting the disk. */
  frames: string[];
}

/**
 * Collects scanned sectors in any order and rebuilds the disk once at least k
 * distinct, checksum-valid sectors of the same disk have arrived.
 */
export class DiskAssembler {
  private header: Omit<FrameHeader, 'index'> | null = null;
  private shards = new Map<number, Uint8Array>();
  private rejectedCount = 0;
  private foreignCount = 0;

  push(text: string): PushResult {
    let frame: Frame;
    try {
      frame = parseFrame(text.trim());
    } catch (e) {
      this.rejectedCount++;
      if (e instanceof FrameError) return { kind: 'rejected', code: e.code, message: e.message };
      return { kind: 'rejected', code: 'bad-encoding', message: String(e) };
    }
    if (this.header === null) {
      const { shard: _s, index: _i, ...h } = frame;
      this.header = h;
    } else if (frame.diskId !== this.header.diskId) {
      this.foreignCount++;
      return { kind: 'foreign', diskId: frame.diskId };
    } else if (!sameDisk(frame, { ...this.header, index: 0 })) {
      this.rejectedCount++;
      return { kind: 'rejected', code: 'inconsistent', message: 'sector header disagrees with the rest of the disk' };
    }
    if (this.shards.has(frame.index)) return { kind: 'duplicate', index: frame.index };
    this.shards.set(frame.index, frame.shard);
    return { kind: 'accepted', index: frame.index };
  }

  get state(): AssemblerState {
    const h = this.header;
    const total = h ? h.k + h.m : 0;
    const received = [...this.shards.keys()].sort((a, b) => a - b);
    const missing: number[] = [];
    for (let i = 0; i < total; i++) if (!this.shards.has(i)) missing.push(i);
    return {
      diskId: h?.diskId ?? null,
      k: h?.k ?? 0,
      m: h?.m ?? 0,
      total,
      received,
      missing,
      canRecover: h !== null && received.length >= h.k,
      rejected: this.rejectedCount,
      foreign: this.foreignCount,
    };
  }

  /** Rebuild the payload bytes. Throws IntegrityError if the result fails its checksum. */
  recoverBytes(): { payload: Uint8Array; resurrected: number[]; frames: string[] } {
    const h = this.header;
    if (!h || this.shards.size < h.k) {
      throw new IntegrityError('insufficient', `need ${h?.k ?? '?'} sectors, have ${this.shards.size}`);
    }
    const slots = Array.from({ length: h.k + h.m }, (_, i) => this.shards.get(i) ?? null);
    const data = reconstructData(slots, h.k, h.m);
    const joined = new Uint8Array(h.k * h.shardSize);
    data.forEach((d, i) => joined.set(d, i * h.shardSize));
    const payload = joined.slice(0, h.payloadLength);
    // Padding must be zero; a non-zero tail means a shard was wrong.
    if (joined.subarray(h.payloadLength).some((b) => b !== 0) || crc32(payload) !== h.payloadCrc) {
      throw new IntegrityError('payload-crc', 'rebuilt data failed its integrity check; scan more sectors');
    }
    const parity = encodeParity(data, h.m);
    const frames = [...data, ...parity].map((shard, index) => serializeFrame({ ...h, index, shard }));
    return { payload, resurrected: this.state.missing, frames };
  }

  recover(): Recovery {
    const { payload, resurrected, frames } = this.recoverBytes();
    return { pack: bytesToPack(payload), payload, diskId: this.header!.diskId, resurrected, frames };
  }

  reset(): void {
    this.header = null;
    this.shards.clear();
    this.rejectedCount = 0;
    this.foreignCount = 0;
  }
}

/** Convenience: decode a list of sector texts in one go. */
export function decodeFrames(texts: Iterable<string>): Recovery {
  const asm = new DiskAssembler();
  for (const t of texts) asm.push(t);
  return asm.recover();
}
