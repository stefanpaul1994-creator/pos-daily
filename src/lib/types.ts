export type ID = string;
export type Mode = 'morning' | 'work' | 'evening' | 'night' | 'weekend';
export type WidgetSize = 'S' | 'M' | 'L' | 'XL';
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Accent = 'orange' | 'green' | 'blue' | 'white' | 'violet' | 'rose' | 'sage';

export type WidgetType =
  | 'summary' | 'weather' | 'traffic' | 'agenda' | 'tasks' | 'finance' | 'garage' | 'family'
  | 'home' | 'business' | 'health' | 'goals' | 'countdown' | 'quick' | 'notes' | 'assistant' | 'reminders'
  | 'briefing' | 'projects' | 'memories' | 'vault';

export interface WidgetCfg { id: ID; type: WidgetType; size: WidgetSize; accent?: Accent; hidden?: boolean }

export interface GeoLoc { id: ID; name: string; lat: number; lon: number; admin?: string }

export interface Place {
  id: ID; name: string; kind: 'home' | 'work' | 'gradina' | 'other'; address: string; lat?: number; lon?: number;
  arriveBy?: string; // HH:MM ora dorită de sosire
}

export type EventCat = 'personal' | 'work' | 'family' | 'gradina' | 'other';
export interface CalEvent {
  id: ID; title: string; date: string; start?: string; end?: string; allDay?: boolean; cat: EventCat;
  location?: string; notes?: string; recurrence: Recurrence; until?: string; reminder?: number | null; // minute înainte
  important?: boolean; source?: 'local' | 'ics' | 'google';
}

export type TaskCat = 'personal' | 'family' | 'work' | 'home' | 'car' | 'gradina' | 'digital' | 'shopping';
export interface SubTask { id: ID; title: string; done: boolean }
export interface Task {
  id: ID; title: string; description?: string; cat: TaskCat; priority: 1 | 2 | 3; due?: string; time?: string;
  recurrence: Recurrence; subtasks: SubTask[]; done: boolean; completedAt?: string; archived?: boolean; order: number;
  createdAt: string;
}

export interface Tx {
  id: ID; type: 'income' | 'expense'; amount: number; category: string; title: string; date: string;
  recurringId?: ID; note?: string;
}
export interface RecurringTx { id: ID; type: 'income' | 'expense'; amount: number; category: string; title: string; day: number; lastGen?: string; active: boolean }

export type BillKind = 'electricitate' | 'gaze' | 'apa' | 'internet' | 'salubritate' | 'telefon' | 'intretinere' | 'altele';
export interface Bill {
  id: ID; name: string; kind: BillKind; amount: number; due: string; paid: boolean; paidAt?: string; recurring: boolean;
  consumption?: number; unit?: string; history: { month: string; amount: number; consumption?: number }[];
}
export interface Subscription { id: ID; name: string; amount: number; cycle: 'monthly' | 'yearly'; nextDate: string; active: boolean; category?: string }
/** Cumpărare în rate (ex. eMAG, fără dobândă). */
export interface Installment { id: string; name: string; amount: number; count: number; paid: number; day: number; lastPaid?: string; note?: string; total?: number; advance?: number }
export interface Mortgage { bank?: string; principal: number; remaining: number; payment: number; rate: number; paymentDay: number; endDate?: string; lastPaid?: string; myShare?: number }

export interface CarDoc { key: string; label: string; expires?: string }
export interface CarService { key: string; label: string; lastDate?: string; lastKm?: number; nextDate?: string; nextKm?: number }
export interface FuelLog { id: ID; date: string; liters: number; price: number; km: number; full: boolean; station?: string }
export interface CarExpense { id: ID; date: string; title: string; amount: number; kind: 'reparatie' | 'service' | 'piese' | 'altele'; km?: number; notes?: string }
export interface Car {
  id: ID; name: string; make: string; model: string; plate: string; year?: number; km?: number; fuel: string;
  photoId?: ID; docs: CarDoc[]; services: CarService[]; fuelLogs: FuelLog[]; expenses: CarExpense[];
  kmLog?: { date: string; km: number }[];
  tyres?: TyreSets;
}
export interface Tyre { brand?: string; year?: number; wear?: number; km?: number }
export interface TyreSets { mounted: 'vara' | 'iarna'; mountKm?: number; mountDate?: string; vara: Tyre[]; iarna: Tyre[]; storage?: { place?: string; since?: string } }

export interface Member { id: ID; name: string; role: string; birth?: string; photoId?: ID }
export interface Vacation { id: ID; title: string; start: string; end: string; place?: string; budget?: number }
export interface ShopItem { id: ID; title: string; qty?: string; done: boolean; addedAt: string; store?: string }

export interface HomeItem { id: ID; title: string; kind: 'centrala' | 'filtre' | 'electrocasnice' | 'gazon' | 'altele'; lastDone?: string; intervalMonths: number; notes?: string }
export interface Warranty { id: ID; product: string; purchased: string; months: number; store?: string; photoId?: ID }
export interface HomeProject { id: ID; title: string; status: 'planificat' | 'in-lucru' | 'finalizat'; budget?: number; spent?: number; due?: string; notes?: string }
export interface Garbage { weekday: number; type: string }

