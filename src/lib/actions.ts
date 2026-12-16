import type { AppState, Bill, Car, FuelLog, Task, Tx } from './types';
import { uid } from './db';
import { addMonths, stepRecurrence, today } from './date';

/** Mutații de domeniu reutilizate în module și în acțiunile rapide. */
export const A = {
  addTx(s: AppState, tx: Omit<Tx, 'id'>) {
    const t = { ...tx, id: uid(), amount: Math.abs(Number(tx.amount) || 0) };
    s.txs.push(t);
    s.balance += t.type === 'income' ? t.amount : -t.amount;
    return t;
  },
  editTx(s: AppState, tx: Tx) {
    const old = s.txs.find((x) => x.id === tx.id); if (!old) return;
    s.balance -= old.type === 'income' ? old.amount : -old.amount;
    Object.assign(old, { ...tx, amount: Math.abs(Number(tx.amount) || 0) });
    s.balance += old.type === 'income' ? old.amount : -old.amount;
  },
  delTx(s: AppState, id: string) {
    const old = s.txs.find((x) => x.id === id); if (!old) return;
    s.balance -= old.type === 'income' ? old.amount : -old.amount;
    s.txs = s.txs.filter((x) => x.id !== id);
  },
  payBill(s: AppState, id: string, createTx = true) {
    const b = s.bills.find((x) => x.id === id); if (!b) return;
    b.history = [...(b.history || []), { month: b.due.slice(0, 7), amount: b.amount, consumption: b.consumption }].slice(-36);
    if (createTx) A.addTx(s, { type: 'expense', amount: b.amount, category: 'Utilități', title: `Factură ${b.name}`, date: today() });
    if (b.recurring) { b.due = addMonths(b.due, 1); b.paid = false; b.paidAt = today(); }
    else { b.paid = true; b.paidAt = today(); }
  },
  newBill(p: Partial<Bill>): Bill {
    return { id: uid(), name: '', kind: 'altele', amount: 0, due: today(), paid: false, recurring: true, history: [], ...p } as Bill;
  },
  toggleTask(s: AppState, id: string) {
    const t = s.tasks.find((x) => x.id === id); if (!t) return;
    if (!t.done) {
      t.done = true; t.completedAt = new Date().toISOString();
      if (t.recurrence !== 'none') {
        const next: Task = { ...structuredClone(t), id: uid(), done: false, completedAt: undefined, due: stepRecurrence(t.due || today(), t.recurrence), subtasks: t.subtasks.map((x) => ({ ...x, done: false })), order: t.order + 0.5 };
        t.recurrence = 'none';
        s.tasks.push(next);
      }
    } else { t.done = false; t.completedAt = undefined; }
  },
  addFuel(s: AppState, carId: string, log: Omit<FuelLog, 'id'>, toFinance = true) {
    const c = s.cars.find((x) => x.id === carId); if (!c) return;
    c.fuelLogs.push({ ...log, id: uid() });
    c.fuelLogs.sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
    if (log.km && (!c.km || log.km > c.km)) c.km = log.km;
    if (toFinance) A.addTx(s, { type: 'expense', amount: Math.round(log.liters * log.price * 100) / 100, category: 'Combustibil', title: `Alimentare ${c.name || c.plate}`, date: log.date });
  },
};

/** Consumul mediu (l/100 km) din alimentările la plin consecutive. */
export function avgConsumption(c: Car) {
  const logs = [...c.fuelLogs].sort((a, b) => a.km - b.km);
  let liters = 0, km = 0, prevFull: FuelLog | null = null, acc = 0;
  for (const l of logs) {
    if (prevFull) acc += l.liters;
    if (l.full) {
      if (prevFull && l.km > prevFull.km) { liters += acc; km += l.km - prevFull.km; }
      prevFull = l; acc = 0;
    }
  }
  return km > 0 ? (liters / km) * 100 : null;
}
