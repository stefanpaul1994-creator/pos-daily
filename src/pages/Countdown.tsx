import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Timer } from 'lucide-react';
import { useStore, useNow } from '../lib/store';
import { countdownDate } from '../lib/insights';
import { daysUntil, fmtDate, parse } from '../lib/date';
import { uid } from '../lib/db';
import { PageHeader, IconBtn, FormSheet, Img, Empty, Btn } from '../components/ui';
import type { Countdown } from '../lib/types';

const KINDS = [{ value: 'custom', label: 'Dată personalizată' }, { value: 'salary', label: 'Salariu (din setări)' }, { value: 'weekend', label: 'Weekend' }, { value: 'christmas', label: 'Crăciun' }, { value: 'vacation', label: 'Următorul concediu' }];
const CATS = ['Personal', 'Financiar', 'Familie', 'Concediu', 'Sărbători', 'Aniversări', 'Zile de naștere', 'Evenimente', 'Termene'].map((x) => ({ value: x, label: x }));

export default function CountdownPage() {
  const { s, update } = useStore();
  const now = useNow(1000);
  const [sheet, setSheet] = useState<Countdown | 'new' | null>(null);
  const items = s.countdowns.map((c) => ({ c, date: countdownDate(c, s) })).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  return (
    <div>
      <PageHeader title="Countdown" subtitle="Numărători inverse" backTo="more" actions={<IconBtn label="Nou" active onClick={() => setSheet('new')}><Plus size={18} /></IconBtn>} />
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map(({ c, date }, i) => {
          const ms = date ? parse(date).getTime() - now.getTime() : 0;
          const d = date ? daysUntil(date) : null; const h = Math.max(0, Math.floor((ms % 86400000) / 3600000)); const m = Math.max(0, Math.floor((ms % 3600000) / 60000));
          return (
            <motion.button key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileTap={{ scale: 0.98 }} onClick={() => setSheet(c)}
              className="relative card rounded-[26px] overflow-hidden text-left h-48 p-5 flex flex-col justify-end">
              {c.imageId && <><Img id={c.imageId} className="absolute inset-0 size-full" /><div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" /></>}
              <div className="relative">
                <div className="text-[12px] text-mute uppercase tracking-wider">{c.category}</div>
                <div className="text-[19px] font-semibold">{c.title}</div>
                {d == null ? <div className="text-[13px] text-yellow mt-1">{c.kind === 'salary' ? 'Setează ziua salariului în Setări' : c.kind === 'vacation' ? 'Niciun concediu planificat' : 'Fără dată'}</div> : (
                  <div className="flex items-end gap-3 mt-1">
                    <div className="num text-[44px] font-semibold leading-none text-[var(--accent)]">{d}</div>
                    <div className="text-[13px] text-mute pb-1">{d === 1 ? 'zi' : 'zile'}{d < 7 && d >= 0 ? <span className="num"> · {h}h {m}m</span> : null}<br />{fmtDate(date!, { weekday: true, year: true })}</div>
                  </div>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
      {!items.length && <Empty icon={<Timer size={20} />} title="Nicio numărătoare" action={<Btn variant="primary" onClick={() => setSheet('new')}>Adaugă</Btn>} />}
      <FormSheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'new' ? 'Numărătoare nouă' : 'Editează'}
        fields={[{ k: 'title', label: 'Denumire', type: 'text', required: true }, { k: 'kind', label: 'Tip', type: 'select', options: KINDS }, { k: 'date', label: 'Data (pentru tip personalizat)', type: 'date' }, { k: 'yearly', label: 'Se repetă anual (aniversări, zile de naștere)', type: 'toggle' }, { k: 'category', label: 'Categorie', type: 'select', options: CATS }, { k: 'imageId', label: 'Imagine de fundal', type: 'image' }]}
        initial={sheet && sheet !== 'new' ? sheet : { kind: 'custom', category: 'Personal' }}
        onDelete={sheet && sheet !== 'new' ? () => update((d) => { d.countdowns = d.countdowns.filter((x) => x.id !== sheet.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet && sheet !== 'new') Object.assign(d.countdowns.find((x) => x.id === sheet.id)!, v); else d.countdowns.push({ ...(v as Countdown), id: uid() }); })} />
    </div>
  );
}
