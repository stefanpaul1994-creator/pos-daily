import { useRef, useState } from 'react';
import { BarChart, Bar as RBar, XAxis, Tooltip, ResponsiveContainer, LineChart, Line, YAxis } from 'recharts';
import { Plus, Footprints, Moon, Droplet, Activity, Scale, Target, Upload, Apple, GlassWater } from 'lucide-react';
import { useStore } from '../lib/store';
import { addDays, fmtDate, today, ZILE_SCURT, parse } from '../lib/date';
import { num, parseCSV, pct } from '../lib/format';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Section, MultiRing, Ring, NeedsConfig, Segmented, useToast } from '../components/ui';
import type { HealthLog } from '../lib/types';

export default function Health() {
  const { s, update } = useStore();
  const toast = useToast();
  const [sheet, setSheet] = useState<null | 'log' | 'goals'>(null);
  const [metric, setMetric] = useState<'steps' | 'sleep' | 'water' | 'activity'>('steps');
  const fileRef = useRef<HTMLInputElement>(null);
  const t = today(); const g = s.settings.healthGoals;
  const h: HealthLog = s.health.find((x) => x.date === t) || { date: t };
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)).map((d) => ({ d, label: ZILE_SCURT[parse(d).getDay()], ...(s.health.find((x) => x.date === d) || {}) }));
  const weights = [...s.health].filter((x) => x.weight).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  const setToday = (p: Partial<HealthLog>) => update((d) => { let x = d.health.find((y) => y.date === t); if (!x) { x = { date: t }; d.health.push(x); } Object.assign(x, p); });
  const color = { steps: '#FF375F', sleep: '#BF5AF2', water: '#0A84FF', activity: '#30D158' }[metric];
  const avg = (k: keyof HealthLog) => { const v = week.map((w: any) => w[k]).filter(Boolean) as number[]; return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };

  return (
    <div>
      <PageHeader title="Health" subtitle="Introducere manuală · obiective zilnice" backTo="more" actions={<>
        <IconBtn label="Importă CSV" onClick={() => fileRef.current?.click()}><Upload size={17} /></IconBtn>
        <IconBtn label="Înregistrare" active onClick={() => setSheet('log')}><Plus size={18} /></IconBtn>
      </>} />
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const rows = parseCSV(await f.text()); const head = rows[0].map((x) => x.toLowerCase().trim()); let n = 0;
        const idx = (k: string) => head.findIndex((x) => x.startsWith(k));
        update((d) => { for (const r of rows.slice(1)) { const date = r[idx('dat')]?.slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) continue; let x = d.health.find((y) => y.date === date); if (!x) { x = { date }; d.health.push(x); }
          const v = (k: string) => { const i = idx(k); const n2 = i >= 0 ? Number(String(r[i]).replace(',', '.')) : NaN; return isNaN(n2) ? undefined : n2; };
          Object.assign(x, Object.fromEntries(Object.entries({ steps: v('pa') ?? v('step'), sleep: v('somn') ?? v('sleep'), water: v('ap') ?? v('water'), activity: v('activ'), weight: v('greut') ?? v('weight') }).filter(([, y]) => y != null))); n++; } });
        toast(`${n} zile importate`); e.target.value = '';
      }} />

      <div className="grid lg:grid-cols-2 gap-3 mb-6">
        <Card>
          <div className="flex items-center gap-5">
            <MultiRing size={140} stroke={13} rings={[{ value: pct(h.steps || 0, g.steps), color: '#FF375F' }, { value: pct(h.activity || 0, g.activity), color: '#30D158' }, { value: pct(h.water || 0, g.water), color: '#0A84FF' }]} />
            <div className="space-y-2 flex-1">
              {[['Pași', h.steps ? num(h.steps) : '0', `/ ${num(g.steps)}`, '#FF375F'], ['Activitate', `${h.activity || 0}`, `/ ${g.activity} min`, '#30D158'], ['Apă', `${((h.water || 0) / 1000).toFixed(1)}`, `/ ${(g.water / 1000).toFixed(1)} l`, '#0A84FF']].map(([l, v, gg, c]) => (
                <div key={l}><div className="text-[11px] text-mute" style={{ color: c }}>{l}</div><div className="num text-[20px] font-semibold">{v} <span className="text-[12px] text-mute">{gg}</span></div></div>
              ))}
            </div>
          </div>
          <div className="flex gap-2 mt-4 flex-wrap">
            <Btn size="sm" icon={<GlassWater size={14} />} onClick={() => setToday({ water: (h.water || 0) + 250 })}>+250 ml</Btn>
            <Btn size="sm" icon={<GlassWater size={14} />} onClick={() => setToday({ water: (h.water || 0) + 500 })}>+500 ml</Btn>
            <Btn size="sm" icon={<Activity size={14} />} onClick={() => setToday({ activity: (h.activity || 0) + 15 })}>+15 min activitate</Btn>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Card><div className="text-[11px] text-mute flex items-center gap-1"><Moon size={12} />Somn azi</div><div className="flex items-center gap-3 mt-1"><Ring value={pct(h.sleep || 0, g.sleep)} size={54} stroke={6} color="#BF5AF2" /><div className="num text-[22px] font-semibold">{h.sleep ?? '—'}<span className="text-[12px] text-mute"> h</span></div></div></Card>
          <Card><div className="text-[11px] text-mute flex items-center gap-1"><Scale size={12} />Greutate</div><div className="num text-[26px] font-semibold mt-1">{weights.length ? weights[weights.length - 1].weight : '—'}<span className="text-[12px] text-mute"> kg</span></div>{g.weight && <div className="text-[11px] text-mute">țintă {g.weight} kg</div>}</Card>
          <Card><div className="text-[11px] text-mute flex items-center gap-1"><Footprints size={12} />Medie pași (7 z)</div><div className="num text-[22px] font-semibold mt-1">{num(avg('steps'))}</div></Card>
          <Card onClick={() => setSheet('goals')}><div className="text-[11px] text-mute flex items-center gap-1"><Target size={12} />Obiective zilnice</div><div className="text-[13px] mt-1">Editează obiectivele →</div></Card>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        <Card>
          <div className="flex items-center justify-between mb-3"><div className="text-[13px] font-semibold text-mute uppercase tracking-wider">Evoluție săptămânală</div></div>
          <Segmented className="mb-3" value={metric} onChange={setMetric} options={[{ value: 'steps', label: 'Pași' }, { value: 'sleep', label: 'Somn' }, { value: 'water', label: 'Apă' }, { value: 'activity', label: 'Activitate' }]} />
          <div className="h-44"><ResponsiveContainer><BarChart data={week}><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 12 }} /><Tooltip contentStyle={{ background: '#1D2025', border: 0, borderRadius: 12 }} /><RBar dataKey={metric} fill={color} radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Card>
        <Card>
          <div className="text-[13px] font-semibold text-mute uppercase tracking-wider mb-3">Greutate (30 de înregistrări)</div>
          {weights.length > 1 ? <div className="h-52"><ResponsiveContainer><LineChart data={weights.map((w) => ({ d: fmtDate(w.date), w: w.weight }))}><XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fill: '#8E8E93', fontSize: 11 }} /><YAxis domain={['dataMin - 1', 'dataMax + 1']} hide /><Tooltip contentStyle={{ background: '#1D2025', border: 0, borderRadius: 12 }} /><Line type="monotone" dataKey="w" stroke="#FF6B00" strokeWidth={2.5} dot={{ r: 3, fill: '#FF6B00' }} /></LineChart></ResponsiveContainer></div> : <div className="text-[13px] text-mute">Înregistrează greutatea de cel puțin două ori pentru grafic.</div>}
        </Card>
      </div>

      <Section title="Integrări" className="mt-6">
        <Card>
          <div className="flex items-start gap-3"><Apple size={20} className="mt-0.5" /><div className="flex-1"><div className="font-medium">Apple Health</div><div className="text-[13px] text-mute">Apple nu oferă acces la HealthKit din aplicații web. Integrarea necesită aplicația nativă P•OS (vezi P•OS Watch). Până atunci poți importa un CSV (coloane: data, pasi, somn, apa, activitate, greutate) — de ex. generat cu o scurtătură iOS (Shortcuts).</div></div></div>
          <div className="mt-3"><NeedsConfig text="Necesită aplicație nativă" onClick={() => (window.location.hash = '/native/watch')} /></div>
        </Card>
      </Section>

      <FormSheet open={sheet === 'log'} onClose={() => setSheet(null)} title="Înregistrare zilnică"
        fields={[{ k: 'date', label: 'Data', type: 'date', required: true }, { k: 'steps', label: 'Pași', type: 'number' }, { k: 'sleep', label: 'Somn (ore)', type: 'number', step: '0.25' }, { k: 'activity', label: 'Activitate fizică (min)', type: 'number' }, { k: 'water', label: 'Apă (ml)', type: 'number' }, { k: 'weight', label: 'Greutate (kg)', type: 'number', step: '0.1' }]}
        initial={{ ...h }}
        onSave={(v: any) => update((d) => { let x = d.health.find((y) => y.date === v.date); if (!x) { x = { date: v.date }; d.health.push(x); } Object.assign(x, v); })} />
      <FormSheet open={sheet === 'goals'} onClose={() => setSheet(null)} title="Obiective zilnice"
        fields={[{ k: 'steps', label: 'Pași', type: 'number' }, { k: 'sleep', label: 'Somn (ore)', type: 'number' }, { k: 'activity', label: 'Activitate (min)', type: 'number' }, { k: 'water', label: 'Apă (ml)', type: 'number' }, { k: 'weight', label: 'Greutate țintă (kg)', type: 'number' }]}
        initial={g} onSave={(v: any) => update((d) => { d.settings.healthGoals = { ...d.settings.healthGoals, ...v }; })} />
      {false && <Droplet />}
    </div>
  );
}
