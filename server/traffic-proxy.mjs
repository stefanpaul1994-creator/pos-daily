/**
 * P•OS Daily — proxy de trafic (Node 18+, fără dependențe).
 * Cheia API stă DOAR aici, în variabila de mediu, niciodată în aplicație.
 *
 *   GOOGLE_ROUTES_KEY=... ALLOW_ORIGIN=https://domeniul-tau node server/traffic-proxy.mjs
 *   sau TOMTOM_KEY=... (alternativă)
 *
 * Contract folosit de aplicație:
 *   GET /?from=lat,lon&to=lat,lon  →  { distanceKm, durationMin, delayMin }
 * În aplicație: Setări → Integrări → „Endpoint trafic” = https://serverul-tau/
 * Opțional, protejează-l cu un token: TOKEN=... și adaugă ?token=... în URL.
 */
import http from 'node:http';

const PORT = process.env.PORT || 8787;
const ORIGIN = process.env.ALLOW_ORIGIN || '*';
const TOKEN = process.env.TOKEN || '';

async function google(from, to) {
  const [a, b] = from.split(',').map(Number), [c, d] = to.split(',').map(Number);
  const body = {
    origin: { location: { latLng: { latitude: a, longitude: b } } },
    destination: { location: { latLng: { latitude: c, longitude: d } } },
    travelMode: 'DRIVE', routingPreference: 'TRAFFIC_AWARE',
  };
  const r = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': process.env.GOOGLE_ROUTES_KEY,
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.staticDuration',
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('Google Routes ' + r.status);
  const rt = (await r.json()).routes?.[0];
  if (!rt) throw new Error('Nicio rută');
  const dur = parseInt(rt.duration) / 60, stat = parseInt(rt.staticDuration) / 60;
  return { distanceKm: rt.distanceMeters / 1000, durationMin: Math.round(dur), delayMin: Math.max(0, Math.round(dur - stat)) };
}

async function tomtom(from, to) {
  const r = await fetch(`https://api.tomtom.com/routing/1/calculateRoute/${from}:${to}/json?traffic=true&computeTravelTimeFor=all&key=${process.env.TOMTOM_KEY}`);
  if (!r.ok) throw new Error('TomTom ' + r.status);
  const s = (await r.json()).routes?.[0]?.summary;
  if (!s) throw new Error('Nicio rută');
  return { distanceKm: s.lengthInMeters / 1000, durationMin: Math.round(s.travelTimeInSeconds / 60), delayMin: Math.round((s.trafficDelayInSeconds || 0) / 60) };
}

const coord = /^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/;

http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Content-Type', 'application/json');
  const u = new URL(req.url, 'http://x');
  const from = u.searchParams.get('from') || '', to = u.searchParams.get('to') || '';
  if (TOKEN && u.searchParams.get('token') !== TOKEN) { res.writeHead(401); return res.end('{"error":"neautorizat"}'); }
  if (!coord.test(from) || !coord.test(to)) { res.writeHead(400); return res.end('{"error":"from/to invalide"}'); }
  try {
    const out = process.env.GOOGLE_ROUTES_KEY ? await google(from, to) : process.env.TOMTOM_KEY ? await tomtom(from, to) : null;
    if (!out) { res.writeHead(500); return res.end('{"error":"Nicio cheie configurată pe server"}'); }
    res.end(JSON.stringify(out));
  } catch (e) { res.writeHead(502); res.end(JSON.stringify({ error: String(e.message || e) })); }
}).listen(PORT, () => console.log('Proxy trafic pe :' + PORT));
