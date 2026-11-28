import { History, Home, Info, Settings } from 'lucide-react';
import type { Route } from '../hooks/useRoute';
const TABS = [{ r: 'home', label: 'Home', Icon: Home }, { r: 'history', label: 'History', Icon: History }, { r: 'settings', label: 'Settings', Icon: Settings }, { r: 'about', label: 'About', Icon: Info }] as const;
export default function Nav({ route }: { route: Route }) {
  return (
    <nav className="nav" aria-label="Main">
      {TABS.map(({ r, label, Icon }) => (
        <a key={r} href={`#${r}`} aria-current={route === r ? 'page' : undefined}><Icon size={22} aria-hidden="true" /><span>{label}</span></a>
      ))}
    </nav>
  );
}
