import { useState } from 'react';
import { motion } from 'framer-motion';
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { RefreshCw, Plus, Search, Droplets, Wind, Sun, Sunrise, Sunset, Thermometer, Gauge, Trash2, Star, MapPin } from 'lucide-react';
import { useStore } from '../lib/store';
import { geocode, useWeather, wmo } from '../lib/weather';
import { relDay } from '../lib/date';
import { PageHeader, Card, IconBtn, Sheet, Btn, Skeleton, inputCls, cx, useToast, AnimNum, Pill } from '../components/ui';
import { WeatherIcon } from '../components/WeatherIcon';
import type { GeoLoc } from '../lib/types';

export default function WeatherPage() {
  const { s, update } = useStore();
  const locs = s.locations.length ? s.locations : [s.settings.city];
  const [selId, setSel] = useState(locs.find((l) => l.name === s.settings.city.name)?.id || locs[0].id);
  const loc = locs.find((l) => l.id === selId) || locs[0];
  const { data, loading, error, offline, reload } = useWeather(loc);
  const [add, setAdd] = useState(false);
  const toast = useToast();

  return (
    <div>
      <PageHeader title="Meteo" subtitle="Open-Meteo · actualizare la 15 minute" backTo="daily" actions={<>
        <IconBtn label="Actualizează" onClick={() => { reload(); toast('Se actualizează…'); }}><RefreshCw size={17} className={cx(loading && 'animate-spin')} /></IconBtn>
        <IconBtn label="Adaugă locație" active onClick={() => setAdd(true)}><Plus size={18} /></IconBtn>
      </>} />

      <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4">
        {locs.map((l) => (
          <button key={l.id} onClick={() => setSel(l.id)} className={cx('h-9 px-3.5 rounded-full text-[13px] font-medium border whitespace-nowrap flex items-center gap-1.5', l.id === loc.id ? 'bg-ink text-black border-transparent' : 'border-line text-mute')}>
            {l.name === s.settings.city.name && <Star size={12} />}{l.name}
          </button>
        ))}
      </div>

      {!data ? (loading ? <div className="space-y-3"><Skeleton className="h-48" /><Skeleton className="h-28" /><Skeleton className="h-64" /></div> : <Card><div className="text-mute">{error}</div><Btn className="mt-3" onClick={reload}>Reîncearcă</Btn></Card>) : (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="lg:row-span-2">
            <div className="flex items-start gap-4">
              <div className="flex-1">
                <div className="text-[14px] text-mute flex items-center gap-1"><MapPin size={13} />{loc.name}{loc.admin ? `, ${loc.admin}` : ''}</div>
                <div className="num text-[76px] font-semibold leading-none mt-2"><AnimNum value={Math.round(data.current.temp)} />°</div>
                <div className="text-[17px] mt-1">{wmo(data.current.code).label}</div>
                <div className="text-[14px] text-mute num">Resimțită {Math.round(data.current.feels)}° · ↑{Math.round(data.today.max)}° ↓{Math.round(data.today.min)}°</div>
              </div>
              <WeatherIcon code={data.current.code} size={84} night={!data.current.isDay} />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-5">
              {[
                [<Droplets size={15} />, 'Precipitații', `${data.today.precipProb}%`],
                [<Gauge size={15} />, 'Umiditate', `${data.current.humidity}%`],
                [<Wind size={15} />, 'Vânt', `${Math.round(data.current.wind)} km/h`],
                [<Sun size={15} />, 'Indice UV', `${Math.round(data.today.uvMax)}`],
                [<Sunrise size={15} />, 'Răsărit', data.today.sunrise],
                [<Sunset size={15} />, 'Apus', data.today.sunset],
              ].map(([i, l, v], k) => (
                <div key={k} className="rounded-2xl bg-card2/70 p-3"><div className="text-mute text-[11px] flex items-center gap-1">{i}{l}</div><div className="num text-[17px] font-semibold mt-1">{v}</div></div>
              ))}
            </div>
            <div className="text-[11px] text-mute mt-4 flex items-center gap-2">Ultima actualizare: {new Date(data.fetchedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' })}{offline && <Pill color="#FFD60A">offline · din cache</Pill>}</div>
          </Card>

          <Card>
            <div className="text-[13px] font-semibold text-mute uppercase tracking-wider mb-2 flex items-center gap-1"><Thermometer size={13} />Următoarele 24 de ore</div>
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {data.hourly.map((h, i) => (
                <motion.div key={h.time} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.015 }} className="flex flex-col items-center gap-1.5 min-w-[40px]">
                  <div className="text-[12px] text-mute num">{i === 0 ? 'Acum' : h.time.slice(11, 13)}</div>
                  <WeatherIcon code={h.code} size={20} />
                  <div className="num text-[14px] font-medium">{Math.round(h.temp)}°</div>
                  <div className={cx('text-[10.5px] num', h.precipProb >= 40 ? 'text-blue' : 'text-mute/60')}>{h.precipProb}%</div>
                </motion.div>
              ))}
            </div>
            <div className="h-20 -mx-2">
              <ResponsiveContainer><AreaChart data={data.hourly.map((h) => ({ t: h.time.slice(11, 16), temp: h.temp }))}>
                <defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF6B00" stopOpacity={0.35} /><stop offset="1" stopColor="#FF6B00" stopOpacity={0} /></linearGradient></defs>
                <XAxis dataKey="t" hide /><Tooltip contentStyle={{ background: '#1D2025', border: 0, borderRadius: 12 }} formatter={(v: any) => `${Math.round(Number(v))}°`} />
                <Area type="monotone" dataKey="temp" stroke="#FF6B00" strokeWidth={2} fill="url(#tg)" />
              </AreaChart></ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <div className="text-[13px] font-semibold text-mute uppercase tracking-wider mb-2">7 zile</div>
            {(() => {
              const d7 = data.daily.slice(0, 7); const lo = Math.min(...d7.map((d) => d.min)); const hi = Math.max(...d7.map((d) => d.max));
              return d7.map((d) => (
                <div key={d.date} className="flex items-center gap-3 py-2 border-b border-line last:border-0">
                  <div className="w-20 text-[14px]">{relDay(d.date)}</div>
                  <WeatherIcon code={d.code} size={20} />
                  <div className="w-10 text-[12px] text-blue num">{d.precipProb >= 20 ? `${d.precipProb}%` : ''}</div>
                  <div className="num text-[13px] text-mute w-8 text-right">{Math.round(d.min)}°</div>
                  <div className="flex-1 h-1.5 rounded-full bg-white/[0.07] relative"><div className="absolute h-full rounded-full bg-gradient-to-r from-blue to-orange" style={{ left: `${((d.min - lo) / (hi - lo || 1)) * 100}%`, right: `${100 - ((d.max - lo) / (hi - lo || 1)) * 100}%` }} /></div>
                  <div className="num text-[13px] w-8">{Math.round(d.max)}°</div>
                </div>
              ));
            })()}
          </Card>
        </div>
      )}

      <div className="flex gap-2 mt-4">
        {loc.name !== s.settings.city.name && <Btn size="sm" icon={<Star size={14} />} onClick={() => { update((d) => { d.settings.city = loc; }); toast(`${loc.name} este acum locația principală`); }}>Setează ca principală</Btn>}
        {locs.length > 1 && <Btn size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => { if (!confirm(`Elimini ${loc.name}?`)) return; update((d) => { d.locations = d.locations.filter((x) => x.id !== loc.id); }); setSel(locs.find((l) => l.id !== loc.id)!.id); }}>Elimină locația</Btn>}
      </div>

      <AddLocation open={add} onClose={() => setAdd(false)} onPick={(l) => { update((d) => { if (!d.locations.some((x) => x.id === l.id)) d.locations.push(l); }); setSel(l.id); setAdd(false); toast(`${l.name} adăugat`); }} />
    </div>
  );
}

