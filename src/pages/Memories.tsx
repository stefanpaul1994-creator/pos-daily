import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Shuffle, Images, X, Pencil, CalendarHeart } from 'lucide-react';
import { useStore } from '../lib/store';
import { fmtDate, today, LUNI, parse, ageText, exactAge } from '../lib/date';
import { uid, media } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Img, Empty, Pill, Segmented, cx } from '../components/ui';
import type { Memory } from '../lib/types';

export default function Memories() {
  const { s, update } = useStore();
  const [sheet, setSheet] = useState<Memory | 'new' | null>(null);
  const [view, setView] = useState<Memory | null>(null);
  const [who, setWho] = useState('all');
  const t = today();
  const lucas = s.family.find((m) => m.birth && /fiu|fiic|copil/i.test(m.role)) || s.family.find((m) => m.birth && /lucas/i.test(m.name));
  const list = [...s.memories].filter((m) => who === 'all' || m.people.includes(who)).sort((a, b) => b.date.localeCompare(a.date));
  const onThisDay = s.memories.filter((m) => m.date.slice(5) === t.slice(5) && m.date < t);
  const groups: Record<string, Memory[]> = {};
  list.forEach((m) => (groups[m.date.slice(0, 7)] ||= []).push(m));
  const random = () => { if (s.memories.length) setView(s.memories[Math.floor(Math.random() * s.memories.length)]); };

  return (
    <div>
      <PageHeader title="P•OS Memories" subtitle={`${s.memories.length} amintiri de familie`} backTo="more" actions={<>
        <IconBtn label="Amintire aleatorie" onClick={random}><Shuffle size={17} /></IconBtn>
        <IconBtn label="Amintire nouă" active onClick={() => setSheet('new')}><Plus size={18} /></IconBtn>
      </>} />

      {onThisDay.length > 0 && (
        <Card className="mb-4">
          <div className="text-[12px] text-mute uppercase tracking-wider mb-2 flex items-center gap-1"><CalendarHeart size={13} />În această zi</div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar">{onThisDay.map((m) => (
            <button key={m.id} onClick={() => setView(m)} className="shrink-0 w-40 text-left"><Img id={m.photoId} className="w-40 h-28 rounded-2xl" /><div className="text-[13px] mt-1 truncate">{m.title}</div><div className="text-[11px] text-mute">acum {Number(t.slice(0, 4)) - Number(m.date.slice(0, 4))} ani</div></button>
          ))}</div>
        </Card>
      )}

      <Segmented className="mb-4" value={who} onChange={setWho} options={[{ value: 'all', label: 'Toți' }, ...s.family.map((m) => ({ value: m.id, label: m.name.split(' ')[0] }))]} />

      {Object.entries(groups).map(([k, ms]) => {
        const d = parse(k + '-01');
        return (
          <div key={k} className="mb-6">
            <div className="flex items-baseline gap-2 mb-2 px-1"><h3 className="text-[17px] font-semibold capitalize">{LUNI[d.getMonth()]} {d.getFullYear()}</h3>{lucas?.birth && k >= lucas.birth.slice(0, 7) && <span className="text-[12px] text-mute">{lucas.name.split(' ')[0]}: {(() => { const a = exactAge(lucas.birth!, k + '-28'); return a.y ? `${a.y} an${a.y > 1 ? 'i' : ''} ${a.m} luni` : `${a.m} luni`; })()}</span>}</div>
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-2">
              {ms.map((m, i) => (
                <motion.button key={m.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} onClick={() => setView(m)} className={cx('relative rounded-[20px] overflow-hidden text-left', i === 0 && ms.length > 2 ? 'col-span-2 row-span-2 aspect-square' : 'aspect-square')}>
                  {m.photoId ? <Img id={m.photoId} className="absolute inset-0 size-full" /> : <div className="absolute inset-0 bg-card2" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3"><div className="text-[13.5px] font-semibold truncate">{m.title}</div><div className="text-[11px] text-white/70">{fmtDate(m.date, { year: true })}</div></div>
                </motion.button>
              ))}
            </div>
          </div>
        );
      })}
      {!list.length && <Empty icon={<Images size={20} />} title="Nicio amintire încă" text="Adaugă fotografii cu copiii și momentele importante ale familiei." action={<Btn variant="primary" onClick={() => setSheet('new')}>Adaugă amintire</Btn>} />}

      <AnimatePresence>
        {view && (
          <motion.div className="fixed inset-0 z-50 bg-black/95 flex flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="flex justify-between p-4 pt-safe"><IconBtn label="Editează" onClick={() => { setSheet(view); setView(null); }}><Pencil size={16} /></IconBtn><IconBtn label="Închide" onClick={() => setView(null)}><X size={18} /></IconBtn></div>
            <motion.div className="flex-1 min-h-0 px-4" initial={{ scale: 0.95 }} animate={{ scale: 1 }}>{view.photoId && <Img id={view.photoId} className="size-full !object-contain rounded-2xl" />}</motion.div>
            <div className="p-5 pb-safe">
              <div className="text-[22px] font-semibold">{view.title}</div>
              <div className="text-[13px] text-mute">{fmtDate(view.date, { weekday: true, year: true })}{lucas?.birth && view.date >= lucas.birth ? ` · ${lucas.name.split(' ')[0]} avea ${ageText(lucas.birth).replace(/, \d+ zile?$/, '') || 'câteva zile'}` : ''}</div>
              {view.text && <p className="text-[15px] mt-2 text-ink/85 whitespace-pre-line">{view.text}</p>}
              <div className="flex gap-1.5 mt-2 flex-wrap">{view.people.map((p) => <Pill key={p}>{s.family.find((f) => f.id === p)?.name}</Pill>)}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <FormSheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? 'Amintire nouă' : 'Editează amintirea'}
        fields={[{ k: 'photoId', label: 'Fotografie', type: 'image' }, { k: 'title', label: 'Titlu', type: 'text', required: true, placeholder: 'ex. Primii pași' }, { k: 'date', label: 'Data', type: 'date', required: true }, { k: 'text', label: 'Povestea', type: 'textarea' }, ...s.family.map((f) => ({ k: `p_${f.id}`, label: f.name, type: 'toggle' as const }))]}
        initial={sheet && sheet !== 'new' ? { ...sheet, ...Object.fromEntries(sheet.people.map((p) => [`p_${p}`, true])) } : { date: t, ...(lucas ? { [`p_${lucas.id}`]: true } : {}) }}
        onDelete={sheet && sheet !== 'new' ? () => { update((d) => { d.memories = d.memories.filter((x) => x.id !== sheet.id); }); if (sheet.photoId) media.del(sheet.photoId); } : undefined}
        onSave={(v: any) => update((d) => {
          const m: Memory = { id: sheet && sheet !== 'new' ? sheet.id : uid(), title: v.title, date: v.date, photoId: v.photoId, text: v.text, people: s.family.filter((f) => v[`p_${f.id}`]).map((f) => f.id) };
          if (sheet && sheet !== 'new') d.memories = d.memories.map((x) => (x.id === m.id ? m : x)); else d.memories.push(m);
        })} />
    </div>
  );
}
