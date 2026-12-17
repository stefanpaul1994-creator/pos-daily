import { createContext, useContext, useState, type ReactNode } from 'react';
import { FormSheet, type FieldDef } from './ui';
import { useStore } from '../lib/store';
import { A } from '../lib/actions';
import { uid } from '../lib/db';
import { today } from '../lib/date';
import type { CalEvent, Task } from '../lib/types';
import { ScanSheet } from './ScanSheet';

export type QuickKind = 'expense' | 'income' | 'task' | 'event' | 'note' | 'shopping' | 'fuel' | 'scan';
const Ctx = createContext<(k: QuickKind, initial?: Record<string, any>) => void>(() => {});
export const useQuick = () => useContext(Ctx);

export const TASK_CATS = [
  { value: 'personal', label: 'Personal' }, { value: 'family', label: 'Familie' }, { value: 'work', label: 'Serviciu' }, { value: 'home', label: 'Casă' },
  { value: 'car', label: 'Mașină' }, { value: 'gradina', label: 'Grădina cu Trandafiri' }, { value: 'digital', label: 'Proiecte digitale' }, { value: 'shopping', label: 'Cumpărături' },
];
export const EVENT_CATS = [
  { value: 'personal', label: 'Personal' }, { value: 'work', label: 'Profesional' }, { value: 'family', label: 'Familie' }, { value: 'gradina', label: 'Grădina cu Trandafiri' }, { value: 'other', label: 'Altele' },
];
export const EVENT_COLORS: Record<string, string> = { personal: '#0A84FF', work: '#8E8E93', family: '#30D158', gradina: '#FF6B00', other: '#BF5AF2' };
export const TASK_COLORS: Record<string, string> = { personal: '#0A84FF', family: '#30D158', work: '#8E8E93', home: '#FFD60A', car: '#64D2FF', gradina: '#FF6B00', digital: '#BF5AF2', shopping: '#FF375F' };
export const RECUR = [
  { value: 'none', label: 'Fără repetare' }, { value: 'daily', label: 'Zilnic' }, { value: 'weekly', label: 'Săptămânal' }, { value: 'monthly', label: 'Lunar' }, { value: 'yearly', label: 'Anual' },
];
export const REMINDERS = [
  { value: -1, label: 'Fără notificare' }, { value: 0, label: 'La ora evenimentului' }, { value: 5, label: '5 minute înainte' }, { value: 15, label: '15 minute înainte' },
  { value: 30, label: '30 minute înainte' }, { value: 60, label: '1 oră înainte' }, { value: 120, label: '2 ore înainte' }, { value: 1440, label: '1 zi înainte' },
];

