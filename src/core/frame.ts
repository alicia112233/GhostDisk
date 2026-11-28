/**
 * A GhostDisk "sector": one QR code.
 *
 * Text form:   "GD1:" + base45(bytes)
 * Byte layout (big endian):
 *   0      version        u8   (= 1)
 *   1..4   diskId         u32  identifies which disk the sector belongs to
 *   5      index          u8   0..k-1 data sectors, k..k+m-1 parity sectors
 *   6      k              u8   data sector count
 *   7      m              u8   parity sector count
 *   8..9   shardSize      u16  bytes of shard payload in every sector
 *   10..13 payloadLength  u32  compressed payload length before padding
 *   14..17 payloadCrc     u32  CRC-32 of the whole compressed payload
 *   18..   shard          shardSize bytes
 *   last 4 frameCrc       u32  CRC-32 of every preceding byte
 */
import { decodeBase45, encodeBase45 } from './base45';
import { crc32 } from './crc32';
import { MAX_TOTAL_SHARDS } from './erasure';

export const FRAME_PREFIX = 'GD1:';
export const FRAME_VERSION = 1;
export const HEADER_BYTES = 18;
export const TRAILER_BYTES = 4;

export interface FrameHeader {
  diskId: number;
  index: number;
  k: number;
  m: number;
  shardSize: number;
  payloadLength: number;
  payloadCrc: number;
}

export interface Frame extends FrameHeader {
  shard: Uint8Array;
}

export type FrameErrorCode =
  | 'not-ghostdisk'
  | 'bad-encoding'
  | 'bad-length'
  | 'bad-crc'
  | 'unsupported-version'
  | 'bad-header';

export class FrameError extends Error {
  constructor(
    public readonly code: FrameErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'FrameError';
  }
}

export function isGhostDiskText(text: string): boolean {
  return text.startsWith(FRAME_PREFIX);
}

function validateHeader(h: FrameHeader): void {
  const fail = (msg: string) => {
    throw new FrameError('bad-header', msg);
  };
  if (h.k < 1) fail('k must be >= 1');
  if (h.k + h.m > MAX_TOTAL_SHARDS) fail('too many sectors');
  if (h.index >= h.k + h.m) fail('sector index out of range');
  if (h.shardSize < 1) fail('shard size must be >= 1');
  if (h.payloadLength < 1 || h.payloadLength > h.k * h.shardSize) fail('payload length out of range');
}

export function serializeFrame(frame: Frame): string {
  validateHeader(frame);
  if (frame.shard.length !== frame.shardSize) throw new FrameError('bad-length', 'shard length != shardSize');
  const bytes = new Uint8Array(HEADER_BYTES + frame.shardSize + TRAILER_BYTES);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, FRAME_VERSION);
  view.setUint32(1, frame.diskId >>> 0);
  view.setUint8(5, frame.index);
  view.setUint8(6, frame.k);
  view.setUint8(7, frame.m);
  view.setUint16(8, frame.shardSize);
  view.setUint32(10, frame.payloadLength >>> 0);
  view.setUint32(14, frame.payloadCrc >>> 0);
  bytes.set(frame.shard, HEADER_BYTES);
  const body = bytes.subarray(0, bytes.length - TRAILER_BYTES);
  view.setUint32(bytes.length - TRAILER_BYTES, crc32(body));
  return FRAME_PREFIX + encodeBase45(bytes);
}

/** Parse untrusted scanned text. Throws FrameError on anything suspicious. */
export function parseFrame(text: string): Frame {
  if (!isGhostDiskText(text)) throw new FrameError('not-ghostdisk', 'not a GhostDisk sector');
  let bytes: Uint8Array;
  try {
    bytes = decodeBase45(text.slice(FRAME_PREFIX.length));
  } catch (e) {
    throw new FrameError('bad-encoding', (e as Error).message);
  }
  if (bytes.length < HEADER_BYTES + 1 + TRAILER_BYTES) throw new FrameError('bad-length', 'sector too short');

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const body = bytes.subarray(0, bytes.length - TRAILER_BYTES);
  if (crc32(body) !== view.getUint32(bytes.length - TRAILER_BYTES)) {
    throw new FrameError('bad-crc', 'sector checksum mismatch (damaged or altered)');
  }
  const version = view.getUint8(0);
  if (version !== FRAME_VERSION) throw new FrameError('unsupported-version', `unsupported sector version ${version}`);

  const header: FrameHeader = {
    diskId: view.getUint32(1),
    index: view.getUint8(5),
    k: view.getUint8(6),
    m: view.getUint8(7),
    shardSize: view.getUint16(8),
    payloadLength: view.getUint32(10),
    payloadCrc: view.getUint32(14),
  };
  validateHeader(header);
  if (body.length - HEADER_BYTES !== header.shardSize) {
    throw new FrameError('bad-length', 'shard length does not match header');
  }
  return { ...header, shard: Uint8Array.from(body.subarray(HEADER_BYTES)) };
}

/** Two sectors belong to the same disk only if all shared parameters agree. */
export function sameDisk(a: FrameHeader, b: FrameHeader): boolean {
  return (
    a.diskId === b.diskId &&
    a.k === b.k &&
    a.m === b.m &&
    a.shardSize === b.shardSize &&
    a.payloadLength === b.payloadLength &&
    a.payloadCrc === b.payloadCrc
  );
}
