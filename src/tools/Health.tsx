import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Search, Plus, Trash2, Printer, Send, Timer, Wind } from 'lucide-react';
import { useStore } from '../lib/store';
import { uid } from '../lib/db';
import { addDays, expandEvents, fmtDate, hm, nowTZ, today, toMin } from '../lib/date';
import { money, num } from '../lib/format';
import { go } from '../lib/router';
import { Btn, Card, Empty, Field, NeedsConfig, Pill, Ring, Segmented, cx, inputCls, useToast } from '../components/ui';
import { dayNutrition, metricAvg, sleepH } from '../modules/health';
import { checkAllergens, forPortion, parseLabel, NUTR_KEYS, NUTR_LABEL, ALLERGEN_MSG } from '../lib/nutrition';
import { cookable, lines } from '../modules/defs';
import type { AppState, Rec } from '../lib/types';

const N = (x: any) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const has = (x: any) => x !== undefined && x !== null && x !== '';
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const col = (s: AppState, k: string) => (s.col?.[k] || []) as Rec[];

/* ---------- 101 · 116 · 131  Panoul de sănătate ---------- */
export function HealthDash() {
  const { s } = useStore();
  const t = today(); const h = s.health.find((x) => x.date === t); const g = s.settings.healthGoals;
  const nut = dayNutrition(s, t);
  const w = col(s, 'weight').filter((r) => (r.person || 'Paul') === 'Paul' && N(r.weight)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const w30 = w.filter((r) => r.date > addDays(t, -30));
  const sl = col(s, 'sleep').filter((r) => r.date === t)[0];
  const bp = col(s, 'bp').sort((a, b) => String(b.date + b.time).localeCompare(String(a.date + a.time)))[0];
  const water = col(s, 'drinks').filter((r) => r.date === t).reduce((a, r) => a + N(r.ml), 0) || h?.water || 0;
  const hide = !!s.settings.ext?.hideEnergyScore;
  const Item = ({ l, v, src, miss }: { l: string; v: string; src?: string; miss?: boolean }) => (
    <div className="rounded-2xl bg-card2 p-3"><div className="text-[12px] text-mute">{l}</div><div className={cx('text-[18px] font-bold num', miss && 'text-mute font-normal text-[14px]')}>{miss ? 'lipsă' : v}</div>{src && <div className="text-[11px] text-mute">{src}</div>}</div>
  );
  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-4">
        <Ring value={g.steps ? Math.min(100, (N(h?.steps) / g.steps) * 100) : 0} size={92} stroke={9} color="#FF375F"><span className="text-[13px] num">{h?.steps ? num(h.steps) : '—'}</span></Ring>
        <div className="text-[13px] space-y-0.5">
          <div>Pași azi: <b>{h?.steps ? num(h.steps) : 'lipsă'}</b> / {num(g.steps)}</div>
          <div>Energie din alimente: <b>{nut.known.kcal ? `${Math.round(nut.t.kcal)} kcal` : 'lipsă'}</b>{nut.estimated ? <span className="text-mute"> ({nut.estimated} estimate)</span> : ''}</div>
          <div>Energie activă: <b>{h?.activity ? `${h.activity} min activitate` : 'lipsă'}</b> <span className="text-mute">(separat de alimente)</span></div>
        </div>
      </Card>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Item l="Greutate (media 30 z)" v={w30.length ? `${avg(w30.map((r) => N(r.weight)))!.toFixed(1)} kg` : ''} src={w.length ? `ultima: ${fmtDate(w[w.length - 1].date)}` : undefined} miss={!w30.length} />
        <Item l="Somn azi-noapte" v={sl ? `${sleepH(sl).toFixed(1)} h` : h?.sleep ? `${h.sleep} h` : ''} src={sl ? sl.source : h?.sleep ? 'Health (manual)' : undefined} miss={!sl && !h?.sleep} />
        <Item l="Apă azi" v={`${(water / 1000).toFixed(2)} l`} src={`obiectiv ${(g.water / 1000).toFixed(1)} l`} miss={!water} />
        <Item l="Tensiune (ultima)" v={bp ? `${bp.sys}/${bp.dia}` : ''} src={bp ? `${fmtDate(bp.date)} ${bp.time || ''}` : undefined} miss={!bp} />
        {(['protein', 'carbs', 'fat', 'fiber'] as const).map((k) => <Item key={k} l={`${NUTR_LABEL[k][0]} azi`} v={`${Math.round(nut.t[k] || 0)} g`} miss={!nut.known[k]} />)}
      </div>
      {!hide && <EnergyCard />}
      <Card>
        <div className="flex items-center justify-between gap-2"><div className="text-[14px] font-semibold">Apple Health și Apple Watch</div><NeedsConfig text="Necesită aplicația nativă" onClick={() => go('native/watch')} /></div>
        <div className="text-[12.5px] text-mute mt-1">O aplicație web nu poate citi HealthKit. Până la versiunea nativă, valorile se introduc manual (Health) sau din jurnalele de mai jos; sursa e afișată lângă fiecare valoare.</div>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        {[['food', 'Jurnal alimentar'], ['weight', 'Greutate'], ['sleep', 'Somn'], ['bp', 'Tensiune'], ['labs', 'Analize'], ['meds', 'Medicamente'], ['medical', 'Dosar medical'], ['symptoms', 'Simptome']].map(([k, l]) => <Btn key={k} onClick={() => go(`m/${k}`)}>{l}</Btn>)}
      </div>
    </div>
  );
}
function EnergyCard() {
  const { s, update } = useStore(); const t = today();
  const sl = col(s, 'sleep').filter((r) => r.date > addDays(t, -7) && !r.incomplete);
  const mood = col(s, 'mood').filter((r) => r.date > addDays(t, -7) && N(r.energy));
  const steps = s.health.filter((h) => h.date > addDays(t, -3) && h.steps);
  const parts = [sl.length && `somn mediu ${avg(sl.map(sleepH))!.toFixed(1)} h (${sl.length} nopți)`, mood.length && `energie declarată ${avg(mood.map((r) => N(r.energy)))!.toFixed(1)}/5`, steps.length && `mișcare recentă ${num(Math.round(avg(steps.map((h) => h.steps!))!))} pași/zi`].filter(Boolean);
  return (
    <Card>
      <div className="flex justify-between items-center"><div className="text-[14px] font-semibold">Energie și recuperare</div><button className="text-[12px] text-mute" onClick={() => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), hideEnergyScore: true }; })}>Ascunde</button></div>
      <div className="text-[13px] mt-1">{parts.length ? parts.join(' · ') : 'Nu există încă date (somn, stare, pași) pentru ultimele zile.'}</div>
      <div className="text-[11.5px] text-mute mt-1">Orientativ, ultimele 7 zile. Pulsul de repaus și variabilitatea cardiacă necesită Apple Watch (aplicația nativă).</div>
    </Card>
  );
}

