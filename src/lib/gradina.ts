import type { BizEvent } from './types';

/**
 * Conector (doar citire) către aplicația „Grădina cu Trandafiri” (Firebase, proiect gradina-cu-trandafiri-c2768).
 * Configurația web Firebase este publică prin design (servită de Firebase Hosting la /__/firebase/init.json);
 * accesul la date este protejat de regulile Firestore ale Grădinii: doar contul administratorului / membrii.
 * P•OS nu scrie nimic în baza Grădinii.
 */
export const GRADINA_CONFIG = {
  apiKey: 'AIzaSyDkqgWA6SmNRPevPgwDme_gQ16jqF5S1eU',
  authDomain: 'gradina-cu-trandafiri-c2768.firebaseapp.com',
  projectId: 'gradina-cu-trandafiri-c2768',
  storageBucket: 'gradina-cu-trandafiri-c2768.firebasestorage.app',
  messagingSenderId: '478822078356',
  // ID-ul aplicației web Firebase: necesar pentru Gemini (AI Logic). Gol = citirea cu AI necesită configurare.
  appId: '1:478822078356:web:518086347d25ebdfbe6181',
};
export const GRADINA_AI_READY = !!GRADINA_CONFIG.appId;

let appP: Promise<any> | null = null;
function fb() {
  if (!appP) {
    appP = (async () => {
      const [{ initializeApp }, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
      const app = initializeApp(GRADINA_CONFIG, 'gradina');
      const a = auth.getAuth(app);
      await auth.setPersistence(a, auth.indexedDBLocalPersistence).catch(() => {});
      return { app, auth, fs, a, db: fs.getFirestore(app) };
    })();
    appP.catch(() => (appP = null));
  }
  return appP;
}

/** Aplicația Firebase a Grădinii (folosită și pentru Gemini prin Firebase AI Logic). */
export async function gradinaApp() { return (await fb()).app; }

export async function gradinaUser(): Promise<{ email: string } | null> {
  const { a, auth } = await fb();
  await auth.getRedirectResult(a).catch(() => null);
  await a.authStateReady?.();
  return a.currentUser;
}

export async function gradinaSignIn() {
  const { auth, a } = await fb();
  if (a.currentUser) return a.currentUser;
  const provider = new auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    return (await auth.signInWithPopup(a, provider)).user;
  } catch (e: any) {
    const c = String(e?.code || '');
    if (c.includes('popup-blocked') || c.includes('operation-not-supported')) { await auth.signInWithRedirect(a, provider); return null; }
    throw e;
  }
}

export async function gradinaSignOut() {
  const { auth, a } = await fb();
  await auth.signOut(a);
}

const int = (v: any) => (Number.isFinite(+v) ? Math.round(+v) : 0);
const STATUS: Record<string, BizEvent['status']> = { cerere: 'optiune', asteptare: 'optiune', nou: 'optiune', rezervat: 'rezervat', finalizat: 'finalizat', anulat: 'anulat' };

/** Citește evenimentele din Grădină și le transformă în formatul P•OS. */
export async function fetchGradinaEvents(): Promise<BizEvent[]> {
  const { fs, db, a } = await fb();
  await a.authStateReady?.();
  if (!a.currentUser) throw new Error('Nu ești conectat la Grădină');
  const snap = await fs.getDocs(fs.collection(db, 'events'));
  const out: BizEvent[] = [];
  snap.forEach((d: any) => {
    const e = d.data() || {};
    if (!e.date || !/^\d{4}-\d{2}-\d{2}/.test(String(e.date))) return;
    const status = STATUS[e.status] || 'optiune';
    const payments = (e.payments || []).map((p: any) => ({ date: String(p.date || e.date).slice(0, 10), amount: int(p.amount) })).filter((p: any) => p.amount);
    const paid = payments.reduce((s: number, p: any) => s + p.amount, 0);
    const guests = int(e.adults) + int(e.teens) + int(e.kids) + int(e.staffExt);
    const total = int(e.calcTotal) || undefined; // completat de aplicația Grădinii, dacă există
    out.push({
      id: 'gr:' + d.id,
      source: 'gradina',
      title: String(e.type || 'Eveniment'),
      client: e.client ? String(e.client) : undefined,
      phone: e.phone ? String(e.phone) : undefined,
      date: String(e.date).slice(0, 10),
      time: e.time ? String(e.time) : undefined,
      guests: guests || undefined,
      total,
      paid,
      payments,
      contractSigned: !!e.semnat || status === 'rezervat' || status === 'finalizat',
      staffConfirmed: Array.isArray(e.staffNames) && e.staffNames.length > 0,
      status,
      rawStatus: String(e.status || ''),
    });
  });
  return out.sort((x, y) => x.date.localeCompare(y.date));
}

export function gradinaErrorText(e: any) {
  const c = String(e?.code || e?.message || e);
  if (c.includes('unauthorized-domain')) return 'Domeniul P•OS nu este încă autorizat în Firebase (Authentication → Settings → Authorized domains).';
  if (c.includes('permission-denied') || c.includes('insufficient permissions')) return 'Contul conectat nu are acces la datele Grădinii. Conectează-te cu contul de administrator.';
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'Conectarea a fost anulată.';
  if (c.includes('network') || c.includes('unavailable')) return 'Fără conexiune la internet.';
  return 'Nu s-au putut prelua datele: ' + c;
}
