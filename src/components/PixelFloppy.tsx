interface Props {
  accent?: string;
  size?: number;
  ghost?: boolean;
  className?: string;
  label?: string;
  glow?: boolean;
}

/** 16x16 pixel-art 3.5" floppy. Decorative unless `label` is given. */
export function PixelFloppy({ accent = '#39ff88', size = 64, ghost = false, className = '', label, glow = true }: Props) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ opacity: ghost ? 0.45 : 1, filter: glow ? `drop-shadow(0 0 ${size / 10}px ${accent}55)` : undefined }}
    >
      <path d="M0 0h15v1h1v15h-16z" fill={ghost ? 'transparent' : '#1b2430'} stroke={ghost ? accent : 'none'} strokeWidth={ghost ? 0.3 : 0} strokeDasharray={ghost ? '0.6 0.4' : undefined} />
      {!ghost && (
        <>
          <rect x="0" y="0" width="1" height="16" fill="#ffffff" opacity="0.08" />
          <rect x="4" y="0" width="8" height="6" fill="#a9b4c0" />
          <rect x="4" y="5" width="8" height="1" fill="#7d8894" />
          <rect x="9" y="1" width="2" height="4" fill="#2a333d" />
          <rect x="2" y="8" width="12" height="7" fill={accent} />
          <rect x="2" y="8" width="12" height="1" fill="#ffffff" opacity="0.25" />
          <rect x="3" y="10" width="10" height="1" fill="#000000" opacity="0.28" />
          <rect x="3" y="12" width="7" height="1" fill="#000000" opacity="0.28" />
          <rect x="1" y="14" width="1" height="1" fill="#07090c" />
          <rect x="14" y="14" width="1" height="1" fill="#07090c" />
        </>
      )}
    </svg>
  );
}