export function AddLocation({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (l: GeoLoc) => void }) {
  const [q, setQ] = useState(''); const [res, setRes] = useState<GeoLoc[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const search = async () => { if (!q.trim()) return; setBusy(true); setErr(''); try { const r = await geocode(q); setRes(r); if (!r.length) setErr('Niciun rezultat.'); } catch { setErr('Căutarea a eșuat. Verifică conexiunea.'); } finally { setBusy(false); } };
  const here = () => navigator.geolocation?.getCurrentPosition((p) => onPick({ id: `gps-${Date.now()}`, name: 'Locația mea', lat: p.coords.latitude, lon: p.coords.longitude }), () => setErr('Acces la locație refuzat.'));
  return (
    <Sheet open={open} onClose={onClose} title="Adaugă locație">
      <form onSubmit={(e) => { e.preventDefault(); search(); }} className="flex gap-2 mb-3">
        <input autoFocus className={inputCls} placeholder="Caută oraș sau localitate…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Btn type="submit" variant="primary" icon={<Search size={16} />} disabled={busy}>Caută</Btn>
      </form>
      <Btn size="sm" variant="ghost" icon={<MapPin size={14} />} onClick={here}>Folosește locația curentă</Btn>
      {err && <div className="text-[13px] text-mute mt-2">{err}</div>}
      <div className="space-y-2 mt-3">
        {res.map((r) => <button key={r.id} onClick={() => onPick(r)} className="w-full text-left rounded-2xl bg-card2 border border-line px-4 py-3"><div className="font-medium">{r.name}</div><div className="text-[12px] text-mute">{r.admin} · {r.lat.toFixed(3)}, {r.lon.toFixed(3)}</div></button>)}
      </div>
    </Sheet>
  );
}
