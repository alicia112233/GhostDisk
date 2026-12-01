import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useCallback, useState } from 'react';
import { BootScreen } from './components/BootScreen';
import { TopBar } from './components/TopBar';
import { diskRouteId, useRoute } from './lib/router';
import { Beam } from './views/Beam';
import { Library } from './views/Library';
import { PrintView } from './views/PrintView';
import { Runtime } from './views/Runtime';
import { Studio } from './views/Studio';

// The scanner pulls in ZXing (~400 kB). Load it on demand; the service worker precaches it for offline use.
const Scanner = lazy(() => import('./views/Scanner').then((m) => ({ default: m.Scanner })));

const BOOT_KEY = 'ghostdisk.booted';

export default function App() {
  const route = useRoute();
  const [booting, setBooting] = useState(() => {
    try {
      return !sessionStorage.getItem(BOOT_KEY) && !new URLSearchParams(location.search).has('noboot');
    } catch {
      return false;
    }
  });
  const finishBoot = useCallback(() => {
    sessionStorage.setItem(BOOT_KEY, '1');
    setBooting(false);
  }, []);

  const diskId = diskRouteId(route);
  const key = diskId ? `${route.name}/${diskId}` : route.name;

  return (
    <div className="crt min-h-dvh">
      <AnimatePresence>{booting && <BootScreen onDone={finishBoot} />}</AnimatePresence>
      <TopBar current={route.name} />
      <AnimatePresence mode="wait">
        <motion.main key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {route.name === 'library' && <Library />}
          {route.name === 'scan' && (
            <Suspense fallback={<p className="p-10 text-center font-pixel text-2xl text-fog">Warming up the scanner…</p>}>
              <Scanner />
            </Suspense>
          )}
          {route.name === 'studio' && <Studio />}
          {route.name === 'disk' && <Runtime id={route.id} />}
          {route.name === 'print' && <PrintView id={route.id} />}
          {route.name === 'beam' && <Beam id={route.id} />}
        </motion.main>
      </AnimatePresence>
    </div>
  );
}
