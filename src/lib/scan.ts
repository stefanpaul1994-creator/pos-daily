import type { AppState } from './types';
import { BET_RE } from './defaults';

/**
 * Scanare bonuri / facturi / capturi din mobile banking.
 * - „Pe telefon”: OCR local cu Tesseract (nimic nu părăsește dispozitivul).
 * - „AI”: Gemini prin Firebase AI Logic din proiectul Grădinii — doar cu acordul explicit al utilizatorului.
 * Rezultatul este întotdeauna o propunere; utilizatorul confirmă fiecare tranzacție.
 */
export interface ScanItem { amount: number; title: string; category: string; date: string; type: 'expense' | 'income' }

export async function fileToJpeg(file: Blob, max = 1800, quality = 0.85): Promise<{ blob: Blob; base64: string }> {
  const bmp = await createImageBitmap(file).catch(async () => {
    const url = URL.createObjectURL(file);
    const img = new Image(); img.src = url; await img.decode(); URL.revokeObjectURL(url); return img as any;
  });
  const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', quality));
  const base64 = await new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
  return { blob, base64 };
}

// ——— OCR local ———
export async function ocrLocal(img: Blob, onProgress?: (p: number) => void): Promise<string> {
  const T = await import('tesseract.js');
  const base = import.meta.env.BASE_URL + 'ocr';
  const worker = await T.createWorker(['ron', 'eng'], 1, {
    workerPath: base + '/worker.min.js', corePath: base, langPath: base, workerBlobURL: false,
    logger: (m: any) => m.status === 'recognizing text' && onProgress?.(m.progress),
  });
  try { return (await worker.recognize(img)).data.text || ''; } finally { await worker.terminate(); }
}

const MONTHS: Record<string, number> = { ian: 1, feb: 2, mar: 3, apr: 4, mai: 5, iun: 6, iul: 7, aug: 8, sep: 9, oct: 10, noi: 11, nov: 11, dec: 12 };
const pad = (n: number) => String(n).padStart(2, '0');

