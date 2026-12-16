import { useState, type ComponentType } from 'react';
import { motion } from 'framer-motion';
import { AudioLines, Square, Lock, ShieldCheck } from 'lucide-react';
import type { WidgetType } from '../lib/types';
import { SummaryW, WeatherW, TrafficW, AgendaW, TasksW, QuickW, NotesW, AssistantW, RemindersW, Head, type WP } from './core';
import { FinanceW, GarageW, FamilyW, HomeW, BusinessW, HealthW, GoalsW, CountdownW, ProjectsW, MemoriesW } from './life';
import { useStore } from '../lib/store';
import { useWeather } from '../lib/weather';
import { briefingText, speak, stopSpeaking, speechSupported } from '../lib/briefing';
import { daysUntil } from '../lib/date';
import { DaysBadge } from '../components/ui';

export function BriefingW({ size, accent }: WP) {
  const { s, update } = useStore();
  const w = useWeather(s.settings.city);
  const [playing, setPlaying] = useState(false);
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (playing) { stopSpeaking(); setPlaying(false); return; }
    try {
      speak(briefingText(s, w.data), { voice: s.settings.briefingVoice, rate: s.settings.briefingRate, onEnd: () => setPlaying(false) });
      setPlaying(true);
      update((d) => { d.settings.lastBriefing = new Date().toISOString(); }, { silent: true });
    } catch { setPlaying(false); }
  };
  return (
    <div>
      <Head icon={<AudioLines size={15} />} title="Briefing" accent={accent} />
      {!speechSupported() ? <div className="text-sm text-mute">Sinteza vocală nu este disponibilă în acest browser.</div> : (
        <div className="flex items-center gap-3">
          <motion.button whileTap={{ scale: 0.9 }} onClick={toggle} className="size-14 rounded-full grid place-items-center text-black shrink-0" style={{ background: accent }} aria-label={playing ? 'Oprește' : 'Ascultă'}>
            {playing ? <Square size={20} fill="black" /> : <AudioLines size={22} />}
          </motion.button>
          {size !== 'S' && <div className="text-[13px] text-mute">{playing ? 'Se redă rezumatul zilei…' : 'Ascultă rezumatul personalizat al zilei.'}</div>}
          {playing && size === 'S' && <div className="flex gap-0.5 items-end h-5">{[0, 1, 2, 3].map((i) => <motion.span key={i} className="w-1 rounded bg-current" style={{ color: accent }} animate={{ height: [4, 18, 6, 14, 4] }} transition={{ repeat: Infinity, duration: 1, delay: i * 0.15 }} />)}</div>}
        </div>
      )}
    </div>
  );
}

export function VaultW({ size, accent }: WP) {
  const { s } = useStore();
  const exp = s.vault.filter((v) => v.expires).sort((a, b) => a.expires!.localeCompare(b.expires!)).slice(0, size === 'S' ? 0 : 2);
  return (
    <div>
      <Head icon={<Lock size={15} />} title="Vault" accent={accent} />
      <div className="flex items-center gap-2"><ShieldCheck size={18} className="text-green" /><span className="num text-[22px] font-semibold">{s.vault.length}</span><span className="text-[12px] text-mute">documente criptate</span></div>
      {!s.vaultMeta && <div className="text-[12px] text-mute mt-1">Seiful nu este creat încă.</div>}
      {exp.map((v) => <div key={v.id} className="flex justify-between items-center text-[13px] mt-1.5"><span className="truncate">{v.title}</span><DaysBadge days={daysUntil(v.expires!)} /></div>)}
    </div>
  );
}

export const WIDGETS: Record<WidgetType, { C: ComponentType<WP>; route: string }> = {
  summary: { C: SummaryW, route: 'assistant' },
  weather: { C: WeatherW, route: 'weather' },
  traffic: { C: TrafficW, route: 'traffic' },
  agenda: { C: AgendaW, route: 'calendar' },
  tasks: { C: TasksW, route: 'tasks' },
  finance: { C: FinanceW, route: 'finance' },
  garage: { C: GarageW, route: 'garage' },
  family: { C: FamilyW, route: 'family' },
  home: { C: HomeW, route: 'home' },
  business: { C: BusinessW, route: 'business' },
  health: { C: HealthW, route: 'health' },
  goals: { C: GoalsW, route: 'goals' },
  countdown: { C: CountdownW, route: 'countdown' },
  quick: { C: QuickW, route: '' },
  notes: { C: NotesW, route: 'notes' },
  assistant: { C: AssistantW, route: 'assistant' },
  reminders: { C: RemindersW, route: 'calendar' },
  briefing: { C: BriefingW, route: 'briefing' },
  projects: { C: ProjectsW, route: 'projects' },
  memories: { C: MemoriesW, route: 'memories' },
  vault: { C: VaultW, route: 'vault' },
};
