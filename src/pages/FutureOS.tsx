import { useMemo, useState } from 'react';
import { Orbit, Download, Upload, ExternalLink, Target, Timer, Unlink } from 'lucide-react';
import { useStore } from '../lib/store';
import { go, useRoute } from '../lib/router';
import { fmtDate } from '../lib/date';
import { money } from '../lib/format';
import { applyPackage, decodePackage, FUTUREOS_URL, liquidNow, plan, toFutureOS, unlink, FOS_PREFIX } from '../lib/futureos';
import { PageHeader, Card, Btn, Pill, Empty, useToast } from '../components/ui';

export default function FutureOSPage() {
  const { s, update } = useStore();
  const toast = useToast();
  const route = useRoute();
  const payload = route.split('/')[1];
  const pkg = useMemo(() => (payload ? decodePackage(payload) : null), [payload]);
  const preview = useMemo(() => (pkg ? plan(pkg, s) : null), [pkg, s]);
  const out = useMemo(() => JSON.stringify(toFutureOS(s), null, 2), [s]);
  const [shown, setShown] = useState(false);
  const linked = s.settings.ext?.futureos;
  const fosGoals = s.goals.filter((g) => g.id.startsWith(FOS_PREFIX));
  const fosCd = s.countdowns.filter((c) => c.id.startsWith(FOS_PREFIX));

  const copy = async () => {
    try { await navigator.clipboard.writeText(out); toast('Copiat. În FutureOS: Acasă → Importă din Daily'); }
    catch { setShown(true); toast('Selectează textul de mai jos și copiază-l', 'error'); }
  };

  return (
    <div>
      <PageHeader title="FutureOS" subtitle="Universuri paralele · planul pe 30 de ani" backTo="more" />

      {payload && !pkg && (
        <Card className="mb-4"><div className="font-semibold">Linkul FutureOS nu poate fi citit</div><div className="text-[13px] text-mute mt-1">Generează-l din nou din FutureOS (Acasă → Trimite în P•OS Daily).</div><Btn className="mt-3" onClick={() => go('futureos')}>Înapoi</Btn></Card>
      )}

      {pkg && preview && (
        <Card className="mb-4">
          <div className="flex items-center gap-2"><Orbit size={18} className="text-[var(--accent)]" /><div className="font-semibold text-[16px]">Import din universul „{pkg.universe.name}”</div></div>
          <div className="text-[13px] text-mute mt-1">Exportat {pkg.exportedAt.replace('T', ' ').slice(0, 16)} · {pkg.profile.name}, {pkg.profile.age} ani. Se înlocuiesc doar obiectivele și numărătorile create anterior de FutureOS.</div>
          <div className="flex flex-wrap gap-1.5 mt-3">{Object.entries(pkg.universe.choices).map(([k, v]) => <Pill key={k}>{v}</Pill>)}</div>
          <div className="mt-4 text-[13px] font-semibold flex items-center gap-1.5"><Target size={14} /> Obiective ({preview.goals.length})</div>
          {preview.goals.map((g) => <div key={g.id} className="flex justify-between gap-3 text-[13.5px] py-1 border-b border-line/60"><span className="min-w-0">{g.title}{g.deadline ? <span className="text-mute"> · {fmtDate(g.deadline, { year: true })}</span> : null}</span><span className="num shrink-0">{money(g.target)}</span></div>)}
          <div className="mt-4 text-[13px] font-semibold flex items-center gap-1.5"><Timer size={14} /> Countdown ({preview.countdowns.length})</div>
          {preview.countdowns.map((c) => <div key={c.id} className="flex justify-between gap-3 text-[13.5px] py-1 border-b border-line/60"><span className="min-w-0">{c.title}</span><span className="num shrink-0 text-mute">{fmtDate(c.date, { year: true })}</span></div>)}
          <div className="text-[12.5px] text-mute mt-3">Progresul obiectivelor de economii pornește de la economiile + soldul tău din P•OS ({money(liquidNow(s))}). Cifrele sunt estimări FutureOS cu date ipotetice.</div>
          <div className="flex gap-2 mt-4">
            <Btn variant="primary" className="flex-1" icon={<Download size={16} />} onClick={() => { let r = { goals: 0, countdowns: 0 }; update((d) => { r = applyPackage(d, pkg); }); toast(`Importat: ${r.goals} obiective, ${r.countdowns} numărători`); go('futureos'); }}>Importă în P•OS</Btn>
            <Btn onClick={() => go('futureos')}>Renunță</Btn>
          </div>
        </Card>
      )}

      {!pkg && (
        <div className="grid md:grid-cols-2 gap-3">
          <Card>
            <div className="font-semibold text-[16px]">Planul din FutureOS</div>
            {linked ? (
              <>
                <div className="text-[13px] text-mute mt-1">Universul „{linked.universe?.name}” · importat {fmtDate(String(linked.importedAt).slice(0, 10), { year: true })}</div>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <div className="rounded-2xl bg-card2 p-3"><div className="text-[12px] text-mute">Țintă economisire / lună</div><div className="num font-semibold text-[17px]">{money(linked.monthlySavingsTarget || 0)}</div></div>
                  <div className="rounded-2xl bg-card2 p-3"><div className="text-[12px] text-mute">Buget trai / lună</div><div className="num font-semibold text-[17px]">{money(linked.monthlyBudget?.living || 0)}</div></div>
                </div>
                <div className="flex gap-2 mt-3 flex-wrap">
                  <Btn size="sm" icon={<Target size={14} />} onClick={() => go('goals')}>{fosGoals.length} obiective</Btn>
                  <Btn size="sm" icon={<Timer size={14} />} onClick={() => go('countdown')}>{fosCd.length} numărători</Btn>
                  <Btn size="sm" variant="danger" icon={<Unlink size={14} />} onClick={() => { update((d) => unlink(d)); toast('Legătura FutureOS a fost eliminată'); }}>Elimină</Btn>
                </div>
              </>
            ) : (
              <Empty icon={<Orbit size={22} />} title="Niciun plan importat" text="În FutureOS, pe Acasă, apasă „Trimite în P•OS Daily”. Linkul deschide această pagină cu planul universului activ." />
            )}
          </Card>
          <Card>
            <div className="font-semibold text-[16px]">Trimite datele reale în FutureOS</div>
            <div className="text-[13px] text-mute mt-1">Medii lunare din ultimele luni încheiate: venit, cheltuieli de trai, transport, plus economiile și dobânda ipotecii. FutureOS le folosește ca ipoteze în simulatoare.</div>
            <div className="flex gap-2 mt-3 flex-wrap">
              <Btn variant="primary" icon={<Upload size={16} />} onClick={copy}>Copiază pentru FutureOS</Btn>
              <a className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-2xl border border-line text-[14px]" href={FUTUREOS_URL} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Deschide FutureOS</a>
            </div>
            {shown && <textarea readOnly className="w-full mt-3 h-40 rounded-2xl bg-card2 border border-line p-3 text-[12.5px] font-mono" value={out} onFocus={(e) => e.currentTarget.select()} />}
          </Card>
        </div>
      )}
    </div>
  );
}
