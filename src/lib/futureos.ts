import type { AppState, Goal } from './types';
import { addMonths, monthKey, today } from './date';
import { sum } from './format';

/**
 * Legătura cu FutureOS (simulatorul de universuri paralele).
 * FutureOS → P•OS: link `#/futureos/<payload>`; payload = JSON base64url, rămâne în hash (nu ajunge la niciun server).
 * P•OS → FutureOS: JSON copiat și lipit în „Importă din Daily” din FutureOS.
 */
export const FUTUREOS_URL = 'https://claude.ai/artifact/924ArtbiZNKuEEpuD4NpQu';
export const FOS_PREFIX = 'fos-';

export interface FosPackage {
  app: 'FutureOS'; schema: 'futureos.daily/1'; exportedAt: string;
  profile: { name: string; age: number; savings: number };
  universe: { name: string; choices: Record<string, string> };
  daily: {
    monthlySavingsTarget: number;
    monthlyBudget: { living: number; housing: number; transport: number };
    netWorthTargets: { age: number; lei: number; cash?: number }[];
    nextEvents: { age: number; title: string }[];
  };
  note?: string;
}

const fin = (v: unknown, lo: number, hi: number) => (Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : null);
const text = (v: unknown, max = 80) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

export function decodePackage(p: string): FosPackage | null {
  try {
    const b = p.replace(/-/g, '+').replace(/_/g, '/');
    return validate(JSON.parse(decodeURIComponent(escape(atob(b + '='.repeat((4 - (b.length % 4)) % 4))))));
  } catch { return null; }
}

/** Acceptă doar forma așteptată; tot textul e curățat și numerele verificate. */
export function validate(j: any): FosPackage | null {
  if (!j || j.schema !== 'futureos.daily/1' || !j.daily || !j.profile) return null;
  const age = fin(j.profile.age, 10, 100); if (age === null) return null;
  const d = j.daily;
  return {
    app: 'FutureOS', schema: 'futureos.daily/1', exportedAt: text(j.exportedAt, 30),
    profile: { name: text(j.profile.name, 24), age, savings: fin(j.profile.savings, -1e9, 1e10) ?? 0 },
    universe: { name: text(j.universe?.name, 28) || 'Univers', choices: Object.fromEntries(Object.entries(j.universe?.choices || {}).slice(0, 8).map(([k, v]) => [text(k, 20), text(v, 40)])) },
    daily: {
      monthlySavingsTarget: fin(d.monthlySavingsTarget, -1e7, 1e7) ?? 0,
      monthlyBudget: { living: fin(d.monthlyBudget?.living, 0, 1e7) ?? 0, housing: fin(d.monthlyBudget?.housing, 0, 1e7) ?? 0, transport: fin(d.monthlyBudget?.transport, 0, 1e7) ?? 0 },
      netWorthTargets: (Array.isArray(d.netWorthTargets) ? d.netWorthTargets : []).slice(0, 6).map((t: any) => ({ age: fin(t.age, 10, 130), lei: fin(t.lei, -1e10, 1e11), cash: fin(t.cash, -1e10, 1e11) ?? undefined })).filter((t: any) => t.age !== null && t.lei !== null),
      nextEvents: (Array.isArray(d.nextEvents) ? d.nextEvents : []).slice(0, 8).map((e: any) => ({ age: fin(e.age, 10, 130), title: text(e.title) })).filter((e: any) => e.age !== null && e.title),
    },
  } as FosPackage;
}

/** Data calendaristică la care vârsta din pachet devine `age`. */
export const dateAtAge = (pkg: FosPackage, age: number, from = today()) => addMonths(from, Math.max(0, Math.round((age - pkg.profile.age) * 12)));
/** Economiile disponibile acum în P•OS. */
export const liquidNow = (s: AppState) => Math.round((s.savings || 0) + (s.balance || 0));
const thisMonthNet = (s: AppState) => { const m = monthKey(today()); const t = s.txs.filter((x) => monthKey(x.date) === m); return sum(t, (x) => (x.type === 'income' ? x.amount : -x.amount)); };

