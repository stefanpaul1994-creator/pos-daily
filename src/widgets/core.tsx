import { useState, type ReactNode } from 'react';
import { celebrate } from '../lib/fx';
import { motion } from 'framer-motion';
import { Sparkles, CloudSun, Car, CalendarDays, ListChecks, Zap, StickyNote, Bot, Moon, Navigation, Droplets, Wind, Check, Plus, Wallet, ListPlus, Fuel, Home, Briefcase, Flower2, Flame, BellRing, ArrowRight, Send , ScanLine } from 'lucide-react';
import { useStore, useNow } from '../lib/store';
import { useWeather, wmo } from '../lib/weather';
import { dailySummary, nextEvent, todayTasks, garbageToday } from '../lib/insights';
import { addDays, expandEvents, fmtDuration, hm, relDay, today, toMin, fmtDate } from '../lib/date';
import { navLinks } from '../lib/format';
import { go, openUrl } from '../lib/router';
import { A } from '../lib/actions';
import { askLocal } from '../lib/assistant';
import { useQuick, EVENT_COLORS, TASK_COLORS } from '../components/QuickAdd';
import { WeatherIcon } from '../components/WeatherIcon';
import { Ring, Skeleton, AnimNum, NeedsConfig, cx, Pill } from '../components/ui';
import type { WidgetSize } from '../lib/types';

export interface WP { size: WidgetSize; accent: string }

export function Head({ icon, title, accent, right }: { icon: ReactNode; title: string; accent: string; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="grid place-items-center size-7 rounded-[10px]" style={{ background: accent + '1F', color: accent }}>{icon}</div>
      <div className="text-[13px] font-semibold text-mute tracking-wide uppercase flex-1 truncate">{title}</div>
      {right}
    </div>
  );
}
const big = (s: WidgetSize) => s === 'L' || s === 'XL';

/* ---------- Rezumat ---------- */
export function SummaryW({ size, accent }: WP) {
  const { s } = useStore();
  const w = useWeather(s.settings.city);
  const lines = dailySummary(s, w.data);
  return (
    <div>
      <Head icon={<Sparkles size={15} />} title="Rezumatul zilei" accent={accent} right={<Pill color={accent}>P•AI</Pill>} />
      <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cx('leading-snug text-ink/95', big(size) ? 'text-[19px]' : 'text-[16px]')}>
        {lines.join(' ')}
      </motion.p>
    </div>
  );
}

