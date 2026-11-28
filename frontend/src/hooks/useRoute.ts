import { useEffect, useState } from 'react';
export const ROUTES = ['home', 'history', 'settings', 'about', 'privacy'] as const;
export type Route = (typeof ROUTES)[number];
const read = (): Route => { const h = location.hash.replace('#', '') as Route; return ROUTES.includes(h) ? h : 'home'; };
export const go = (r: Route) => { location.hash = r; };
export function useRoute(): Route {
  const [r, setR] = useState(read);
  useEffect(() => { const f = () => setR(read()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return r;
}
