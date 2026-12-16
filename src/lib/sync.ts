import type { AppState } from './types';

/**
 * Sincronizare opțională prin Firebase (Firestore + autentificare Google).
 * Configurația Firebase (apiKey etc.) este publică prin design; securitatea este asigurată
 * de regulile Firestore (vezi README → firestore.rules). Fotografiile rămân doar local.
 * SDK-ul Firebase se încarcă dinamic, doar dacă sincronizarea este configurată.
 */
let appP: Promise<any> | null = null;

export async function fb(configJson: string) {
  if (!appP) {
    appP = (async () => {
      const cfg = JSON.parse(configJson);
      const [{ initializeApp }, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
      const app = initializeApp(cfg, 'pos-daily');
      return { app, auth, fs, a: auth.getAuth(app), db: fs.getFirestore(app) };
    })();
    appP.catch(() => (appP = null));
  }
  return appP;
}

export function validConfig(json?: string) {
  if (!json) return false;
  try { const c = JSON.parse(json); return !!(c.apiKey && c.projectId && c.authDomain); } catch { return false; }
}

export async function signIn(configJson: string) {
  const { auth, a } = await fb(configJson);
  if (a.currentUser) return a.currentUser;
  const provider = new auth.GoogleAuthProvider();
  try {
    const r = await auth.signInWithPopup(a, provider);
    return r.user;
  } catch (e: any) {
    if (String(e?.code).includes('popup')) { await auth.signInWithRedirect(a, provider); }
    throw e;
  }
}

export async function currentUser(configJson: string) {
  const { a } = await fb(configJson);
  await a.authStateReady?.();
  return a.currentUser as { uid: string; email: string } | null;
}

export async function signOut(configJson: string) {
  const { auth, a } = await fb(configJson);
  await auth.signOut(a);
}

/** Sincronizare „ultima modificare câștigă”, la nivel de document complet. */
export async function syncNow(configJson: string, local: AppState): Promise<{ direction: 'push' | 'pull' | 'none'; state?: AppState }> {
  const { fs, db, a } = await fb(configJson);
  await a.authStateReady?.();
  const user = a.currentUser;
  if (!user) throw new Error('Nu ești autentificat');
  const ref = fs.doc(db, 'posdaily', user.uid);
  const snap = await fs.getDoc(ref);
  const remote = snap.exists() ? (JSON.parse(snap.data().json) as AppState) : null;
  const strip = (s: AppState) => ({ ...s, settings: { ...s.settings, firebaseConfig: undefined, lastSync: undefined } });
  if (remote && remote.updatedAt > local.updatedAt) {
    // păstrăm configurația locală de sincronizare
    return { direction: 'pull', state: { ...remote, settings: { ...remote.settings, firebaseConfig: local.settings.firebaseConfig, syncEnabled: true } } };
  }
  if (!remote || remote.updatedAt < local.updatedAt) {
    await fs.setDoc(ref, { json: JSON.stringify(strip(local)), updatedAt: local.updatedAt, device: navigator.userAgent.slice(0, 120) });
    return { direction: 'push' };
  }
  return { direction: 'none' };
}