/* ---------- Meteo ---------- */
export function WeatherW({ size, accent }: WP) {
  const { s } = useStore();
  const { data, loading, error, offline } = useWeather(s.settings.city);
  if (loading && !data) return <div><Head icon={<CloudSun size={15} />} title="Meteo" accent={accent} /><Skeleton className="h-10 w-24 mb-2" /><Skeleton className="h-4 w-32" /></div>;
  if (!data) return <div><Head icon={<CloudSun size={15} />} title="Meteo" accent={accent} /><div className="text-sm text-mute">{error}</div></div>;
  const c = data.current;
  return (
    <div className="h-full flex flex-col">
      <Head icon={<CloudSun size={15} />} title={s.settings.city.name} accent={accent} right={offline ? <Pill>offline</Pill> : undefined} />
      <div className="flex items-center gap-3">
        <WeatherIcon code={c.code} size={size === 'S' ? 34 : 42} night={!c.isDay} />
        <div>
          <div className="num text-[38px] leading-none font-semibold"><AnimNum value={Math.round(c.temp)} />°</div>
          <div className="text-[12px] text-mute mt-1">{wmo(c.code).label}</div>
        </div>
        {size !== 'S' && (
          <div className="ml-auto text-right text-[12px] text-mute space-y-0.5 num">
            <div>↑ {Math.round(data.today.max)}° ↓ {Math.round(data.today.min)}°</div>
            <div className="flex items-center justify-end gap-1"><Droplets size={11} /> {data.today.precipProb}%</div>
            <div className="flex items-center justify-end gap-1"><Wind size={11} /> {Math.round(c.wind)} km/h</div>
          </div>
        )}
      </div>
      {size === 'S' && <div className="text-[12px] text-mute mt-2 num">↑{Math.round(data.today.max)}° ↓{Math.round(data.today.min)}° · {data.today.precipProb}%</div>}
      {size !== 'S' && (
        <div className="flex gap-3 mt-auto pt-3 overflow-x-auto no-scrollbar">
          {data.hourly.filter((_, i) => i % (big(size) ? 1 : 3) === 0).slice(0, big(size) ? 12 : 6).map((h) => (
            <div key={h.time} className="flex flex-col items-center gap-1 min-w-[34px]">
              <div className="text-[11px] text-mute num">{h.time.slice(11, 13)}</div>
              <WeatherIcon code={h.code} size={16} />
              <div className="text-[12px] num">{Math.round(h.temp)}°</div>
            </div>
          ))}
        </div>
      )}
      {size === 'XL' && (
        <div className="mt-3 space-y-1.5">
          {data.daily.slice(1, 7).map((d) => (
            <div key={d.date} className="flex items-center gap-2 text-[13px]"><span className="w-20 text-mute">{relDay(d.date)}</span><WeatherIcon code={d.code} size={15} /><span className="ml-auto num">{Math.round(d.min)}° / {Math.round(d.max)}°</span></div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Trafic ---------- */
export function TrafficW({ size, accent }: WP) {
  const { s } = useStore();
  const places = s.places.filter((p) => p.address || p.lat != null).slice(0, size === 'S' ? 1 : big(size) ? 4 : 2);
  return (
    <div>
      <Head icon={<Car size={15} />} title="Deplasări" accent={accent} right={!s.settings.trafficEndpoint && size !== 'S' ? <span className="text-[10px] text-yellow">fără trafic live</span> : undefined} />
      {!places.length && <div className="text-sm text-mute">Adaugă adresele favorite în modulul Deplasări.</div>}
      <div className="space-y-2">
        {places.map((p) => {
          const l = navLinks(p);
          return (
            <div key={p.id} className="flex items-center gap-2">
              <div className="flex-1 min-w-0"><div className="text-[15px] font-medium truncate">{p.name}</div>{size !== 'S' && <div className="text-[11px] text-mute truncate">{p.address}</div>}</div>
              <button onClick={(e) => { e.stopPropagation(); openUrl(l.waze); }} className="h-8 px-2.5 rounded-xl bg-[#33CCFF]/15 text-[#33CCFF] text-[12px] font-semibold">Waze</button>
              {size !== 'S' && <button onClick={(e) => { e.stopPropagation(); openUrl(l.google); }} className="h-8 px-2.5 rounded-xl bg-white/[0.07] text-[12px] font-semibold">Maps</button>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Agenda ---------- */
export function AgendaW({ size, accent }: WP) {
  const { s } = useStore();
  const now = useNow(30000);
  const t = today(); const nowM = toMin(hm(now));
  const ev = expandEvents(s.events, t, big(size) ? addDays(t, 6) : t);
  const ne = nextEvent(s);
  const until = ne ? (ne.occ === t ? toMin(ne.start) - nowM : null) : null;
  const shown = ev.filter((e) => e.occ > t || e.allDay || toMin(e.end || e.start) >= nowM).slice(0, size === 'XL' ? 9 : size === 'L' ? 6 : size === 'M' ? 2 : 1);
  return (
    <div>
      <Head icon={<CalendarDays size={15} />} title="Agenda" accent={accent} />
      {ne ? (
        <div className="mb-3">
          <div className="text-[11px] text-mute uppercase tracking-wider">Următoarea activitate</div>
          <div className="text-[17px] font-semibold truncate">{ne.title}</div>
          <div className="text-[13px] num" style={{ color: accent }}>
            {until != null ? `în ${fmtDuration(until)} · ${ne.start}` : `${relDay(ne.occ)}${ne.start ? ` · ${ne.start}` : ''}`}
          </div>
        </div>
      ) : <div className="text-sm text-mute mb-2">Nicio activitate programată în următoarele 30 de zile.</div>}
      {size !== 'S' && (
        <div className="space-y-1.5">
          {shown.filter((e) => !(ne && e.id === ne.id && e.occ === ne.occ)).map((e) => (
            <div key={e.id + e.occ} className="flex items-center gap-2.5 text-[14px]">
              <div className="w-1 h-7 rounded-full" style={{ background: EVENT_COLORS[e.cat] }} />
              <div className="flex-1 min-w-0 truncate">{e.title}</div>
              <div className="text-[12px] text-mute num whitespace-nowrap">{e.occ !== t ? `${relDay(e.occ)} ` : ''}{e.allDay ? 'toată ziua' : e.start}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Sarcini ---------- */
export function TasksW({ size, accent }: WP) {
  const { s, update } = useStore();
  const tt = todayTasks(s);
  const open = s.tasks.filter((x) => !x.done && !x.archived).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.priority - b.priority).slice(0, size === 'XL' ? 8 : size === 'L' ? 5 : 3);
  return (
    <div>
      <Head icon={<ListChecks size={15} />} title="Sarcini" accent={accent} />
      <div className="flex items-center gap-3">
        <Ring value={tt.pct} size={size === 'S' ? 62 : 70} stroke={7} color={accent}>
          <span className="num text-[15px] font-semibold">{Math.round(tt.pct)}%</span>
        </Ring>
        <div>
          <div className="num text-[22px] font-semibold">{tt.done}<span className="text-mute">/{tt.total}</span></div>
          <div className="text-[12px] text-mute">finalizate azi</div>
          {tt.overdue.length > 0 && <div className="text-[12px] text-red mt-0.5">{tt.overdue.length} restante</div>}
        </div>
      </div>
      {size !== 'S' && (
        <div className="mt-3 space-y-1">
          {open.map((x) => (
            <div key={x.id} className="flex items-center gap-2.5 py-1">
              <motion.button whileTap={{ scale: 0.8 }} onClick={(e) => { e.stopPropagation(); if (!x.done) celebrate(); update((d) => A.toggleTask(d, x.id)); }} className="size-[22px] rounded-full border-2 grid place-items-center shrink-0" style={{ borderColor: TASK_COLORS[x.cat] }} aria-label="Finalizează">
                {x.done && <Check size={12} />}
              </motion.button>
              <div className="flex-1 min-w-0 text-[14px] truncate">{x.title}</div>
              {x.due && <div className={cx('text-[11px] num', x.due < today() ? 'text-red' : 'text-mute')}>{relDay(x.due)}</div>}
            </div>
          ))}
          {!open.length && <div className="text-sm text-mute">Nicio sarcină deschisă.</div>}
        </div>
      )}
    </div>
  );
}

/* ---------- Acțiuni rapide ---------- */
export function useQuickActions() {
  const q = useQuick(); const { s } = useStore();
  const home = s.places.find((p) => p.kind === 'home'); const work = s.places.find((p) => p.kind === 'work');
  const nav = (p?: typeof home) => (p && (p.address || p.lat != null) ? openUrl(navLinks(p).waze) : go('traffic'));
  return [
    { label: 'Cheltuială', icon: <Wallet size={18} />, color: '#FF6B00', run: () => q('expense') },
    { label: 'Scanează', icon: <ScanLine size={18} />, color: '#FF6B00', run: () => q('scan') },
    { label: 'Sarcină', icon: <ListPlus size={18} />, color: '#0A84FF', run: () => q('task') },
    { label: 'Eveniment', icon: <CalendarDays size={18} />, color: '#30D158', run: () => q('event') },
    { label: 'Notiță', icon: <StickyNote size={18} />, color: '#FFD60A', run: () => q('note') },
    { label: 'Cumpărături', icon: <Plus size={18} />, color: '#FF375F', run: () => q('shopping') },
    { label: 'Alimentare', icon: <Fuel size={18} />, color: '#64D2FF', run: () => q('fuel') },
    { label: 'Acasă', icon: <Home size={18} />, color: '#F5F5F7', run: () => nav(home) },
    { label: 'Serviciu', icon: <Briefcase size={18} />, color: '#8E8E93', run: () => nav(work) },
    { label: 'Grădina', icon: <Flower2 size={18} />, color: '#FF6B00', run: () => openUrl(s.settings.gradinaUrl) },
    { label: 'Fumuri Fine', icon: <Flame size={18} />, color: '#BF5AF2', run: () => (s.settings.fumuriUrl ? openUrl(s.settings.fumuriUrl) : go('settings#links')), needs: !s.settings.fumuriUrl },
  ];
}
export function QuickW({ size, accent }: WP) {
  const actions = useQuickActions().slice(0, size === 'S' ? 4 : size === 'M' ? 5 : 10);
  return (
    <div>
      <Head icon={<Zap size={15} />} title="Rapid" accent={accent} />
      <div className={cx('grid gap-2', size === 'S' ? 'grid-cols-2' : 'grid-cols-5')}>
        {actions.map((a) => (
          <motion.button key={a.label} whileTap={{ scale: 0.9 }} onClick={(e) => { e.stopPropagation(); a.run(); }} className="flex flex-col items-center gap-1 py-1.5 rounded-2xl hover:bg-white/5" title={a.label}>
            <div className="size-10 rounded-[14px] grid place-items-center" style={{ background: a.color + '1F', color: a.color }}>{a.icon}</div>
            {size !== 'S' && <div className="text-[10.5px] text-mute truncate max-w-full">{a.label}</div>}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Notițe ---------- */
export function NotesW({ size, accent }: WP) {
  const { s } = useStore();
  const q = useQuick();
  const notes = [...s.notes].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, size === 'S' ? 1 : big(size) ? 5 : 2);
  return (
    <div>
      <Head icon={<StickyNote size={15} />} title="Notițe" accent={accent} right={<button onClick={(e) => { e.stopPropagation(); q('note'); }} className="text-mute hover:text-ink" aria-label="Notiță nouă"><Plus size={18} /></button>} />
      {!notes.length && <div className="text-sm text-mute">Nicio notiță.</div>}
      <div className="space-y-2">
        {notes.map((n) => (
          <div key={n.id} className="rounded-2xl bg-card2/70 px-3 py-2">
            {n.title && <div className="text-[14px] font-semibold truncate">{n.title}</div>}
            <div className="text-[13px] text-mute line-clamp-2">{n.body}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Asistent ---------- */
export function AssistantW({ accent }: WP) {
  const { s } = useStore();
  const [q, setQ] = useState(''); const [a, setA] = useState<string | null>(null);
  const ask = async () => { if (!q.trim()) return; const r = await askLocal(s, q); setA(r?.text ?? 'Nu am înțeles întrebarea. Deschide P•AI pentru exemple.'); };
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <Head icon={<Bot size={15} />} title="P•AI" accent={accent} right={<button onClick={() => go('assistant')} className="text-mute"><ArrowRight size={16} /></button>} />
      <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Întreabă ceva…" className="flex-1 h-10 rounded-2xl bg-card2 border border-line px-3 text-[15px] outline-none focus:border-[var(--accent)]" />
        <button className="size-10 rounded-2xl grid place-items-center text-black" style={{ background: accent }} aria-label="Trimite"><Send size={16} /></button>
      </form>
      {a && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-[13.5px] whitespace-pre-line text-ink/90 max-h-40 overflow-y-auto">{a}</motion.div>}
    </div>
  );
}

/* ---------- Night: mâine + reminder-uri ---------- */
export function RemindersW({ size, accent }: WP) {
  const { s } = useStore();
  const tm = addDays(today(), 1);
  const ev = expandEvents(s.events, tm, tm);
  const tasks = s.tasks.filter((x) => !x.done && !x.archived && x.due === tm);
  const rem = ev.filter((e) => e.reminder != null);
  const garbage = garbageToday(s, tm);
  return (
    <div>
      <Head icon={<Moon size={15} />} title={`Mâine · ${fmtDate(tm, { weekday: true })}`} accent={accent} />
      {!ev.length && !tasks.length && !garbage.length && <div className="text-sm text-mute">Nimic programat pentru mâine.</div>}
      <div className="space-y-1.5">
        {ev.slice(0, size === 'M' ? 3 : 8).map((e) => (
          <div key={e.id} className="flex items-center gap-2.5 text-[14px]"><div className="w-1 h-6 rounded-full" style={{ background: EVENT_COLORS[e.cat] }} /><span className="flex-1 truncate">{e.title}</span><span className="num text-mute text-[12px]">{e.allDay ? 'toată ziua' : e.start}</span></div>
        ))}
        {tasks.slice(0, 4).map((x) => <div key={x.id} className="flex items-center gap-2.5 text-[14px] text-ink/85"><ListChecks size={14} className="text-mute" /><span className="truncate">{x.title}</span>{x.time && <span className="ml-auto num text-[12px] text-mute">{x.time}</span>}</div>)}
        {garbage.map((g) => <div key={g.type} className="text-[13px] text-mute">🗑 Scoate gunoiul: {g.type}</div>)}
      </div>
      {rem.length > 0 && (
        <div className="mt-3 pt-3 border-t border-line">
          <div className="text-[11px] uppercase tracking-wider text-mute mb-1.5 flex items-center gap-1"><BellRing size={12} /> Reminder-uri configurate</div>
          {rem.map((e) => <div key={e.id} className="text-[13px] num">{e.start || '—'} · {e.title} <span className="text-mute">({e.reminder === 0 ? 'la oră' : e.reminder! >= 60 ? `${e.reminder! / 60} h înainte` : `${e.reminder} min înainte`})</span></div>)}
        </div>
      )}
    </div>
  );
}

export function TrafficNeeds() { return <NeedsConfig text="Trafic live: necesită configurare" onClick={() => go('settings#integrations')} />; }
export { Navigation };
