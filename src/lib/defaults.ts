import type { AppState, Car, Mode, WidgetCfg, WidgetType, WidgetSize, Settings } from './types';
import { uid } from './db';

export const DEFAULT_CATEGORIES = ['Alimente', 'Restaurant', 'Transport', 'Combustibil', 'Casă', 'Utilități', 'Sănătate', 'Copil', 'Haine', 'Divertisment', 'Abonamente', 'Cadouri', 'Credit', 'Salariu', 'Alte venituri', 'Arome narghilea', 'Pariuri sportive', 'Rate', 'Altele'];
/** Categorii adăugate după lansare — apar o singură dată în datele existente (dacă le ștergi, nu mai revin). */
export const ADDED_CATEGORIES = ['Arome narghilea', 'Pariuri sportive', 'Rate'];
/** Site-uri și agenții de pariuri / jocuri de noroc. */
export const BET_RE = /superbet|betano|casa pariurilor|netbet|unibet|fortuna|mozzart|maxbet|stanleybet|admiral|winbet|vlad ?cazino|get's ?bet|getsbet|efbet|princess|player\.ro|elite ?slots|seven ?casino|totogaming|baumbet|conti ?cazino/i;

const w = (type: WidgetType, size: WidgetSize = 'S'): WidgetCfg => ({ id: uid(), type, size });

export function defaultLayouts(): Record<Mode, WidgetCfg[]> {
  return {
    morning: [w('summary', 'M'), w('briefing', 'S'), w('weather', 'M'), w('traffic', 'M'), w('agenda', 'L'), w('tasks', 'M'), w('countdown', 'S'), w('quick', 'S')],
    work: [w('summary', 'M'), w('agenda', 'L'), w('tasks', 'L'), w('notes', 'M'), w('projects', 'M'), w('weather', 'S'), w('quick', 'S')],
    evening: [w('summary', 'M'), w('family', 'M'), w('tasks', 'M'), w('finance', 'M'), w('home', 'S'), w('quick', 'S'), w('health', 'M'), w('memories', 'M')],
    night: [w('summary', 'M'), w('reminders', 'L'), w('weather', 'S'), w('health', 'S')],
    weekend: [w('summary', 'M'), w('weather', 'M'), w('family', 'M'), w('business', 'M'), w('tasks', 'M'), w('countdown', 'S'), w('goals', 'S'), w('memories', 'M'), w('projects', 'M')],
  };
}

export function defaultSettings(): Settings {
  return {
    onboarded: false,
    userName: 'Paul',
    city: { id: 'buc', name: 'București', lat: 44.4268, lon: 26.1025, admin: 'România' },
    timezone: 'Europe/Bucharest',
    currency: 'RON',
    workStart: '09:00', workEnd: '17:00', workDays: [1, 2, 3, 4, 5],
    accent: 'orange',
    autoMode: true, manualMode: 'morning',
    privacy: false,
    alertDays: [30, 15, 7, 1],
    notifications: false,
    gradinaUrl: 'https://gradina-cu-trandafiri-c2768.web.app',
    aiConsent: false,
    syncEnabled: false,
    healthGoals: { steps: 8000, sleep: 7.5, activity: 30, water: 2500 },
    garbage: [{ weekday: 1, type: 'Deșeuri reciclabile' }, { weekday: 4, type: 'Deșeuri menajere' }],
  };
}

export function newCar(partial: Partial<Car> = {}): Car {
  return {
    id: uid(), name: '', make: '', model: '', plate: '', fuel: 'Benzină',
    docs: [
      { key: 'rca', label: 'RCA' }, { key: 'casco', label: 'CASCO' }, { key: 'itp', label: 'ITP' }, { key: 'rovinieta', label: 'Rovinietă' },
    ],
    services: [
      { key: 'revizie', label: 'Revizie' }, { key: 'ulei', label: 'Schimb ulei' }, { key: 'filtre', label: 'Schimb filtre' }, { key: 'anvelope', label: 'Schimb anvelope' },
    ],
    fuelLogs: [], expenses: [], ...partial,
  };
}