function findDate(line: string, fallbackYear: number): string | null {
  let m = line.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; const mo = +m[2], d = +m[1]; if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${pad(mo)}-${pad(d)}`; }
  m = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = line.toLowerCase().match(/\b(\d{1,2})\s+(ian|feb|mar|apr|mai|iun|iul|aug|sep|oct|noi|nov|dec)[a-zăîâșț.]*\s*(\d{4})?/);
  if (m) return `${m[3] || fallbackYear}-${pad(MONTHS[m[2]])}-${pad(+m[1])}`;
  return null;
}

/** sumă în format românesc / internațional: 1.234,56 · 1,234.56 · 45,90 · 45.90 */
function toNumber(raw: string): number {
  let s = raw.replace(/\s/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  return Math.abs(parseFloat(s));
}
const AMT = /([+\-−–]?)\s*(?<![\d.,])(\d{1,3}(?:[.\s]\d{3})*[.,]\d{2}|\d+[.,]\d{2})(?![\d.,])\s*(RON|LEI|Lei|lei|ron)?/;
/** scoate datele și orele din linie, ca să nu fie confundate cu sume */
const noDates = (l: string) => l.replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/g, ' ').replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ').replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ');

/** eMAG (inclusiv ratele plătite prin PayU, care apar în extras ca „PAYU*HEYBLU.RO”). */
export const EMAG_RE = /e-?mag\b|emag\.ro|heyblu/i;
const RULES: [RegExp, string][] = [
  [/lidl|kaufland|carrefour|mega ?image|profi|auchan|penny|cora|selgros|metro|la doi pasi|annabella|freshful|bringo/i, 'Alimente'],
  [/omv|petrom|\bmol\b|rompetrol|lukoil|socar|gazprom|benzin|carburant/i, 'Combustibil'],
  [/uber|bolt|\bstb\b|metrorex|cfr|taxi|parcare|parking|rovinie|blue ?air|wizz|tarom/i, 'Transport'],
  [/glovo|tazz|foodpanda|wolt|mc ?donald|kfc|burger|restaurant|pizza|cafe|caf[eé]|starbucks|bistro|trattoria|shaorma|5 ?to ?go/i, 'Restaurant'],
  [/enel|engie|e\.?on|electrica|hidroelectrica|apa ?nova|apa |digi|rcs|orange|vodafone|telekom|upc|salubr|romprest|gaze/i, 'Utilități'],
  [/farmaci|catena|dona|help ?net|sensiblu|dr\.? ?max|medlife|regina maria|sanador|medicover|synevo|clinic/i, 'Sănătate'],
  [/netflix|spotify|hbo|max\.com|disney|apple\.com|icloud|google|youtube|voyo|amazon prime|chatgpt|openai|claude/i, 'Abonamente'],
  [/emag|altex|flanco|dedeman|ikea|leroy|hornbach|brico|jysk|mathaus|praktiker/i, 'Casă'],
  [/zara|h ?& ?m|reserved|decathlon|about you|answear|bershka|pull ?& ?bear|c ?& ?a|pepco|sinsay/i, 'Haine'],
  [/smyths|noriel|pampers|babyshop|kidso|bebe|jucari/i, 'Copil'],
  [BET_RE, 'Pariuri sportive'],
  [/narghil|nargil|shisha|hookah|tutungeri|tobacco|tabac|smoke ?shop|adalya|al ?fakher|darkside|fumari|tangiers/i, 'Arome narghilea'],
  [/superbet|betano|casa pariurilor|netbet|unibet|fortuna|mozzart|maxbet|stanleybet|admiral|loto/i, 'Divertisment'],
  [/canva|adobe|microsoft|dropbox|notion/i, 'Abonamente'],
  [/cinema|cinema city|happy ?cinema|bilet|iabilet|eventim|teatru/i, 'Divertisment'],
  [/rat[ăa]|credit|leasing/i, 'Credit'],
  [/salariu|salary|payroll/i, 'Salariu'],
];

export function guessCategory(title: string, s: AppState, type: 'expense' | 'income'): string {
  const key = title.trim().toLowerCase();
  if (key) { // învățat din tranzacțiile tale anterioare
    const prev = [...s.txs].reverse().find((t) => t.type === type && t.title.trim().toLowerCase() === key);
    if (prev) return prev.category;
  }
  for (const [re, cat] of RULES) if (re.test(title) && s.categories.includes(cat)) return cat;
  return type === 'income' ? (s.categories.includes('Alte venituri') ? 'Alte venituri' : s.categories[0]) : (s.categories.includes('Altele') ? 'Altele' : s.categories[0]);
}

// lunile, inclusiv confuziile frecvente ale OCR-ului (ex. „DEC” citit „pec”)
const MON: Record<string, number> = { ian: 1, jan: 1, feb: 2, mar: 3, apr: 4, mai: 5, may: 5, iun: 6, jun: 6, iul: 7, jul: 7, aug: 8, sep: 9, oct: 10, noi: 11, nov: 11, dec: 12, pec: 12, oec: 12, dee: 12, dcc: 12 };
const monthTok = (t: string) => MON[t.toLowerCase().replace(/[^a-z]/g, '').slice(0, 3)];
/** curăță titlul: scoate ziua, luna și „gunoiul” OCR din iconițe (&, /, i), \w, =) …) de la început și sfârșit */
function tidy(t: string): string {
  const w = t.replace(AMT, ' ').replace(/\b(RON|LEI)\b/gi, ' ').replace(/[|•·_=~<>«»—–]/g, ' ').split(/\s+/).filter(Boolean);
  const junk = (x: string, i: number) => (i === 0 && /^\d{1,2}$/.test(x)) || (/^[a-z]{3}\.?$/i.test(x) && monthTok(x) && x.length <= 4 && x === x.toUpperCase() || /^(pec|oec|dee)\.?$/i.test(x)) || x.replace(/[^\p{L}\p{N}]/gu, '').length < 2 && !/^\d$/.test(x);
  while (w.length && junk(w[0], 0)) w.shift();
  while (w.length && junk(w[w.length - 1], 1)) w.pop();
  return w.join(' ').replace(/^[*.,:;-]+|[*.,:;-]+$/g, '').trim();
}
const letters = (t: string) => t.replace(/[^\p{L}]/gu, '').length;

const NOISE = /^(sold|disponibil|balance|total ?cont|iban|ro\d{2}|cont curent|tranzac|istoric|astăzi|ieri|azi|search|caut|filtre|card|plăți|transfer(uri)?$)/i;
const clean = (t: string) => t.replace(AMT, '').replace(/\b(RON|LEI)\b/gi, '').replace(/[|•·*_=~<>«»]/g, ' ').replace(/\s{2,}/g, ' ').trim();

/** Transformă textul OCR în tranzacții propuse. */
export function parseText(text: string, s: AppState, todayIso: string): ScanItem[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const year = +todayIso.slice(0, 4);
  const docDate = lines.map((l) => findDate(l, year)).find(Boolean) || todayIso;

  // Bon / factură: există o linie TOTAL
  const totalIdx = lines.map(noDates).findIndex((l) => /\b(total(\s+de\s+plat[ăa])?|de plat[ăa]|suma totala|total lei)\b/i.test(l) && AMT.test(l) && !/subtotal|tva|t\.v\.a/i.test(l));
  const signed = lines.map(noDates).filter((l) => /[+\-−–]\s*\d/.test(l) && AMT.test(l)).length;
  if (totalIdx >= 0 && signed < 2) {
    const amount = toNumber(noDates(lines[totalIdx]).match(AMT)![2]);
    const merchant = clean(lines.find((l) => /[a-zA-Z]{3}/.test(l) && !NOISE.test(l)) || 'Bon');
    const title = merchant.slice(0, 40);
    return [{ amount, title, date: docDate, type: 'expense', category: guessCategory(title, s, 'expense') }];
  }

  // Captură mobile banking: fiecare linie cu sumă este o tranzacție; descrierea e pe aceeași linie sau deasupra
  const out: ScanItem[] = [];
  let curDate = todayIso;
  lines.forEach((full, i) => {
    const d = findDate(full, year); if (d) curDate = d;
    if (/ieri/i.test(full) && !AMT.test(full)) { const x = new Date(todayIso); x.setDate(x.getDate() - 1); curDate = x.toISOString().slice(0, 10); }
    if (/^(azi|astăzi|astazi)\b/i.test(full) && !AMT.test(full)) curDate = todayIso;
    const l = noDates(full);
    const m = l.match(AMT); if (!m || NOISE.test(l)) return;
    const amount = toNumber(m[2]); if (!amount) return;
    const prev = lines[i - 1] || '';
    // descrierea: pe aceeași linie, altfel pe linia de deasupra (layout tip BT / BCR / ING: comerciant sus, sumă jos)
    let title = tidy(l);
    if (letters(title) < 3 && prev && !AMT.test(noDates(prev))) title = tidy(noDates(prev));
    if (NOISE.test(title)) return;
    // data în coloană: „16” pe linia de sus, „DEC” la începutul liniei cu suma
    let date = d || curDate;
    const day = prev.match(/^\s*(\d{1,2})\b/); const mon = monthTok(l.trim().split(/\s+/)[0] || '');
    if (day && mon && +day[1] >= 1 && +day[1] <= 31) {
      let y = year; const iso = (yy: number) => `${yy}-${pad(mon)}-${pad(+day[1])}`;
      if (iso(y) > todayIso) y -= 1; date = iso(y);
    }
    const type: 'expense' | 'income' = m[1] === '+' ? 'income' : 'expense';
    title = title.slice(0, 40) || 'Tranzacție';
    out.push({ amount, title, date, type, category: guessCategory(title, s, type) });
  });
  return out.slice(0, 30);
}

/** Soldul contului dintr-o captură bancară (ex. „Sold disponibil”, „CURRENT ACCOUNT … 9.608,42 RON”). */
export function findBalance(text: string): number | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const i = lines.findIndex((l) => /sold|disponibil|balance|current account|cont curent|available/i.test(l));
  if (i < 0) return null;
  for (const l of lines.slice(i, i + 6)) {
    const n = noDates(l).replace(/\bRO\d{2}[A-Z]{4}[0-9A-Z]+\b/g, ' '); // fără IBAN
    const m = n.match(AMT);
    if (m && !m[1]) return toNumber(m[2]);
  }
  return null;
}

// ——— AI (Gemini prin Firebase AI Logic, proiectul Grădinii) ———
export async function aiScan(base64: string, s: AppState, todayIso: string): Promise<{ items: ScanItem[]; balance: number | null }> {
  const { gradinaApp, gradinaUser, gradinaSignIn } = await import('./gradina');
  const app = await gradinaApp();
  // Gemini acceptă doar cereri de la utilizatori autentificați în proiectul Grădinii
  if (!(await gradinaUser())) { const u = await gradinaSignIn(); if (!u) throw new Error('Conectează-te cu Google (contul Grădinii) pentru citirea cu AI.'); }
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai');
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const prompt = `Imaginea este o captură din aplicația de mobile banking, un bon fiscal sau o factură (România, lei). Data de azi: ${todayIso}.
Extrage tranzacțiile. Pentru bon/factură: o singură tranzacție cu TOTALUL de plată. Pentru captură bancară: fiecare tranzacție vizibilă (ignoră soldul).
Dacă se vede soldul contului, pune-l în "balance" (altfel null).
Răspunde DOAR cu JSON: {"balance":null,"transactions":[{"date":"YYYY-MM-DD","title":"comerciant exact ca în imagine","amount":123.45,"type":"expense|income","category":"una din: ${s.categories.join(', ')}"}]}`;
  let lastErr: any;
  for (const model of ['gemini-3.8-flash', 'gemini-3.5-flash-lite']) {
    try {
      const m = getGenerativeModel(ai, { model, generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
      const r = await m.generateContent([prompt, { type: 'inlineData' as const, inlineData: { mimeType: 'image/jpeg', data: base64 } }]);
      const j = JSON.parse(r.response.text());
      const arr = Array.isArray(j) ? j : Array.isArray(j.transactions) ? j.transactions : [j];
      const balance = typeof j.balance === 'number' ? Math.abs(j.balance) : null;
      const items = arr.map((x: any) => {
        const type: 'expense' | 'income' = x.type === 'income' ? 'income' : 'expense';
        const title = String(x.title || 'Tranzacție').slice(0, 40);
        const cat = s.categories.includes(x.category) ? x.category : guessCategory(title, s, type);
        return { amount: Math.abs(+x.amount || 0), title, date: /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : todayIso, type, category: cat };
      }).filter((x: ScanItem) => x.amount > 0);
      return { items, balance };
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

/** Cerere generică de citire a unei imagini cu Gemini (doar după acordul utilizatorului). Întoarce JSON-ul cerut în prompt. */
export async function aiVision(base64: string, prompt: string): Promise<any> {
  const { gradinaApp, gradinaUser, gradinaSignIn } = await import('./gradina');
  const app = await gradinaApp();
  if (!(await gradinaUser())) { const u = await gradinaSignIn(); if (!u) throw new Error('Conectează-te cu Google (contul Grădinii) pentru citirea cu AI.'); }
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai');
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  let lastErr: any;
  for (const model of ['gemini-3.8-flash', 'gemini-3.5-flash-lite']) {
    try {
      const m = getGenerativeModel(ai, { model, generationConfig: { responseMimeType: 'application/json', temperature: 0 } });
      const r = await m.generateContent([prompt + '\nRăspunde DOAR cu JSON valid.', { type: 'inlineData' as const, inlineData: { mimeType: 'image/jpeg', data: base64 } }]);
      return JSON.parse(r.response.text());
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
