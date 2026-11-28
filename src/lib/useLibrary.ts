import { useEffect, useState } from 'react';
import { listDisks, type StoredDisk } from './db';

export function useLibrary(): { disks: StoredDisk[]; loading: boolean } {
  const [disks, setDisks] = useState<StoredDisk[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    const load = () =>
      listDisks()
        .then((d) => live && setDisks(d))
        .catch(() => live && setDisks([]))
        .finally(() => live && setLoading(false));
    load();
    window.addEventListener('ghostdisk:library', load);
    return () => {
      live = false;
      window.removeEventListener('ghostdisk:library', load);
    };
  }, []);
  return { disks, loading };
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
