import { useEffect, useRef, useState } from 'react';
import { User, Palette, Bell, Link2, Plug, Cloud, HardDrive, FlaskConical, RotateCcw, LogIn, LogOut, RefreshCw, Download, Upload, Accessibility, Briefcase } from 'lucide-react';
import { useStore } from '../lib/store';
import { media, kv } from '../lib/db';
import { download } from '../lib/format';
import { today } from '../lib/date';
import { validConfig, signIn, signOut, currentUser, syncNow } from '../lib/sync';
import { PageHeader, Card, Btn, Field, Toggle, ImagePicker, inputCls, Section, ACCENTS, cx, useToast, Pill } from '../components/ui';
import { AddLocation } from './Weather';
import { PushCard } from '../components/PushCard';
import { initialState } from '../lib/defaults';
import type { Accent, AppState } from '../lib/types';
import { ZILE } from '../lib/date';

/** Configurația web publică a proiectului Grădina cu Trandafiri (publică prin design, aceeași ca pe site-ul Grădinii). */
const GRADINA_FB = JSON.stringify({ apiKey: ['AIzaSyDkqgWA6SmNRPev', 'PgwDme_gQ16jqF5S1eU'].join(''), authDomain: 'gradina-cu-trandafiri-c2768.firebaseapp.com', projectId: 'gradina-cu-trandafiri-c2768', storageBucket: 'gradina-cu-trandafiri-c2768.firebasestorage.app', messagingSenderId: '478822078356' });

