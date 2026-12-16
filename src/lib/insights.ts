import type { AppState, Car } from './types';
import { addMonths, daysUntil, daysInMonth, expandEvents, monthKey, nextAnniversary, nextChristmas, nextSalary, nextWeekend, parse, today, addDays, toMin, hm, nowTZ, zile, fmtDate, ZILE } from './date';
import { sum, money } from './format';
import type { Weather } from './weather';
import { rainFrom } from './weather';
import { colAlerts } from './col';

/** Evenimentele Grădinii: introduse manual + preluate din aplicația Grădinii (doar citire). */
export const allBiz = (s: AppState) => [...s.biz, ...(s.bizRemote || [])];

export function financeStats(s: AppState, month = monthKey(today())) {
  const txs = s.txs.filter((t) => monthKey(t.date) === month);
  const income = sum(txs.filter((t) => t.type === 'income'), (t) => t.amount);
  const expense = sum(txs.filter((t) => t.type === 'expense'), (t) => t.amount);
  const t = today();
  const current = monthKey(t) === month;
  // Fără buget lunar setat: în luna curentă „Buget rămas” = soldul de pe card (banii disponibili efectiv).
  const fromBalance = !s.settings.monthlyBudget && current;
  const budget = s.settings.monthlyBudget ?? (fromBalance ? Math.max(0, s.balance) + expense : income || 0);
  const remaining = fromBalance ? s.balance : budget - expense;
  const daysLeft = current ? daysInMonth(t) - parse(t).getDate() + 1 : 0;
  const daily = daysLeft > 0 ? Math.max(0, remaining) / daysLeft : 0;
  const billsDue = s.bills.filter((b) => !b.paid).sort((a, b) => a.due.localeCompare(b.due));
  const subsMonthly = sum(s.subs.filter((x) => x.active), (x) => (x.cycle === 'yearly' ? x.amount / 12 : x.amount));
  const salaryIn = s.settings.salaryDay ? daysUntil(nextSalary(s.settings.salaryDay)) : null;
  const m = s.mortgage;
  const mortgageProgress = m && m.principal > 0 ? 1 - m.remaining / m.principal : null;
  const byCat: Record<string, number> = {};
  txs.filter((x) => x.type === 'expense').forEach((x) => (byCat[x.category] = (byCat[x.category] || 0) + x.amount));
  return { income, expense, budget, remaining, daily, daysLeft, billsDue, subsMonthly, salaryIn, mortgageProgress, byCat, hasBudget: budget > 0 || fromBalance, fromBalance };
}