/* ---------- 102 · 103 · 104 · 122 · 144  Scanner ---------- */
export function Scanner({ sub = [] }: { sub?: string[] }) {
  const { s, update } = useStore(); const toast = useToast();
  const products = col(s, 'products');
  const [p, setP] = useState<Rec | null>(() => products.find((x) => x.id === sub[0]) || null);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(''); const [grams, setGrams] = useState<number>(30);
  const [compareCat, setCompareCat] = useState(''); const [sortBy, setSortBy] = useState('kcal');
  const file = useRef<HTMLInputElement>(null); const camRef = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const allergens = (s.settings.ext?.lucasAllergens || []) as string[];
  useEffect(() => { if (p?.portion) setGrams(N(p.portion)); }, [p?.id]);

  const lookup = async (c: string) => {
    const bc = c.replace(/\D/g, ''); if (!bc) return;
    const local = products.find((x) => String(x.barcode) === bc); if (local) { setP(local); return; }
    if (!s.settings.ext?.offConsent) {
      if (!confirm('Caut produsul în Open Food Facts (bază de date publică)? Se trimite doar codul de bare, nimic personal.')) { setP({ id: '', createdAt: '', barcode: bc, title: '', unit: '100 g', source: 'etichetă' }); return; }
      update((d) => { d.settings.ext = { ...(d.settings.ext || {}), offConsent: true }; });
    }
    setBusy('Caut în Open Food Facts…');
    try {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${bc}.json?fields=product_name,brands,categories,nutriments,ingredients_text,ingredients_text_ro,allergens,traces,quantity,product_quantity`);
      const j = await r.json(); const x = j.product;
      if (!x) { toast('Produsul nu e în baza de date — fotografiază eticheta', 'error'); setP({ id: '', createdAt: '', barcode: bc, title: '', unit: '100 g', source: 'etichetă' }); return; }
      const nm = x.nutriments || {};
      setP({ id: '', createdAt: '', barcode: bc, title: x.product_name || 'Produs', brand: x.brands, category: String(x.categories || '').split(',').pop()?.trim(), unit: '100 g', pack: N(x.product_quantity) || undefined,
        kcal: nm['energy-kcal_100g'], protein: nm.proteins_100g, carbs: nm.carbohydrates_100g, sugar: nm.sugars_100g, fat: nm.fat_100g, satFat: nm['saturated-fat_100g'], fiber: nm.fiber_100g, salt: nm.salt_100g,
        ingredients: x.ingredients_text_ro || x.ingredients_text, allergens: [x.allergens, x.traces && `Urme: ${x.traces}`].filter(Boolean).join('\n'), source: 'Open Food Facts', priceDate: today() });
      toast('Găsit — confirmă produsul și cantitatea');
    } catch { toast('Căutarea nu a reușit (fără internet?)', 'error'); } finally { setBusy(''); }
  };
  const startCam = async () => {
    const BD = (window as any).BarcodeDetector; if (!BD) { toast('Scanarea codului din cameră nu e suportată aici — introdu cifrele sau fotografiază eticheta', 'error'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setScanning(true); await new Promise((r) => setTimeout(r, 50));
      const v = camRef.current!; v.srcObject = stream; await v.play();
      const det = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      const loop = async () => {
        if (!v.srcObject) return;
        const r = await det.detect(v).catch(() => []);
        if (r[0]) { stream.getTracks().forEach((t) => t.stop()); v.srcObject = null; setScanning(false); setCode(r[0].rawValue); lookup(r[0].rawValue); } else requestAnimationFrame(loop);
      };
      loop();
    } catch { toast('Permite accesul la cameră', 'error'); setScanning(false); }
  };
  const readLabel = async (f: File, ai: boolean) => {
    const { fileToJpeg, ocrLocal, aiVision } = await import('../lib/scan');
    setBusy(ai ? 'Citesc eticheta cu AI…' : 'Citesc textul etichetei pe dispozitiv…');
    try {
      const img = await fileToJpeg(f);
      if (ai) {
        if (!s.settings.scanAiConsent && !confirm('Fotografia etichetei se trimite la Gemini (Google) pentru citire. Continui?')) return;
        update((d) => { d.settings.scanAiConsent = true; });
        const j = await aiVision(img.base64, 'Imaginea e eticheta unui produs alimentar. Extrage: {"title":"","brand":"","unit":"100 g|100 ml","pack":0,"kcal":0,"protein":0,"carbs":0,"sugar":0,"fat":0,"satFat":0,"fiber":0,"salt":0,"ingredients":"textul exact","allergens":"alergeni și urme exact ca pe etichetă"}. Pune null unde nu se vede clar.');
        setP((x) => ({ ...(x || { id: '', createdAt: '' }), ...Object.fromEntries(Object.entries(j).filter(([, v]) => v !== null && v !== '')), source: 'AI (de verificat)' }));
      } else {
        const text = await ocrLocal(img.blob); const v = parseLabel(text);
        setP((x) => ({ ...(x || { id: '', createdAt: '', title: '', unit: '100 g' }), ...Object.fromEntries(Object.entries(v).filter(([, y]) => y !== undefined)), ingredients: (x?.ingredients || '') || (text.match(/ingrediente[\s\S]{0,600}/i)?.[0] || ''), source: 'etichetă' }));
      }
      toast('Verifică valorile cu eticheta înainte de salvare');
    } catch (e: any) { toast(e?.message || 'Citirea nu a reușit', 'error'); } finally { setBusy(''); }
  };
  const saveProduct = () => {
    if (!p?.title) { toast('Completează numele produsului', 'error'); return; }
    const id = p.id || uid();
    update((d) => { const arr = (d.col.products = d.col.products || []); const i = arr.findIndex((x) => x.id === id); const v = { ...p, id, createdAt: p.createdAt || new Date().toISOString() }; if (i >= 0) arr[i] = v; else arr.push(v); });
    setP({ ...p, id }); toast('Produs salvat');
  };
  const toJournal = () => {
    if (!p) return;
    update((d) => { (d.col.food = d.col.food || []).push({ id: uid(), createdAt: new Date().toISOString(), date: today(), time: hm(nowTZ()), person: 'Paul', meal: 'gustare', title: p.title, grams, source: p.source === 'AI (de verificat)' ? 'estimat' : 'etichetă', ...Object.fromEntries(NUTR_KEYS.map((k) => [k, forPortion(has(p[k]) ? N(p[k]) : undefined, grams)])), cost: p.price && p.pack ? Math.round(N(p.price) / N(p.pack) * grams * 100) / 100 : undefined }); });
    toast(`${grams} g adăugate în jurnal`);
  };
  const set = (k: string, v: any) => setP((x) => (x ? { ...x, [k]: v } : x));
  const al = p ? checkAllergens(p.ingredients || '', p.allergens || '', allergens) : [];
  const cats = [...new Set(products.map((x) => x.category).filter(Boolean))];
  const cmp = products.filter((x) => x.category === compareCat && x.unit === (products.find((y) => y.category === compareCat)?.unit)).sort((a, b) => (sortBy === 'price' ? N(a.price) / (N(a.pack) || 1) - N(b.price) / (N(b.pack) || 1) : sortBy === 'protein' || sortBy === 'fiber' ? N(b[sortBy]) - N(a[sortBy]) : N(a[sortBy]) - N(b[sortBy])));

  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <div className="flex gap-2">
          <input className={cx(inputCls, 'num')} inputMode="numeric" placeholder="Cod de bare" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && lookup(code)} />
          <Btn variant="primary" icon={<Search size={16} />} onClick={() => lookup(code)}><span className="sr-only">Caută</span></Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn icon={<Camera size={16} />} onClick={startCam}>Scanează codul</Btn>
          <Btn icon={<Camera size={16} />} onClick={() => { file.current!.dataset.ai = ''; file.current!.click(); }}>Fotografiază eticheta</Btn>
          <Btn onClick={() => { file.current!.dataset.ai = '1'; file.current!.click(); }}>Etichetă cu AI</Btn>
          <Btn icon={<Plus size={16} />} onClick={() => setP({ id: '', createdAt: '', title: '', unit: '100 g', source: 'introdus' })}>Manual</Btn>
        </div>
        <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) readLabel(f, !!file.current?.dataset.ai); e.target.value = ''; }} />
        {scanning && <video ref={camRef} playsInline muted className="w-full rounded-xl" />}
        {busy && <div className="text-[13px] text-mute">{busy}</div>}
      </Card>

      {p && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between"><div className="text-[15px] font-semibold">{p.id ? 'Produs salvat' : 'Confirmă produsul'}</div>{p.source && <Pill color={p.source === 'AI (de verificat)' ? '#FF6B00' : undefined}>{p.source}</Pill>}</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Produs"><input className={inputCls} value={p.title || ''} onChange={(e) => set('title', e.target.value)} /></Field>
            <Field label="Categorie"><input className={inputCls} value={p.category || ''} onChange={(e) => set('category', e.target.value)} /></Field>
            <Field label="Valori pentru"><select className={inputCls} value={p.unit || '100 g'} onChange={(e) => set('unit', e.target.value)}><option>100 g</option><option>100 ml</option></select></Field>
            <Field label="Ambalaj (g/ml)"><input className={cx(inputCls, 'num')} inputMode="decimal" value={p.pack ?? ''} onChange={(e) => set('pack', N(e.target.value.replace(',', '.')) || undefined)} /></Field>
            <Field label="Preț (lei)"><input className={cx(inputCls, 'num')} inputMode="decimal" value={p.price ?? ''} onChange={(e) => set('price', N(e.target.value.replace(',', '.')) || undefined)} /></Field>
            <Field label="Porție (g/ml)"><input className={cx(inputCls, 'num')} inputMode="decimal" value={grams} onChange={(e) => setGrams(N(e.target.value.replace(',', '.')))} /></Field>
          </div>
          <div className="overflow-x-auto"><table className="w-full text-[13px]"><thead><tr className="text-mute text-left"><th className="py-1">Indicator</th><th>{p.unit || '100 g'}</th><th>Porție {grams}</th>{N(p.pack) > 0 && <th>Pachet {p.pack}</th>}</tr></thead><tbody>
            {NUTR_KEYS.map((k) => (
              <tr key={k} className="border-t border-line"><td className="py-1">{NUTR_LABEL[k][0]}</td>
                <td><input className="w-20 bg-transparent num" inputMode="decimal" value={p[k] ?? ''} placeholder="—" onChange={(e) => set(k, e.target.value === '' ? undefined : N(e.target.value.replace(',', '.')))} /></td>
                <td className="num">{has(p[k]) ? `${forPortion(N(p[k]), grams)} ${NUTR_LABEL[k][1]}` : '—'}</td>
                {N(p.pack) > 0 && <td className="num">{has(p[k]) ? `${forPortion(N(p[k]), N(p.pack))} ${NUTR_LABEL[k][1]}` : '—'}</td>}</tr>
            ))}
          </tbody></table></div>
          <Field label="Ingrediente (textul recunoscut — verifică lângă etichetă)"><textarea className={cx(inputCls, 'h-24 py-2')} value={p.ingredients || ''} onChange={(e) => set('ingredients', e.target.value)} /></Field>
          <Field label="Alergeni / urme declarate"><textarea className={cx(inputCls, 'h-16 py-2')} value={p.allergens || ''} onChange={(e) => set('allergens', e.target.value)} /></Field>
          {p.ingredients && <IngredientNotes text={p.ingredients} salt={p.salt} fiber={p.fiber} />}
          {allergens.length > 0 && (
            <div className="rounded-xl border border-line p-2.5 space-y-1.5">
              <div className="text-[13px] font-semibold">Scanner pentru Lucas</div>
              {al.map((a) => (
                <div key={a.allergen} className="text-[13px]">
                  <b>{a.allergen}:</b> {!p.ingredients ? 'Textul ingredientelor lipsește — fă o fotografie nouă a etichetei.' : ALLERGEN_MSG[a.level]}
                  {a.context.map((c, i) => <div key={i} className="text-[12px] text-mute">„…{c}…”</div>)}
                </div>
              ))}
              <div className="text-[11.5px] text-mute">Niciun rezultat automat nu certifică siguranța produsului.</div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" onClick={saveProduct}>Salvează produsul</Btn>
            <Btn onClick={toJournal}>Adaugă {grams} g în jurnal</Btn>
            <Btn onClick={() => { update((d) => { d.shopping.push({ id: uid(), title: p.title, done: false, addedAt: new Date().toISOString() }); }); toast('Pe listă'); }}>Pe listă</Btn>
            {p.id && <Btn onClick={() => { update((d) => { const x = (d.col.products || []).find((y) => y.id === p.id); if (x) x.favorite = !x.favorite; }); set('favorite', !p.favorite); }}>{p.favorite ? '★ Favorit' : '☆ Favorit'}</Btn>}
          </div>
        </Card>
      )}

      <Card className="space-y-2">
        <div className="text-[14px] font-semibold">Comparare și alternative (la 100 g / 100 ml)</div>
        {cats.length ? <>
          <div className="flex gap-2">
            <select className={inputCls} value={compareCat} onChange={(e) => setCompareCat(e.target.value)}><option value="">Alege categoria</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
            <select className={inputCls} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>{[['kcal', 'energie'], ['protein', 'proteine ↓'], ['sugar', 'zaharuri'], ['fiber', 'fibre ↓'], ['satFat', 'gr. saturate'], ['price', 'preț/100']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          {cmp.map((x) => <button key={x.id} className="w-full text-left text-[13px] py-1 border-t border-line" onClick={() => setP(x)}><b>{x.title}</b> · {x.kcal ?? '—'} kcal · P {x.protein ?? '—'} · Z {x.sugar ?? '—'} · F {x.fiber ?? '—'}{x.price && x.pack ? ` · ${money(N(x.price) / N(x.pack) * 100)}/100${x.priceDate ? ` (${fmtDate(x.priceDate)})` : ''}` : ''}</button>)}
          <div className="text-[11.5px] text-mute">Se compară doar produse cu aceeași unitate (g cu g, ml cu ml).</div>
        </> : <div className="text-[13px] text-mute">Salvează cel puțin două produse cu aceeași categorie pentru comparare.</div>}
      </Card>
    </div>
  );
}
const ADDITIVES: Record<string, string> = { e330: 'acid citric (acidifiant)', e322: 'lecitine (emulsifiant)', e471: 'mono- și digliceride (emulsifiant)', e500: 'carbonați de sodiu (agent de afânare)', e300: 'acid ascorbic (antioxidant)', e202: 'sorbat de potasiu (conservant)', e211: 'benzoat de sodiu (conservant)', e950: 'acesulfam K (îndulcitor)', e951: 'aspartam (îndulcitor)', e955: 'sucraloză (îndulcitor)', e960: 'glicozide de steviol (îndulcitor)', e420: 'sorbitol (îndulcitor)', e621: 'glutamat monosodic (potențiator de gust)', e412: 'gumă guar (îngroșător)', e415: 'gumă xantan (îngroșător)', e407: 'caragenan (îngroșător)' };
function IngredientNotes({ text, salt, fiber }: { text: string; salt?: any; fiber?: any }) {
  const t = text.toLowerCase();
  const sugars = ['zahăr', 'sirop de glucoză', 'sirop de glucoză-fructoză', 'fructoză', 'dextroză', 'miere', 'sirop de porumb', 'maltodextrină', 'zahăr invertit'].filter((x) => t.includes(x));
  const adds = [...new Set((t.match(/e ?\d{3}[a-z]?/g) || []).map((x) => x.replace(' ', '')))];
  return (
    <div className="text-[12.5px] space-y-0.5">
      {sugars.length > 0 && <div>Surse de zahăr adăugat în listă: <b>{sugars.join(', ')}</b></div>}
      {adds.length > 0 && <div>Aditivi: {adds.map((a) => `${a.toUpperCase()}${ADDITIVES[a] ? ` — ${ADDITIVES[a]}` : ''}`).join('; ')}</div>}
      {(has(salt) || has(fiber)) && <div>Sare: {has(salt) ? `${salt} g/100` : '—'} · Fibre: {has(fiber) ? `${fiber} g/100` : '—'}</div>}
      <div className="text-mute">Prezența unui aditiv nu justifică singură un verdict de pericol.</div>
    </div>
  );
}

/* ---------- 114 · 128  Hidratare rapidă ---------- */
const CAF: Record<string, number> = { espresso: 63, cappuccino: 75, 'cafea la filtru': 95, ceai: 30, energizant: 80 };
export function Water() {
  const { s, update } = useStore(); const toast = useToast();
  const [kind, setKind] = useState('apă');
  const t = today(); const rows = col(s, 'drinks').filter((r) => r.date === t);
  const ml = rows.reduce((a, r) => a + N(r.ml), 0); const caf = rows.reduce((a, r) => a + N(r.caffeine), 0);
  const g = s.settings.healthGoals.water;
  const add = (v: number) => {
    const c = CAF[kind] ? Math.round((CAF[kind] * v) / (kind === 'espresso' ? 30 : kind === 'energizant' ? 250 : 240)) : 0;
    update((d) => {
      (d.col.drinks = d.col.drinks || []).push({ id: uid(), createdAt: new Date().toISOString(), date: t, time: hm(nowTZ()), kind, ml: v, caffeine: c || undefined });
      const h = d.health.find((x) => x.date === t); const tot = ((d.col.drinks || []) as Rec[]).filter((r) => r.date === t).reduce((a, r) => a + N(r.ml), 0);
      if (h) h.water = tot; else d.health.push({ date: t, water: tot });
    });
    toast(`${v} ml ${kind}${c ? ` · ~${c} mg cofeină` : ''}`);
  };
  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-4">
        <Ring value={g ? Math.min(100, (ml / g) * 100) : 0} size={96} stroke={9} color="#0A84FF"><span className="text-[16px] font-bold num">{(ml / 1000).toFixed(2)} l</span></Ring>
        <div className="text-[13px]">Obiectiv {(g / 1000).toFixed(1)} l<br />Cofeină azi: <b>{caf ? `~${caf} mg` : '0'}</b> <span className="text-mute">(aproximativ)</span></div>
      </Card>
      <Segmented value={kind} onChange={setKind} options={['apă', 'espresso', 'cappuccino', 'cafea la filtru', 'ceai', 'suc'].map((k) => ({ value: k, label: k }))} />
      <div className="grid grid-cols-3 gap-2">
        {[200, 250, 330, 500, 750].map((v) => <Btn key={v} className="h-14" onClick={() => add(v)}>{v} ml</Btn>)}
        <Btn className="h-14" onClick={() => { const v = prompt('Volum (ml)'); if (v) add(N(v)); }}>Alt volum</Btn>
      </div>
      {rows.length > 0 && <Card>{rows.slice().reverse().map((r) => (
        <div key={r.id} className="flex justify-between text-[13.5px] py-1"><span>{r.time} · {r.kind} · {r.ml} ml{r.caffeine ? ` · ~${r.caffeine} mg` : ''}</span>
          <button aria-label="Șterge" className="text-mute" onClick={() => update((d) => { d.col.drinks = (d.col.drinks || []).filter((x) => x.id !== r.id); const h = d.health.find((x) => x.date === t); if (h) h.water = ((d.col.drinks || []) as Rec[]).filter((x) => x.date === t).reduce((a, x) => a + N(x.ml), 0); })}><Trash2 size={14} /></button></div>
      ))}</Card>}
      <div className="text-[12px] text-mute">Fiecare băutură actualizează și valoarea „Apă” din Health. Ștergerea o corectează în ambele locuri.</div>
    </div>
  );
}

/* ---------- 123  Constructor de mese ---------- */
export function MealBuilder() {
  const { s, update } = useStore(); const toast = useToast();
  const products = col(s, 'products');
  const [items, setItems] = useState<{ id: string; g: number }[]>([]);
  const [pick, setPick] = useState('');
  const tot = useMemo(() => {
    const t: Record<string, number> = {}; let cost = 0;
    for (const it of items) { const p = products.find((x) => x.id === it.id); if (!p) continue; for (const k of NUTR_KEYS) if (has(p[k])) t[k] = (t[k] || 0) + N(p[k]) * it.g / 100; if (p.price && p.pack) cost += N(p.price) / N(p.pack) * it.g; }
    return { t, cost };
  }, [items, products]);
  const saved = (s.settings.ext?.combos || []) as { name: string; items: { id: string; g: number }[] }[];
  const macro = (k: string) => (k === 'fat' ? 9 : 4) * (tot.t[k] || 0);
  const mk = macro('protein') + macro('carbs') + macro('fat');
  return (
    <div className="space-y-3">
      {!products.length ? <Empty title="Niciun produs salvat" text="Scanează sau adaugă produse (cu valori la 100 g) ca să compui mese." action={<Btn variant="primary" onClick={() => go('h/scanner')}>Deschide scannerul</Btn>} /> : <>
        <Card className="space-y-2">
          <div className="flex gap-2">
            <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Adaugă ingredient…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.title}{p.favorite ? ' ★' : ''}</option>)}</select>
            <Btn variant="primary" icon={<Plus size={16} />} onClick={() => { if (pick) { const p = products.find((x) => x.id === pick); setItems([...items, { id: pick, g: N(p?.portion) || 100 }]); setPick(''); } }}><span className="sr-only">Adaugă</span></Btn>
          </div>
          {items.map((it, i) => { const p = products.find((x) => x.id === it.id); return (
            <div key={i} className="text-[13.5px]">
              <div className="flex justify-between"><span>{p?.title}</span><span className="num">{it.g} g{has(p?.kcal) ? ` · ${Math.round(N(p!.kcal) * it.g / 100)} kcal` : ''}</span></div>
              <div className="flex items-center gap-2"><input type="range" min={0} max={500} step={5} value={it.g} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, g: Number(e.target.value) } : x)))} className="flex-1 accent-[var(--accent)]" />
                <input className={cx(inputCls, 'h-8 w-16 num')} inputMode="numeric" value={it.g} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, g: N(e.target.value) } : x)))} />
                <button aria-label="Elimină" onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button></div>
            </div>
          ); })}
        </Card>
        {items.length > 0 && (
          <Card className="space-y-2">
            <div className="text-[15px] font-semibold">{Math.round(tot.t.kcal || 0)} kcal{tot.cost ? ` · ${money(tot.cost)}` : ''}</div>
            <div className="flex h-3 rounded-full overflow-hidden">{[['protein', '#30D158'], ['carbs', '#FFD60A'], ['fat', '#FF6B00']].map(([k, c]) => <div key={k} style={{ width: `${mk ? (macro(k) / mk) * 100 : 0}%`, background: c }} />)}</div>
            <div className="text-[12.5px] text-mute">Proteine {Math.round(tot.t.protein || 0)} g · Carbohidrați {Math.round(tot.t.carbs || 0)} g · Grăsimi {Math.round(tot.t.fat || 0)} g · Fibre {Math.round(tot.t.fiber || 0)} g</div>
            <div className="flex flex-wrap gap-2">
              <Btn variant="primary" onClick={() => { const meal = prompt('Masa (mic dejun / prânz / cină / gustare)', 'prânz'); if (!meal) return; update((d) => { for (const it of items) { const p = products.find((x) => x.id === it.id)!; (d.col.food = d.col.food || []).push({ id: uid(), createdAt: new Date().toISOString(), date: today(), time: hm(nowTZ()), person: 'Paul', meal, title: p.title, grams: it.g, source: 'etichetă', ...Object.fromEntries(NUTR_KEYS.map((k) => [k, forPortion(has(p[k]) ? N(p[k]) : undefined, it.g)])) }); } }); toast('Masa înregistrată'); setItems([]); }}>Am mâncat — înregistrează</Btn>
              <Btn onClick={() => { const name = prompt('Numele combinației'); if (!name) return; update((d) => { d.settings.ext = { ...(d.settings.ext || {}), combos: [...saved.filter((c) => c.name !== name), { name, items }] }; }); toast('Combinație salvată'); }}>Salvează combinația</Btn>
            </div>
          </Card>
        )}
        {saved.length > 0 && <Card><div className="text-[13px] font-semibold mb-1">Combinații preferate</div><div className="flex flex-wrap gap-1.5">{saved.map((c) => <Btn key={c.name} size="sm" onClick={() => setItems(c.items)}>{c.name}</Btn>)}</div></Card>}
      </>}
    </div>
  );
}

/* ---------- 112 · 146  Generator de meniuri ---------- */
export function MenuGen() {
  const { s, update } = useStore(); const toast = useToast();
  const recipes = col(s, 'recipes');
  const [days, setDays] = useState(7); const [maxMin, setMaxMin] = useState(60); const [persons, setPersons] = useState(3); const [exclude, setExclude] = useState('');
  const [plan, setPlan] = useState<{ day: string; r: Rec }[] | null>(null);
  const gen = () => {
    const ex = exclude.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    const ok = recipes.filter((r) => (!N(r.minutes) || N(r.minutes) <= maxMin) && !ex.some((e) => lines(r.ingredients).some((i) => i.toLowerCase().includes(e)) || String(r.title).toLowerCase().includes(e)));
    if (!ok.length) { toast('Nicio rețetă nu respectă criteriile', 'error'); return; }
    const ranked = ok.map((r) => ({ r, m: cookable(s, r).missing.length, rnd: Math.random() })).sort((a, b) => a.m - b.m || a.rnd - b.rnd).map((x) => x.r);
    setPlan(Array.from({ length: days }, (_, i) => ({ day: addDays(today(), i + 1), r: ranked[i % ranked.length] })));
  };
  const missing = plan ? [...new Set(plan.flatMap((p) => cookable(s, p.r).missing))] : [];
  return (
    <div className="space-y-3">
      {!recipes.length ? <Empty title="Nicio rețetă salvată" text="Adaugă rețete (cu ingrediente și timp de gătit) în „Meniu & rețete”." action={<Btn variant="primary" onClick={() => go('m/recipes')}>Deschide rețetele</Btn>} /> : <>
        <Card className="space-y-2">
          <Segmented value={days} onChange={setDays} options={[1, 3, 7, 14].map((d) => ({ value: d, label: `${d} ${d === 1 ? 'zi' : 'zile'}` }))} />
          <div className="grid grid-cols-2 gap-2">
            <Field label="Timp maxim (min)"><input className={cx(inputCls, 'num')} inputMode="numeric" value={maxMin} onChange={(e) => setMaxMin(N(e.target.value))} /></Field>
            <Field label="Persoane"><input className={cx(inputCls, 'num')} inputMode="numeric" value={persons} onChange={(e) => setPersons(N(e.target.value))} /></Field>
          </div>
          <Field label="Exclude (alergii, intoleranțe, preferințe)" hint="ex. lapte, nuci, ciuperci"><input className={inputCls} value={exclude} onChange={(e) => setExclude(e.target.value)} /></Field>
          <Btn variant="primary" onClick={gen}>Generează meniul</Btn>
        </Card>
        {plan && (
          <Card className="space-y-1.5">
            {plan.map((p) => <div key={p.day} className="flex justify-between text-[13.5px]"><span>{fmtDate(p.day, { weekday: true })}</span><span>{p.r.title}{p.r.minutes ? ` · ${p.r.minutes} min` : ''}{N(p.r.portions) && N(p.r.portions) !== persons ? ` · ×${(persons / N(p.r.portions)).toFixed(1)} porții` : ''}</span></div>)}
            {missing.length > 0 && <div className="text-[13px] text-orange pt-1">De cumpărat: {missing.join(', ')}</div>}
            <div className="text-[12px] text-mute">Verifică manual alergenii pentru fiecare produs cumpărat.</div>
            <div className="flex gap-2 pt-1">
              <Btn variant="primary" onClick={() => { update((d) => { for (const p of plan) { const r = (d.col.recipes || []).find((x) => x.id === p.r.id); if (r) r.day = p.day; } for (const m of missing) if (!d.shopping.some((x) => !x.done && x.title.toLowerCase() === m.toLowerCase())) d.shopping.push({ id: uid(), title: m, done: false, addedAt: new Date().toISOString() }); }); toast('Meniu confirmat, ingrediente pe listă'); setPlan(null); }}>Confirmă meniul</Btn>
              <Btn onClick={gen}>Altă variantă</Btn>
            </div>
          </Card>
        )}
      </>}
    </div>
  );
}

/* ---------- 111 · 145  Coș inteligent & bugetul alimentației ---------- */
export function SmartCart() {
  const { s, update } = useStore(); const P = s.settings.privacy;
  const list = s.shopping.filter((x) => !x.done);
  const priceOf = (t: string) => {
    const lc = t.toLowerCase();
    const p = col(s, 'products').find((x) => String(x.title).toLowerCase() === lc && x.price) || col(s, 'prices').find((x) => String(x.title).toLowerCase() === lc && x.price);
    return p ? { v: N(p.price), est: true } : null;
  };
  const pantry = col(s, 'pantry');
  const est = list.reduce((a, x) => a + (priceOf(x.title)?.v || 0), 0);
  const known = list.filter((x) => priceOf(x.title)).length;
  const budget = N(s.settings.ext?.cartBudget);
  const foodCats = s.categories.filter((c) => /aliment|mâncare|mancare|restaurant|cumpărături|cumparaturi/i.test(c));
  const m = today().slice(0, 7);
  const spent = s.txs.filter((t) => t.type === 'expense' && t.date.startsWith(m) && foodCats.includes(t.category)).reduce((a, t) => a + t.amount, 0);
  const dayN = Number(today().slice(8, 10));
  const rest = s.txs.filter((t) => t.type === 'expense' && t.date.startsWith(m) && /restaurant/i.test(t.category)).reduce((a, t) => a + t.amount, 0);
  return (
    <div className="space-y-3">
      <Card className="flex items-center gap-4">
        <Ring value={budget ? Math.min(100, (est / budget) * 100) : 0} size={90} stroke={9} color={budget && est > budget ? '#FF453A' : '#30D158'}><span className="text-[12px] num">{budget ? `${Math.round((est / budget) * 100)}%` : '—'}</span></Ring>
        <div className="text-[13px]">
          <div className="text-[18px] font-bold num">{money(est, P)}</div>
          <div className="text-mute">estimare pentru {known}/{list.length} produse cu preț cunoscut</div>
          <button className="text-[var(--accent)] text-[12.5px]" onClick={() => { const v = prompt('Buget pentru această listă (lei)', budget ? String(budget) : ''); if (v != null) update((d) => { d.settings.ext = { ...(d.settings.ext || {}), cartBudget: N(v) }; }); }}>{budget ? `Buget ${money(budget, P)} — editează` : 'Setează un buget'}</button>
          {budget > 0 && est > budget && <div className="text-red">Depășește bugetul cu {money(est - budget, P)}</div>}
        </div>
      </Card>
      {!list.length ? <Empty title="Lista de cumpărături e goală" /> : (
        <Card>
          {list.map((x) => { const pr = priceOf(x.title); const home = pantry.find((p) => String(p.title).toLowerCase() === x.title.toLowerCase() && N(p.qty) > 0); return (
            <label key={x.id} className="flex items-center gap-2.5 min-h-10 text-[14px] border-t border-line first:border-0">
              <input type="checkbox" className="size-5 accent-[var(--accent)]" onChange={() => update((d) => { const y = d.shopping.find((z) => z.id === x.id); if (y) y.done = true; })} />
              <span className="flex-1">{x.title}{x.qty ? ` · ${x.qty}` : ''}{home && <span className="text-green text-[12px]"> · ai acasă {home.qty} {home.unit || ''}</span>}</span>
              <span className="text-[12.5px] text-mute num">{pr ? `~${money(pr.v, P)}` : 'preț necunoscut'}</span>
            </label>
          ); })}
        </Card>
      )}
      <Card>
        <div className="text-[14px] font-semibold">Bugetul alimentației · luna aceasta</div>
        {foodCats.length ? <div className="text-[13px] mt-1">Total {money(spent, P)} ({foodCats.join(', ')}) · {money(spent / dayN, P)}/zi · {money(spent / dayN / Math.max(1, s.family.length || 3), P)}/zi/persoană{rest ? ` · restaurant ${money(rest, P)}` : ''}</div>
          : <div className="text-[13px] text-mute mt-1">Nu există o categorie de alimente în Finance.</div>}
        <div className="text-[11.5px] text-mute mt-1">Prețurile din coș sunt estimări din produsele salvate; cheltuiala reală vine din bonuri, fără dublare.</div>
      </Card>
    </div>
  );
}

/* ---------- 136 · 137 · 138  Mișcare și pauze de la birou ---------- */
export function Movement() {
  const { s } = useStore(); const toast = useToast();
  const t = today(); const h30 = s.health.filter((h) => h.date > addDays(t, -30) && h.steps);
  const a30 = avg(h30.map((h) => h.steps!)); const best = h30.reduce((m, h) => Math.max(m, h.steps!), 0);
  const low = h30.filter((h) => h.steps! < (s.settings.healthGoals.steps || 8000) / 2).length;
  const todayS = s.health.find((h) => h.date === t)?.steps;
  const nowM = toMin(hm(nowTZ()));
  const evs = expandEvents(s.events, t, t).filter((e) => !e.allDay && e.start);
  const inMeeting = evs.some((e) => toMin(e.start) <= nowM && toMin(e.end || e.start) > nowM);
  const nextEv = evs.find((e) => toMin(e.start) > nowM);
  const free = nextEv ? toMin(nextEv.start) - nowM : 24 * 60 - nowM;
  const [every, setEvery] = useState<number>(s.settings.ext?.breakEvery || 50);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const iv = window.setInterval(() => {
      const nm = toMin(hm(nowTZ())); const busy = expandEvents(s.events, today(), today()).some((e) => !e.allDay && e.start && toMin(e.start) <= nm && toMin(e.end || e.start) > nm);
      if (!busy) { toast('Pauză: ridică-te, întinde-te, odihnește ochii 2 minute'); try { navigator.vibrate?.(200); } catch { /* */ } }
    }, every * 60000);
    return () => window.clearInterval(iv);
  }, [on, every]);
  return (
    <div className="space-y-3">
      <Card>
        <div className="text-[14px] font-semibold mb-1">Mersul pe jos</div>
        <div className="text-[13px]">Azi: <b>{todayS ? num(todayS) : 'lipsă'}</b> · media 30 zile: <b>{a30 ? num(Math.round(a30)) : '—'}</b> · record: <b>{best ? num(best) : '—'}</b> · zile cu activitate redusă: <b>{low}</b></div>
        {free >= 20 && !inMeeting && nowM > 7 * 60 && nowM < 21 * 60 && <div className="text-[13px] text-green mt-1">Ai {free >= 120 ? 'peste 2 ore' : `${free} minute`} libere în calendar — poate o plimbare? Verifică vremea în Meteo.</div>}
      </Card>
      <Card className="space-y-2">
        <div className="text-[14px] font-semibold">Pauze de la birou</div>
        <div className="text-[12.5px] text-mute">Temporizator manual (fără senzor de inactivitate). Mementourile sunt suspendate în timpul ședințelor din calendar și funcționează cât timp aplicația e deschisă.</div>
        <div className="flex items-center gap-2"><span className="text-[13px]">La fiecare</span><input className={cx(inputCls, 'h-9 w-20 num')} inputMode="numeric" value={every} onChange={(e) => setEvery(Math.max(5, N(e.target.value) || 50))} /><span className="text-[13px]">minute</span></div>
        <Btn variant={on ? 'danger' : 'primary'} icon={<Timer size={16} />} onClick={() => setOn(!on)}>{on ? 'Oprește mementourile' : 'Pornește'}</Btn>
        {inMeeting && <div className="text-[12.5px] text-orange">Acum ești într-o ședință — pauzele așteaptă.</div>}
      </Card>
      <Card>
        <div className="text-[14px] font-semibold mb-1">Planifică o activitate</div>
        <div className="flex flex-wrap gap-1.5">{['Plimbare cu Lucas', 'Bicicletă', 'Înot', 'Sală', 'Mobilitate', 'Activitate în curte', 'Traseu în aer liber'].map((a) => <Btn key={a} size="sm" onClick={() => go('calendar')}>{a}</Btn>)}</div>
        <div className="text-[12px] text-mute mt-1">Alegi intervalul în calendar; dacă vremea se strică, o reprogramezi de acolo.</div>
      </Card>
    </div>
  );
}

/* ---------- 139  Calitatea aerului ---------- */
export function Air() {
  const { s } = useStore();
  const locs = [s.settings.city, ...s.locations.filter((l) => /movili/i.test(l.name))].filter((l, i, a) => l && a.findIndex((x) => x.name === l.name) === i);
  return <div className="space-y-3">{locs.map((l) => <AirCard key={l.name} loc={l} />)}<div className="text-[12px] text-mute">Sursa: Open-Meteo Air Quality (CAMS Europa), modele de prognoză — nu observații de la stații. Scala: indicele european AQI.</div></div>;
}
function AirCard({ loc }: { loc: { name: string; lat: number; lon: number } }) {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState('');
  useEffect(() => {
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}&current=european_aqi,pm2_5,pm10,uv_index,ragweed_pollen,grass_pollen,birch_pollen&hourly=european_aqi&forecast_days=1&timezone=Europe%2FBucharest`)
      .then((r) => r.json()).then(setD).catch(() => setErr('Indisponibil acum (fără internet?)'));
  }, [loc.lat, loc.lon]);
  const c = d?.current; const aqi = c?.european_aqi;
  const lvl = aqi == null ? '' : aqi <= 20 ? 'bun' : aqi <= 40 ? 'acceptabil' : aqi <= 60 ? 'moderat' : aqi <= 80 ? 'slab' : 'foarte slab';
  const adv = aqi == null ? '' : aqi <= 40 ? 'Activitățile în aer liber nu sunt afectate.' : aqi <= 60 ? 'Persoanele sensibile pot reduce efortul intens afară.' : 'Se recomandă reducerea activităților intense în aer liber, mai ales pentru copii și persoanele sensibile.';
  return (
    <Card>
      <div className="flex justify-between items-center"><div className="text-[15px] font-semibold flex items-center gap-2"><Wind size={16} /> {loc.name}</div>{c && <Pill>{lvl}</Pill>}</div>
      {err ? <div className="text-[13px] text-mute">{err}</div> : !c ? <div className="text-[13px] text-mute">Se încarcă…</div> : <>
        <div className="text-[13px] mt-1">AQI european <b>{aqi}</b> · PM2,5 <b>{c.pm2_5} µg/m³</b> · PM10 <b>{c.pm10} µg/m³</b> · UV <b>{c.uv_index ?? '—'}</b></div>
        <div className="text-[13px]">Polen: ambrozie {c.ragweed_pollen ?? '—'} · graminee {c.grass_pollen ?? '—'} · mesteacăn {c.birch_pollen ?? '—'} <span className="text-mute">(granule/m³; sezonier)</span></div>
        <div className="text-[12.5px] text-mute mt-1">{adv} · actualizat {String(c.time || '').slice(11, 16)}</div>
      </>}
    </Card>
  );
}

