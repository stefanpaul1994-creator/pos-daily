import type { AppState } from './types';
import { addDays, daysUntil, expandEvents, fmtDate, monthKey, nextAnniversary, nextWeekend, parse, today, zile, ZILE, ageText, addMonths, nextSalary, nextChristmas } from './date';
import { carExpiries, dailySummary, financeStats, todayTasks, garbageToday, allBiz } from './insights';
import { money, sum } from './format';
import { fetchWeather, wmo } from './weather';

export interface AiAnswer { text: string; route?: string; local: boolean }

const norm = (q: string) => q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[?!.,]/g, ' ');
const has = (q: string, ...w: string[]) => w.some((x) => q.includes(x));

function evList(s: AppState, from: string, to: string) {
  const ev = expandEvents(s.events, from, to);
  const bz = allBiz(s).filter((b) => b.status !== 'anulat' && b.date >= from && b.date <= to);
  const lines = [
    ...ev.map((e) => `• ${from === to ? '' : `${ZILE[parse(e.occ).getDay()]} ${fmtDate(e.occ)} — `}${e.allDay ? 'toată ziua' : e.start || ''} ${e.title}`.replace(/\s+/g, ' ')),
    ...bz.map((b) => `• ${fmtDate(b.date)} — Grădina: ${b.title}${b.guests ? ` (${b.guests} invitați)` : ''}`),
  ];
  return lines;
}

