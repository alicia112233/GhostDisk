/**
 * In-memory hand-off from the Studio's virtual tear to the Scanner, so a
 * disk can be "scanned" on one screen without a printer or camera.
 */
export interface SimulatedScan {
  frames: string[];
  total: number;
  torn: number[];
}

let pending: SimulatedScan | null = null;

export function setSimulatedScan(scan: SimulatedScan): void {
  pending = scan;
}

/** Read without consuming, so React StrictMode double renders see the same value. */
export function peekSimulatedScan(): SimulatedScan | null {
  return pending;
}

export function clearSimulatedScan(): void {
  pending = null;
}