export function monthlySeries(s: AppState, months = 6) {
  const out: { key: string; label: string; income: number; expense: number; salary: number; other: number; saved: number; savedSalary: number; savedOther: number }[] = [];
  const base = today().slice(0, 7) + '-01';
  for (let i = months - 1; i >= 0; i--) {
    const k = monthKey(addMonths(base, -i));
    const txs = s.txs.filter((t) => monthKey(t.date) === k);
    const d = parse(k + '-01');
    const income = sum(txs.filter((t) => t.type === 'income'), (t) => t.amount);
    const expense = sum(txs.filter((t) => t.type === 'expense'), (t) => t.amount);
    const salary = sum(txs.filter((t) => t.type === 'income' && /^salariu/i.test(t.category)), (t) => t.amount);
    const other = income - salary;
    // Cheltuielile se acoperă întâi din salariu; ce depășește salariul se ia din celelalte venituri.
    const savedSalary = Math.max(0, salary - expense);
    const savedOther = other - Math.max(0, expense - salary);
    out.push({ key: k, label: ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'][d.getMonth()], income, expense, salary, other, saved: income - expense, savedSalary, savedOther });
  }
  return out;
}

export interface Expiry { id: string; title: string; sub: string; date: string; days: number; module: string; route: string }

export function carExpiries(cars: Car[]): Expiry[] {
  const out: Expiry[] = [];
  for (const c of cars) {
    const name = c.name || `${c.make} ${c.model}`.trim() || c.plate || 'Mașină';
    for (const d of c.docs) if (d.expires) out.push({ id: `car:${c.id}:${d.key}:${d.expires}`, title: d.label, sub: name, date: d.expires, days: daysUntil(d.expires), module: 'garage', route: `garage/${c.id}` });
    for (const sv of c.services) if (sv.nextDate) out.push({ id: `car:${c.id}:${sv.key}:${sv.nextDate}`, title: sv.label, sub: name, date: sv.nextDate, days: daysUntil(sv.nextDate), module: 'garage', route: `garage/${c.id}` });
  }
  return out.sort((a, b) => a.days - b.days);
}

export function homeDue(s: AppState): Expiry[] {
  const out: Expiry[] = [];
  for (const h of s.homeItems) {
    if (!h.lastDone) continue;
    const next = addMonths(h.lastDone, h.intervalMonths);
    out.push({ id: `home:${h.id}:${next}`, title: h.title, sub: 'Mentenanță casă', date: next, days: daysUntil(next), module: 'home', route: 'home' });
  }
  for (const w of s.warranties) {
    const end = addMonths(w.purchased, w.months);
    out.push({ id: `war:${w.id}`, title: `Garanție ${w.product}`, sub: 'Expiră garanția', date: end, days: daysUntil(end), module: 'home', route: 'home' });
  }
  return out.sort((a, b) => a.days - b.days);
}

export interface Alert { id: string; title: string; body: string; level: 'info' | 'warn' | 'danger'; route: string; date?: string }

/** Centrul de notificări: toate avertizările calculate din datele reale. */
export function computeAlerts(s: AppState): Alert[] {
  const maxD = Math.max(...s.settings.alertDays, 1);
  const lvl = (d: number): Alert['level'] => (d <= 1 ? 'danger' : d <= 7 ? 'warn' : 'info');
  const out: Alert[] = [];
  const when = (d: number) => (d < 0 ? `expirat de ${zile(-d)}` : d === 0 ? 'expiră astăzi' : `în ${zile(d)}`);
  for (const e of carExpiries(s.cars)) if (e.days <= maxD) out.push({ id: e.id, title: `${e.title} · ${e.sub}`, body: `${when(e.days)} (${fmtDate(e.date, { year: true })})`, level: lvl(e.days), route: e.route, date: e.date });
  for (const e of homeDue(s)) if (e.days <= maxD) out.push({ id: e.id, title: e.title, body: `${e.sub} — ${when(e.days)}`, level: lvl(e.days), route: e.route, date: e.date });
  for (const b of s.bills.filter((b) => !b.paid)) {
    const d = daysUntil(b.due);
    if (d <= 7) out.push({ id: `bill:${b.id}:${b.due}`, title: `Factură ${b.name}`, body: `${money(b.amount, s.settings.privacy)} · ${d < 0 ? `restantă de ${zile(-d)}` : d === 0 ? 'scadentă astăzi' : `scadentă în ${zile(d)}`}`, level: lvl(d), route: 'finance', date: b.due });
  }
  for (const sub of s.subs.filter((x) => x.active)) {
    const d = daysUntil(sub.nextDate);
    if (d >= 0 && d <= 3) out.push({ id: `sub:${sub.id}:${sub.nextDate}`, title: `Abonament ${sub.name}`, body: `Se reînnoiește ${d === 0 ? 'astăzi' : `în ${zile(d)}`}`, level: 'info', route: 'finance', date: sub.nextDate });
  }
  const overdue = s.tasks.filter((t) => !t.done && !t.archived && t.due && t.due < today());
  if (overdue.length) out.push({ id: `tasks:overdue:${today()}:${overdue.length}`, title: 'Sarcini restante', body: `${overdue.length} ${overdue.length === 1 ? 'sarcină restantă' : 'sarcini restante'}`, level: 'warn', route: 'tasks' });
  for (const b of allBiz(s).filter((b) => b.status !== 'anulat' && b.status !== 'finalizat' && !(b.source === 'gradina' && b.status === 'optiune'))) {
    const d = daysUntil(b.date);
    if (d < 0 || d > 30) continue;
    const issues = [!b.contractSigned && 'contract nesemnat', !b.staffConfirmed && 'personal neconfirmat', (b.advanceDue || 0) > (b.advancePaid || 0) && 'avans neîncasat'].filter(Boolean);
    if (issues.length) out.push({ id: `biz:${b.id}:${issues.join()}`, title: `${b.title} · ${fmtDate(b.date)}`, body: issues.join(', '), level: d <= 7 ? 'warn' : 'info', route: 'business' });
  }
  for (const m of s.family) if (m.birth && m.name !== s.settings.userName) {
    const n = nextAnniversary(m.birth); const d = daysUntil(n);
    if (d <= 7) out.push({ id: `bday:${m.id}:${n}`, title: `Ziua lui ${m.name}`, body: d === 0 ? 'Astăzi!' : `în ${zile(d)}`, level: 'info', route: 'family' });
  }
  out.push(...colAlerts(s));
  const sn = (s.col?.snooze || []) as any[];
  return out.filter((a) => !s.dismissed.includes(a.id) && !sn.some((x) => x.alert === a.id && x.until > today())).sort((a, b) => ['danger', 'warn', 'info'].indexOf(a.level) - ['danger', 'warn', 'info'].indexOf(b.level));
}

export function countdownDate(c: AppState['countdowns'][number], s: AppState): string | undefined {
  switch (c.kind) {
    case 'salary': return s.settings.salaryDay ? nextSalary(s.settings.salaryDay) : undefined;
    case 'weekend': return nextWeekend();
    case 'christmas': return nextChristmas();
    case 'vacation': {
      const v = s.vacations.filter((x) => x.end >= today()).sort((a, b) => a.start.localeCompare(b.start))[0];
      return v?.start;
    }
    default:
      if (!c.date) return undefined;
      return c.yearly ? nextAnniversary(c.date) : c.date;
  }
}

export function todayTasks(s: AppState) {
  const t = today();
  const active = s.tasks.filter((x) => !x.archived);
  const relevant = active.filter((x) => (x.due && x.due <= t && !x.done) || (x.done && x.completedAt?.slice(0, 10) === t) || (x.due === t));
  const done = relevant.filter((x) => x.done).length;
  return { relevant, done, total: relevant.length, pct: relevant.length ? (done / relevant.length) * 100 : 0, overdue: active.filter((x) => !x.done && x.due && x.due < t) };
}

export function nextEvent(s: AppState) {
  const now = nowTZ(); const t = today(); const nowM = toMin(hm(now));
  const occ = expandEvents(s.events, t, addDays(t, 30));
  return occ.find((e) => e.occ > t || (e.occ === t && !e.allDay && toMin(e.start) >= nowM));
}

/** Rezumatul inteligent al zilei — construit exclusiv din datele existente. */
export function dailySummary(s: AppState, w: Weather | null): string[] {
  const t = today(); const out: string[] = [];
  const now = nowTZ(); const nowM = toMin(hm(now));
  const evToday = expandEvents(s.events, t, t);
  const remaining = evToday.filter((e) => e.allDay || toMin(e.end || e.start) >= nowM);
  const tt = todayTasks(s);
  const openToday = tt.relevant.filter((x) => !x.done).length;

  if (evToday.length || openToday) {
    const parts: string[] = [];
    if (evToday.length) parts.push(`${evToday.length === 1 ? 'o activitate programată' : `${evToday.length} activități programate`}`);
    if (openToday) parts.push(`${openToday === 1 ? 'o sarcină de finalizat' : `${openToday} sarcini de finalizat`}`);
    out.push(`Astăzi ai ${parts.join(' și ')}.`);
    if (remaining.length && remaining.length < evToday.length) out.push(`Mai ai ${remaining.length === 1 ? 'una' : remaining.length} rămase.`);
  } else {
    out.push('Agenda de astăzi este liberă.');
  }
  const ne = nextEvent(s);
  if (ne && ne.occ === t && !ne.allDay) {
    const mins = toMin(ne.start) - nowM;
    out.push(`Următoarea: ${ne.title} la ${ne.start}${mins <= 120 ? ` (în ${mins} min)` : ''}.`);
  }
  if (w) {
    const r = rainFrom(w, 50, 16);
    if (r) {
      const h = r.time.slice(11, 16); const sameDay = r.time.slice(0, 10) === t;
      out.push(sameDay ? `După ora ${h} există posibilitate de precipitații (${r.precipProb}%).` : `Mâine, de la ${h}, există posibilitate de precipitații (${r.precipProb}%).`);
    } else {
      out.push(`Fără precipitații semnificative, maxima de ${Math.round(w.today.max)}°.`);
    }
  }
  const bills = s.bills.filter((b) => !b.paid && daysUntil(b.due) <= 7);
  if (bills.length) {
    const over = bills.filter((b) => daysUntil(b.due) < 0).length;
    out.push(`${bills.length === 1 ? 'Ai o factură de achitat' : `Mai ai ${bills.length} facturi de achitat`}${over ? ` (${over} ${over === 1 ? 'restantă' : 'restante'})` : ''}.`);
  }
  if (tt.overdue.length) out.push(`${tt.overdue.length === 1 ? 'O sarcină este restantă' : `${tt.overdue.length} sarcini sunt restante`}.`);
  const exp = carExpiries(s.cars).filter((e) => e.days <= 14);
  if (exp.length) out.push(`${exp[0].title} pentru ${exp[0].sub} ${exp[0].days < 0 ? 'a expirat' : exp[0].days === 0 ? 'expiră astăzi' : `expiră în ${zile(exp[0].days)}`}.`);
  // weekend
  const g = parse(t).getDay();
  if (g >= 1 && g <= 5) {
    const sat = nextWeekend(); const sun = addDays(sat, 1);
    const wk = expandEvents(s.events, sat, sun).filter((e) => e.important || e.cat === 'gradina');
    const bz = allBiz(s).filter((b) => b.status !== 'anulat' && b.date >= sat && b.date <= sun);
    const n = wk.length + bz.length;
    if (n) out.push(`${n === 1 ? 'O activitate importantă' : `${n} activități importante`} pentru weekend.`);
  }
  const biz = allBiz(s).filter((b) => b.status === 'rezervat' && daysUntil(b.date) >= 0 && daysUntil(b.date) <= 7).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (biz) out.push(`Grădina: ${biz.title} ${daysUntil(biz.date) === 0 ? 'astăzi' : `${ZILE[parse(biz.date).getDay()].toLowerCase()}`}${biz.guests ? `, ${biz.guests} invitați` : ''}.`);
  const sh = s.shopping.filter((x) => !x.done).length;
  if (sh && (now.getHours() >= 16 || g === 6)) out.push(`Pe lista de cumpărături sunt ${sh === 1 ? 'un produs' : `${sh} produse`}.`);
  return out;
}

export function garbageToday(s: AppState, date = today()) {
  const g = parse(date).getDay();
  return s.settings.garbage.filter((x) => x.weekday === g);
}
