import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'ghost' | 'ecto' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-phosphor text-void hover:bg-[#6dffa8] shadow-[0_0_24px_-6px_rgb(57_255_136/0.8)]',
  ecto: 'bg-ecto text-void hover:bg-[#c9adff] shadow-[0_0_24px_-6px_rgb(180_140_255/0.8)]',
  ghost: 'border border-fog/25 text-bone hover:border-phosphor/50 hover:text-phosphor',
  danger: 'border border-blood/40 text-blood hover:bg-blood/10',
};

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40';

export function Button({ variant = 'ghost', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest} />;
}

export function LinkButton({ variant = 'ghost', className = '', ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant }) {
  return <a className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest} />;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel p-4 sm:p-5 ${className}`}>{children}</section>;
}

export function Stat({ label, value, tone = 'bone' }: { label: string; value: ReactNode; tone?: 'bone' | 'phosphor' | 'ecto' | 'amber' }) {
  const color = { bone: 'text-bone', phosphor: 'text-phosphor', ecto: 'text-ecto', amber: 'text-amber' }[tone];
  return (
    <div className="rounded-lg bg-black/25 px-3 py-2">
      <div className="font-mono text-[10px] uppercase tracking-widest text-fog">{label}</div>
      <div className={`font-pixel text-2xl leading-tight ${color}`}>{value}</div>
    </div>
  );
}
