import { useState } from 'react';
import { celebrate } from '../lib/fx';
import { TasksTop } from '../components/Overviews';
import { AnimatePresence, motion, Reorder, useDragControls, useMotionValue, useTransform } from 'framer-motion';
import { Plus, GripVertical, Check, Clock, Archive, ArchiveRestore, ChevronDown, Repeat, Trash2, CalendarClock, ListChecks } from 'lucide-react';
import { useStore } from '../lib/store';
import { A } from '../lib/actions';
import { todayTasks } from '../lib/insights';
import { addDays, relDay, today } from '../lib/date';
import { uid } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, Ring, FormSheet, Segmented, Empty, Pill, cx, useToast, inputCls } from '../components/ui';
import { taskFields, TASK_CATS, TASK_COLORS, useQuick } from '../components/QuickAdd';
import type { Task } from '../lib/types';

const PRIO = { 1: ['Ridicată', '#FF453A'], 2: ['Medie', '#FF9F0A'], 3: ['Scăzută', '#8E8E93'] } as const;

export default function Tasks() {
  const { s, update } = useStore();
  const q = useQuick(); const toast = useToast();
  const [cat, setCat] = useState<string>('all');
  const [view, setView] = useState<'open' | 'done' | 'archive'>('open');
  const [editing, setEditing] = useState<Task | null>(null);
  const tt = todayTasks(s);

  const list = s.tasks
    .filter((t) => (view === 'archive' ? t.archived : !t.archived && (view === 'done' ? t.done : !t.done)))
    .filter((t) => cat === 'all' || t.cat === cat)
    .sort((a, b) => a.order - b.order);

  const reorder = (items: Task[]) => update((d) => { items.forEach((it, i) => { const t = d.tasks.find((x) => x.id === it.id); if (t) t.order = i; }); }, { silent: false });

  return (
    <div>
      <PageHeader bare title="Task Manager" subtitle={`${tt.done} din ${tt.total} finalizate azi${tt.overdue.length ? ` · ${tt.overdue.length} restante` : ''}`} backTo="daily" actions={<IconBtn label="Sarcină nouă" active onClick={() => q('task', cat !== 'all' ? { cat } : {})}><Plus size={18} /></IconBtn>} />
      <TasksTop />

      <Card className="mb-4">
        <div className="flex items-center gap-5">
          <Ring value={tt.pct} size={96} stroke={10}><div className="text-center"><div className="num text-[22px] font-semibold">{Math.round(tt.pct)}%</div><div className="text-[10px] text-mute -mt-0.5">azi</div></div></Ring>
          <div className="flex-1 grid grid-cols-3 gap-2 text-center">
            <div><div className="num text-[22px] font-semibold">{s.tasks.filter((t) => !t.done && !t.archived).length}</div><div className="text-[11px] text-mute">deschise</div></div>
            <div><div className="num text-[22px] font-semibold text-red">{tt.overdue.length}</div><div className="text-[11px] text-mute">restante</div></div>
            <div><div className="num text-[22px] font-semibold text-green">{tt.done}</div><div className="text-[11px] text-mute">gata azi</div></div>
          </div>
        </div>
      </Card>

      <Segmented className="mb-3" value={view} onChange={setView} options={[{ value: 'open', label: 'De făcut' }, { value: 'done', label: 'Finalizate' }, { value: 'archive', label: 'Arhivă' }]} />
      <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4">
        {[{ value: 'all', label: 'Toate' }, ...TASK_CATS].map((c) => (
          <button key={c.value} onClick={() => setCat(c.value)} className={cx('h-8 px-3 rounded-full text-[12.5px] font-medium border whitespace-nowrap flex items-center gap-1.5', cat === c.value ? 'bg-ink text-black border-transparent' : 'border-line text-mute')}>
            {c.value !== 'all' && <span className="size-2 rounded-full" style={{ background: TASK_COLORS[c.value] }} />}{c.label}
          </button>
        ))}
      </div>
      {view === 'open' && <div className="text-[11.5px] text-mute mb-2 px-1">Glisează spre dreapta pentru finalizare, spre stânga pentru amânare. Trage de mâner pentru reordonare.</div>}

      <Reorder.Group axis="y" values={list} onReorder={reorder} className="space-y-2">
        <AnimatePresence initial={false}>
          {list.map((t) => <TaskItem key={t.id} t={t} onEdit={() => setEditing(t)} onDone={() => { update((d) => A.toggleTask(d, t.id)); if (!t.done) { toast('Finalizată'); celebrate(); } }} onPostpone={() => { update((d) => { const x = d.tasks.find((y) => y.id === t.id)!; x.due = addDays(x.due && x.due >= today() ? x.due : today(), 1); }); toast('Amânată pe mâine'); }} />)}
        </AnimatePresence>
      </Reorder.Group>
      {!list.length && <Empty icon={<ListChecks size={20} />} title={view === 'archive' ? 'Arhiva este goală' : view === 'done' ? 'Nimic finalizat încă' : 'Nicio sarcină'} action={view === 'open' ? <Btn variant="primary" onClick={() => q('task')}>Adaugă sarcină</Btn> : undefined} />}

      {view === 'done' && list.length > 0 && <Btn className="mt-4" variant="ghost" icon={<Archive size={15} />} onClick={() => { update((d) => { d.tasks.forEach((t) => { if (t.done && !t.archived) t.archived = true; }); }); toast('Sarcinile finalizate au fost arhivate'); }}>Arhivează toate finalizatele</Btn>}

      {editing && (
        <FormSheet open onClose={() => setEditing(null)} title="Editează sarcina" fields={taskFields} initial={editing}
          onDelete={() => update((d) => { d.tasks = d.tasks.filter((x) => x.id !== editing.id); })}
          onSave={(v: any) => update((d) => { const t = d.tasks.find((x) => x.id === editing.id)!; Object.assign(t, { ...v, priority: Number(v.priority), due: v.due || undefined, time: v.time || undefined }); })}>
          <Subtasks id={editing.id} />
        </FormSheet>
      )}
    </div>
  );
}