/** Interpretare locală a întrebărilor — fără niciun serviciu extern. */
export async function askLocal(s: AppState, question: string): Promise<AiAnswer | null> {
  const q = norm(question); const t = today(); const P = s.settings.privacy;

  if (has(q, 'vreme', 'meteo', 'ploua', 'ploaie', 'temperatur')) {
    const atGarden = has(q, 'gradin', 'movilit');
    const loc = atGarden ? s.locations.find((l) => norm(l.name).includes('movilit')) : s.settings.city;
    if (!loc) return { text: 'Nu am locația Grădinii în lista de locații meteo. Adaug-o din modulul Meteo.', route: 'weather', local: true };
    try {
      const { data } = await fetchWeather(loc);
      let days = [t];
      if (has(q, 'weekend')) { const sat = nextWeekend(); days = [sat, addDays(sat, 1)].filter((d) => d >= t); }
      else if (has(q, 'maine')) days = [addDays(t, 1)];
      else if (has(q, 'saptaman')) days = Array.from({ length: 7 }, (_, i) => addDays(t, i));
      const lines = days.map((d) => {
        const x = data.daily.find((k) => k.date === d);
        return x ? `• ${ZILE[parse(d).getDay()]} ${fmtDate(d)}: ${wmo(x.code).label.toLowerCase()}, ${Math.round(x.min)}°…${Math.round(x.max)}°, precipitații ${x.precipProb}%` : `• ${fmtDate(d)}: prognoză indisponibilă`;
      });
      return { text: `Prognoza pentru ${loc.name}:\n${lines.join('\n')}`, route: 'weather', local: true };
    } catch {
      return { text: 'Nu pot obține prognoza acum (fără conexiune și fără date în cache).', local: true };
    }
  }

  if (has(q, 'factur', 'plati', 'achit')) {
    const bills = s.bills.filter((b) => !b.paid).sort((a, b) => a.due.localeCompare(b.due));
    if (!bills.length) return { text: 'Nu ai facturi neachitate înregistrate.', route: 'finance', local: true };
    const total = sum(bills, (b) => b.amount);
    return { text: `Ai ${bills.length} ${bills.length === 1 ? 'factură' : 'facturi'} de achitat (total ${money(total, P)}):\n${bills.map((b) => `• ${b.name} — ${money(b.amount, P)}, scadentă ${fmtDate(b.due)}${daysUntil(b.due) < 0 ? ' (restantă)' : ''}`).join('\n')}`, route: 'finance', local: true };
  }

  if (has(q, 'cheltu', 'cheltui')) {
    let mk = monthKey(t), label = 'luna aceasta';
    if (has(q, 'luna trecuta')) { mk = monthKey(addMonths(t.slice(0, 7) + '-01', -1)); label = 'luna trecută'; }
    const f = financeStats(s, mk);
    if (!f.expense) return { text: `Nu am cheltuieli înregistrate ${label}.`, route: 'finance', local: true };
    const top = Object.entries(f.byCat).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return { text: `${label[0].toUpperCase() + label.slice(1)} ai cheltuit ${money(f.expense, P)}.\nTop categorii:\n${top.map(([c, v]) => `• ${c}: ${money(v, P)}`).join('\n')}`, route: 'finance', local: true };
  }

  if (has(q, 'sold', 'buget', 'bani')) {
    const f = financeStats(s);
    return { text: `Sold disponibil: ${money(s.balance, P)}.${f.hasBudget ? ` Buget rămas luna aceasta: ${money(f.remaining, P)} (≈ ${money(f.daily, P)}/zi pentru ${zile(f.daysLeft)}).` : ' Nu ai setat un buget lunar.'}`, route: 'finance', local: true };
  }

  const docMap: [string, string][] = [['rca', 'rca'], ['casco', 'casco'], ['itp', 'itp'], ['rovinieta', 'rovinieta'], ['revizi', 'revizie'], ['ulei', 'ulei'], ['filtr', 'filtre'], ['anvelop', 'anvelope']];
  const doc = docMap.find(([k]) => q.includes(k));
  if (doc || has(q, 'expira', 'masin')) {
    if (!s.cars.length) return { text: 'Nu ai nicio mașină înregistrată în My Garage.', route: 'garage', local: true };
    const ex = carExpiries(s.cars).filter((e) => !doc || norm(e.title).includes(doc[1]));
    if (!ex.length) return { text: doc ? `Nu am o dată de expirare pentru ${doc[0].toUpperCase()}. O poți completa în My Garage.` : 'Nu am date de expirare înregistrate.', route: 'garage', local: true };
    return { text: ex.map((e) => `• ${e.title} (${e.sub}): ${fmtDate(e.date, { year: true })} — ${e.days < 0 ? `expirat de ${zile(-e.days)}` : e.days === 0 ? 'astăzi' : `peste ${zile(e.days)}`}`).join('\n'), route: 'garage', local: true };
  }

  if (has(q, 'restant', 'intarzi')) {
    const o = todayTasks(s).overdue;
    if (!o.length) return { text: 'Nu ai activități restante. Bravo!', route: 'tasks', local: true };
    return { text: `Ai ${o.length} ${o.length === 1 ? 'activitate restantă' : 'activități restante'}:\n${o.map((x) => `• ${x.title} (termen ${fmtDate(x.due)})`).join('\n')}`, route: 'tasks', local: true };
  }

  if (has(q, 'saptamana viitoare', 'saptamana asta', 'saptamana aceasta', 'urmatoarele zile', 'maine', 'evenimente')) {
    let from = t, to = addDays(t, 6), label = 'în următoarele 7 zile';
    if (has(q, 'saptamana viitoare')) { const d = parse(t); const toMon = ((8 - d.getDay()) % 7) || 7; from = addDays(t, toMon); to = addDays(from, 6); label = 'săptămâna viitoare'; }
    else if (has(q, 'maine')) { from = to = addDays(t, 1); label = 'mâine'; }
    const l = evList(s, from, to);
    return { text: l.length ? `Evenimente ${label}:\n${l.join('\n')}` : `Nu ai evenimente ${label}.`, route: 'calendar', local: true };
  }

  if (has(q, 'concediu', 'vacant')) {
    const v = s.vacations.filter((x) => x.end >= t).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (!v) return { text: 'Nu ai niciun concediu planificat. Îl poți adăuga în secțiunea Familie.', route: 'family', local: true };
    const d = daysUntil(v.start);
    return { text: d <= 0 ? `Ești în concediu: ${v.title} (până pe ${fmtDate(v.end)}).` : `Mai sunt ${zile(d)} până la ${v.title} (${fmtDate(v.start)} – ${fmtDate(v.end)}).`, route: 'family', local: true };
  }

  if (has(q, 'salariu', 'leafa')) {
    if (!s.settings.salaryDay) return { text: 'Nu ai setat ziua salariului. O poți seta în Setări.', route: 'settings', local: true };
    const d = daysUntil(nextSalary(s.settings.salaryDay));
    return { text: d === 0 ? 'Salariul vine astăzi.' : `Mai sunt ${zile(d)} până la salariu (${fmtDate(nextSalary(s.settings.salaryDay))}).`, route: 'finance', local: true };
  }

  if (has(q, 'craciun')) return { text: `Mai sunt ${zile(daysUntil(nextChristmas()))} până la Crăciun.`, route: 'countdown', local: true };

  if (has(q, 'lucas', 'copil', 'cati ani', 'varsta')) {
    const l = s.family.find((m) => m.birth && /fiu|fiic|copil/i.test(m.role)) || s.family.find((m) => m.birth && /lucas/i.test(m.name));
    if (!l?.birth) return { text: 'Nu am data nașterii configurată.', route: 'family', local: true };
    return { text: `${l.name} are ${ageText(l.birth)}. Următoarea zi de naștere: ${fmtDate(nextAnniversary(l.birth), { year: true })} (peste ${zile(daysUntil(nextAnniversary(l.birth)))}).`, route: 'family', local: true };
  }

  if (has(q, 'cumpar', 'lista')) {
    const l = s.shopping.filter((x) => !x.done);
    return { text: l.length ? `Pe lista de cumpărături:\n${l.map((x) => `• ${x.title}${x.qty ? ` (${x.qty})` : ''}`).join('\n')}` : 'Lista de cumpărături este goală.', route: 'family', local: true };
  }

  if (has(q, 'gunoi', 'deseuri', 'salubr')) {
    const g = s.settings.garbage.map((x) => `• ${ZILE[x.weekday]}: ${x.type}`).join('\n');
    const td = garbageToday(s); const tm = garbageToday(s, addDays(t, 1));
    return { text: `${td.length ? `Astăzi: ${td.map((x) => x.type).join(', ')}.\n` : ''}${tm.length ? `Mâine: ${tm.map((x) => x.type).join(', ')}.\n` : ''}Program:\n${g}`, route: 'home', local: true };
  }

  if (has(q, 'gradin', 'eveniment', 'invitat')) {
    const up = allBiz(s).filter((b) => b.status !== 'anulat' && b.date >= t).sort((a, b) => a.date.localeCompare(b.date));
    if (!up.length) return { text: 'Nu ai evenimente viitoare înregistrate pentru Grădina cu Trandafiri.', route: 'business', local: true };
    const b = up[0];
    return { text: `Următorul eveniment la Grădină: ${b.title}, ${fmtDate(b.date, { weekday: true })} (peste ${zile(daysUntil(b.date))})${b.guests ? `, ${b.guests} invitați` : ''}.\nTotal evenimente viitoare: ${up.length}.`, route: 'business', local: true };
  }

  if (has(q, 'astazi', 'azi', 'de facut', 'program', 'agenda', 'rezumat')) {
    const l = evList(s, t, t);
    const tt = todayTasks(s).relevant.filter((x) => !x.done);
    const parts = [dailySummary(s, null).join(' ')];
    if (l.length) parts.push(`Agenda:\n${l.join('\n')}`);
    if (tt.length) parts.push(`Sarcini:\n${tt.map((x) => `• ${x.title}${x.time ? ` (${x.time})` : ''}`).join('\n')}`);
    return { text: parts.join('\n\n'), route: 'calendar', local: true };
  }
  return null;
}

export const EXAMPLES = [
  'Ce am de făcut astăzi?', 'Ce facturi am de achitat?', 'Cât am cheltuit luna aceasta?', 'Când expiră RCA-ul?',
  'Ce evenimente am săptămâna viitoare?', 'Câte zile mai sunt până la concediu?', 'Ce activități am restante?', 'Cum va fi vremea la Grădină în weekend?',
];

/** Trimite întrebarea către un model AI extern prin endpoint-ul serverului propriu — doar cu acordul explicit. */
export async function askExternal(s: AppState, question: string, includeContext: boolean): Promise<AiAnswer> {
  if (!s.settings.aiEndpoint) throw new Error('Necesită configurare');
  if (!s.settings.aiConsent) throw new Error('Lipsește acordul pentru trimiterea datelor');
  const context = includeContext ? dailySummary(s, null).join(' ') : undefined;
  const r = await fetch(s.settings.aiEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, context, lang: 'ro' }) });
  if (!r.ok) throw new Error(`Eroare server AI (${r.status})`);
  const j = await r.json();
  return { text: String(j.answer ?? j.text ?? ''), local: false };
}