export const taskFields: FieldDef[] = [
  { k: 'title', label: 'Titlu', type: 'text', required: true, placeholder: 'Ce ai de făcut?' },
  { k: 'description', label: 'Descriere', type: 'textarea' },
  { k: 'cat', label: 'Categorie', type: 'select', options: TASK_CATS },
  { k: 'priority', label: 'Prioritate', type: 'select', options: [{ value: 1, label: 'Ridicată' }, { value: 2, label: 'Medie' }, { value: 3, label: 'Scăzută' }] },
  { k: 'due', label: 'Termen', type: 'date' },
  { k: 'time', label: 'Oră', type: 'time' },
  { k: 'recurrence', label: 'Recurență', type: 'select', options: RECUR },
];
export const eventFields: FieldDef[] = [
  { k: 'title', label: 'Titlu', type: 'text', required: true },
  { k: 'cat', label: 'Categorie', type: 'select', options: EVENT_CATS },
  { k: 'date', label: 'Data', type: 'date', required: true },
  { k: 'allDay', label: 'Toată ziua', type: 'toggle' },
  { k: 'start', label: 'Ora de început', type: 'time' },
  { k: 'end', label: 'Ora de sfârșit', type: 'time' },
  { k: 'recurrence', label: 'Repetare', type: 'select', options: RECUR },
  { k: 'until', label: 'Repetă până la (opțional)', type: 'date' },
  { k: 'reminder', label: 'Notificare', type: 'select', options: REMINDERS },
  { k: 'important', label: 'Important', type: 'toggle' },
  { k: 'location', label: 'Locație', type: 'text' },
  { k: 'notes', label: 'Notițe', type: 'textarea' },
];
export const txFields = (cats: string[], type: 'income' | 'expense'): FieldDef[] => [
  { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true },
  { k: 'title', label: 'Descriere', type: 'text', placeholder: type === 'expense' ? 'ex. Cumpărături' : 'ex. Salariu' },
  { k: 'category', label: 'Categorie', type: 'select', options: cats.map((c) => ({ value: c, label: c })) },
  { k: 'date', label: 'Data', type: 'date', required: true },
  { k: 'note', label: 'Notă', type: 'text' },
];

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const { s, update } = useStore();
  const [kind, setKind] = useState<QuickKind | null>(null);
  const [init, setInit] = useState<Record<string, any>>({});
  const open = (k: QuickKind, initial: Record<string, any> = {}) => { setInit(initial); setKind(k); };
  const close = () => setKind(null);
  const t = today();

  return (
    <Ctx.Provider value={open}>
      {children}
      <ScanSheet open={kind === 'scan'} onClose={close} />
      <FormSheet open={kind === 'expense' || kind === 'income'} onClose={close} title={kind === 'income' ? 'Adaugă venit' : 'Adaugă cheltuială'}
        fields={txFields(s.categories, kind === 'income' ? 'income' : 'expense')}
        initial={{ date: t, category: kind === 'income' ? 'Salariu' : 'Alimente', ...init }}
        onSave={(v: any) => update((d) => { A.addTx(d, { type: kind === 'income' ? 'income' : 'expense', amount: v.amount, title: v.title || v.category, category: v.category, date: v.date, note: v.note }); })} />
      <FormSheet open={kind === 'task'} onClose={close} title="Sarcină nouă" fields={taskFields}
        initial={{ cat: 'personal', priority: 2, recurrence: 'none', due: t, ...init }}
        onSave={(v: any) => update((d) => {
          const task: Task = { id: uid(), title: v.title, description: v.description, cat: v.cat, priority: Number(v.priority) as 1 | 2 | 3, due: v.due || undefined, time: v.time || undefined, recurrence: v.recurrence, subtasks: [], done: false, order: -Date.now(), createdAt: new Date().toISOString() };
          d.tasks.push(task);
        })} />
      <FormSheet open={kind === 'event'} onClose={close} title="Eveniment nou" fields={eventFields}
        initial={{ cat: 'personal', date: t, recurrence: 'none', reminder: 15, ...init }}
        onSave={(v: any) => update((d) => {
          const e: CalEvent = { id: uid(), title: v.title, date: v.date, start: v.allDay ? undefined : v.start, end: v.allDay ? undefined : v.end, allDay: !!v.allDay || !v.start, cat: v.cat, recurrence: v.recurrence, until: v.until || undefined, reminder: Number(v.reminder) < 0 ? null : Number(v.reminder), important: !!v.important, location: v.location, notes: v.notes, source: 'local' };
          d.events.push(e);
        })} />
      <FormSheet open={kind === 'note'} onClose={close} title="Notiță nouă"
        fields={[{ k: 'title', label: 'Titlu', type: 'text' }, { k: 'body', label: 'Conținut', type: 'textarea', required: true }, { k: 'pinned', label: 'Fixează pe dashboard', type: 'toggle' }]}
        initial={{ ...init }}
        onSave={(v: any) => update((d) => { d.notes.unshift({ id: uid(), title: v.title || '', body: v.body, pinned: !!v.pinned, updatedAt: new Date().toISOString() }); })} />
      <FormSheet open={kind === 'shopping'} onClose={close} title="Adaugă pe lista de cumpărături"
        fields={[{ k: 'title', label: 'Produs', type: 'text', required: true }, { k: 'qty', label: 'Cantitate', type: 'text', placeholder: 'ex. 2 buc' }, { k: 'store', label: 'Magazin', type: 'text' }]}
        initial={{ ...init }}
        onSave={(v: any) => update((d) => { d.shopping.unshift({ id: uid(), title: v.title, qty: v.qty, store: v.store, done: false, addedAt: today() }); })} />
      <FormSheet open={kind === 'fuel'} onClose={close} title="Înregistrează alimentare"
        fields={s.cars.length ? [
          { k: 'carId', label: 'Mașina', type: 'select', options: s.cars.map((c) => ({ value: c.id, label: c.name || `${c.make} ${c.model}` || c.plate })) },
          { k: 'date', label: 'Data', type: 'date', required: true },
          { k: 'liters', label: 'Litri', type: 'number', required: true },
          { k: 'price', label: 'Preț / litru (lei)', type: 'number', required: true },
          { k: 'km', label: 'Kilometraj la bord', type: 'number', required: true },
          { k: 'full', label: 'Plin complet', type: 'toggle', hint: 'Necesar pentru calculul consumului mediu' },
          { k: 'station', label: 'Benzinărie', type: 'text' },
          { k: 'toFinance', label: 'Adaugă și la cheltuieli', type: 'toggle' },
        ] : [{ k: 'info', label: 'Nu ai nicio mașină înregistrată. Adaug-o în My Garage.', type: 'text' }]}
        initial={{ carId: s.cars[0]?.id, date: t, full: true, toFinance: true, price: [...(s.cars[0]?.fuelLogs || [])].sort((a, b) => b.date.localeCompare(a.date))[0]?.price, ...init }}
        onSave={(v: any) => { if (!s.cars.length) return; update((d) => A.addFuel(d, v.carId, { date: v.date, liters: v.liters, price: v.price, km: v.km, full: !!v.full, station: v.station }, !!v.toFinance)); }} />
    </Ctx.Provider>
  );
}
