import { useMemo } from 'react';
import { qrMatrix } from '../lib/qr';

interface Props {
  text: string;
  className?: string;
  label: string;
}

/** QR code drawn as one SVG path. Quiet zone of 2 modules keeps it scannable on paper. */
export function QrCode({ text, className = '', label }: Props) {
  const m = useMemo(() => qrMatrix(text), [text]);
  const q = 2;
  return (
    <svg
      viewBox={`${-q} ${-q} ${m.size + 2 * q} ${m.size + 2 * q}`}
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
