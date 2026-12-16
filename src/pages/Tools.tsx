import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { Terminal, Inbox as InboxI, Gauge, FileBarChart, History, Zap, Timer, ParkingCircle, Mic, MonitorSmartphone } from 'lucide-react';
import { go } from '../lib/router';
import { PageHeader, Skeleton } from '../components/ui';

export interface ToolDef { k: string; title: string; sub: string; icon: any; color: string; sec: string; C: React.LazyExoticComponent<React.ComponentType<any>>; full?: boolean; base?: string }
const I = () => import('../tools/Insights');
const F = () => import('../tools/Focus');
export const TOOLS: ToolDef[] = [
  { k: 'command', title: 'Command Center', sub: 'Scrii sau dictezi: cheltuială, sarcină, programare — confirmi și gata', icon: Terminal, color: '#FF6B00', sec: '27', C: lazy(() => import('../tools/Command')) },
  { k: 'quick', title: 'Acțiuni rapide', sub: 'Sarcină, cheltuială, programare, cumpărături, alimentare, notiță', icon: Zap, color: '#FF8A3D', sec: 'design 03', C: lazy(() => import('../components/Overviews').then((m) => ({ default: m.QuickActions }))) },
  { k: 'sixty', title: 'Ziua în 60 de secunde', sub: 'Plecare, decizie, familie — rezolvi sau amâni direct', icon: Zap, color: '#FF6B00', sec: '100', C: lazy(() => I().then((m) => ({ default: m.Sixty }))) },
  { k: 'inbox', title: 'Smart Inbox', sub: 'Toate mementourile într-un loc, cu amânare și observații', icon: InboxI, color: '#0A84FF', sec: '37 · 44 · 45', C: lazy(() => I().then((m) => ({ default: m.Inbox }))) },
  { k: 'score', title: 'Daily Score', sub: 'Scorul zilei din sarcini, sănătate, buget și focus', icon: Gauge, color: '#30D158', sec: '42', C: lazy(() => I().then((m) => ({ default: m.Score }))) },
  { k: 'weekly', title: 'Raport săptămânal', sub: 'Rezumat audio și PDF al săptămânii', icon: FileBarChart, color: '#BF5AF2', sec: '43', C: lazy(() => I().then((m) => ({ default: m.Weekly }))) },
  { k: 'replay', title: 'P•OS Replay', sub: 'Recapitularea lunii sau a anului', icon: History, color: '#FF375F', sec: '62', C: lazy(() => I().then((m) => ({ default: m.Replay }))) },
  { k: 'focus', title: 'P•OS Focus', sub: 'Pomodoro și timpul real pe activități', icon: Timer, color: '#FFD60A', sec: '59 · 88', C: lazy(() => F().then((m) => ({ default: m.Focus }))) },
  { k: 'parking', title: 'Smart Parking', sub: 'Unde ai parcat, cât timp mai ai, cost', icon: ParkingCircle, color: '#64D2FF', sec: '61', C: lazy(() => F().then((m) => ({ default: m.Parking }))) },
  { k: 'voice', title: 'Voice Notes', sub: 'Înregistrări cu transcriere, transformate în sarcini', icon: Mic, color: '#FF453A', sec: '54', C: lazy(() => import('../tools/Voice')) },
  { k: 'standby', title: 'StandBy', sub: 'Ceas mare pentru birou și noptieră, mod noapte', icon: MonitorSmartphone, color: '#8E8E93', sec: '41', C: lazy(() => import('../tools/StandBy')), full: true },
];
export const TOOL_MAP = Object.fromEntries(TOOLS.map((t) => [t.k, t]));

export function ToolTile({ t }: { t: ToolDef }) {
  return (
    <motion.button whileTap={{ scale: 0.98 }} onClick={() => go(`${t.base || 'x'}/${t.k}`)} className="card rounded-[20px] p-3 flex items-center gap-3 text-left">
      <div className="size-11 shrink-0 rounded-[14px] grid place-items-center" style={{ background: t.color + '1F', color: t.color }}><t.icon size={20} /></div>
      <div className="min-w-0"><div className="text-[14.5px] font-semibold truncate">{t.title}</div><div className="text-[12px] text-mute line-clamp-2 leading-snug">{t.sub}</div></div>
    </motion.button>
  );
}

export default function Tools({ sub = [] }: { sub?: string[] }) {
  const t = TOOL_MAP[sub[0]];
  if (!t) return (
    <div>
      <PageHeader title="Asistent & instrumente" subtitle="Organizarea zilnică" backTo="more" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">{TOOLS.map((x) => <ToolTile key={x.k} t={x} />)}</div>
    </div>
  );
  const fb = <div className="space-y-3 pt-4"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;
  if (t.full) return <Suspense fallback={fb}><t.C /></Suspense>;
  return (
    <div>
      <PageHeader title={t.title} subtitle={t.sub} backTo="x" />
      <Suspense fallback={fb}><t.C sub={sub.slice(1)} /></Suspense>
    </div>
  );
}
