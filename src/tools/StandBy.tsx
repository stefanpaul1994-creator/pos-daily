import { useEffect, useState } from 'react';
import { X, Moon, Sun } from 'lucide-react';
import { useStore } from '../lib/store';
import { useWeather, wmo } from '../lib/weather';
import { expandEvents, fmtLong, hm, nowTZ, toMin, today, addDays } from '../lib/date';
import { todayTasks } from '../lib/insights';
import { go } from '../lib/router';

/* ---------- 41  StandBy · birou și noptieră ---------- */
export default function StandBy() {
  const { s } = useStore();
  const [now, setNow] = useState(nowTZ());
  const [night, setNight] = useState<boolean | null>(null);
  const w = useWeather(s.settings.city);
  useEffect(() => { const iv = window.setInterval(() => setNow(nowTZ()), 1000); return () => window.clearInterval(iv); }, []);
  useEffect(() => {
    let lock: any; const req = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { /* indisponibil */ } };
    req(); const vis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); lock?.release?.(); };
  }, []);
  const h = now.getHours(); const autoNight = h >= 22 || h < 6; const isNight = night ?? autoNight;
  const t = today(); const nowM = toMin(hm(now));
  const next = expandEvents(s.events, t, addDays(t, 1)).filter((e) => e.occ > t || e.allDay || toMin(e.start) >= nowM).slice(0, 3);
  const tt = todayTasks(s);
  const ink = isNight ? '#8a1c10' : '#F5F5F7';
  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col select-none" style={{ color: ink }} onDoubleClick={() => setNight(!isNight)}>
      <div className="flex justify-between p-4 pt-safe opacity-60">
        <button aria-label="Mod noapte" onClick={() => setNight(!isNight)}>{isNight ? <Sun size={22} /> : <Moon size={22} />}</button>
        <button aria-label="Închide" onClick={() => go('x')}><X size={24} /></button>
      </div>
      <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-8 px-6">
        <div className="text-center">
          <div className="font-semibold num leading-none" style={{ fontSize: 'min(30vw, 190px)' }}>{hm(now)}</div>
          <div className="text-[20px] mt-2 opacity-80">{fmtLong(now)}</div>
        </div>
        {!isNight && (
          <div className="space-y-3 text-[17px] min-w-[240px]">
            {w.data && <div className="text-[22px]">{Math.round(w.data.current.temp)}° · {wmo(w.data.current.code).label}</div>}
            {next.length ? next.map((e) => <div key={e.id + e.occ}><span className="opacity-60">{e.occ === t ? (e.allDay ? 'azi' : e.start) : `mâine ${e.start || ''}`}</span> · {e.title}</div>) : <div className="opacity-60">Niciun eveniment azi</div>}
            {tt.total > 0 && <div className="opacity-80">Sarcini: {tt.done}/{tt.total}</div>}
          </div>
        )}
      </div>
      <div className="text-center text-[12px] opacity-40 pb-6 pb-safe">Atinge de două ori pentru modul noapte · ecranul rămâne aprins cât timp e deschis</div>
    </div>
  );
}
