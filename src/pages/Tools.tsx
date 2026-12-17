import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { GitCommitVertical, Landmark, Mail as MailI, PlugZap, Workflow, CalendarClock, DatabaseBackup, FileSpreadsheet, Split as SplitI, CalendarCheck, CarFront, Share2, Terminal, Inbox as InboxI, Gauge, FileBarChart, History, Zap, Timer, ParkingCircle, Mic, MonitorSmartphone } from 'lucide-react';
import { go } from '../lib/router';
import { PageHeader, Skeleton } from '../components/ui';

export interface ToolDef { k: string; title: string; sub: string; icon: any; color: string; sec: string; C: React.LazyExoticComponent<React.ComponentType<any>>; full?: boolean; base?: string }
const I = () => import('../tools/Insights');
const F = () => import('../tools/Focus');
const E = () => import('../tools/Extra');
const LE = (k: string) => lazy(() => E().then((m: any) => ({ default: m[k] })));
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
  { k: 'day', title: 'Ziua mea', sub: 'Timp liber între programări · Întârzii 15/30 min', icon: CalendarClock, color: '#30D158', sec: '68 · 69', C: LE('DayPlan') },
  { k: 'timeline', title: 'Life Timeline', sub: 'Cronologia vieții din amintiri, proiecte, mașină, sănătate', icon: GitCommitVertical, color: '#FF375F', sec: '26', C: LE('Timeline') },
  { k: 'credit', title: 'Credit Manager', sub: 'Principal vs dobândă, grafic, simulare plată anticipată', icon: Landmark, color: '#0A84FF', sec: '34', C: LE('Credit') },
  { k: 'close', title: 'Închiderea lunii', sub: 'Rezultat, verificări, transfer la economii', icon: CalendarCheck, color: '#30D158', sec: '95', C: LE('MonthClose') },
  { k: 'csv', title: 'Import extras CSV', sub: 'Tranzacții din banca ta, cu verificare de duplicate', icon: FileSpreadsheet, color: '#64D2FF', sec: '92', C: LE('CsvImport') },
  { k: 'split', title: 'Împarte o plată', sub: 'Un bon pe mai multe categorii', icon: SplitI, color: '#FFD60A', sec: '93', C: LE('Split') },
  { k: 'garagepro', title: 'Garaj Pro', sub: 'Cost/km, consum, costuri anuale, anvelope', icon: CarFront, color: '#8E8E93', sec: '31', C: LE('GaragePro') },
  { k: 'mail', title: 'Asistent e-mail', sub: 'Lipești un e-mail → colet, factură, programare', icon: MailI, color: '#FF9F0A', sec: '50', C: LE('Mail') },
  { k: 'share', title: 'Partajează lista', sub: 'Copie doar pentru citire a listei de cumpărături', icon: Share2, color: '#FF375F', sec: '97', C: LE('ShareList') },
  { k: 'auto', title: 'Automatizări', sub: 'Reguli „când… atunci…” cu simulare', icon: Workflow, color: '#BF5AF2', sec: '58 · 99', C: LE('Automations') },
  { k: 'connections', title: 'Conexiuni și permisiuni', sub: 'Ce servicii sunt active și ce primesc', icon: PlugZap, color: '#FFD60A', sec: '55 · 98', C: LE('Connections') },
  { k: 'backup', title: 'Backup și sincronizare', sub: 'Starea sincronizării și conținutul backupului', icon: DatabaseBackup, color: '#8E8E93', sec: '80', C: LE('Backup') },
  { k: 'standby', title: 'StandBy', sub: 'Ceas mare pentru birou și noptieră, mod noapte', icon: MonitorSmartphone, color: '#8E8E93', sec: '41', C: lazy(() => import('../tools/StandBy')), full: true },
];
export const TOOL_MAP = Object.fromEntries(TOOLS.map((t) => [t.k, t]));

export function ToolTile({ t }: { t: ToolDef }) {
  return (
    <motion.button whileTap={{ scale: 0.98 }} onClick={() => go(`${t.base || 'x'}/${t.k}`)} whileHover={{ y: -2 }} className="group card card-spot relative overflow-hidden rounded-[20px] p-3 flex items-center gap-3 text-left">
      <div className="size-11 shrink-0 rounded-[14px] grid place-items-center transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 group-active:scale-90" style={{ background: t.color + '1F', color: t.color }}><t.icon size={20} /></div>
      <div className="min-w-0"><div className="text-[14.5px] font-semibold truncate">{t.title}</div><div className="text-[12px] text-mute line-clamp-2 leading-snug">{t.sub}</div></div>
    </motion.button>
  );
}

export default function Tools({ sub = [] }: { sub?: string[] }) {
  const t = TOOL_MAP[sub[0]];
  if (!t) return (
    <div>
      <PageHeader title="Asistent & instrumente" subtitle="Organizarea zilnică" backTo="more" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 stagger">{TOOLS.map((x) => <ToolTile key={x.k} t={x} />)}</div>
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
