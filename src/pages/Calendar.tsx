import { allBiz } from '../lib/insights';
import { AgendaTop } from '../components/Overviews';
import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Plus, Upload, Repeat, Bell, MapPin, CalendarDays } from 'lucide-react';
import { useStore, useNow } from '../lib/store';
import { addDays, addMonths, expandEvents, fmtDate, fmtDuration, hm, iso, LUNI, parse, today, toMin, ZILE, ZILE_SCURT, relDay } from '../lib/date';
import { uid } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Section, Empty, NeedsConfig, Segmented, Pill, cx, useToast } from '../components/ui';
import { eventFields, EVENT_CATS, EVENT_COLORS, useQuick } from '../components/QuickAdd';
import type { CalEvent } from '../lib/types';

/** Import simplu .ics (iCloud/Google export) — evenimente VEVENT. */
function parseICS(text: string): CalEvent[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const out: CalEvent[] = []; let cur: Record<string, string> | null = null;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') cur = {};
    else if (l === 'END:VEVENT' && cur) {
      const ds = cur.DTSTART || ''; const de = cur.DTEND || '';
      const d = ds.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
      if (d) {
        const allDay = !d[4]; const e = de.match(/T(\d{2})(\d{2})/);
        const rr = cur.RRULE || ''; const freq = rr.match(/FREQ=(\w+)/)?.[1];
        out.push({ id: uid(), title: (cur.SUMMARY || 'Eveniment').replace(/\\,/g, ',').replace(/\\n/g, ' '), date: `${d[1]}-${d[2]}-${d[3]}`, allDay, start: allDay ? undefined : `${d[4]}:${d[5]}`, end: e ? `${e[1]}:${e[2]}` : undefined, cat: 'personal', recurrence: freq === 'DAILY' ? 'daily' : freq === 'WEEKLY' ? 'weekly' : freq === 'MONTHLY' ? 'monthly' : freq === 'YEARLY' ? 'yearly' : 'none', reminder: null, location: cur.LOCATION?.replace(/\\,/g, ','), source: 'ics' });
      }
      cur = null;
    } else if (cur) { const i = l.indexOf(':'); const k = l.slice(0, i).split(';')[0]; cur[k] = l.slice(i + 1); }
  }
  return out;
}

