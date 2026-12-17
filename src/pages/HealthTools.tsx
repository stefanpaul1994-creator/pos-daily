import { lazy, Suspense } from 'react';
import { HeartPulse, ScanBarcode, GlassWater, ChefHat, CalendarRange, ShoppingCart, Footprints, Wind, Stethoscope, MessageCircleQuestion } from 'lucide-react';
import { PageHeader, Skeleton } from '../components/ui';
import { ToolTile, type ToolDef } from './Tools';

const H = () => import('../tools/Health');
const L = (k: string) => lazy(() => H().then((m: any) => ({ default: m[k] })));
export const HTOOLS: ToolDef[] = [
  { k: 'dash', title: 'Panou de sănătate', sub: 'Greutate, energie, somn, apă, tensiune — cu sursa fiecărei valori', icon: HeartPulse, color: '#FF375F', sec: '101 · 116 · 131', C: L('HealthDash') },
  { k: 'scanner', title: 'Scanner alimente', sub: 'Cod de bare, etichetă, porții, alergeni pentru Lucas', icon: ScanBarcode, color: '#30D158', sec: '102–104 · 121 · 122 · 144', C: L('Scanner') },
  { k: 'water', title: 'Hidratare rapidă', sub: 'Un gest: 250 ml, cafea, ceai — cu cofeină', icon: GlassWater, color: '#0A84FF', sec: '114 · 128', C: L('Water') },
  { k: 'meal', title: 'Constructor de mese', sub: 'Combini produse, vezi kcal, macro și cost', icon: ChefHat, color: '#FF9F0A', sec: '123', C: L('MealBuilder') },
  { k: 'menu', title: 'Generator de meniuri', sub: '1–14 zile din rețetele tale, cu lista de cumpărături', icon: CalendarRange, color: '#BF5AF2', sec: '112 · 146', C: L('MenuGen') },
  { k: 'cart', title: 'Coș inteligent', sub: 'Estimare cost, buget și ce ai deja acasă', icon: ShoppingCart, color: '#64D2FF', sec: '111 · 145', C: L('SmartCart') },
  { k: 'move', title: 'Mișcare și pauze', sub: 'Pași, pauze de la birou, timp liber pentru plimbare', icon: Footprints, color: '#FFD60A', sec: '136 · 137 · 138', C: L('Movement') },
  { k: 'air', title: 'Calitatea aerului', sub: 'AQI, particule, UV și polen — București și Movilița', icon: Wind, color: '#8E8E93', sec: '139', C: L('Air') },
  { k: 'consult', title: 'Pregătirea consultației', sub: 'Simptome, analize, tensiune → PDF pentru medic', icon: Stethoscope, color: '#FF453A', sec: '141', C: L('Consult') },
  { k: 'ask', title: 'Health Intelligence', sub: 'Întrebări, raport săptămânal, calitatea alimentației și a datelor', icon: MessageCircleQuestion, color: '#FF6B00', sec: '108 · 109 · 120 · 125–127 · 148–150', C: L('HealthAsk') },
].map((t) => ({ ...t, base: 'h' }));
const MAP = Object.fromEntries(HTOOLS.map((t) => [t.k, t]));

export default function HealthTools({ sub = [] }: { sub?: string[] }) {
  const t = MAP[sub[0]];
  if (!t) return (
    <div>
      <PageHeader title="Sănătate & alimentație" subtitle="Instrumente" backTo="more" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 stagger">{HTOOLS.map((x) => <ToolTile key={x.k} t={x} />)}</div>
    </div>
  );
  return (
    <div>
      <PageHeader title={t.title} subtitle={t.sub} backTo="h" />
      <Suspense fallback={<div className="space-y-3 pt-4"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>}><t.C sub={sub.slice(1)} /></Suspense>
    </div>
  );
}
