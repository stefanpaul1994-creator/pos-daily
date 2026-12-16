import { motion } from 'framer-motion';
import { CloudSun, Car, ListChecks, Users, Home, Flower2, HeartPulse, Target, Timer, StickyNote, Bot, Settings, Navigation, AudioLines, Lock, Images, FolderKanban, Watch, Smartphone, Blocks } from 'lucide-react';
import { COLS, COL_GROUPS } from '../modules/defs';
import { ColTile } from './Collection';
import { TOOLS, ToolTile } from './Tools';
import { HTOOLS } from './HealthTools';
import { rows as getRows } from '../lib/col';
import { go } from '../lib/router';
import { useStore } from '../lib/store';
import { PageHeader, Pill } from '../components/ui';
import { Logo } from '../components/Logo';

export const MODULES = [
  { k: 'tasks', label: 'Task Manager', icon: ListChecks, color: '#0A84FF' },
  { k: 'weather', label: 'Meteo', icon: CloudSun, color: '#FFD60A' },
  { k: 'traffic', label: 'Trafic & deplasări', icon: Navigation, color: '#64D2FF' },
  { k: 'garage', label: 'My Garage', icon: Car, color: '#8E8E93' },
  { k: 'family', label: 'Family', icon: Users, color: '#30D158' },
  { k: 'memories', label: 'P•OS Memories', icon: Images, color: '#FF375F' },
  { k: 'home', label: 'Home Manager', icon: Home, color: '#FFD60A' },
  { k: 'business', label: 'Grădina cu Trandafiri', icon: Flower2, color: '#FF6B00' },
  { k: 'health', label: 'Health', icon: HeartPulse, color: '#FF375F' },
  { k: 'goals', label: 'Obiective', icon: Target, color: '#30D158' },
  { k: 'projects', label: 'P•OS Projects', icon: FolderKanban, color: '#BF5AF2' },
  { k: 'countdown', label: 'Countdown', icon: Timer, color: '#FF6B00' },
  { k: 'notes', label: 'Notițe', icon: StickyNote, color: '#FFD60A' },
  { k: 'briefing', label: 'P•OS Briefing', icon: AudioLines, color: '#FF6B00' },
  { k: 'vault', label: 'P•OS Vault', icon: Lock, color: '#30D158' },
  { k: 'assistant', label: 'Asistent P•AI', icon: Bot, color: '#BF5AF2' },
  { k: 'native/watch', label: 'P•OS Watch', icon: Watch, color: '#8E8E93', badge: 'nativ' },
  { k: 'native/island', label: 'P•OS Island', icon: Smartphone, color: '#8E8E93', badge: 'nativ' },
  { k: 'm', label: 'Extensii P•OS', icon: Blocks, color: '#FF6B00', badge: String(COLS.length) },
  { k: 'settings', label: 'Setări', icon: Settings, color: '#8E8E93' },
];

export default function More() {
  const { s } = useStore();
  return (
    <div>
      <PageHeader title="More" subtitle="Toate modulele P•OS" backTo="daily" />
      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {MODULES.map((m, i) => (
          <motion.button key={m.k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} whileTap={{ scale: 0.94 }}
            onClick={() => go(m.k)} className="card rounded-[24px] aspect-square flex flex-col items-center justify-center gap-2 p-2 relative">
            <div className="size-12 rounded-[16px] grid place-items-center" style={{ background: m.color + '1F', color: m.color }}><m.icon size={22} /></div>
            <div className="text-[12.5px] font-medium text-center leading-tight">{m.label}</div>
            {m.badge && <Pill className="absolute top-2 right-2">{m.badge}</Pill>}
          </motion.button>
        ))}
      </div>
      <div className="mt-6">
        <div className="text-[13px] uppercase tracking-wide text-mute mb-2 px-1">Asistent & organizare zilnică</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">{TOOLS.map((t) => <ToolTile key={t.k} t={t} />)}</div>
      </div>
      {COL_GROUPS.map((g) => (
        <div key={g} className="mt-6">
          <div className="text-[13px] uppercase tracking-wide text-mute mb-2 px-1">{g}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {g === 'Sănătate & alimentație' && HTOOLS.map((t) => <ToolTile key={t.k} t={t} />)}
            {COLS.filter((c) => c.group === g).map((c) => <ColTile key={c.key} c={c} count={getRows(s, c.key).filter((r) => !c.done?.(r)).length} />)}
          </div>
        </div>
      ))}
      <div className="mt-10 flex flex-col items-center gap-2 text-center opacity-80">
        <Logo size={22} sub />
        <div className="text-[11px] text-mute">v1.0 · date stocate local{s.settings.lastSync ? ` · ultima sincronizare ${new Date(s.settings.lastSync).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' })}` : ' · sincronizare neconfigurată'}</div>
      </div>
    </div>
  );
}