/* ---------- 141  Pregătirea consultației ---------- */
export function Consult() {
  const { s } = useStore();
  const [from, setFrom] = useState(addDays(today(), -90)); const [to, setTo] = useState(today());
  const [secs, setSecs] = useState<Record<string, boolean>>({ symptoms: true, labs: true, bp: true, weight: true, meds: true, questions: true });
  const [q, setQ] = useState('');
  const inR = (d?: string) => !!d && d >= from && d <= to;
  const build = () => {
    const e = (t: any) => String(t ?? '').replace(/</g, '&lt;');
    const parts: string[] = [`<h1>Dosar pentru consultație</h1><p>Perioada ${fmtDate(from, { year: true })} – ${fmtDate(to, { year: true })}</p>`];
    if (secs.symptoms) parts.push('<h2>Simptome și episoade</h2>' + (col(s, 'symptoms').filter((r) => inR(r.date)).map((r) => `<p>${e(r.date)} ${e(r.time)} — <b>${e(r.title)}</b>${r.minutes ? `, ${e(r.minutes)} min` : ''}${r.intensity ? `, intensitate ${e(r.intensity)}/10` : ''}${r.activity ? `, ${e(r.activity)}` : ''}${r.meds ? `; medicamente: ${e(r.meds)}` : ''}</p>`).join('') || '<p>—</p>'));
    if (secs.labs) parts.push('<h2>Analize</h2><table border=1 cellpadding=4 style="border-collapse:collapse"><tr><th>Data</th><th>Analiza</th><th>Valoare</th><th>Interval</th></tr>' + col(s, 'labs').filter((r) => inR(r.date)).map((r) => `<tr><td>${e(r.date)}</td><td>${e(r.title)}</td><td>${e(r.value)} ${e(r.unit)}</td><td>${e(r.low)}–${e(r.high)}</td></tr>`).join('') + '</table>');
    if (secs.bp) { const b = col(s, 'bp').filter((r) => inR(r.date)); parts.push(`<h2>Tensiune arterială (${b.length} măsurători)</h2>` + b.map((r) => `<p>${e(r.date)} ${e(r.time)}: ${e(r.sys)}/${e(r.dia)} mmHg${r.pulse ? `, puls ${e(r.pulse)}` : ''}</p>`).join('')); }
    if (secs.weight) parts.push('<h2>Greutate</h2>' + col(s, 'weight').filter((r) => inR(r.date) && r.weight).map((r) => `<span>${e(r.date)}: ${e(r.weight)} kg; </span>`).join(''));
    if (secs.meds) parts.push('<h2>Medicamente declarate</h2>' + col(s, 'meds').filter((r) => !r.until || r.until >= from).map((r) => `<p>${e(r.title)} — ${e(r.dose)} ${e(r.times)}</p>`).join(''));
    if (secs.questions && q.trim()) parts.push('<h2>Întrebări pentru medic</h2>' + q.split('\n').filter(Boolean).map((x) => `<p>• ${e(x)}</p>`).join(''));
    return parts.join('');
  };
  const html = build();
  return (
    <div className="space-y-3">
      <Card className="space-y-2">
        <div className="grid grid-cols-2 gap-2"><Field label="De la"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="Până la"><input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} /></Field></div>
        <div className="flex flex-wrap gap-3 text-[13.5px]">{Object.entries({ symptoms: 'Simptome', labs: 'Analize', bp: 'Tensiune', weight: 'Greutate', meds: 'Medicamente', questions: 'Întrebări' }).map(([k, l]) => <label key={k} className="flex items-center gap-1.5"><input type="checkbox" className="size-4 accent-[var(--accent)]" checked={!!secs[k]} onChange={(e) => setSecs({ ...secs, [k]: e.target.checked })} />{l}</label>)}</div>
        <Field label="Întrebări pentru medic (una pe rând)"><textarea className={cx(inputCls, 'h-20 py-2')} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
      </Card>
      <Card><div className="text-[13px] font-semibold mb-1">Previzualizare</div><div className="text-[12.5px] max-h-80 overflow-auto prose-invert" dangerouslySetInnerHTML={{ __html: html }} /></Card>
      <Btn variant="primary" icon={<Printer size={16} />} onClick={() => { const w = window.open('', '_blank'); if (!w) return; w.document.write(`<!doctype html><meta charset="utf-8"><title>Dosar consultație</title><style>body{font-family:system-ui;max-width:720px;margin:24px auto;font-size:13px}</style>${html}<script>setTimeout(()=>print(),300)</script>`); w.document.close(); }}>Exportă PDF</Btn>
      <div className="text-[12px] text-mute">Exportul doar creează PDF-ul; trimiterea lui rămâne alegerea ta.</div>
    </div>
  );
}

