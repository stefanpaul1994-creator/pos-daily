import type { AppState } from './types';
import { addDays, monthKey, today } from './date';

export interface ScorePart { k: string; label: string; value: number | null; detail: string }
export const DEFAULT_W: Record<string, number> = { tasks: 30, steps: 20, sleep: 20, water: 10, budget: 10, focus: 10 };
export const W_LABEL: Record<string, string> = { tasks: 'Sarcini', steps: 'Pași', sleep: 'Somn', water: 'Apă', budget: 'Buget', focus: 'Focus' };

/** Scorul unei zile, doar din date introduse. Componentele fără date sunt ignorate (nu trag scorul în jos). */
export function dayScore(s: AppState, date = today()) {
  const W = { ...DEFAULT_W, ...(s.settings.ext?.scoreW || {}) };
  const parts: ScorePart[] = [];
  const due = s.tasks.filter((t) => !t.archived && (t.due === date || t.completedAt?.slice(0, 10) === date));
  const done = due.filter((t) => t.done && t.completedAt?.slice(0, 10) === date).length;
  parts.push({ k: 'tasks', label: 'Sarcini', value: due.length ? done / due.length : null, detail: due.length ? `${done}/${due.length} făcute` : 'nicio sarcină programată' });
  const h = s.health.find((x) => x.date === date); const g = s.settings.healthGoals;
  parts.push({ k: 'steps', label: 'Pași', value: h?.steps != null && g.steps ? Math.min(1, h.steps / g.steps) : null, detail: h?.steps != null ? `${h.steps} / ${g.steps}` : 'neintrodus' });
  parts.push({ k: 'sleep', label: 'Somn', value: h?.sleep != null && g.sleep ? Math.min(1, h.sleep / g.sleep) : null, detail: h?.sleep != null ? `${h.sleep} h / ${g.sleep} h` : 'neintrodus' });
  parts.push({ k: 'water', label: 'Apă', value: h?.water != null && g.water ? Math.min(1, h.water / g.water) : null, detail: h?.water != null ? `${h.water} / ${g.water}` : 'neintrodus' });
  const budget = s.settings.monthlyBudget;
  if (budget) {
    const dim = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0).getDate();
    const spent = s.txs.filter((t) => t.type === 'expense' && t.date === date).reduce((a, t) => a + t.amount, 0);
    const daily = budget / dim;
    parts.push({ k: 'budget', label: 'Buget', value: spent <= daily ? 1 : Math.max(0, 1 - (spent - daily) / daily), detail: `${Math.round(spent)} / ${Math.round(daily)} lei pe zi` });
  } else parts.push({ k: 'budget', label: 'Buget', value: null, detail: 'fără buget lunar fix' });
  const focus = ((s.col?.focus || []) as any[]).filter((f) => f.date === date).reduce((a, f) => a + (Number(f.minutes) || 0), 0);
  const fg = Number(s.settings.ext?.focusGoal) || 50;
  parts.push({ k: 'focus', label: 'Focus', value: focus ? Math.min(1, focus / fg) : null, detail: focus ? `${focus} / ${fg} min` : 'nicio sesiune' });
  const used = parts.filter((p) => p.value != null && (W[p.k] || 0) > 0);
  const tw = used.reduce((a, p) => a + W[p.k], 0);
  const score = tw ? Math.round((used.reduce((a, p) => a + (p.value as number) * W[p.k], 0) / tw) * 100) : null;
  return { score, parts, W };
}

export function weekRange(end = today()) { return { from: addDays(end, -6), to: end }; }

/** Raport pentru un interval — doar date reale. */
export function periodReport(s: AppState, from: string, to: string) {
  const inR = (d?: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
  const tx = s.txs.filter((t) => inR(t.date));
  const exp = tx.filter((t) => t.type === 'expense'); const inc = tx.filter((t) => t.type === 'income');
  const byCat: Record<string, number> = {}; for (const t of exp) byCat[t.category] = (byCat[t.category] || 0) + t.amount;
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const tasksDone = s.tasks.filter((t) => t.done && inR(t.completedAt));
  const events = s.events.filter((e) => inR(e.date));
  const health = s.health.filter((h) => inR(h.date));
  const avg = (k: 'steps' | 'sleep') => { const v = health.map((h) => h[k]).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const focus = ((s.col?.focus || []) as any[]).filter((f) => inR(f.date)).reduce((a, f) => a + (Number(f.minutes) || 0), 0);
  const km = s.cars.flatMap((c) => c.fuelLogs).filter((f) => inR(f.date));
  const fuel = km.reduce((a, f) => a + f.liters * f.price, 0);
  const memories = s.memories.filter((m) => inR(m.date));
  const lucas = ((s.col?.lucas || []) as any[]).filter((r) => inR(r.date));
  const biz = [...s.biz, ...(s.bizRemote || [])].filter((b) => inR(b.date) && b.status !== 'anulat');
  return {
    expense: exp.reduce((a, t) => a + t.amount, 0), income: inc.reduce((a, t) => a + t.amount, 0), cats, txCount: tx.length,
    tasksDone: tasksDone.length, events: events.length, steps: avg('steps'), sleep: avg('sleep'), focus, fuel, memories: memories.length,
    lucas: lucas.length, biz: biz.length, month: monthKey(to),
  };
}