export interface BizEvent {
  id: ID; title: string; client?: string; phone?: string; date: string; guests?: number; total?: number;
  advanceDue?: number; advancePaid?: number; paid?: number; contractSigned: boolean; staffConfirmed: boolean;
  status: 'optiune' | 'rezervat' | 'finalizat' | 'anulat'; notes?: string;
  /** evenimente preluate din aplicația Grădinii (doar citire) */
  source?: 'gradina'; time?: string; rawStatus?: string; payments?: { date: string; amount: number }[];
}
export interface BizTx { id: ID; type: 'income' | 'expense'; amount: number; title: string; date: string; eventId?: ID }

export interface HealthLog { date: string; weight?: number; steps?: number; sleep?: number; activity?: number; water?: number }
export interface HealthGoals { steps: number; sleep: number; activity: number; water: number; weight?: number }

export interface Milestone { id: ID; title: string; done: boolean }
export interface Goal {
  id: ID; title: string; imageId?: ID; target: number; current: number; unit: string; deadline?: string;
  priority: 1 | 2 | 3; milestones: Milestone[]; category: string; createdAt: string;
}

export type CountdownKind = 'custom' | 'salary' | 'weekend' | 'christmas' | 'vacation';
export interface Countdown { id: ID; title: string; kind: CountdownKind; date?: string; yearly?: boolean; imageId?: ID; category: string }

export interface Note { id: ID; title: string; body: string; pinned?: boolean; updatedAt: string }

export interface Project {
  id: ID; name: string; description?: string; status: 'idee' | 'activ' | 'pauza' | 'finalizat' | 'arhivat'; url?: string; color?: string;
  progress?: number; milestones: Milestone[]; deadline?: string; revenue?: number; costs?: number; notes?: string; createdAt: string;
}
export interface Memory { id: ID; title: string; date: string; photoId?: ID; text?: string; people: string[]; tags?: string }
/** Metadate seif — conținutul (fișierul) este criptat separat în IndexedDB. */
export interface VaultItem { id: ID; title: string; kind: 'document' | 'garantie' | 'polita' | 'contract' | 'act' | 'altele'; expires?: string; mime: string; size: number; createdAt: string; notes?: string }
export interface VaultMeta { salt: string; check: string; iv: string }

export interface Settings {
  onboarded: boolean;
  userName: string;
  photoId?: ID;
  city: GeoLoc;
  timezone: string;
  currency: string;
  workStart: string; workEnd: string; workDays: number[];
  salaryDay?: number;
  anniversary?: string;
  accent: Accent;
  autoMode: boolean; manualMode: Mode;
  privacy: boolean;
  alertDays: number[];
  notifications: boolean;
  monthlyBudget?: number;
  addedCats?: string[];
  bizTarget?: number;
  gradinaUrl: string; fumuriUrl?: string;
  gradinaLinked?: boolean; gradinaSync?: string; gradinaEmail?: string;
  scanMode?: 'local' | 'ai'; scanAiConsent?: boolean;
  trafficEndpoint?: string;
  aiEndpoint?: string; aiConsent: boolean;
  firebaseConfig?: string; syncEnabled: boolean; lastSync?: string;
  gcalConnected?: boolean;
  healthGoals: HealthGoals;
  garbage: Garbage[];
  reduceMotion?: boolean;
  briefingVoice?: string; briefingRate?: number; briefingAuto?: boolean; lastBriefing?: string;
  /** setări suplimentare pentru extensii (teme, scor, concediu …) */
  ext?: Record<string, any>;
}

/** Înregistrare generică pentru modulele de tip listă (Inventar, Colete, CRM …). */
export interface Rec { id: ID; createdAt: string; [k: string]: any }

export interface AppState {
  version: number;
  updatedAt: string;
  settings: Settings;
  layouts: Record<Mode, WidgetCfg[]>;
  locations: GeoLoc[];
  places: Place[];
  events: CalEvent[];
  tasks: Task[];
  txs: Tx[];
  recurring: RecurringTx[];
  categories: string[];
  balance: number;
  savings: number;
  bills: Bill[];
  subs: Subscription[];
  mortgage?: Mortgage;
  installments: Installment[];
  /** colecțiile modulelor generice, pe cheie de modul */
  col: Record<string, Rec[]>;
  cars: Car[];
  family: Member[];
  vacations: Vacation[];
  photos: ID[];
  shopping: ShopItem[];
  homeItems: HomeItem[];
  warranties: Warranty[];
  projects: HomeProject[];
  biz: BizEvent[];
  /** copie locală a evenimentelor din aplicația Grădinii */
  bizRemote?: BizEvent[];
  bizTx: BizTx[];
  health: HealthLog[];
  goals: Goal[];
  countdowns: Countdown[];
  notes: Note[];
  dismissed: string[];
  projectsP: Project[];
  memories: Memory[];
  vault: VaultItem[];
  vaultMeta?: VaultMeta;
}