/* ---------- 108 · 109 · 120 · 125–127 · 148 · 149 · 150  Asistent & Health Intelligence ---------- */
export function HealthAsk() {
  const { s, update } = useStore();
  const [q, setQ] = useState(''); const [a, setA] = useState('');
  const t = today(); const P = s.settings.privacy;
  const week = (o: number) => ({ from: addDays(t, -6 - o), to: addDays(t, -o) });
  const wk = (o: number) => {
    const { from, to } = week(o); const inR = (d: string) => d >= from && d <= to;
    const w = col(s, 'weight').filter((r) => inR(r.date) && N(r.weight) && (r.person || 'Paul') === 'Paul').map((r) => N(r.weight));
    const steps = s.health.filter((h) => inR(h.date) && h.steps).map((h) => h.steps!);
    const sl = metricAvg(s, 'sleep', from, to);
    const water = s.health.filter((h) => inR(h.date) && h.water).map((h) => h.water!);
    const act = s.health.filter((h) => inR(h.date) && h.activity).reduce((x, h) => x + h.activity!, 0);
    const meals = col(s, 'food').filter((r) => inR(r.date) && (r.person || 'Paul') === 'Paul' && ['mic dejun', 'prânz', 'cină'].includes(r.meal));
    return { w: avg(w), steps: avg(steps), sleep: sl.v, water: avg(water), act, meals: new Set(meals.map((r) => r.date + r.meal)).size };
  };
  const cur = wk(0), prev = wk(7);
  const f = (v: number | null, d = 0, u = '') => (v == null ? 'lipsă' : `${v.toFixed(d)}${u}`);
  // calitatea datelor (148)
  const days7 = Array.from({ length: 7 }, (_, i) => addDays(t, -i));
  const dq = days7.map((d) => ({ d, n: dayNutrition(s, d) })).filter((x) => x.n.rows.length);
  const incomplete = dq.filter((x) => !['mic dejun', 'prânz', 'cină'].every((m) => x.n.meals.has(m))).length;
  const odd = col(s, 'weight').filter((r, i, arr) => { const p = arr[i - 1]; return p && Math.abs(N(r.weight) - N(p.weight)) > 3; }).length;
  // alimentație (109, 126, 127)
  const sums = (k: string) => { const v = dq.filter((x) => x.n.known[k]).map((x) => x.n.t[k]); return { v: avg(v), n: v.length }; };
  const veg = col(s, 'food').filter((r) => r.date > addDays(t, -7) && ['legume', 'fructe'].includes(r.cat)).length;
  const sweet = col(s, 'food').filter((r) => r.date > addDays(t, -7) && r.cat === 'băutură îndulcită').length;
  const hidden: string[] = s.settings.ext?.hiddenHealth || [];
  const ind = [
    ['protein', 'Proteine', sums('protein')], ['fiber', 'Fibre', sums('fiber')], ['sugar', 'Zaharuri', sums('sugar')], ['salt', 'Sare', sums('salt')], ['satFat', 'Grăsimi saturate', sums('satFat')],
  ] as const;
  const tips: string[] = [];
  const todayN = dayNutrition(s, t);
  if (todayN.rows.length && !todayN.meals.has('prânz') && toMin(hm(nowTZ())) > 15 * 60) tips.push('Nu ai notat prânzul de azi. Vrei să-l adaugi?');
  if (dq.length >= 3 && veg < 3) tips.push('În mesele notate săptămâna aceasta apar puține legume sau fructe. Vrei să vezi ce ai în cămară pentru o salată?');
  if (sweet >= 4) tips.push(`Ai notat ${sweet} băuturi îndulcite în ultimele 7 zile.`);
  const ask = () => {
    const x = q.toLowerCase(); let r = '';
    if (/greutat/.test(x)) { const w = col(s, 'weight').filter((r) => N(r.weight) && (r.person || 'Paul') === 'Paul').sort((a, b) => String(a.date).localeCompare(String(b.date))); const old = w.find((r) => r.date >= addDays(t, -92)); const last = w[w.length - 1]; r = old && last && old !== last ? `De pe ${fmtDate(old.date, { year: true })} (${old.weight} kg) până pe ${fmtDate(last.date, { year: true })} (${last.weight} kg): ${(N(last.weight) - N(old.weight)).toFixed(1)} kg. Sursa: jurnalul Greutate, ${w.length} măsurători.` : 'Nu există suficiente măsurători de greutate în ultimele 3 luni.'; }
    else if (/zah[aă]r/.test(x)) { const v = sums('sugar'); r = v.n ? `Media zaharurilor înregistrate: ${v.v!.toFixed(0)} g/zi, din ${v.n} zile cu date (ultimele 7). Valorile lipsă nu sunt incluse.` : 'Nu există zaharuri înregistrate în ultimele 7 zile.'; }
    else if (/vertij|ame[tț]e|durer|simptom|episod/.test(x)) { const k = x.match(/vertij|ame[tț]\w*|durere de cap|durer\w*/)?.[0] || ''; const ep = col(s, 'symptoms').filter((r) => !k || String(r.title).toLowerCase().includes(k.slice(0, 5))).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; r = ep ? `Ultimul episod notat: ${ep.title}, ${fmtDate(ep.date, { year: true })}${ep.time ? ` la ${ep.time}` : ''}${ep.minutes ? `, ${ep.minutes} min` : ''}. Sursa: Jurnal de simptome.` : 'Nu am găsit episoade notate.'; }
    else if (/analiz/.test(x)) { const y = String(Number(t.slice(0, 4)) - (/anul trecut/.test(x) ? 1 : 0)); const l = col(s, 'labs').filter((r) => String(r.date).startsWith(y)); r = l.length ? `În ${y}: ${[...new Set(l.map((r) => `${r.title} (${fmtDate(r.date)})`))].join(', ')}.` : `Nu există analize notate în ${y}.`; }
    else if (/somn|dorm/.test(x)) r = `Somn mediu săptămâna aceasta: ${f(cur.sleep, 1, ' h')}, precedenta: ${f(prev.sleep, 1, ' h')}.`;
    else if (/pa[sș]i/.test(x)) r = `Pași în medie săptămâna aceasta: ${f(cur.steps, 0)}, precedenta: ${f(prev.steps, 0)}.`;
    else if (/cost|cheltui|bani/.test(x)) { const c = metricAvg(s, 'food', addDays(t, -30), t); r = c.v ? `Costul mediu al meselor notate: ${money(c.v, P)}/zi, din ${c.n} zile cu cost.` : 'Nu există costuri în jurnalul alimentar.'; }
    else r = 'Pot răspunde local despre greutate, zahăr, somn, pași, simptome, analize și costuri. Pentru alte întrebări, Asistentul P•AI poate folosi un serviciu extern doar cu acordul tău. Nu ofer diagnostice și nu modific tratamente.';
    setA(r);
  };
  const morning = [
    cur.sleep != null && `Ai dormit în medie ${cur.sleep.toFixed(1)} ore săptămâna aceasta`,
    (() => { const y = s.health.find((h) => h.date === addDays(t, -1))?.steps; return y ? `ieri ai făcut ${num(y)} pași` : ''; })(),
    (() => { const r = col(s, 'recipes').find((x) => cookable(s, x).ings.length && !cookable(s, x).missing.length); return r ? `ai ingrediente pentru ${r.title}` : ''; })(),
    (() => { const m = col(s, 'medical').filter((r) => r.date === addDays(t, 1) && r.kind !== 'alergie')[0]; return m ? `mâine ai ${m.kind}: ${m.title}` : ''; })(),
  ].filter(Boolean);
  return (
    <div className="space-y-3">
      <Card>
        <div className="text-[14px] font-semibold">P•OS Health Intelligence</div>
        <div className="text-[13.5px] mt-1">{morning.length ? `Bună, ${s.settings.userName || 'Paul'}! ${morning.join('. ')}.` : 'Nu există încă suficiente date pentru un rezumat.'}</div>
      </Card>
      <Card className="space-y-2">
        <div className="flex gap-2"><input className={inputCls} placeholder="ex. Cum a evoluat greutatea în trei luni?" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ask()} /><Btn variant="primary" icon={<Send size={16} />} onClick={ask}><span className="sr-only">Întreabă</span></Btn></div>
        <div className="flex flex-wrap gap-1.5">{['Cum a evoluat greutatea în trei luni?', 'Cât zahăr am înregistrat?', 'Când am notat ultimul episod de vertij?', 'Ce analize am făcut anul trecut?'].map((x) => <button key={x} className="text-[12px] px-2.5 h-7 rounded-full bg-card2 border border-line" onClick={() => setQ(x)}>{x}</button>)}</div>
        {a && <div className="text-[13.5px] rounded-xl bg-card2 p-2.5">{a}</div>}
      </Card>
      <Card>
        <div className="text-[14px] font-semibold mb-1">Raport săptămânal de sănătate</div>
        {[['Greutate medie', f(cur.w, 1, ' kg'), f(prev.w, 1, ' kg')], ['Pași/zi', f(cur.steps, 0), f(prev.steps, 0)], ['Somn', f(cur.sleep, 1, ' h'), f(prev.sleep, 1, ' h')], ['Apă/zi', cur.water ? `${(cur.water / 1000).toFixed(1)} l` : 'lipsă', prev.water ? `${(prev.water / 1000).toFixed(1)} l` : 'lipsă'], ['Activitate', `${cur.act} min`, `${prev.act} min`], ['Mese documentate', String(cur.meals), String(prev.meals)]].map(([l, c, p]) => (
          <div key={l} className="flex justify-between text-[13.5px] py-0.5"><span>{l}</span><span className="num">{c} <span className="text-mute">(precedenta {p})</span></span></div>
        ))}
      </Card>
      <Card>
        <div className="text-[14px] font-semibold mb-1">Calitatea alimentației · 7 zile</div>
        <div className="text-[12px] text-mute mb-1">{dq.length} zile cu informații suficiente</div>
        {ind.filter(([k]) => !hidden.includes(k)).map(([k, l, v]) => <div key={k} className="flex justify-between text-[13.5px] py-0.5"><span>{l}</span><span className="num">{v.n ? `${v.v!.toFixed(1)} g/zi (${v.n} zile)` : 'fără date'} <button className="text-mute text-[11px] ml-1" onClick={() => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), hiddenHealth: [...hidden, k] }; })}>ascunde</button></span></div>)}
        <div className="text-[13px] py-0.5">Legume și fructe notate: {veg} · băuturi îndulcite: {sweet}</div>
        <div className="text-[12px] text-mute">Vitamine și minerale: necunoscute — nu există valori în baza de date pentru alimentele notate. Valorile lipsă nu înseamnă deficit.</div>
        {hidden.length > 0 && <button className="text-[12px] text-[var(--accent)]" onClick={() => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), hiddenHealth: [] }; })}>Arată indicatorii ascunși</button>}
      </Card>
      {tips.length > 0 && <Card><div className="text-[14px] font-semibold mb-1">Consilier alimentar</div>{tips.map((x, i) => <div key={i} className="text-[13.5px] py-0.5">{x}</div>)}</Card>}
      <Card>
        <div className="text-[14px] font-semibold mb-1">Calitatea datelor</div>
        <div className="text-[13px]">Zile cu mese incomplete: {incomplete} · porții estimate: {col(s, 'food').filter((r) => r.date > addDays(t, -7) && r.source === 'estimat').length} · produse fără valori: {col(s, 'products').filter((p) => !has(p.kcal)).length} · salturi neobișnuite de greutate (&gt;3 kg): {odd}</div>
        <div className="text-[12px] text-mute">Zilele incomplete nu sunt folosite pentru concluzii despre aportul zilnic.</div>
      </Card>
    </div>
  );
}
