import type { AppState, Settings } from './types';
import { initialState, newCar } from './defaults';
import { addDays, addMonths, today } from './date';
import { uid } from './db';

/** Date demonstrative — folosite EXCLUSIV în Modul Demo, într-un spațiu de stocare separat. */
export function demoState(settings: Settings): AppState {
  const s = initialState();
  const t = today();
  // Proiecte exemplu (nu cele personale din configurația implicită)
  s.projectsP = [
    { id: uid(), name: 'Renovare baie (demo)', status: 'activ', color: '#0A84FF', milestones: [{ id: uid(), title: 'Ofertă faianță', done: true }, { id: uid(), title: 'Montaj', done: false }], createdAt: new Date().toISOString() },
    { id: uid(), name: 'Site personal (demo)', status: 'activ', color: '#BF5AF2', milestones: [{ id: uid(), title: 'Design', done: true }, { id: uid(), title: 'Lansare', done: false }, { id: uid(), title: 'Conținut', done: false }], createdAt: new Date().toISOString() },
  ];
  s.settings = { ...settings, onboarded: true, salaryDay: 10, monthlyBudget: 6000, bizTarget: 150000, privacy: false };
  s.balance = 8420; s.savings = 23500;
  s.mortgage = { bank: 'Bancă demo', principal: 320000, remaining: 268400, payment: 2150, rate: 6.1, paymentDay: 15 };
  s.events = [
    { id: uid(), title: 'Ședință echipă', date: t, start: '10:00', end: '11:00', cat: 'work', recurrence: 'weekly', reminder: 15 },
    { id: uid(), title: 'Pediatru (demo)', date: t, start: '17:30', end: '18:00', cat: 'family', recurrence: 'none', reminder: 60, important: true },
    { id: uid(), title: 'Vizită client Grădină', date: addDays(t, 2), start: '12:00', cat: 'gradina', recurrence: 'none', reminder: 30 },
    { id: uid(), title: 'Sală', date: addDays(t, 1), start: '19:00', end: '20:00', cat: 'personal', recurrence: 'none', reminder: null },
  ];
  const mk = (title: string, cat: any, due?: string, p: 1 | 2 | 3 = 2, done = false) => ({ id: uid(), title, cat, priority: p, due, recurrence: 'none' as const, subtasks: [], done, order: 0, createdAt: new Date().toISOString(), completedAt: done ? new Date().toISOString() : undefined });
  s.tasks = [mk('Trimite raportul lunar', 'work', t, 1), mk('Cumpără scutece', 'shopping', t, 2, true), mk('Programare ITP', 'car', addDays(t, -1), 1), mk('Tuns gazonul', 'home', addDays(t, 3), 3)].map((x, i) => ({ ...x, order: i }));
  const m = t.slice(0, 7);
  s.txs = [
    { id: uid(), type: 'income', amount: 9800, category: 'Salariu', title: 'Salariu', date: `${m}-01` },
    { id: uid(), type: 'expense', amount: 640, category: 'Alimente', title: 'Hipermarket', date: `${m}-03` },
    { id: uid(), type: 'expense', amount: 320, category: 'Combustibil', title: 'Alimentare', date: `${m}-05` },
    { id: uid(), type: 'expense', amount: 2150, category: 'Credit', title: 'Rată ipotecar', date: `${m}-02` },
    { id: uid(), type: 'expense', amount: 180, category: 'Restaurant', title: 'Cină', date: `${m}-06` },
  ];
  s.bills = [
    { id: uid(), name: 'Enel', kind: 'electricitate', amount: 286, due: addDays(t, 3), paid: false, recurring: true, consumption: 312, unit: 'kWh', history: [] },
    { id: uid(), name: 'Engie', kind: 'gaze', amount: 412, due: addDays(t, 6), paid: false, recurring: true, consumption: 145, unit: 'm³', history: [] },
  ];
  s.subs = [{ id: uid(), name: 'Netflix', amount: 50, cycle: 'monthly', nextDate: addDays(t, 2), active: true }];
  const car = newCar({ name: 'Mașina demo', make: 'Marcă', model: 'Model', plate: 'B 00 DEM', year: 2020, km: 84500 });
  car.docs[0].expires = addDays(t, 12); car.docs[2].expires = addDays(t, 40); car.docs[3].expires = addDays(t, 5);
  car.fuelLogs = [{ id: uid(), date: addDays(t, -20), liters: 42, price: 7.4, km: 83900, full: true }, { id: uid(), date: addDays(t, -6), liters: 38, price: 7.3, km: 84500, full: true }];
  s.cars = [car];
  s.vacations = [{ id: uid(), title: 'Concediu la mare (demo)', start: addDays(t, 45), end: addDays(t, 52), place: 'Litoral' }];
  s.shopping = [{ id: uid(), title: 'Lapte', done: false, addedAt: t }, { id: uid(), title: 'Pâine', done: false, addedAt: t }];
  s.biz = [
    { id: uid(), title: 'Botez (demo)', client: 'Client demo', date: addDays(t, 4), guests: 80, total: 24000, advanceDue: 5000, advancePaid: 5000, contractSigned: true, staffConfirmed: false, status: 'rezervat' },
    { id: uid(), title: 'Aniversare (demo)', date: addDays(t, 18), guests: 45, total: 12500, advanceDue: 3000, advancePaid: 0, contractSigned: false, staffConfirmed: false, status: 'optiune' },
  ];
  s.health = Array.from({ length: 7 }, (_, i) => ({ date: addDays(t, -6 + i), steps: 5000 + ((i * 1371) % 6000), sleep: 6 + ((i * 7) % 20) / 10, water: 1500 + ((i * 300) % 1200), activity: 15 + ((i * 11) % 40), weight: 82 - i * 0.1 }));
  s.goals = [
    { id: uid(), title: 'Finalizarea foișorului', target: 100, current: 60, unit: '%', priority: 1, milestones: [{ id: uid(), title: 'Fundație', done: true }, { id: uid(), title: 'Acoperiș', done: false }], category: 'Casă', createdAt: t, deadline: addMonths(t, 4) },
    { id: uid(), title: 'Economii vacanță', target: 10000, current: 4200, unit: 'lei', priority: 2, milestones: [], category: 'Financiar', createdAt: t },
  ];
  s.homeItems = [{ id: uid(), title: 'Revizie centrală', kind: 'centrala', lastDone: addMonths(t, -11), intervalMonths: 12 }];
  s.notes = [{ id: uid(), title: 'Idee', body: 'Notiță demonstrativă.', pinned: true, updatedAt: new Date().toISOString() }];
  return s;
}