function Subtasks({ id }: { id: string }) {
  const { s, update } = useStore();
  const t = s.tasks.find((x) => x.id === id); const [v, setV] = useState('');
  if (!t) return null;
  return (
    <div className="mt-2">
      <div className="text-[12px] font-medium text-mute mb-1.5 px-1">Subactivități</div>
      {t.subtasks.map((st) => (
        <div key={st.id} className="flex items-center gap-2 py-1.5">
          <button type="button" onClick={() => update((d) => { const x = d.tasks.find((y) => y.id === id)!.subtasks.find((z) => z.id === st.id)!; x.done = !x.done; })} className={cx('size-5 rounded-md border grid place-items-center', st.done ? 'bg-green border-green text-black' : 'border-white/30')}>{st.done && <Check size={12} />}</button>
          <span className={cx('flex-1 text-[14px]', st.done && 'line-through text-mute')}>{st.title}</span>
          <button type="button" onClick={() => update((d) => { const x = d.tasks.find((y) => y.id === id)!; x.subtasks = x.subtasks.filter((z) => z.id !== st.id); })} className="text-mute"><Trash2 size={14} /></button>
        </div>
      ))}
      <div className="flex gap-2 mt-1">
        <input className={inputCls} placeholder="Subactivitate nouă" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (v.trim()) { update((d) => { d.tasks.find((y) => y.id === id)!.subtasks.push({ id: uid(), title: v.trim(), done: false }); }); setV(''); } } }} />
        <Btn onClick={() => { if (v.trim()) { update((d) => { d.tasks.find((y) => y.id === id)!.subtasks.push({ id: uid(), title: v.trim(), done: false }); }); setV(''); } }}><Plus size={16} /></Btn>
      </div>
    </div>
  );
}