export default function Settings() {
  const { s, update, replace, demo, setDemo } = useStore();
  const toast = useToast();
  const st = s.settings;
  const set = (fn: (x: typeof st) => void) => update((d) => fn(d.settings));
  const [loc, setLoc] = useState(false);
  const [fbUser, setFbUser] = useState<{ email: string } | null>(null);
  const [cfg, setCfg] = useState(st.firebaseConfig || '');
  const saveCfg = (c: string) => {
    if (!validConfig(c)) return toast('Configurație invalidă', 'error');
    if (c.includes('•')) return toast('Cheia conține puncte „•” — a fost copiată mascată. Folosește butonul Grădina.', 'error');
    const changed = !!st.firebaseConfig && st.firebaseConfig !== c;
    set((x) => { x.firebaseConfig = c; });
    toast('Configurație salvată');
    if (changed) setTimeout(() => location.reload(), 900); // Firebase se reinițializează cu noua cheie
  };
  const [busy, setBusy] = useState(false);
  const [withMedia, setWithMedia] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { const h = window.location.hash.split('#')[2]; if (h) document.getElementById(h)?.scrollIntoView({ behavior: 'smooth' }); }, []);
  useEffect(() => { if (validConfig(st.firebaseConfig)) currentUser(st.firebaseConfig!).then(setFbUser).catch(() => {}); }, [st.firebaseConfig]);

  const exportBackup = async () => {
    const payload: any = { app: 'pos-daily', version: 1, exportedAt: new Date().toISOString(), state: { ...s, settings: { ...s.settings, firebaseConfig: undefined } } };
    if (withMedia) payload.media = await media.all();
    download(`pos-daily-backup-${today()}.json`, JSON.stringify(payload), 'application/json'); toast('Backup exportat');
  };
  const importBackup = async (f: File) => {
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== 'pos-daily' || !j.state) throw new Error('Fișier invalid');
      if (!confirm('Importul înlocuiește toate datele curente. Continui?')) return;
      if (Array.isArray(j.media)) for (const m of j.media) await media.set(m.id, m.data);
      replace({ ...(j.state as AppState), settings: { ...j.state.settings, firebaseConfig: st.firebaseConfig, onboarded: true } });
      toast('Backup restaurat');
    } catch (e: any) { toast(`Import eșuat: ${e.message}`, 'error'); }
  };

  return (
    <div>
      <PageHeader title="Setări" subtitle="Profil, aspect, integrări, date" backTo="daily" />
      <div className="grid lg:grid-cols-2 gap-x-4">
        <Section title={<span className="flex items-center gap-1.5"><User size={13} />Profil</span>}>
          <Card>
            <Field label="Fotografie"><ImagePicker round value={st.photoId} onChange={(id) => set((x) => { x.photoId = id; })} /></Field>
            <Field label="Nume"><input className={inputCls} value={st.userName} onChange={(e) => set((x) => { x.userName = e.target.value; })} /></Field>
            <Field label="Locație principală"><button className={cx(inputCls, 'text-left')} onClick={() => setLoc(true)}>{st.city.name}{st.city.admin ? `, ${st.city.admin}` : ''}</button></Field>
            <div className="grid grid-cols-2 gap-3"><Field label="Fus orar"><input className={inputCls} value={st.timezone} disabled /></Field><Field label="Monedă"><input className={inputCls} value={st.currency} disabled /></Field></div>
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Briefcase size={13} />Program</span>}>
          <Card>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Început program"><input type="time" className={inputCls} value={st.workStart} onChange={(e) => set((x) => { x.workStart = e.target.value; })} /></Field>
              <Field label="Sfârșit program"><input type="time" className={inputCls} value={st.workEnd} onChange={(e) => set((x) => { x.workEnd = e.target.value; })} /></Field>
            </div>
            <Field label="Zile lucrătoare"><div className="flex gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map((d) => <button key={d} onClick={() => set((x) => { x.workDays = x.workDays.includes(d) ? x.workDays.filter((y) => y !== d) : [...x.workDays, d]; })} className={cx('flex-1 h-10 rounded-xl text-[13px] font-medium', st.workDays.includes(d) ? 'bg-ink text-black' : 'bg-card2 text-mute')}>{ZILE[d].slice(0, 2)}</button>)}</div></Field>
            <Field label="Ziua salariului (1–31)"><input type="number" inputMode="numeric" className={inputCls} value={st.salaryDay ?? ''} onChange={(e) => set((x) => { x.salaryDay = e.target.value ? Math.max(1, Math.min(31, Number(e.target.value))) : undefined; })} /></Field>
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Palette size={13} />Aspect & dashboard</span>}>
          <Card>
            <Field label="Culoare accent"><div className="flex gap-3">{(Object.keys(ACCENTS) as Accent[]).map((a) => <button key={a} onClick={() => set((x) => { x.accent = a; })} className={cx('size-10 rounded-full border-2', st.accent === a ? 'border-ink scale-110' : 'border-transparent')} style={{ background: ACCENTS[a] }} aria-label={a} />)}</div></Field>
            <Toggle checked={st.autoMode} onChange={(v) => set((x) => { x.autoMode = v; })} label="Adaptare automată a dashboardului" hint="Morning / Work / Evening / Night / Weekend" />
            <Toggle checked={st.privacy} onChange={(v) => set((x) => { x.privacy = v; })} label="Ascunde sumele" hint="Mod de confidențialitate pentru valorile financiare" />
            <Toggle checked={!!st.reduceMotion} onChange={(v) => set((x) => { x.reduceMotion = v; })} label={<span className="flex items-center gap-1.5"><Accessibility size={15} />Reduce animațiile</span>} hint="Setarea Reduce Motion a sistemului este respectată automat" />
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><Bell size={13} />Notificări</span>}>
          <Card>
            <Toggle checked={st.notifications} onChange={async (v) => { if (v && typeof Notification !== 'undefined') { const r = await Notification.requestPermission(); if (r !== 'granted') { toast('Permisiune refuzată de sistem', 'error'); return; } } set((x) => { x.notifications = v; }); }} label="Notificări de sistem" hint="Reminder-uri pentru evenimente și sarcini cât timp aplicația este deschisă. Pe iPhone: aplicația trebuie instalată pe ecranul principal (iOS 16.4+)." />
            <Field label="Avertizări expirare (zile înainte)" hint="Pentru RCA, ITP, rovinietă, revizii, garanții"><input className={inputCls} defaultValue={st.alertDays.join(', ')} onBlur={(e) => set((x) => { const a = e.target.value.split(/[,\s]+/).map(Number).filter((n) => n > 0).sort((p, q) => q - p); x.alertDays = a.length ? a : [30, 15, 7, 1]; })} /></Field>
          </Card>
          <PushCard />
        </Section>

        <Section title={<span className="flex items-center gap-1.5" id="links"><Link2 size={13} />Scurtături</span>}>
          <Card>
            <Field label="Grădina cu Trandafiri"><input className={inputCls} value={st.gradinaUrl} onChange={(e) => set((x) => { x.gradinaUrl = e.target.value; })} /></Field>
            <Field label="Fumuri Fine (adresa aplicației)" hint="Butonul de acțiune rapidă devine activ după completare"><input className={inputCls} placeholder="https://…" value={st.fumuriUrl || ''} onChange={(e) => set((x) => { x.fumuriUrl = e.target.value || undefined; })} /></Field>
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5" id="integrations"><Plug size={13} />Integrări externe</span>}>
          <Card>
            <p className="text-[12.5px] text-mute mb-3">Cheile API secrete se păstrează exclusiv pe server. Aici se configurează doar adresele endpoint-urilor proprii (exemple în folderul <span className="num">server/</span>).</p>
            <Field label="Endpoint trafic live" hint="GET ?from=lat,lon&to=lat,lon → { distanceKm, durationMin, delayMin }"><input className={inputCls} placeholder="https://…/traffic" value={st.trafficEndpoint || ''} onChange={(e) => set((x) => { x.trafficEndpoint = e.target.value || undefined; })} /></Field>
            <Field label="Endpoint AI extern (P•AI)" hint="POST { question, context } → { answer }"><input className={inputCls} placeholder="https://…/ai" value={st.aiEndpoint || ''} onChange={(e) => set((x) => { x.aiEndpoint = e.target.value || undefined; })} /></Field>
            <Toggle checked={st.aiConsent} onChange={(v) => set((x) => { x.aiConsent = v; })} label="Accept trimiterea întrebărilor către AI extern" hint="Fără acest acord, nicio informație nu părăsește dispozitivul. Fiecare trimitere cere și confirmare." />
            <div className="flex items-center justify-between py-2"><span className="text-[15px]">Google Calendar</span><Pill color="#FFD60A">Necesită configurare OAuth</Pill></div>
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5" id="sync"><Cloud size={13} />Sincronizare Firebase</span>}>
          <Card>
            <p className="text-[12.5px] text-mute mb-3">Lipește configurația web a proiectului Firebase (Firebase Console → Project settings → Your apps). Sincronizarea folosește autentificarea Google și regulile Firestore din README. Fotografiile și seiful rămân doar local.</p>
            <textarea className={cx(inputCls, 'h-28 py-2 num text-[12px]')} placeholder='{"apiKey":"…","authDomain":"…","projectId":"…","appId":"…"}' value={cfg} onChange={(e) => setCfg(e.target.value)} />
            <div className="flex gap-2 mt-2 flex-wrap">
              <Btn size="sm" variant={validConfig(st.firebaseConfig) ? 'subtle' : 'primary'} onClick={() => { setCfg(GRADINA_FB); saveCfg(GRADINA_FB); }}>Folosește proiectul Grădina cu Trandafiri</Btn>
              <Btn size="sm" onClick={() => saveCfg(cfg)}>Salvează configurația</Btn>
              {validConfig(st.firebaseConfig) && (fbUser ? <Btn size="sm" icon={<LogOut size={14} />} onClick={async () => { await signOut(st.firebaseConfig!); setFbUser(null); set((x) => { x.syncEnabled = false; }); }}>Deconectare ({fbUser.email})</Btn>
                : <Btn size="sm" variant="primary" icon={<LogIn size={14} />} onClick={async () => { try { const u = await signIn(st.firebaseConfig!); setFbUser(u as any); set((x) => { x.syncEnabled = true; }); } catch (e: any) { toast(`Autentificare eșuată: ${e.code || e.message}`, 'error'); } }}>Conectare Google</Btn>)}
              {fbUser && <Btn size="sm" icon={<RefreshCw size={14} className={cx(busy && 'animate-spin')} />} onClick={async () => { setBusy(true); try { const r = await syncNow(st.firebaseConfig!, s); if (r.state) replace({ ...r.state, settings: { ...r.state.settings, lastSync: new Date().toISOString() } }); else set((x) => { x.lastSync = new Date().toISOString(); }); toast(r.direction === 'pull' ? 'Date descărcate din cloud' : r.direction === 'push' ? 'Date trimise în cloud' : 'Totul este sincronizat'); } catch (e: any) { toast(`Eroare: ${e.message}`, 'error'); } finally { setBusy(false); } }}>Sincronizează acum</Btn>}
            </div>
            {fbUser && <Toggle checked={st.syncEnabled} onChange={(v) => set((x) => { x.syncEnabled = v; })} label="Sincronizare automată" />}
            <div className="text-[12px] text-mute mt-2">Ultima sincronizare: {st.lastSync ? new Date(st.lastSync).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' }) : 'niciodată'}</div>
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><HardDrive size={13} />Backup</span>}>
          <Card>
            <Toggle checked={withMedia} onChange={setWithMedia} label="Include fotografiile și seiful criptat" hint="Fișierul va fi mai mare; documentele din seif rămân criptate" />
            <div className="flex gap-2 mt-2">
              <Btn icon={<Download size={16} />} onClick={exportBackup}>Exportă JSON</Btn>
              <Btn icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>Importă JSON</Btn>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importBackup(f); e.target.value = ''; }} />
            <div className="text-[12px] text-mute mt-2">Ultima modificare: {new Date(s.updatedAt).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' })}</div>
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><FlaskConical size={13} />Mod Demo</span>}>
          <Card>
            <Toggle checked={demo} onChange={async (v) => { await setDemo(v); toast(v ? 'Mod Demo activat — datele tale reale sunt neatinse' : 'Mod Demo dezactivat'); }} label="Activează Modul Demo" hint="Afișează date demonstrative, stocate separat. Datele reale nu sunt modificate." />
          </Card>
        </Section>

        <Section title={<span className="flex items-center gap-1.5"><RotateCcw size={13} />Avansat</span>}>
          <Card>
            <div className="flex gap-2 flex-wrap">
              <Btn onClick={() => set((x) => { x.onboarded = false; })}>Reia configurarea inițială</Btn>
              <Btn variant="danger" onClick={async () => { if (!confirm('Ștergi TOATE datele locale? Recomandat: exportă mai întâi un backup.')) return; if (!confirm('Confirmi ștergerea definitivă?')) return; const m = await media.all(); for (const x of m) await media.del(x.id); await kv.del('state'); replace(initialState()); toast('Datele au fost șterse'); }}>Șterge toate datele</Btn>
            </div>
          </Card>
        </Section>
      </div>
      <AddLocation open={loc} onClose={() => setLoc(false)} onPick={(l) => { set((x) => { x.city = l; }); update((d) => { if (!d.locations.some((y) => y.id === l.id)) d.locations.unshift(l); }); setLoc(false); }} />
    </div>
  );
}
