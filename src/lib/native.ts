import type { AppState } from './types';
import { nextEvent, todayTasks, countdownDate, dailySummary } from './insights';
import { daysUntil, hm, nowTZ, today, toMin } from './date';

/**
 * Snapshot compact pentru o viitoare aplicație nativă (watchOS complicații, ActivityKit / Dynamic Island).
 * Nu conține sume financiare sau date sensibile — doar ce se afișează pe ceas / Dynamic Island.
 */
export function nativeSnapshot(s: AppState) {
  const ne = nextEvent(s); const t = today(); const tt = todayTasks(s);
  const h = s.health.find((x) => x.date === t); const g = s.settings.healthGoals;
  const cd = s.countdowns.map((c) => ({ title: c.title, date: countdownDate(c, s) })).filter((x) => x.date).sort((a, b) => a.date!.localeCompare(b.date!))[0];
  return {
    schema: 'pos.snapshot.v1',
    generatedAt: new Date().toISOString(),
    user: s.settings.userName,
    summary: dailySummary(s, null).join(' '),
    next: ne ? { title: ne.title, date: ne.occ, time: ne.start || null, category: ne.cat, inMinutes: ne.occ === t && ne.start ? toMin(ne.start) - toMin(hm(nowTZ())) : null } : null,
    tasks: { done: tt.done, total: tt.total, pct: Math.round(tt.pct), overdue: tt.overdue.length },
    health: { steps: h?.steps ?? 0, stepsPct: Math.round(((h?.steps ?? 0) / g.steps) * 100), water: h?.water ?? 0, sleep: h?.sleep ?? null },
    countdown: cd ? { title: cd.title, days: daysUntil(cd.date!) } : null,
  };
}