function TaskItem({ t, onEdit, onDone, onPostpone }: { t: Task; onEdit: () => void; onDone: () => void; onPostpone: () => void }) {
  const { update } = useStore();
  const controls = useDragControls();
  const x = useMotionValue(0);
  const bg = useTransform(x, [-120, 0, 120], ['#FF9F0A', 'rgba(0,0,0,0)', '#30D158']);
  const [open, setOpen] = useState(false);
  const sub = t.subtasks.length; const subDone = t.subtasks.filter((z) => z.done).length;
  const overdue = !t.done && t.due && t.due < today();
  return (
    <Reorder.Item value={t} dragListener={false} dragControls={controls} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60, height: 0 }} className="relative">
      <motion.div className="absolute inset-0 rounded-2xl flex items-center justify-between px-5 text-black font-semibold text-[13px]" style={{ background: bg }}>
        <span className="flex items-center gap-1"><Check size={16} />Gata</span><span className="flex items-center gap-1">Mâine<Clock size={16} /></span>
      </motion.div>
      <motion.div style={{ x }} drag={t.archived ? false : 'x'} dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6}
        onDragEnd={(_, i) => { if (i.offset.x > 100) onDone(); else if (i.offset.x < -100 && !t.done) onPostpone(); }}
        className="relative card rounded-2xl">
        <div className="flex items-center gap-2.5 p-3">
          <div onPointerDown={(e) => controls.start(e)} className="touch-none cursor-grab text-mute/60 -ml-1"><GripVertical size={17} /></div>
          <motion.button whileTap={{ scale: 0.8 }} onClick={onDone} aria-label="Finalizează" className="size-6 rounded-full border-2 grid place-items-center shrink-0" style={{ borderColor: TASK_COLORS[t.cat], background: t.done ? TASK_COLORS[t.cat] : 'transparent' }}>
            {t.done && <Check size={13} className="text-black" />}
          </motion.button>
          <button className="flex-1 min-w-0 text-left" onClick={onEdit}>
            <div className={cx('text-[15px] truncate', t.done && 'line-through text-mute')}>{t.title}</div>
            <div className="flex items-center gap-2 text-[11.5px] text-mute flex-wrap">
              {t.due && <span className={cx('num', overdue && 'text-red')}>{relDay(t.due)}{t.time ? ` ${t.time}` : ''}</span>}
              {t.recurrence !== 'none' && <Repeat size={11} />}
              {sub > 0 && <span className="num">{subDone}/{sub}</span>}
              <span style={{ color: PRIO[t.priority][1] }}>● {PRIO[t.priority][0]}</span>
            </div>
          </button>
          {(t.description || sub > 0) && <button onClick={() => setOpen(!open)} className="text-mute p-1"><ChevronDown size={16} className={cx('transition-transform', open && 'rotate-180')} /></button>}
          {!t.done && !t.archived && <button onClick={onPostpone} className="text-mute p-1" title="Amână o zi"><CalendarClock size={16} /></button>}
          <button onClick={() => update((d) => { const y = d.tasks.find((z) => z.id === t.id)!; y.archived = !y.archived; })} className="text-mute p-1" title={t.archived ? 'Restaurează' : 'Arhivează'}>{t.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}</button>
        </div>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-12 pb-3">
              {t.description && <p className="text-[13px] text-mute mb-2 whitespace-pre-line">{t.description}</p>}
              {t.subtasks.map((st) => (
                <button key={st.id} onClick={() => update((d) => { const z = d.tasks.find((y) => y.id === t.id)!.subtasks.find((w) => w.id === st.id)!; z.done = !z.done; })} className="flex items-center gap-2 py-1 text-[13.5px] w-full text-left">
                  <span className={cx('size-4 rounded border grid place-items-center', st.done ? 'bg-green border-green text-black' : 'border-white/30')}>{st.done && <Check size={10} />}</span>
                  <span className={cx(st.done && 'line-through text-mute')}>{st.title}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </Reorder.Item>
  );
}
export { Pill };