export default function CalendarPage() {
  const { s, update } = useStore();
  const q = useQuick(); const toast = useToast();
  const now = useNow(30000);
  const [month, setMonth] = useState(today().slice(0, 7) + '-01');
  const [sel, setSel] = useState(today());
  const [view, setView] = useState<'month' | 'week'>('month');
  const [filter, setFilter] = useState<string[]>([]);
  const [editing, setEditing] = useState<CalEvent | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const events = s.events.filter((e) => !filter.length || filter.includes(e.cat));
  const first = parse(month); const startOffset = (first.getDay() + 6) % 7;
  const gridStart = addDays(month, -startOffset);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const occ = useMemo(() => expandEvents(events, days[0], days[41]), [events, month]);
  const bizOcc = allBiz(s).filter((b) => b.status !== 'anulat');
  const byDay = useMemo(() => { const m: Record<string, typeof occ> = {}; occ.forEach((e) => (m[e.occ] ||= []).push(e)); return m; }, [occ]);
  const dayEvents = expandEvents(events, sel, sel);
  const dayBiz = bizOcc.filter((b) => b.date === sel);
  const week = expandEvents(events, today(), addDays(today(), 6));
  const nowM = toMin(hm(now));
  const next = expandEvents(s.events, today(), addDays(today(), 60)).find((e) => e.occ > today() || (!e.allDay && toMin(e.start) >= nowM));

  return (
    <div>
      <PageHeader bare title="Calendar" subtitle={next ? `Următoarea: ${next.title} · ${next.occ === today() ? `în ${fmtDuration(toMin(next.start) - nowM)}` : relDay(next.occ)}` : 'Nicio activitate viitoare'} backTo="daily"
        actions={<>
          <IconBtn label="Importă .ics" onClick={() => fileRef.current?.click()}><Upload size={17} /></IconBtn>
          <IconBtn label="Eveniment nou" active onClick={() => q('event', { date: sel })}><Plus size={18} /></IconBtn>
        </>} />
      <AgendaTop sel={sel} setSel={(d) => { setSel(d); setMonth(d.slice(0, 7) + '-01'); }} />
      <input ref={fileRef} type="file" accept=".ics,text/calendar" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return; const evs = parseICS(await f.text());
        update((d) => { d.events.push(...evs); }); toast(`${evs.length} evenimente importate`); e.target.value = '';
      }} />

      <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4">
        {EVENT_CATS.map((c) => {
          const on = filter.includes(c.value);
          return <button key={c.value} onClick={() => setFilter(on ? filter.filter((x) => x !== c.value) : [...filter, c.value])} className={cx('h-8 px-3 rounded-full text-[12.5px] font-medium border whitespace-nowrap flex items-center gap-1.5', on ? 'border-transparent text-black' : 'border-line text-mute')} style={on ? { background: EVENT_COLORS[c.value] } : {}}>
            {!on && <span className="size-2 rounded-full" style={{ background: EVENT_COLORS[c.value] }} />}{c.label}</button>;
        })}
      </div>

      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-4">
        <Card>
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 text-[19px] font-semibold capitalize">{LUNI[first.getMonth()]} <span className="text-mute num">{first.getFullYear()}</span></div>
            <Segmented value={view} onChange={setView} options={[{ value: 'month', label: 'Lună' }, { value: 'week', label: '7 zile' }]} />
            <IconBtn label="Luna anterioară" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></IconBtn>
            <IconBtn label="Luna următoare" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></IconBtn>
          </div>
          {view === 'month' ? (
            <>
              <div className="grid grid-cols-7 text-center text-[11px] text-mute mb-1">{[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d}>{ZILE_SCURT[d]}</div>)}</div>
              <div className="grid grid-cols-7 gap-1">
                {days.map((d) => {
                  const inM = d.slice(0, 7) === month.slice(0, 7); const ev = byDay[d] || []; const bz = bizOcc.filter((b) => b.date === d);
                  return (
                    <motion.button whileTap={{ scale: 0.92 }} key={d} onClick={() => setSel(d)} className={cx('aspect-square rounded-2xl flex flex-col items-center justify-center gap-1 text-[14px] num relative isolate', sel === d ? 'text-black font-semibold' : d === today() ? 'text-[var(--accent)] font-semibold bg-[var(--accent)]/10' : inM ? 'text-ink hover:bg-white/5' : 'text-mute/40')}>
                      {sel === d && <motion.span layoutId="cal-sel" className="absolute inset-0 -z-10 rounded-2xl bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                      {parse(d).getDate()}
                      <div className="flex gap-0.5 h-1.5">{[...ev.slice(0, 3).map((e) => EVENT_COLORS[e.cat]), ...bz.slice(0, 1).map(() => '#FF6B00')].map((c, i) => <span key={i} className="size-1.5 rounded-full" style={{ background: c }} />)}</div>
                    </motion.button>
                  );
                })}
              </div>
              <div className="flex justify-center mt-3"><Btn size="sm" variant="ghost" onClick={() => { setMonth(today().slice(0, 7) + '-01'); setSel(today()); }}>Astăzi</Btn></div>
            </>
          ) : (
            <div className="space-y-3">
              {Array.from({ length: 7 }, (_, i) => addDays(today(), i)).map((d) => {
                const ev = week.filter((e) => e.occ === d);
                return (
                  <div key={d}>
                    <div className="text-[12px] text-mute mb-1">{relDay(d)} · {fmtDate(d)}</div>
                    {ev.length ? ev.map((e) => <EvRow key={e.id + e.occ} e={e} onClick={() => setEditing(e)} />) : <div className="text-[13px] text-mute/60 pl-3">—</div>}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div>
          <Section title={`${ZILE[parse(sel).getDay()]}, ${fmtDate(sel, { year: true })}`} action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => q('event', { date: sel })}>Adaugă</Btn>}>
            <AnimatePresence mode="wait" initial={false}>
            <motion.div key={sel} initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="space-y-2 stagger">
              {dayEvents.map((e) => <EvRow key={e.id} e={e} onClick={() => setEditing(e)} />)}
              {dayBiz.map((b) => <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-card2/60 border border-line p-3"><div className="w-1 self-stretch rounded-full bg-orange" /><div className="flex-1"><div className="font-medium">{b.title}</div><div className="text-[12px] text-mute">Grădina cu Trandafiri{b.guests ? ` · ${b.guests} invitați` : ''}</div></div><Pill color="#FF6B00">{b.status}</Pill></div>)}
              {!dayEvents.length && !dayBiz.length && <Empty icon={<CalendarDays size={20} />} title="Zi liberă" text="Nicio activitate în această zi." />}
            </motion.div>
            </AnimatePresence>
          </Section>
          <Section title="Integrări">
            <Card className="!p-4">
              <div className="flex items-center gap-3"><div className="flex-1"><div className="font-medium">Google Calendar</div><div className="text-[12px] text-mute">Sincronizarea bidirecțională necesită un client OAuth Google configurat pe server.</div></div><NeedsConfig onClick={() => window.location.hash = '/settings#integrations'} /></div>
              <div className="text-[12px] text-mute mt-3">Între timp poți importa un fișier .ics exportat din Google Calendar sau iCloud (butonul ⇪ de sus).</div>
            </Card>
          </Section>
        </div>
      </div>

      {editing && (
        <FormSheet open={!!editing} onClose={() => setEditing(null)} title="Editează evenimentul" fields={eventFields}
          initial={{ ...editing, reminder: editing.reminder ?? -1 }}
          onDelete={() => update((d) => { d.events = d.events.filter((x) => x.id !== editing.id); })}
          onSave={(v: any) => update((d) => {
            const e = d.events.find((x) => x.id === editing.id); if (!e) return;
            Object.assign(e, { title: v.title, cat: v.cat, date: v.date, allDay: !!v.allDay || !v.start, start: v.allDay ? undefined : v.start, end: v.allDay ? undefined : v.end, recurrence: v.recurrence, until: v.until || undefined, reminder: Number(v.reminder) < 0 ? null : Number(v.reminder), important: !!v.important, location: v.location, notes: v.notes });
          })}>
          {editing.recurrence !== 'none' && <div className="text-[12px] text-mute mt-1">Modificările se aplică tuturor repetărilor acestui eveniment.</div>}
        </FormSheet>
      )}
    </div>
  );
}

function EvRow({ e, onClick }: { e: CalEvent & { occ?: string }; onClick: () => void }) {
  return (
    <motion.button whileTap={{ scale: 0.98 }} onClick={onClick} className="w-full text-left flex items-center gap-3 rounded-2xl bg-card2/60 border border-line p-3 mb-2">
      <div className="w-1 self-stretch rounded-full" style={{ background: EVENT_COLORS[e.cat] }} />
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate flex items-center gap-1.5">{e.title}{e.important && <span className="text-orange">•</span>}</div>
        <div className="text-[12px] text-mute flex items-center gap-2 flex-wrap">
          <span className="num">{e.allDay ? 'Toată ziua' : `${e.start || ''}${e.end ? `–${e.end}` : ''}`}</span>
          {e.recurrence !== 'none' && <Repeat size={11} />}{e.reminder != null && <Bell size={11} />}
          {e.location && <span className="flex items-center gap-0.5 truncate"><MapPin size={11} />{e.location}</span>}
        </div>
      </div>
    </motion.button>
  );
}
export { iso };
