import { href, type Route } from '../lib/router';
import { useOnline } from '../lib/useLibrary';
import { PixelFloppy } from './PixelFloppy';

const NAV: { route: Route; label: string; key: Route['name'] }[] = [
  { route: { name: 'library' }, label: 'Library', key: 'library' },
  { route: { name: 'scan' }, label: 'Scan', key: 'scan' },
  { route: { name: 'studio' }, label: 'Studio', key: 'studio' },
];

export function TopBar({ current }: { current: Route['name'] }) {
  const online = useOnline();
  return (
    <header className="sticky top-0 z-40 border-b border-phosphor/10 bg-void/80 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <a href="#/" className="flex items-center gap-2" aria-label="GhostDisk home">
          <PixelFloppy size={28} />
          <span className="font-pixel text-2xl tracking-wide text-phosphor glow">GhostDisk</span>
        </a>
        <nav className="ml-auto flex items-center gap-1" aria-label="Main">
          {NAV.map((n) => {
            const active = current === n.key || (n.key === 'library' && (current === 'disk' || current === 'print' || current === 'beam'));
            return (
              <a
                key={n.key}
                href={href(n.route)}
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active ? 'bg-phosphor/15 text-phosphor' : 'text-fog hover:bg-white/5 hover:text-bone'
                }`}
              >
                {n.label}
              </a>
            );
          })}
        </nav>
        <span
          className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] sm:flex ${
            online ? 'border-fog/20 text-fog' : 'border-phosphor/40 text-phosphor'
          }`}
          title={online ? 'Online. GhostDisk works the same without a network.' : 'Offline. Everything still works.'}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-fog' : 'bg-phosphor'}`} aria-hidden />
          {online ? 'ONLINE · NOT NEEDED' : 'OFFLINE · ALL GOOD'}
        </span>
      </div>
    </header>
  );
}
