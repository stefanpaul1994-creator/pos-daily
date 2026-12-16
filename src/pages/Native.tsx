import { Watch, Smartphone, Download, CheckCircle2, Circle } from 'lucide-react';
import { useStore } from '../lib/store';
import { nativeSnapshot } from '../lib/native';
import { download } from '../lib/format';
import { today } from '../lib/date';
import { PageHeader, Card, Btn, NeedsConfig, Section, Pill } from '../components/ui';

const INFO = {
  watch: {
    title: 'P•OS Watch', icon: Watch,
    intro: 'Versiune dedicată Apple Watch: complicații pe cadran (următoarea activitate, inele de sănătate, countdown), glanțe rapide și notificări cu acțiuni.',
    why: 'Apple Watch nu rulează aplicații web. Este necesară o aplicație nativă watchOS (SwiftUI + WidgetKit), distribuită împreună cu o aplicație iOS companion prin App Store / TestFlight.',
    ready: ['Model de date unificat și export de „snapshot” (JSON) pentru aplicația nativă', 'Calcul local al rezumatului, inelelor de sănătate și countdown-urilor', 'Specificația integrării în docs/NATIVE.md'],
    todo: ['Aplicație iOS companion (Swift) care importă snapshot-ul / se sincronizează prin Firebase', 'Țintă watchOS cu complicații WidgetKit', 'HealthKit: pași, somn, activitate (înlocuiește introducerea manuală)', 'Cont Apple Developer (99 USD/an)'],
  },
  island: {
    title: 'P•OS Island', icon: Smartphone,
    intro: 'Activități live în Dynamic Island și pe ecranul blocat: numărătoare până la următoarea activitate, durata drumului spre casă, evenimentul de la Grădină în desfășurare.',
    why: 'Live Activities (ActivityKit) și Dynamic Island sunt disponibile doar aplicațiilor iOS native. Safari / PWA nu au acces la ele.',
    ready: ['Calculul activității curente (următorul eveniment, timp rămas) în snapshot', 'Structura datelor pentru ActivityAttributes descrisă în docs/NATIVE.md'],
    todo: ['Aplicație iOS cu extensie Widget + ActivityKit', 'Push notifications APNs pentru actualizarea activității live (server)', 'Cont Apple Developer'],
  },
};

export default function Native({ sub }: { sub: string[] }) {
  const { s } = useStore();
  const k = sub[0] === 'island' ? 'island' : 'watch';
  const i = INFO[k];
  const snap = nativeSnapshot(s);
  return (
    <div>
      <PageHeader title={i.title} subtitle="Integrare nativă" backTo="more" />
      <Card className="mb-4">
        <div className="flex items-start gap-4">
          <div className="size-14 rounded-[18px] bg-card2 grid place-items-center"><i.icon size={26} /></div>
          <div className="flex-1"><p className="text-[15px]">{i.intro}</p><div className="mt-3"><NeedsConfig text="Necesită aplicație nativă iOS" onClick={() => {}} /></div></div>
        </div>
        <p className="text-[13px] text-mute mt-4">{i.why}</p>
      </Card>
      <div className="grid md:grid-cols-2 gap-x-4">
        <Section title="Pregătit în P•OS Daily"><Card>{i.ready.map((r) => <div key={r} className="flex gap-2 py-1.5 text-[14px]"><CheckCircle2 size={16} className="text-green shrink-0 mt-0.5" />{r}</div>)}</Card></Section>
        <Section title="Necesar pentru lansare"><Card>{i.todo.map((r) => <div key={r} className="flex gap-2 py-1.5 text-[14px]"><Circle size={16} className="text-mute shrink-0 mt-0.5" />{r}</div>)}</Card></Section>
      </div>
      <Section title="Previzualizare date pentru aplicația nativă">
        <Card>
          {k === 'island' ? (
            <div className="mx-auto w-[320px] h-[52px] rounded-full bg-black border border-white/10 flex items-center px-4 gap-3 mb-4">
              <span className="size-2.5 rounded-full bg-[var(--accent)]" />
              <span className="flex-1 text-[13px] truncate">{snap.next ? snap.next.title : 'Nicio activitate'}</span>
              <span className="num text-[13px] text-[var(--accent)]">{snap.next?.inMinutes != null ? `${snap.next.inMinutes}m` : ''}</span>
            </div>
          ) : (
            <div className="mx-auto w-[184px] h-[224px] rounded-[44px] bg-black border-4 border-[#2a2a2e] p-4 flex flex-col mb-4">
              <div className="num text-[11px] text-mute text-right">{new Date().toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' })}</div>
              <div className="text-[11px] text-[var(--accent)] mt-1">P•OS</div>
              <div className="text-[14px] font-semibold leading-tight mt-1 line-clamp-2">{snap.next?.title || 'Zi liberă'}</div>
              <div className="text-[11px] text-mute num">{snap.next?.time || ''}</div>
              <div className="mt-auto flex gap-1.5 text-[10px] num"><Pill color="#FF375F">{snap.health.stepsPct}%</Pill><Pill color="#30D158">{snap.tasks.pct}%</Pill></div>
            </div>
          )}
          <pre className="text-[11px] num bg-card2 rounded-2xl p-3 overflow-x-auto max-h-60">{JSON.stringify(snap, null, 2)}</pre>
          <Btn className="mt-3" size="sm" icon={<Download size={14} />} onClick={() => download(`pos-snapshot-${today()}.json`, JSON.stringify(snap, null, 2), 'application/json')}>Exportă snapshot</Btn>
        </Card>
      </Section>
    </div>
  );
}
