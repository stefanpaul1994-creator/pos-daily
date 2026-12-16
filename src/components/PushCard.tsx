import { useState } from 'react';
import { BellRing, Send } from 'lucide-react';
import { useStore } from '../lib/store';
import { validConfig } from '../lib/sync';
import { go } from '../lib/router';
import { Btn, Card, NeedsConfig, Pill, Toggle, useToast } from './ui';

/** Setări → Notificări cu aplicația închisă (Web Push prin funcțiile Firebase din server/functions). */
export function PushCard() {
  const { s, update } = useStore(); const toast = useToast();
  const st = s.settings; const ext = st.ext || {};
  const [busy, setBusy] = useState(false);
  const [noServer, setNoServer] = useState(false);
  const setExt = (p: Record<string, any>) => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), ...p }; });
  const ready = validConfig(st.firebaseConfig) && st.syncEnabled;
  const on = !!ext.pushOn;

  const enable = async () => {
    setBusy(true);
    try {
      const { enablePush, upcomingReminders } = await import('../lib/push');
      await enablePush(st.firebaseConfig!, s);
      setExt({ pushOn: true, pushSince: new Date().toISOString() });
      toast(`Activat · ${upcomingReminders(s).length} mementouri programate`);
    } catch (e: any) {
      if (e.message === 'NOSERVER') setNoServer(true); else toast(e.message || 'Activarea nu a reușit', 'error');
    } finally { setBusy(false); }
  };
  const disable = async () => {
    setBusy(true);
    try { const { disablePush } = await import('../lib/push'); await disablePush(st.firebaseConfig!); } catch { /* dispozitiv deja dezabonat */ }
    setExt({ pushOn: false }); setBusy(false); toast('Dezactivat pe acest dispozitiv');
  };
  const test = async () => {
    setBusy(true);
    try { const { sendTest } = await import('../lib/push'); const n = await sendTest(st.firebaseConfig!); toast(n ? 'Notificare de test trimisă — închide aplicația ca s-o vezi' : 'Niciun dispozitiv nu a primit-o', n ? 'ok' : 'error'); }
    catch (e: any) { toast(e.message || 'Testul nu a reușit', 'error'); } finally { setBusy(false); }
  };

  return (
    <Card className="mt-2">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[15px] font-semibold flex items-center gap-2"><BellRing size={16} />Cu aplicația închisă</div>
        {on ? <Pill color="#30D158">activ</Pill> : !ready || noServer ? <NeedsConfig onClick={() => go('settings')} /> : null}
      </div>
      <div className="text-[12.5px] text-mute mt-1">Evenimente, sarcini cu oră, medicamente și expirări (la pragurile de mai sus, ora 9:00) — chiar dacă P•OS e închis. Mementourile pentru următoarele 14 zile se salvează în proiectul tău Firebase, de unde serverul le trimite la oră.</div>
      {!ready && <div className="text-[13px] mt-2">Pas 1: activează <b>Sincronizarea Firebase</b> și autentifică-te cu Google (mai jos).</div>}
      {noServer && <div className="text-[13px] mt-2 text-yellow">Serverul de notificări nu e instalat încă în proiectul Firebase. Se instalează o singură dată, de pe PC (pașii sunt în README → „Notificări push”).</div>}
      {ready && (on ? (
        <div className="space-y-1 mt-2">
          <Toggle label="Ascunde detaliile" hint="Pe ecranul blocat apare doar „Ai un memento”, fără titluri sau sume" checked={!!ext.pushPrivate} onChange={(v) => setExt({ pushPrivate: v })} />
          <div className="flex gap-2"><Btn size="sm" icon={<Send size={14} />} disabled={busy} onClick={test}>Trimite un test</Btn><Btn size="sm" disabled={busy} onClick={disable}>Dezactivează</Btn></div>
          {localStorage.getItem('pos-push-sync') && <div className="text-[11.5px] text-mute">Lista de mementouri actualizată: {new Date(localStorage.getItem('pos-push-sync')!).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' })}</div>}
        </div>
      ) : <Btn variant="primary" className="mt-2" disabled={busy} onClick={enable}>{busy ? 'Se activează…' : 'Activează pe acest dispozitiv'}</Btn>)}
    </Card>
  );
}
