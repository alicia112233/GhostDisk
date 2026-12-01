import { useMemo } from 'react';
import { qrMatrix } from '../lib/qr';

interface Props {
  text: string;
  className?: string;
  label: string;
  /** Quiet zone in modules. 2 is enough on paper next to dashed tear lines. */
  quiet?: number;
  /** Fixed CSS pixels per module. Whole numbers keep every module the same size on screens. */
  moduleSize?: number;
}

/** QR code drawn as one SVG path. Quiet zone of 2 modules keeps it scannable on paper. */
export function QrCode({ text, className = '', label, quiet = 2, moduleSize }: Props) {
  const m = useMemo(() => qrMatrix(text), [text]);
  const q = quiet;
  const side = moduleSize ? (m.size + 2 * q) * moduleSize : undefined;
  return (
    <svg
      viewBox={`${-q} ${-q} ${m.size + 2 * q} ${m.size + 2 * q}`}
      width={side}
      height={side}
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      data-sector={text}
    >
      <rect x={-q} y={-q} width={m.size + 2 * q} height={m.size + 2 * q} fill="#fff" />
      <path d={m.path} fill="#000" />
    </svg>
  );
}
