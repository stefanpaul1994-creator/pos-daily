import { useState } from 'react';
import { celebrate } from '../lib/fx';
import { ProjectsTop } from '../components/Overviews';
import { motion } from 'framer-motion';
import { Plus, ExternalLink, Check, Trash2, FolderKanban, ListChecks } from 'lucide-react';
import { useStore } from '../lib/store';
import { daysUntil, fmtDate, today, zile } from '../lib/date';
import { money, pct } from '../lib/format';
import { openUrl, go } from '../lib/router';
import { uid } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Ring, Pill, Empty, Segmented, cx, inputCls } from '../components/ui';
import { useQuick } from '../components/QuickAdd';
import type { Project } from '../lib/types';

const ST: Record<Project['status'], [string, string]> = { idee: ['Idee', '#8E8E93'], activ: ['Activ', '#30D158'], pauza: ['În pauză', '#FFD60A'], finalizat: ['Finalizat', '#0A84FF'], arhivat: ['Arhivat', '#48484A'] };
const COLORS = ['#FF6B00', '#0A84FF', '#30D158', '#BF5AF2', '#FFD60A', '#FF375F', '#64D2FF'];

export default function Projects() {
  const { s, update } = useStore();
  const q = useQuick();
  const [sheet, setSheet] = useState<Project | 'new' | null>(null);
  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const [ms, setMs] = useState<Record<string, string>>({});
  const list = s.projectsP.filter((p) => filter === 'all' || (p.status !== 'arhivat' && p.status !== 'finalizat'));
  const patch = (id: string, fn: (p: Project) => void) => update((d) => { const p = d.projectsP.find((x) => x.id === id); if (p) fn(p); });
  const P = s.settings.privacy;
  const digitalTasks = s.tasks.filter((t) => t.cat === 'digital' && !t.done && !t.archived);

  return (
    <div>
      <PageHeader bare title="P•OS Projects" subtitle="Proiecte personale și digitale" backTo="more" actions={<IconBtn label="Proiect nou" active onClick={() => setSheet('new')}><Plus size={18} /></IconBtn>} />
      <ProjectsTop onOpen={(p) => setSheet(p)} />
      <Segmented className="mb-4" value={filter} onChange={setFilter} options={[{ value: 'active', label: 'Active' }, { value: 'all', label: 'Toate' }]} />
      <div className="grid md:grid-cols-2 gap-3">
        {list.map((p) => {
          const done = p.milestones.filter((m) => m.done).length; const v = p.milestones.length ? pct(done, p.milestones.length) : p.progress || 0;
          const tasks = s.tasks.filter((t) => !t.done && !t.archived && t.title.toLowerCase().includes(p.name.toLowerCase()));
          return (
            <Card key={p.id}>
              <div className="flex items-start gap-3">
                <Ring value={v} size={68} color={p.color || 'var(--accent)'}><span className="num text-[14px] font-semibold">{Math.round(v)}%</span></Ring>
                <button className="flex-1 min-w-0 text-left" onClick={() => setSheet(p)}>
                  <div className="font-semibold text-[18px]">{p.name}</div>
                  {p.description && <div className="text-[13px] text-mute line-clamp-2">{p.description}</div>}
                  <div className="flex gap-1.5 mt-1.5 flex-wrap"><Pill color={ST[p.status][1]}>{ST[p.status][0]}</Pill>{p.deadline && <Pill>{fmtDate(p.deadline, { year: true })} · {daysUntil(p.deadline) >= 0 ? zile(daysUntil(p.deadline)) : 'depășit'}</Pill>}</div>
                </button>
                {p.url && <IconBtn label="Deschide" onClick={() => openUrl(p.url!)}><ExternalLink size={16} /></IconBtn>}
              </div>
              {(p.revenue || p.costs) ? <div className="flex gap-4 mt-3 text-[13px]"><span className="text-mute">Venituri <span className="num text-green">{money(p.revenue || 0, P)}</span></span><span className="text-mute">Costuri <span className="num text-ink">{money(p.costs || 0, P)}</span></span></div> : null}
              <div className="mt-3 space-y-1">
                {p.milestones.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 py-0.5">
                    <motion.button whileTap={{ scale: 0.8 }} onClick={() => { if (!m.done) celebrate(); patch(p.id, (x) => { const y = x.milestones.find((z) => z.id === m.id)!; y.done = !y.done; }); }} className={cx('size-5 rounded-md border grid place-items-center', m.done ? 'border-transparent text-black' : 'border-white/30')} style={m.done ? { background: p.color || 'var(--accent)' } : {}}>{m.done && <Check size={12} />}</motion.button>
                    <span className={cx('flex-1 text-[14px]', m.done && 'line-through text-mute')}>{m.title}</span>
                    <button onClick={() => patch(p.id, (x) => { x.milestones = x.milestones.filter((z) => z.id !== m.id); })} className="text-mute"><Trash2 size={13} /></button>
                  </div>
                ))}
                <form className="flex gap-2 mt-1" onSubmit={(e) => { e.preventDefault(); const v2 = (ms[p.id] || '').trim(); if (!v2) return; patch(p.id, (x) => x.milestones.push({ id: uid(), title: v2, done: false })); setMs({ ...ms, [p.id]: '' }); }}>
                  <input className={cx(inputCls, '!h-9 text-[14px]')} placeholder="Etapă nouă" value={ms[p.id] || ''} onChange={(e) => setMs({ ...ms, [p.id]: e.target.value })} />
                  <Btn size="sm" type="submit"><Plus size={14} /></Btn>
                </form>
              </div>
              <div className="flex gap-2 mt-3">
                <Btn size="sm" icon={<ListChecks size={14} />} onClick={() => q('task', { cat: 'digital', title: `${p.name}: ` })}>Sarcină</Btn>
                {tasks.length > 0 && <Btn size="sm" variant="ghost" onClick={() => go('tasks')}>{tasks.length} sarcini deschise</Btn>}
              </div>
            </Card>
          );
        })}
      </div>
      {!list.length && <Empty icon={<FolderKanban size={20} />} title="Niciun proiect" action={<Btn variant="primary" onClick={() => setSheet('new')}>Adaugă proiect</Btn>} />}
      {digitalTasks.length > 0 && <div className="text-[12px] text-mute mt-4 px-1">Sarcinile din categoria „Proiecte digitale” care conțin numele proiectului sunt legate automat de el.</div>}
      <FormSheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? 'Proiect nou' : 'Editează proiectul'}
        fields={[
          { k: 'name', label: 'Denumire', type: 'text', required: true }, { k: 'description', label: 'Descriere', type: 'textarea' },
          { k: 'status', label: 'Status', type: 'select', options: Object.entries(ST).map(([value, [label]]) => ({ value, label })) },
          { k: 'url', label: 'Link (aplicație, repo, site)', type: 'url' }, { k: 'deadline', label: 'Termen', type: 'date' },
          { k: 'progress', label: 'Progres manual % (dacă nu folosești etape)', type: 'number' },
          { k: 'revenue', label: 'Venituri (lei)', type: 'number' }, { k: 'costs', label: 'Costuri (lei)', type: 'number' },
          { k: 'color', label: 'Culoare', type: 'select', options: COLORS.map((c, i) => ({ value: c, label: ['Portocaliu', 'Albastru', 'Verde', 'Violet', 'Galben', 'Roz', 'Turcoaz'][i] })) },
          { k: 'notes', label: 'Notițe', type: 'textarea' },
        ]}
        initial={sheet && sheet !== 'new' ? sheet : { status: 'activ', color: COLORS[s.projectsP.length % COLORS.length] }}
        onDelete={sheet && sheet !== 'new' ? () => update((d) => { d.projectsP = d.projectsP.filter((x) => x.id !== sheet.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet && sheet !== 'new') Object.assign(d.projectsP.find((x) => x.id === sheet.id)!, v); else d.projectsP.push({ ...v, id: uid(), milestones: [], createdAt: today() }); })} />
    </div>
  );
}
