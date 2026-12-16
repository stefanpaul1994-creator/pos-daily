/**
 * P•OS Daily — notificări push cu aplicația închisă (Firebase Cloud Functions, Node 20).
 *
 * Cum funcționează:
 *  - aplicația (după ce te autentifici cu Google și apeși „Activează”) salvează în
 *    Firestore, în documentul pushq/{uid}, abonamentul push al dispozitivului și lista
 *    mementourilor din următoarele 14 zile (oră + titlu + text);
 *  - funcția programată `pushTick` rulează la 5 minute și trimite mementourile ajunse la termen;
 *  - cheile VAPID se generează automat la primul apel și stau DOAR pe server, în _server/vapid
 *    (regulile Firestore nu permit accesul clienților la colecția _server).
 *
 * Instalare (o singură dată, din folderul rădăcină al proiectului):
 *   npm i -g firebase-tools && firebase login
 *   cd server/functions && npm install && cd ../..
 *   firebase deploy --only functions --project <id-proiect>
 * Necesită planul Blaze (plată la consum; volumul acesta intră în nivelul gratuit).
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { setGlobalOptions } from 'firebase-functions/v2';
import webpush from 'web-push';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 2 });
const db = getFirestore();

async function vapid() {
  const ref = db.doc('_server/vapid');
  const snap = await ref.get();
  if (snap.exists) return snap.data();
  const keys = webpush.generateVAPIDKeys();
  await ref.create(keys).catch(() => {}); // dacă alt apel a creat deja cheile, le citim pe acelea
  return (await ref.get()).data();
}

/** Cheia publică VAPID, de care are nevoie browserul ca să creeze abonamentul. */
export const pushKey = onCall(async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Autentificare necesară');
  const k = await vapid();
  return { publicKey: k.publicKey };
});

/** Trimite imediat o notificare de test către dispozitivele utilizatorului. */
export const pushTest = onCall(async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Autentificare necesară');
  const ref = db.doc(`pushq/${req.auth.uid}`);
  const doc = (await ref.get()).data();
  if (!doc?.subs?.length) throw new HttpsError('failed-precondition', 'Niciun dispozitiv abonat');
  const sent = await sendAll(ref, doc.subs, { title: 'P•OS Daily', body: 'Notificările cu aplicația închisă funcționează.', tag: 'test' });
  return { sent };
});

async function sendAll(ref, subs, payload) {
  const k = await vapid();
  webpush.setVapidDetails('mailto:noreply@example.invalid', k.publicKey, k.privateKey);
  let sent = 0; const dead = [];
  for (const raw of subs) {
    const sub = typeof raw === 'string' ? JSON.parse(raw) : raw;
    try { await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 3600 }); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(raw); }
  }
  if (dead.length) await ref.update({ subs: FieldValue.arrayRemove(...dead) });
  return sent;
}

/** La 5 minute: trimite mementourile scadente (cel mult 30 de minute întârziere). */
export const pushTick = onSchedule({ schedule: 'every 5 minutes', timeZone: 'Europe/Bucharest' }, async () => {
  const now = Date.now();
  const docs = await db.collection('pushq').get();
  for (const d of docs.docs) {
    const data = d.data();
    if (!data.subs?.length || !Array.isArray(data.reminders)) continue;
    const sentIds = new Set(data.sent || []);
    const due = data.reminders.filter((r) => !sentIds.has(r.id) && r.at <= now && r.at > now - 30 * 60000);
    if (!due.length) continue;
    for (const r of due) await sendAll(d.ref, data.subs, { title: r.title, body: r.body, tag: r.id, url: r.url || '' });
    const keep = [...sentIds, ...due.map((r) => r.id)].slice(-500);
    await d.ref.update({ sent: keep, lastPush: now });
  }
});