/** Ce ar crea importul: obiective (economii la fiecare vârstă țintă + economisirea lunară) și numărători inverse. */
export function plan(pkg: FosPackage, s: AppState) {
  const now = today(), cur = liquidNow(s), u = pkg.universe.name;
  const goals: Goal[] = pkg.daily.netWorthTargets.filter((t) => (t.cash ?? t.lei) > 0).map((t) => ({
    id: `${FOS_PREFIX}cash-${Math.round(t.age * 10)}`, title: `Economii la ${Math.round(t.age)} ani · ${u}`, target: Math.round(t.cash ?? t.lei), current: Math.max(0, cur), unit: 'lei',
    deadline: dateAtAge(pkg, t.age, now), priority: 2 as const, milestones: [], category: 'Financiar', createdAt: now,
  }));
  if (pkg.daily.monthlySavingsTarget > 0) goals.unshift({ id: `${FOS_PREFIX}monthly`, title: `Economisire lunară · ${u}`, target: Math.round(pkg.daily.monthlySavingsTarget), current: Math.max(0, Math.round(thisMonthNet(s))), unit: 'lei', deadline: addMonths(now.slice(0, 7) + '-01', 1), priority: 1 as const, milestones: [], category: 'Financiar', createdAt: now });
  const countdowns = pkg.daily.nextEvents.map((e, i) => ({ id: `${FOS_PREFIX}ev-${i}`, title: e.title, kind: 'custom' as const, date: dateAtAge(pkg, e.age, now), category: 'Evenimente' }));
  return { goals, countdowns };
}

/** Aplică pachetul: înlocuiește doar elementele create anterior de FutureOS (id cu prefixul fos-), restul rămân neatinse. */
export function applyPackage(d: AppState, pkg: FosPackage) {
  const p = plan(pkg, d);
  const keep = new Map(d.goals.filter((g) => g.id.startsWith(FOS_PREFIX)).map((g) => [g.id, g]));
  d.goals = [...d.goals.filter((g) => !g.id.startsWith(FOS_PREFIX)), ...p.goals.map((g) => ({ ...g, createdAt: keep.get(g.id)?.createdAt || g.createdAt, imageId: keep.get(g.id)?.imageId }))];
  d.countdowns = [...d.countdowns.filter((c) => !c.id.startsWith(FOS_PREFIX)), ...p.countdowns];
  d.settings.ext = { ...(d.settings.ext || {}), futureos: { importedAt: new Date().toISOString(), universe: pkg.universe, profile: pkg.profile, monthlyBudget: pkg.daily.monthlyBudget, monthlySavingsTarget: pkg.daily.monthlySavingsTarget, targets: pkg.daily.netWorthTargets } };
  return { goals: p.goals.length, countdowns: p.countdowns.length };
}

/** Elimină tot ce a creat FutureOS în P•OS. */
export function unlink(d: AppState) {
  d.goals = d.goals.filter((g) => !g.id.startsWith(FOS_PREFIX));
  d.countdowns = d.countdowns.filter((c) => !c.id.startsWith(FOS_PREFIX));
  if (d.settings.ext) delete d.settings.ext.futureos;
}

const TRANSPORT = ['Transport', 'Combustibil'], HOUSING = ['Credit', 'Casă', 'Utilități'], EXCLUDED = ['Rate'];
/** Medii lunare din ultimele 3 luni încheiate, pentru ipotezele din FutureOS. */
export function monthlyAverages(s: AppState, ref = today()) {
  const months = [1, 2, 3].map((i) => addMonths(ref.slice(0, 7) + '-01', -i).slice(0, 7));
  const t = s.txs.filter((x) => months.includes(monthKey(x.date)));
  const used = new Set(t.map((x) => monthKey(x.date))).size || 1;
  const avg = (f: (x: (typeof t)[number]) => boolean) => Math.round(sum(t.filter(f), (x) => x.amount) / used);
  return {
    months: used, income: avg((x) => x.type === 'income'),
    living: avg((x) => x.type === 'expense' && !TRANSPORT.includes(x.category) && !HOUSING.includes(x.category) && !EXCLUDED.includes(x.category)),
    transport: avg((x) => x.type === 'expense' && TRANSPORT.includes(x.category)),
    housing: avg((x) => x.type === 'expense' && HOUSING.includes(x.category)),
  };
}

/** Pachetul P•OS → FutureOS (format citit de „Importă din Daily”). Câmpurile fără date reale sunt omise. */
export function toFutureOS(s: AppState) {
  const a = monthlyAverages(s), m = s.mortgage;
  const yearsLeft = m?.endDate ? Math.max(1, Math.ceil((new Date(m.endDate).getTime() - Date.now()) / 31557600000)) : undefined;
  const values: Record<string, Record<string, number>> = { career: {}, transport: {}, housing: {} };
  if (a.income > 0) values.career.salaryA = a.income;
  if (a.living > 0) values.career.living = a.living;
  if (a.transport > 0) values.transport.running = a.transport;
  if (m?.rate) values.housing.interest = m.rate;
  if (yearsLeft) values.housing.term = Math.min(40, yearsLeft);
  return {
    app: 'pos-daily', schema: 'pos-daily.futureos/1', exportedAt: new Date().toISOString(),
    profile: { name: s.settings.userName || undefined, savings: Math.max(0, liquidNow(s)) },
    values, basis: { months: a.months, housingMonthly: a.housing },
    note: 'Medii din ultimele luni încheiate din P•OS Daily.',
  };
}
