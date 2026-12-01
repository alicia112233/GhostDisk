import { useEffect, useState } from 'react';

/** Hash routes work from any static host and from the offline cache. */
export type Route =
  | { name: 'library' }
  | { name: 'scan' }
  | { name: 'studio' }
  | { name: 'disk'; id: string }
  | { name: 'print'; id: string }
  | { name: 'beam'; id: string };

/** Routes that show one disk from the library. */
export function diskRouteId(route: Route): string | null {
  return route.name === 'disk' || route.name === 'print' || route.name === 'beam' ? route.id : null;
}

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'scan':
      return { name: 'scan' };
    case 'studio':
      return { name: 'studio' };
    case 'disk':
      if (parts[1]) return { name: 'disk', id: parts[1] };
      break;
    case 'print':
      if (parts[1]) return { name: 'print', id: parts[1] };
      break;
    case 'beam':
      if (parts[1]) return { name: 'beam', id: parts[1] };
      break;
  }
  return { name: 'library' };
}

export function href(route: Route): string {
  switch (route.name) {
    case 'library':
      return '#/';
    case 'disk':
    case 'print':
    case 'beam':
      return `#/${route.name}/${encodeURIComponent(route.id)}`;
    default:
      return `#/${route.name}`;
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
