import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Pin, Search, StickyNote } from 'lucide-react';
import { useStore } from '../lib/store';
import { PageHeader, IconBtn, FormSheet, Empty, inputCls, Btn } from '../components/ui';
import { useQuick } from '../components/QuickAdd';
import type { Note } from '../lib/types';

export default function Notes() {
  const { s, update } = useStore();
  const q = useQuick();
  const [edit, setEdit] = useState<Note | null>(null);
  const [f, setF] = useState('');
  const notes = s.notes.filter((n) => !f || (n.title + n.body).toLowerCase().includes(f.toLowerCase())).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div>
      <PageHeader title="Notițe" subtitle={`${s.notes.length} notițe`} backTo="more" actions={<IconBtn label="Notiță nouă" active onClick={() => q('note')}><Plus size={18} /></IconBtn>} />
      <div className="relative mb-4"><Search size={16} className="absolute left-3.5 top-3.5 text-mute" /><input className={inputCls + ' pl-10'} placeholder="Caută în notițe" value={f} onChange={(e) => setF(e.target.value)} /></div>
      <div className="columns-1 sm:columns-2 xl:columns-3 gap-3">
        {notes.map((n) => (
          <motion.button layout key={n.id} onClick={() => setEdit(n)} className="card rounded-[22px] p-4 mb-3 w-full text-left break-inside-avoid block">
            <div className="flex items-start gap-2">{n.title && <div className="font-semibold flex-1">{n.title}</div>}{n.pinned && <Pin size={14} className="text-[var(--accent)] shrink-0" />}</div>
            <div className="text-[14px] text-ink/80 whitespace-pre-line line-clamp-[12] mt-1">{n.body}</div>
            <div className="text-[11px] text-mute mt-2">{new Date(n.updatedAt).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', dateStyle: 'medium', timeStyle: 'short' })}</div>
          </motion.button>
        ))}
      </div>
      {!notes.length && <Empty icon={<StickyNote size={20} />} title="Nicio notiță" action={<Btn variant="primary" onClick={() => q('note')}>Scrie o notiță</Btn>} />}
      {edit && <FormSheet open onClose={() => setEdit(null)} title="Editează notița"
        fields={[{ k: 'title', label: 'Titlu', type: 'text' }, { k: 'body', label: 'Conținut', type: 'textarea', required: true }, { k: 'pinned', label: 'Fixată pe dashboard', type: 'toggle' }]} initial={edit}
        onDelete={() => update((d) => { d.notes = d.notes.filter((x) => x.id !== edit.id); })}
        onSave={(v: any) => update((d) => { Object.assign(d.notes.find((x) => x.id === edit.id)!, v, { updatedAt: new Date().toISOString() }); })} />}
    </div>
  );
}