/** Stare inițială goală — fără date inventate. Doar ce a furnizat explicit utilizatorul (familia, locațiile favorite). */
export function initialState(): AppState {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: defaultSettings(),
    layouts: defaultLayouts(),
    locations: [
      { id: 'buc', name: 'București', lat: 44.4268, lon: 26.1025, admin: 'București' },
      { id: 'mov', name: 'Movilița', lat: 44.6333, lon: 26.4833, admin: 'Ialomița' },
    ],
    places: [
      { id: uid(), name: 'Acasă', kind: 'home', address: '' },
      { id: uid(), name: 'Serviciu', kind: 'work', address: '' },
      { id: uid(), name: 'Grădina cu Trandafiri', kind: 'gradina', address: 'Movilița, Ialomița', lat: 44.6333, lon: 26.4833 },
    ],
    events: [], tasks: [], txs: [], recurring: [],
    categories: DEFAULT_CATEGORIES,
    balance: 0, savings: 0, installments: [], col: {},
    bills: [], subs: [],
    cars: [],
    family: [
      // Membrii familiei se completează la onboarding (nu sunt păstrați în codul sursă).
      { id: uid(), name: 'Paul', role: 'Tată' },
      { id: uid(), name: '', role: 'Mamă' },
      { id: uid(), name: '', role: 'Fiu' },
    ],
    vacations: [], photos: [], shopping: [],
    homeItems: [], warranties: [], projects: [],
    biz: [], bizTx: [],
    health: [], goals: [],
    countdowns: [
      { id: uid(), title: 'Salariu', kind: 'salary', category: 'Financiar' },
      { id: uid(), title: 'Weekend', kind: 'weekend', category: 'Personal' },
      { id: uid(), title: 'Crăciun', kind: 'christmas', category: 'Sărbători' },
    ],
    notes: [], dismissed: [],
    projectsP: [
      { id: uid(), name: 'MatchIntel', status: 'activ', color: '#0A84FF', milestones: [], createdAt: new Date().toISOString() },
      { id: uid(), name: 'Fumuri Fine', status: 'activ', color: '#BF5AF2', milestones: [], createdAt: new Date().toISOString() },
    ],
    memories: [], vault: [],
  };
}

export const WIDGET_META: Record<WidgetType, { title: string; desc: string; sizes: WidgetSize[] }> = {
  summary: { title: 'Rezumatul zilei', desc: 'Mesaj inteligent generat din datele tale', sizes: ['M', 'L'] },
  weather: { title: 'Meteo', desc: 'Open-Meteo, 24 h și 7 zile', sizes: ['S', 'M', 'L', 'XL'] },
  traffic: { title: 'Deplasări', desc: 'Destinații favorite și navigație', sizes: ['S', 'M', 'L'] },
  agenda: { title: 'Agenda', desc: 'Evenimentele zilei și următoarea activitate', sizes: ['S', 'M', 'L', 'XL'] },
  tasks: { title: 'Sarcini', desc: 'Progresul zilei și sarcinile urgente', sizes: ['S', 'M', 'L', 'XL'] },
  finance: { title: 'Finanțe', desc: 'Sold, buget și facturi', sizes: ['S', 'M', 'L'] },
  garage: { title: 'My Garage', desc: 'Expirări RCA, ITP, rovinietă', sizes: ['S', 'M', 'L'] },
  family: { title: 'Familie', desc: 'Copii, aniversări, concedii', sizes: ['S', 'M', 'L'] },
  home: { title: 'Casă', desc: 'Facturi, gunoi, mentenanță', sizes: ['S', 'M', 'L'] },
  business: { title: 'Grădina cu Trandafiri', desc: 'Următorul eveniment și încasări', sizes: ['S', 'M', 'L'] },
  health: { title: 'Sănătate', desc: 'Pași, somn, apă, activitate', sizes: ['S', 'M', 'L'] },
  goals: { title: 'Obiective', desc: 'Progresul obiectivelor personale', sizes: ['S', 'M', 'L'] },
  countdown: { title: 'Countdown', desc: 'Numărători inverse', sizes: ['S', 'M', 'L'] },
  quick: { title: 'Acțiuni rapide', desc: 'Scurtături pentru acțiuni frecvente', sizes: ['S', 'M', 'L'] },
  notes: { title: 'Notițe', desc: 'Notițe fixate și recente', sizes: ['S', 'M', 'L'] },
  assistant: { title: 'P•AI', desc: 'Întreabă asistentul personal', sizes: ['M', 'L'] },
  reminders: { title: 'Mâine & reminder-uri', desc: 'Programul de mâine și alarmele configurate', sizes: ['M', 'L', 'XL'] },
  briefing: { title: 'P•OS Briefing', desc: 'Rezumat audio personalizat', sizes: ['S', 'M'] },
  projects: { title: 'P•OS Projects', desc: 'Proiecte personale: MatchIntel, Fumuri Fine…', sizes: ['S', 'M', 'L'] },
  memories: { title: 'P•OS Memories', desc: 'Amintiri de familie, „în această zi”', sizes: ['S', 'M', 'L'] },
  vault: { title: 'P•OS Vault', desc: 'Seif criptat: documente, garanții, polițe', sizes: ['S', 'M'] },
};

export const MODE_META: Record<Mode, { label: string; range: string }> = {
  morning: { label: 'Morning', range: '05:00–09:00' },
  work: { label: 'Work', range: '09:00–17:00' },
  evening: { label: 'Evening', range: '17:00–22:00' },
  night: { label: 'Night', range: '22:00–05:00' },
  weekend: { label: 'Weekend', range: 'Sâmbătă și duminică' },
};
