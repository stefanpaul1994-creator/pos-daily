import { useEffect, useState } from 'react';
import { Plus, Navigation, Clock, Route, AlertTriangle, MapPin, Pencil, Home, Briefcase, Flower2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { navLinks } from '../lib/format';
import { openUrl, go } from '../lib/router';
import { cache, uid } from '../lib/db';
import { fromMin, hm, nowTZ, toMin } from '../lib/date';
import { PageHeader, Card, Btn, FormSheet, NeedsConfig, IconBtn, Empty, Pill, Skeleton } from '../components/ui';
import type { Place } from '../lib/types';

export interface RouteInfo { distanceKm: number; durationMin: number; delayMin?: number; live: boolean }

/** Geocodare adresă (Nominatim / OpenStreetMap) — o singură cerere la salvare, rezultat memorat. */
async function geocodeAddress(addr: string): Promise<{ lat: number; lon: number } | null> {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ro&q=${encodeURIComponent(addr)}`, { headers: { 'Accept-Language': 'ro' } });
  if (!r.ok) return null; const j = await r.json();
  return j[0] ? { lat: Number(j[0].lat), lon: Number(j[0].lon) } : null;
}

/**
 * Rută: dacă este configurat un endpoint de trafic propriu (server cu cheie API ascunsă, vezi /server),
 * se cer date live; altfel se calculează distanța și durata fără trafic (OSRM public).
 */
export async function getRoute(from: Place, to: Place, endpoint?: string): Promise<RouteInfo> {
  const key = `route:${from.lat},${from.lon}>${to.lat},${to.lon}:${endpoint ? 'live' : 'osrm'}`;
  const c = await cache.get<RouteInfo>(key, endpoint ? 5 * 60000 : 24 * 3600000);
  if (c && !c.stale) return c.data;
  let data: RouteInfo;
  if (endpoint) {
    const r = await fetch(`${endpoint}${endpoint.includes("?") ? "&" : "?"}from=${from.lat},${from.lon}&to=${to.lat},${to.lon}`);
    if (!r.ok) throw new Error('Endpoint trafic indisponibil');
    const j = await r.json(); data = { distanceKm: j.distanceKm, durationMin: j.durationMin, delayMin: j.delayMin ?? 0, live: true };
  } else {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=false`);
    if (!r.ok) throw new Error('Rutare indisponibilă');
    const j = await r.json(); const rt = j.routes?.[0]; if (!rt) throw new Error('Rută negăsită');
    data = { distanceKm: rt.distance / 1000, durationMin: rt.duration / 60, live: false };
  }
  await cache.set(key, data); return data;
}

const KIND_ICON = { home: Home, work: Briefcase, gradina: Flower2, other: MapPin };

