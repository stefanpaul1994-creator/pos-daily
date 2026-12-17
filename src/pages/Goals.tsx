import { useState } from 'react';
import { celebrate } from '../lib/fx';
import { GoalsTop } from '../components/Overviews';
import { motion } from 'framer-motion';
import { Plus, Target, Check, Trash2, Minus } from 'lucide-react';
import { useStore } from '../lib/store';
import { daysUntil, fmtDate, today, zile } from '../lib/date';
import { num, pct } from '../lib/format';
import { uid } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Ring, Img, Pill, Empty, cx, inputCls } from '../components/ui';
import type { Goal } from '../lib/types';

const PRIO: Record<number, [string, string]> = { 1: ['Ridicată', '#FF453A'], 2: ['Medie', '#FF9F0A'], 3: ['Scăzută', '#8E8E93'] };
export const goalFields = [
  { k: 'imageId', label: 'Imagine', type: 'image' as const },
  { k: 'title', label: 'Denumire', type: 'text' as const, required: true },
  { k: 'category', label: 'Categorie', type: 'select' as const, options: ['Personal', 'Casă', 'Financiar', 'Familie', 'Tehnologie', 'Proiecte', 'Sănătate'].map((x) => ({ value: x, label: x })) },
  { k: 'target', label: 'Valoare țintă', type: 'number' as const, required: true },
  { k: 'current', label: 'Progres actual', type: 'number' as const },
  { k: 'unit', label: 'Unitate', type: 'text' as const, placeholder: 'lei, %, km…' },
  { k: 'deadline', label: 'Termen', type: 'date' as const },
  { k: 'priority', label: 'Prioritate', type: 'select' as const, options: [{ value: 1, label: 'Ridicată' }, { value: 2, label: 'Medie' }, { value: 3, label: 'Scăzută' }] },
];

export default function Goals() {
  const { s, update } = useStore();
  const [sheet, setSheet] = useState<Goal | 'new' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [ms, setMs] = useState('');
  const goals = [...s.goals].sort((a, b) => a.priority - b.priority || (a.deadline || '9').localeCompare(b.deadline || '9'));
  const patch = (id: string, fn: (g: Goal) => void) => update((d) => { const g = d.goals.find((x) => x.id === id); if (g) fn(g); });

  return (
    <div>
      <PageHeader bare title="Obiective personale" subtitle={`${goals.length} obiective · ${goals.filter((g) => g.current >= g.target).length} atinse`} backTo="more" actions={<IconBtn label="Obiectiv nou" active onClick={() => setSheet('new')}><Plus size={18} /></IconBtn>} />
      <GoalsTop onOpen={(id) => setOpen(id)} />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {goals.map((g) => {
          const p = pct(g.current, g.target); const msDone = g.milestones.filter((m) => m.done).length;
          return (
            <Card key={g.id} className="!p-0">
              {g.imageId && <Img id={g.imageId} className="w-full h-36" />}
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <Ring value={p} size={64}><span className="num text-[14px] font-semibold">{Math.round(p)}%</span></Ring>
                  <button className="flex-1 min-w-0 text-left" onClick={() => setSheet(g)}>
                    <div className="font-semibold text-[16px] leading-tight">{g.title}</div>
                    <div className="text-[12.5px] text-mute num mt-0.5">{num(g.current, 2)} / {num(g.target, 2)} {g.unit}</div>
                    <div className="flex gap-1.5 mt-1.5 flex-wrap"><Pill color={PRIO[g.priority][1]}>{PRIO[g.priority][0]}</Pill><Pill>{g.category}</Pill>{g.deadline && <Pill color={daysUntil(g.deadline) < 0 ? '#FF453A' : undefined}>{fmtDate(g.deadline, { year: true })} · {daysUntil(g.deadline) >= 0 ? zile(daysUntil(g.deadline)) : 'depășit'}</Pill>}</div>
                  </button>
                </div>
                <div className="flex gap-2 mt-3">
                  <Btn size="sm" onClick={() => patch(g.id, (x) => { x.current = Math.max(0, x.current - (x.target >= 100 ? Math.round(x.target / 20) : 1)); })}><Minus size={14} /></Btn>
                  <Btn size="sm" className="flex-1" variant="primary" onClick={() => patch(g.id, (x) => { x.current = Math.min(x.target, x.current + (x.target >= 100 ? Math.round(x.target / 20) : 1)); })} icon={<Plus size={14} />}>Progres</Btn>
                  <Btn size="sm" onClick={() => setOpen(open === g.id ? null : g.id)}>Etape {g.milestones.length ? `${msDone}/${g.milestones.length}` : ''}</Btn>
                </div>
                {open === g.id && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-3 space-y-1">
                    {g.milestones.map((m) => (
                      <div key={m.id} className="flex items-center gap-2 py-1">
                        <button onClick={() => { if (!m.done) celebrate(); patch(g.id, (x) => { const y = x.milestones.find((z) => z.id === m.id)!; y.done = !y.done; }); }} className={cx('size-5 rounded-md border grid place-items-center', m.done ? 'bg-green border-green text-black' : 'border-white/30')}>{m.done && <Check size={12} />}</button>
                        <span className={cx('flex-1 text-[14px]', m.done && 'line-through text-mute')}>{m.title}</span>
                        <button onClick={() => patch(g.id, (x) => { x.milestones = x.milestones.filter((z) => z.id !== m.id); })} className="text-mute"><Trash2 size={14} /></button>
                      </div>
                    ))}
                    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!ms.trim()) return; patch(g.id, (x) => x.milestones.push({ id: uid(), title: ms.trim(), done: false })); setMs(''); }}>
                      <input className={inputCls} placeholder="Etapă intermediară" value={ms} onChange={(e) => setMs(e.target.value)} /><Btn type="submit"><Plus size={16} /></Btn>
                    </form>
                  </motion.div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {!goals.length && <Empty icon={<Target size={20} />} title="Niciun obiectiv" text="Ex.: amenajarea curții, finalizarea foișorului, economii pentru vacanță, rambursare anticipată." action={<Btn variant="primary" onClick={() => setSheet('new')}>Adaugă obiectiv</Btn>} />}
      <FormSheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? 'Obiectiv nou' : 'Editează obiectivul'} fields={goalFields}
        initial={sheet && sheet !== 'new' ? sheet : { category: 'Personal', priority: 2, current: 0, unit: '%', target: 100 }}
        onDelete={sheet && sheet !== 'new' ? () => update((d) => { d.goals = d.goals.filter((x) => x.id !== sheet.id); }) : undefined}
        onSave={(v: any) => update((d) => { const x = { ...v, priority: Number(v.priority), current: Number(v.current) || 0, target: Number(v.target) || 1, unit: v.unit || '' }; if (sheet && sheet !== 'new') Object.assign(d.goals.find((g) => g.id === sheet.id)!, x); else d.goals.push({ ...x, id: uid(), milestones: [], createdAt: today() }); })} />
    </div>
  );
}
