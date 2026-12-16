/**
 * P•OS Daily — proxy AI (Node 18+, fără dependențe). Folosește API-ul Anthropic.
 * Cheia stă DOAR pe server:
 *
 *   ANTHROPIC_API_KEY=... ALLOW_ORIGIN=https://domeniul-tau TOKEN=un-secret node server/ai-proxy.mjs
 *
 * Contract folosit de aplicație:
 *   POST /  { question, context }  →  { answer }
 * În aplicație: Setări → Integrări → „Endpoint AI” + bifează acordul. Fiecare trimitere
 * cere confirmare; contextul trimis este un rezumat text fără sume și fără documente.
 */
import http from 'node:http';

const PORT = process.env.PORT || 8788;
const ORIGIN = process.env.ALLOW_ORIGIN || '*';
const TOKEN = process.env.TOKEN || '';
const MODEL = process.env.MODEL || 'claude-sonnet-5-5';

http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.method !== 'POST') { res.writeHead(405); return res.end('{}'); }
  const u = new URL(req.url, 'http://x');
  if (TOKEN && u.searchParams.get('token') !== TOKEN) { res.writeHead(401); return res.end('{"error":"neautorizat"}'); }
  let raw = '';
  for await (const ch of req) { raw += ch; if (raw.length > 20000) { res.writeHead(413); return res.end('{}'); } }
  try {
    const { question, context } = JSON.parse(raw);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL, max_tokens: 600,
        system: 'Ești P•AI, asistentul personal din aplicația P•OS Daily. Răspunzi scurt, în română. Folosește doar contextul primit; dacă lipsesc date, spune asta.',
        messages: [{ role: 'user', content: `Context:\n${String(context || '').slice(0, 8000)}\n\nÎntrebare: ${String(question || '').slice(0, 1000)}` }],
      }),
    });
    if (!r.ok) throw new Error('AI ' + r.status);
    const j = await r.json();
    res.end(JSON.stringify({ answer: j.content?.map((c) => c.text || '').join('').trim() }));
  } catch (e) { res.writeHead(502); res.end(JSON.stringify({ error: String(e.message || e) })); }
}).listen(PORT, () => console.log('Proxy AI pe :' + PORT));