export default function Traffic() {
  const { s, update } = useStore();
  const [edit, setEdit] = useState<Place | null | 'new'>(null);
  const home = s.places.find((p) => p.kind === 'home' && p.lat != null);
  const [routes, setRoutes] = useState<Record<string, RouteInfo | 'err' | 'loading'>>({});

  useEffect(() => {
    if (!home) return;
    s.places.filter((p) => p.id !== home.id && p.lat != null).forEach((p) => {
      setRoutes((r) => ({ ...r, [p.id]: 'loading' }));
      getRoute(home, p, s.settings.trafficEndpoint).then((x) => setRoutes((r) => ({ ...r, [p.id]: x }))).catch(() => setRoutes((r) => ({ ...r, [p.id]: 'err' })));
    });
  }, [s.places, home?.lat, s.settings.trafficEndpoint]);

  const nowM = toMin(hm(nowTZ()));
  return (
    <div>
      <PageHeader title="Deplasări" subtitle="Destinații favorite și navigație" backTo="daily" actions={<IconBtn label="Destinație nouă" active onClick={() => setEdit('new')}><Plus size={18} /></IconBtn>} />
      {!s.settings.trafficEndpoint && (
        <Card className="mb-4 !p-4">
          <div className="flex items-start gap-3"><AlertTriangle size={18} className="text-yellow mt-0.5 shrink-0" />
            <div className="flex-1 text-[13px] text-mute">Datele de trafic în timp real (întârzieri) necesită un API configurat pe server (ex. Google Routes, TomTom), astfel încât cheia să nu ajungă în aplicație. Până atunci afișez distanța și durata estimată <b className="text-ink">fără trafic</b>, plus scurtăturile de navigație.</div>
          </div>
          <div className="mt-3"><NeedsConfig onClick={() => go('settings#integrations')} /></div>
        </Card>
      )}
      {!home && <div className="text-[13px] text-mute mb-3 px-1">Completează adresa „Acasă” pentru a calcula distanțele.</div>}
      <div className="grid md:grid-cols-2 gap-3">
        {s.places.map((p) => {
          const l = navLinks(p); const r = routes[p.id]; const Icon = KIND_ICON[p.kind];
          const route = typeof r === 'object' ? r : null;
          const total = route ? route.durationMin + (route.delayMin || 0) : null;
          const leave = route && p.arriveBy ? fromMin(toMin(p.arriveBy) - Math.ceil(total! + 5)) : null;
          return (
            <Card key={p.id}>
              <div className="flex items-center gap-3 mb-3">
                <div className="size-10 rounded-2xl bg-card2 grid place-items-center text-[var(--accent)]"><Icon size={18} /></div>
                <div className="flex-1 min-w-0"><div className="font-semibold text-[16px]">{p.name}</div><div className="text-[12px] text-mute truncate">{p.address || 'Adresă necompletată'}</div></div>
                <IconBtn label="Editează" onClick={() => setEdit(p)}><Pencil size={15} /></IconBtn>
              </div>
              {p.id !== home?.id && p.lat != null && home && (
                r === 'loading' ? <Skeleton className="h-12 mb-3" /> : r === 'err' ? <div className="text-[12px] text-mute mb-3">Ruta nu a putut fi calculată.</div> : route && (
                  <div className="grid grid-cols-4 gap-2 mb-3 text-center">
                    <div className="rounded-xl bg-card2/70 p-2"><Route size={13} className="mx-auto text-mute" /><div className="num text-[14px] font-semibold">{route.distanceKm.toFixed(1)}</div><div className="text-[10px] text-mute">km</div></div>
                    <div className="rounded-xl bg-card2/70 p-2"><Clock size={13} className="mx-auto text-mute" /><div className="num text-[14px] font-semibold">{Math.round(total!)}</div><div className="text-[10px] text-mute">min</div></div>
                    <div className="rounded-xl bg-card2/70 p-2"><AlertTriangle size={13} className="mx-auto text-mute" /><div className="num text-[14px] font-semibold">{route.live ? `+${Math.round(route.delayMin || 0)}` : '—'}</div><div className="text-[10px] text-mute">întârziere</div></div>
                    <div className="rounded-xl bg-card2/70 p-2"><Navigation size={13} className="mx-auto text-mute" /><div className="num text-[14px] font-semibold">{fromMin(nowM + Math.round(total!))}</div><div className="text-[10px] text-mute">sosire</div></div>
                  </div>
                )
              )}
              {route && <div className="flex gap-2 mb-3 flex-wrap">{!route.live && <Pill color="#FFD60A">estimare fără trafic</Pill>}{leave && <Pill color="#30D158">Plecare recomandată {leave} (sosire {p.arriveBy})</Pill>}</div>}
              {(p.address || p.lat != null) ? (
                <div className="flex gap-2">
                  <Btn size="sm" className="flex-1 !bg-[#33CCFF]/15 !text-[#33CCFF] !border-transparent" onClick={() => openUrl(l.waze)}>Waze</Btn>
                  <Btn size="sm" className="flex-1" onClick={() => openUrl(l.google)}>Google Maps</Btn>
                  <Btn size="sm" className="flex-1" onClick={() => openUrl(l.apple)}>Apple Maps</Btn>
                </div>
              ) : <Btn size="sm" variant="primary" onClick={() => setEdit(p)}>Completează adresa</Btn>}
            </Card>
          );
        })}
      </div>
      {!s.places.length && <Empty title="Nicio destinație" />}
      {edit && <PlaceForm place={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function PlaceForm({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const { update } = useStore();
  const [msg, setMsg] = useState('');
  return (
    <FormSheet open onClose={onClose} title={place ? `Editează ${place.name}` : 'Destinație nouă'}
      fields={[
        { k: 'name', label: 'Denumire', type: 'text', required: true },
        { k: 'kind', label: 'Tip', type: 'select', options: [{ value: 'home', label: 'Acasă' }, { value: 'work', label: 'Serviciu' }, { value: 'gradina', label: 'Grădina cu Trandafiri' }, { value: 'other', label: 'Altă destinație' }] },
        { k: 'address', label: 'Adresă', type: 'text', placeholder: 'Stradă, număr, localitate' },
        { k: 'arriveBy', label: 'Ora dorită de sosire (pentru ora de plecare)', type: 'time' },
        { k: 'lat', label: 'Latitudine (opțional, se completează automat)', type: 'number' },
        { k: 'lon', label: 'Longitudine (opțional)', type: 'number' },
      ]}
      initial={place || { kind: 'other' }}
      onDelete={place ? () => update((d) => { d.places = d.places.filter((x) => x.id !== place.id); }) : undefined}
      onSave={async (v: any) => {
        let { lat, lon } = v;
        const addrChanged = !place || place.address !== v.address;
        if (v.address && (lat == null || addrChanged && lat === place?.lat)) {
          try { const g = await geocodeAddress(v.address); if (g) { lat = g.lat; lon = g.lon; } else setMsg('Adresa nu a fost găsită pe hartă; navigația va folosi textul adresei.'); } catch { /* offline */ }
        }
        update((d) => {
          const p: Place = { id: place?.id || uid(), name: v.name, kind: v.kind, address: v.address || '', arriveBy: v.arriveBy || undefined, lat: lat ?? undefined, lon: lon ?? undefined };
          if (place) d.places = d.places.map((x) => (x.id === place.id ? p : x)); else d.places.push(p);
        });
      }}>
      {msg && <div className="text-[12px] text-yellow">{msg}</div>}
      <div className="text-[11px] text-mute mt-2">Adresa se transformă în coordonate prin OpenStreetMap (Nominatim), o singură dată la salvare.</div>
    </FormSheet>
  );
}
