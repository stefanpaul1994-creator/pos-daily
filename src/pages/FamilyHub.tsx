import { useEffect, useMemo, useState } from 'react';
import { Users2, Link2, Copy, Share2, LogOut, RefreshCw, Lock, Eye, Pencil, Sparkles, CalendarCheck, ShieldCheck, UserPlus, Check } from 'lucide-react';
import { useStore } from '../lib/store';
import { validConfig, signIn, currentUser, signOut } from '../lib/sync';
import { go } from '../lib/router';
import { today, addDays } from '../lib/date';
import { PageHeader, Card, Btn, Field, Section, Pill, NeedsConfig, Empty, inputCls, cx, useToast } from '../components/ui';
import type { AppState } from '../lib/types';
import { FAM_CATS, VIS_LABEL, isDerived, myItems, receivedItems, inviteLink, parsePayload, docIdOf, type FamShareCfg, type FamVis } from '../lib/family';
import { famStatus } from '../components/FamilySync';

const lei = (n: number) => `${n.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} lei`;

export default function FamilyHub({ sub = [] }: { sub?: string[] }) {
  if (sub[0] === 'join') return <Join fid={sub[1]} code={sub[2]} payload={sub[3]} />;
  return <Hub />;
}

// ───────────────────────── Alăturare (telefonul Elenei) ─────────────────────────

function Join({ fid, code, payload }: { fid?: string; code?: string; payload?: string }) {
  const { s, update } = useStore(); const toast = useToast();
  const p = payload ? parsePayload(payload) : null;
  const cfg = p ? JSON.stringify(p.c) : '';
  const [user, setUser] = useState<{ uid: string; email: string } | null>(null);
  const [name, setName] = useState(s.settings.onboarded ? s.settings.userName || '' : '');
  const [busy, setBusy] = useState(false);
  const other = s.settings.firebaseConfig && validConfig(s.settings.firebaseConfig) && JSON.parse(s.settings.firebaseConfig).projectId !== p?.c?.projectId;

  useEffect(() => { if (cfg && !other) currentUser(cfg).then(setUser).catch(() => {}); }, [cfg, other]);
  if (!fid || !code || !p) return <div className="pt-6"><PageHeader title="Invitație" /><Empty title="Link de invitație incomplet" text="Cere un link nou din Family Hub." /></div>;

  const login = async () => { setBusy(true); try { setUser(await signIn(cfg) as any); } catch (e: any) { toast(e.message || 'Autentificarea nu a reușit', 'error'); } finally { setBusy(false); } };
  const switchAcc = async () => { await signOut(cfg); setUser(null); };
  const accept = async () => {
    setBusy(true);
    try {
      const { joinFamily } = await import('../lib/family');
      await joinFamily(cfg, fid, code, name.trim());
      update((d) => {
        d.settings.firebaseConfig = cfg;
        if (!d.settings.onboarded) d.settings.userName = name.trim();
        d.settings.ext = { ...(d.settings.ext || {}), fam: { fid, name: p.f }, famShare: d.settings.ext?.famShare || {} };
      });
      toast('Te-ai alăturat familiei');
      go('fam');
    } catch (e: any) {
      toast(e?.code === 'permission-denied' ? 'Invitația a expirat sau a fost înlocuită — cere un link nou' : (e.message || 'Nu s-a putut accepta'), 'error');
    } finally { setBusy(false); }
  };

  return (
    <div className="pt-6 max-w-[560px] mx-auto">
      <PageHeader title="Invitație în familie" subtitle="Family Hub · P•OS / E•OS" backTo={false} />
      <Card>
        <div className="text-[15px]"><b>{p.n}</b> te invită în familia <b>„{p.f}”</b>.</div>
        <div className="text-[12.5px] text-mute mt-1">Datele tale personale rămân private. Alegi tu, după alăturare, ce partajezi și cine poate edita.</div>
      </Card>
      {other ? (
        <Card className="mt-3"><div className="text-[13px] text-yellow">Acest dispozitiv e conectat la alt proiect Firebase. Deschide linkul pe telefonul tău sau deconectează sincronizarea din Setări.</div></Card>
      ) : (
        <div className="space-y-3 mt-3">
          <Card>
            <div className="text-[13px] font-semibold mb-2">1 · Contul tău</div>
            {user ? (
              <div className="flex items-center justify-between gap-2"><div className="text-[14px]">Conectată ca <b>{user.email}</b></div><Btn size="sm" onClick={switchAcc}>Alt cont</Btn></div>
            ) : <Btn variant="primary" disabled={busy} onClick={login}>Conectează-te cu Google</Btn>}
            <div className="text-[11.5px] text-mute mt-2">Verifică numele și contul afișate înainte să accepți.</div>
          </Card>
          <Card>
            <div className="text-[13px] font-semibold mb-2">2 · Numele tău în familie</div>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Elena" />
          </Card>
          <Btn variant="primary" className="w-full" disabled={!user || !name.trim() || busy} onClick={accept}>{busy ? 'Se acceptă…' : 'Acceptă invitația'}</Btn>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Family Hub ─────────────────────────

function Hub() {
  const { s, update } = useStore(); const toast = useToast();
  const st = s.settings; const ext = st.ext || {};
  const cfg = st.firebaseConfig || '';
  const ready = validConfig(cfg);
  const fam = ext.fam as { fid: string; name: string } | undefined;
  const status = famStatus();
  const [user, setUser] = useState<{ uid: string; email: string } | null>(null);
  const [famName, setFamName] = useState('Familia noastră');
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState('');
  const setExt = (p: Record<string, any>) => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), ...p }; });

  useEffect(() => { if (ready) currentUser(cfg).then(setUser).catch(() => {}); }, [cfg, ready]);
  const me = user?.uid || status.uid || '';

  const create = async () => {
    setBusy(true);
    try {
      if (!user) setUser(await signIn(cfg) as any);
      const { createFamily } = await import('../lib/family');
      const f = await createFamily(cfg, famName.trim() || 'Familia noastră', st.userName || 'Eu');
      setExt({ fam: f, famShare: ext.famShare || {} });
      toast('Familia a fost creată');
    } catch (e: any) { toast(e?.code === 'permission-denied' ? 'Regulile Firestore pentru familie nu sunt adăugate încă (README → Family Hub)' : (e.message || 'Eroare'), 'error'); }
    finally { setBusy(false); }
  };
  const openPasted = () => { const i = paste.indexOf('#/fam/join/'); if (i < 0) return toast('Linkul nu pare o invitație P•OS', 'error'); location.hash = paste.slice(i + 1); };

  return (
    <div className="pt-6">
      <PageHeader title="Family Hub" subtitle="Spațiu comun P•OS ↔ E•OS · datele private rămân private" />
      {!ready ? (
        <Card>
          <div className="flex items-center justify-between gap-2"><div className="text-[15px] font-semibold">Spațiu comun</div><NeedsConfig onClick={() => go('settings')} /></div>
          <div className="text-[13px] text-mute mt-1">Family Hub folosește proiectul tău Firebase. Activează întâi <b>Setări → Sincronizare Firebase</b>, apoi revino aici.</div>
          <Field label="Ai primit o invitație? Lipește linkul"><div className="flex gap-2"><input className={inputCls} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="https://…#/fam/join/…" /><Btn onClick={openPasted}>Deschide</Btn></div></Field>
        </Card>
      ) : !fam ? (
        <div className="space-y-3">
          <Card>
            <div className="text-[15px] font-semibold flex items-center gap-2"><Users2 size={16} />Creează familia</div>
            <div className="text-[12.5px] text-mute mt-1">Tu creezi grupul și trimiți invitația. Asta nu îți dă acces la datele private ale celuilalt — fiecare alege ce partajează. Ambii aveți drepturi egale de administrare.</div>
            <Field label="Numele familiei"><input className={inputCls} value={famName} onChange={(e) => setFamName(e.target.value)} /></Field>
            <Btn variant="primary" disabled={busy} onClick={create}>{busy ? 'Se creează…' : user ? 'Creează familia' : 'Conectează-te și creează'}</Btn>
          </Card>
          <Card>
            <div className="text-[14px] font-semibold">Ai primit o invitație?</div>
            <div className="flex gap-2 mt-2"><input className={inputCls} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Lipește linkul" /><Btn onClick={openPasted}>Deschide</Btn></div>
          </Card>
        </div>
      ) : (
        <FamilyView s={s} me={me} fam={fam} cfg={cfg} setExt={setExt} />
      )}
    </div>
  );
}

function FamilyView({ s, me, fam, cfg, setExt }: { s: AppState; me: string; fam: { fid: string; name: string }; cfg: string; setExt: (p: Record<string, any>) => void }) {
  const { update } = useStore(); const toast = useToast();
  const ext = s.settings.ext || {};
  const status = famStatus();
  const [qr, setQr] = useState<string>();
  const [link, setLink] = useState('');
  const myName = s.settings.userName || 'Eu';

  const invite = status.invite && status.invite.expires > Date.now() ? status.invite : undefined;
  useEffect(() => {
    if (!invite) { setLink(''); setQr(undefined); return; }
    const l = inviteLink(cfg, fam.fid, invite.code, fam.name, myName); setLink(l);
    import('qrcode').then((Q) => Q.toDataURL(l, { margin: 1, width: 480 })).then(setQr).catch(() => setQr(undefined));
  }, [invite?.code, cfg, fam.fid]);

  const renew = async () => { try { const { renewInvite } = await import('../lib/family'); await renewInvite(cfg, fam.fid); toast('Invitație nouă — cea veche nu mai funcționează'); } catch (e: any) { toast(e.message || 'Eroare', 'error'); } };
  const share = async () => { try { if (navigator.share) await navigator.share({ title: `Invitație ${fam.name}`, text: `${myName} te invită în Family Hub`, url: link }); else { await navigator.clipboard.writeText(link); toast('Link copiat'); } } catch { /* anulat */ } };
  const leave = async () => {
    if (!confirm('Părăsești familia? Elementele primite dispar de pe acest dispozitiv; ale tale rămân la tine. Copiile deja exportate de celălalt rămân la el.')) return;
    try { const { leaveFamily, forgetFamily } = await import('../lib/family'); await leaveFamily(cfg, fam.fid); update((d) => { forgetFamily(d, me); d.settings.ext = { ...(d.settings.ext || {}), fam: undefined }; }); toast('Ai părăsit familia'); }
    catch (e: any) { toast(e.message || 'Eroare', 'error'); }
  };

  const others = status.members.filter((m) => m !== me);
  const lastSync = localStorage.getItem('pos-fam-sync');

  return (
    <div className="space-y-1">
      <Card>
        <div className="flex items-center justify-between gap-2">
          <div><div className="text-[17px] font-semibold">{fam.name}</div><div className="text-[12px] text-mute">{status.members.length ? `${status.members.length} membri · drepturi egale` : 'Se conectează…'}</div></div>
          {status.error ? <Pill color="#FF453A">eroare</Pill> : status.on ? <Pill color="#30D158">sincronizat</Pill> : <Pill>pornire…</Pill>}
        </div>
        {status.error && <div className="text-[12.5px] text-red mt-2">{status.error}</div>}
        <div className="flex flex-wrap gap-1.5 mt-3">{status.members.map((m) => <Pill key={m} color={m === me ? 'var(--accent)' : undefined}>{status.names[m] || 'Membru'}{m === me ? ' (tu)' : ''}</Pill>)}</div>
        <div className="text-[11.5px] text-mute mt-2">Ultima sincronizare: {lastSync ? new Date(lastSync).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest' }) : 'niciuna încă'}</div>
      </Card>

      <Section title={<span className="flex items-center gap-1.5"><UserPlus size={13} />Invită (link sau QR)</span>}>
        <Card>
          {invite ? (
            <>
              <div className="text-[12.5px] text-mute">Trimite linkul sau arată codul QR. Persoana se conectează cu propriul cont Google, verifică invitația și acceptă. Valabil până la {new Date(invite.expires).toLocaleDateString('ro-RO')}.</div>
              {qr && <img src={qr} alt="Cod QR invitație" className="w-44 h-44 rounded-2xl bg-white p-2 mx-auto my-3" />}
              <div className="flex flex-wrap gap-2"><Btn size="sm" icon={<Share2 size={14} />} onClick={share}>Trimite</Btn><Btn size="sm" icon={<Copy size={14} />} onClick={async () => { await navigator.clipboard.writeText(link); toast('Link copiat'); }}>Copiază</Btn><Btn size="sm" icon={<RefreshCw size={14} />} onClick={renew}>Invitație nouă</Btn></div>
            </>
          ) : <Btn icon={<Link2 size={14} />} onClick={renew}>Generează invitație (7 zile)</Btn>}
          {others.length === 0 && <div className="text-[12px] text-mute mt-2">Încă nu s-a alăturat nimeni.</div>}
        </Card>
      </Section>

      <ShareSettings s={s} me={me} setExt={setExt} />
      <SharedLists s={s} me={me} setExt={setExt} />
      <CommonBudget s={s} me={me} names={status.names} />
      <FamilyAI s={s} me={me} />
      <Profile s={s} setExt={setExt} />

      <Section title="Acces">
        <Card>
          <div className="text-[12.5px] text-mute flex gap-2"><ShieldCheck size={16} className="shrink-0 text-green" />Notițele, greutatea, analizele, datele medicale, cheltuielile și veniturile personale, soldul și ideile de cadouri nu se partajează niciodată. La financiar se poate vedea doar bugetul familiei și creditul ipotecar, dacă le alegi. Grădina are acces separat. Poți revoca oricând; copiile exportate deja de celălalt rămân la el.</div>
          <Btn size="sm" className="mt-3" icon={<LogOut size={14} />} onClick={leave}>Părăsește familia</Btn>
        </Card>
      </Section>
    </div>
  );
}

function ShareSettings({ s, me, setExt }: { s: AppState; me: string; setExt: (p: Record<string, any>) => void }) {
  const toast = useToast();
  const saved: Record<string, FamShareCfg> = s.settings.ext?.famShare || {};
  const [draft, setDraft] = useState<Record<string, FamShareCfg>>(saved);
  const [open, setOpen] = useState<string | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (k: string, p: Partial<FamShareCfg>) => setDraft((d) => ({ ...d, [k]: { ...{ vis: 'off' as FamVis, edit: false }, ...d[k], ...p } }));

  return (
    <Section title="Ce partajez">
      <Card>
        <div className="text-[12.5px] text-mute mb-2">Implicit nimic nu e partajat. Alege pentru fiecare categorie cine vede, ce drepturi are și, opțional, până când. Previzualizează, apoi salvează.</div>
        <div className="divide-y divide-line">
          {FAM_CATS.map((c) => {
            const v = draft[c.k] || { vis: 'off' as FamVis, edit: false };
            const prev = open === c.k ? myItems(s, me, c.k, v.vis === 'off' ? { ...v, vis: 'partner' } : v) : [];
            return (
              <div key={c.k} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><div className="text-[14.5px] font-medium">{c.label}</div><div className="text-[11.5px] text-mute">{c.desc}</div></div>
                  {v.vis !== 'off' && <Pill color={v.edit && !isDerived(c.k, v) ? '#30D158' : '#0A84FF'}>{isDerived(c.k, v) || !v.edit ? 'vizualizare' : 'editare'}</Pill>}
                </div>
                <div className="flex gap-1.5 mt-2">{(['off', 'partner', 'family'] as FamVis[]).map((x) => <button key={x} onClick={() => set(c.k, { vis: x })} className={cx('flex-1 h-9 rounded-xl text-[12.5px] font-medium', v.vis === x ? 'bg-ink text-black' : 'bg-card2 text-mute')}>{VIS_LABEL[x]}</button>)}</div>
                {v.vis !== 'off' && (
                  <div className="mt-2 space-y-2">
                    {c.busy ? (
                      <div className="flex gap-1.5">{(['busy', 'full'] as const).map((m) => <button key={m} onClick={() => set(c.k, { mode: m })} className={cx('flex-1 h-9 rounded-xl text-[12.5px]', (v.mode || 'busy') === m ? 'bg-card2 border border-[var(--accent)]' : 'bg-card2 text-mute')}>{m === 'busy' ? 'Doar „Ocupat”' : 'Evenimentul complet'}</button>)}</div>
                    ) : c.derived ? (
                      <div className="text-[11.5px] text-mute flex items-center gap-1"><Eye size={12} />Celălalt doar vede — modificările se fac doar la tine</div>
                    ) : (
                      <>
                      {c.sums && <div className="flex gap-1.5">{(['sums', 'full'] as const).map((m) => <button key={m} onClick={() => set(c.k, { mode: m })} className={cx('flex-1 h-9 rounded-xl text-[12.5px]', (v.mode || 'sums') === m ? 'bg-card2 border border-[var(--accent)]' : 'bg-card2 text-mute')}>{m === 'sums' ? 'Doar sume (fără descriere)' : 'Cu descriere'}</button>)}</div>}
                      {!isDerived(c.k, v) && <div className="flex gap-1.5">{[false, true].map((e) => <button key={String(e)} onClick={() => set(c.k, { edit: e })} className={cx('flex-1 h-9 rounded-xl text-[12.5px] flex items-center justify-center gap-1', !!v.edit === e ? 'bg-card2 border border-[var(--accent)]' : 'bg-card2 text-mute')}>{e ? <><Pencil size={12} />Vizualizare și editare</> : <><Eye size={12} />Doar vizualizare</>}</button>)}</div>}
                      </>
                    )}
                    <div className="flex items-center gap-2"><span className="text-[12px] text-mute shrink-0">Expiră</span><input type="date" className={cx(inputCls, 'h-9 text-[14px]')} value={v.expires || ''} min={today()} onChange={(e) => set(c.k, { expires: e.target.value || undefined })} />{v.expires && <button className="text-[12px] text-mute" onClick={() => set(c.k, { expires: undefined })}>fără</button>}</div>
                  </div>
                )}
                <button className="text-[12px] text-[var(--accent)] mt-2" onClick={() => setOpen(open === c.k ? null : c.k)}>{open === c.k ? 'Ascunde previzualizarea' : 'Previzualizează ce vede celălalt'}</button>
                {open === c.k && (
                  <div className="mt-1.5 rounded-xl bg-card2 p-2.5 text-[12.5px]">
                    {v.vis === 'off' && <div className="text-mute mb-1">Acum: nimic (Doar eu). Dacă partajezi, ar vedea:</div>}
                    {prev.length ? prev.slice(0, 8).map((it) => <div key={it.id} className="truncate">• {it.title}{it.data.date ? ` · ${it.data.date}${it.data.start ? ' ' + it.data.start : ''}` : ''}</div>) : <div className="text-mute">Niciun element în această categorie.</div>}
                    {prev.length > 8 && <div className="text-mute">… și încă {prev.length - 8}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex gap-2 mt-2">
          <Btn variant="primary" disabled={!dirty} onClick={() => { setExt({ famShare: draft }); toast('Partajarea a fost salvată'); }}>Salvează</Btn>
          {dirty && <Btn onClick={() => setDraft(saved)}>Renunță</Btn>}
        </div>
      </Card>
    </Section>
  );
}

function SharedLists({ s, me, setExt }: { s: AppState; me: string; setExt: (p: Record<string, any>) => void }) {
  const { update } = useStore();
  const share: Record<string, FamShareCfg> = s.settings.ext?.famShare || {};
  const ex: string[] = s.settings.ext?.famExclude || [];
  const mine = FAM_CATS.flatMap((c) => myItems(s, me, c.k, share[c.k]).map((it) => ({ ...it, cfg: share[c.k] })));
  const got = receivedItems(s, me).filter((it) => it.cat !== 'busy');
  const busy = receivedItems(s, me).filter((it) => it.cat === 'busy' && it.data.date >= today()).sort((a, b) => (a.data.date + (a.data.start || '')).localeCompare(b.data.date + (b.data.start || '')));
  const label = (k: string) => FAM_CATS.find((c) => c.k === k)?.label || k;
  const [showMine, setShowMine] = useState(false);
  const famEvents = (s.events || []).filter((e) => e.cat === 'family' && e.date >= today() && e.date <= addDays(today(), 21)).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
  const myName = s.settings.userName || 'Eu';
  const confirm = (id: string) => update((d) => { const e: any = d.events.find((x) => x.id === id); if (!e) return; const c: string[] = e.confirmed || []; e.confirmed = c.includes(myName) ? c.filter((x) => x !== myName) : [...c, myName]; });

  return (
    <>
      <Section title={<span className="flex items-center gap-1.5"><CalendarCheck size={13} />Agenda familiei · 3 săptămâni</span>}>
        <Card>
          {famEvents.length ? famEvents.map((e: any) => {
            const ro = e._fam && e._fam.owner !== me && !e._fam.edit;
            const ok = (e.confirmed || []).includes(myName);
            return (
              <div key={e.id} className="flex items-center gap-2 py-2 border-b border-line last:border-0">
                <div className="min-w-0 flex-1"><div className="text-[14px] truncate">{e.title}</div><div className="text-[11.5px] text-mute">{e.date}{e.start ? ` · ${e.start}` : ''}{e._fam ? ` · de la ${e._fam.ownerName}` : ''}{e.confirmed?.length ? ` · confirmat: ${e.confirmed.join(', ')}` : ''}</div></div>
                {ro ? <Lock size={14} className="text-mute" /> : <Btn size="sm" variant={ok ? 'subtle' : 'primary'} icon={ok ? <Check size={14} /> : undefined} onClick={() => confirm(e.id)}>{ok ? 'Confirmat' : 'Confirm prezența'}</Btn>}
              </div>
            );
          }) : <div className="text-[13px] text-mute">Niciun eveniment de familie în următoarele 3 săptămâni.</div>}
          {busy.length > 0 && <div className="mt-3"><div className="text-[12px] text-mute mb-1">Calendarul partenerului</div>{busy.slice(0, 6).map((b) => <div key={b.id} className="text-[12.5px]">• {b.data.date}{b.data.start ? ` ${b.data.start}–${b.data.end || ''}` : ' toată ziua'} · {b.title} <span className="text-mute">({b.meta?.ownerName})</span></div>)}</div>}
        </Card>
      </Section>

      <Section title="Primite de la familie">
        <Card>
          {got.length ? FAM_CATS.filter((c) => c.k !== 'busy').map((c) => {
            const list = got.filter((g) => g.cat === c.k); if (!list.length) return null;
            return <div key={c.k} className="py-2 border-b border-line last:border-0"><div className="text-[13px] font-medium">{c.label} <span className="text-mute">· {list.length}</span></div>{list.slice(0, 5).map((g) => <div key={g.id} className="text-[12.5px] flex items-center gap-1.5 truncate">{g.meta?.edit ? <Pencil size={11} className="text-green" /> : <Lock size={11} className="text-mute" />}{g.title} <span className="text-mute">· {g.meta?.ownerName}{g.meta?.expires ? ` · până la ${g.meta.expires}` : ''}</span></div>)}</div>;
          }) : <div className="text-[13px] text-mute">Nimic primit încă. Elementele apar în modulele obișnuite (Cumpărături, Sarcini, Agenda…), marcate cu numele celui care le-a partajat.</div>}
          <div className="text-[11.5px] text-mute mt-2 flex items-center gap-3"><span className="flex items-center gap-1"><Pencil size={11} />poți edita</span><span className="flex items-center gap-1"><Lock size={11} />doar vizualizare</span></div>
        </Card>
      </Section>

      <Section title={`Partajate de mine · ${mine.length}`} action={<button className="text-[12px] text-[var(--accent)]" onClick={() => setShowMine(!showMine)}>{showMine ? 'Ascunde' : 'Arată'}</button>}>
        <Card>
          {showMine ? (mine.length ? mine.slice(0, 40).map((it) => (
            <div key={it.cat + it.id} className="flex items-center gap-2 py-1.5 border-b border-line last:border-0"><div className="min-w-0 flex-1 text-[13px] truncate">{it.title} <span className="text-mute">· {label(it.cat)} · {VIS_LABEL[it.cfg.vis]}</span></div><button className="text-[12px] text-mute shrink-0" onClick={() => setExt({ famExclude: [...ex, docIdOf(it.cat, it.id)] })}>Fă privat</button></div>
          )) : <div className="text-[13px] text-mute">Nu partajezi nimic.</div>) : <div className="text-[13px] text-mute">{mine.length ? 'Poți face privat orice element individual.' : 'Nu partajezi nimic încă.'}</div>}
          {ex.length > 0 && <button className="text-[12px] text-[var(--accent)] mt-2" onClick={() => setExt({ famExclude: [] })}>Repune {ex.length} element(e) făcute private</button>}
        </Card>
      </Section>
    </>
  );
}

function CommonBudget({ s, me }: { s: AppState; me: string; names: Record<string, string> }) {
  const m = today().slice(0, 7);
  const hide = s.settings.privacy;
  const money = (n: number) => (hide ? '•••' : lei(n));
  const own = (s.col.shared || []).filter((r) => !r._fam && String(r.date || '').startsWith(m));
  const total = own.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const by: Record<string, number> = {};
  for (const r of own) by[r.paidBy || '—'] = (by[r.paidBy || '—'] || 0) + (Number(r.amount) || 0);
  const theirs = ((s.col.fambudget || []) as any[]).filter((x) => x._fam && x._fam.owner !== me && x.month === m);
  const mort = s.mortgage ? { ...s.mortgage, who: 'tine' } : ((s.col.fammortgage || []) as any[]).find((x) => x._fam && x._fam.owner !== me);
  if (!own.length && !theirs.length && !mort) return null;
  return (
    <Section title="Financiar comun · luna curentă">
      <Card>
        <div className="text-[11.5px] text-mute mb-2">Se vede doar bugetul familiei și creditul ipotecar. Cheltuielile personale rămân private.</div>
        {own.length > 0 && <button className="w-full text-left" onClick={() => go('m/shared')}>
          <div className="text-[12px] text-mute">Bugetul familiei (evidența ta)</div>
          <div className="text-[24px] font-semibold tabular-nums">{money(total)}</div>
          <div className="flex flex-wrap gap-1.5 mt-1">{Object.entries(by).map(([k, v]) => <Pill key={k}>{k}: {money(v)}</Pill>)}</div>
        </button>}
        {theirs.map((b) => <div key={b.id} className="mt-3"><div className="text-[12px] text-mute">Bugetul familiei · de la {b._fam.ownerName}</div><div className="text-[24px] font-semibold tabular-nums">{money(b.total)}</div><div className="flex flex-wrap gap-1.5 mt-1">{Object.entries(b.paid || {}).map(([k, v]) => <Pill key={k}>{k}: {money(Number(v))}</Pill>)}</div></div>)}
        {mort && <div className="mt-3 pt-3 border-t border-line"><div className="text-[12px] text-mute">Credit ipotecar{mort.bank ? ` · ${mort.bank}` : ''}{mort._fam ? ` · de la ${mort._fam.ownerName}` : ''}</div>
          <div className="grid grid-cols-2 gap-2 mt-1 text-[13px]"><div>Rata: <b className="tabular-nums">{money(Number(mort.payment) || 0)}</b></div><div>Rămas: <b className="tabular-nums">{money(Number(mort.remaining) || 0)}</b></div>{mort.paymentDay ? <div>Scadență: ziua {mort.paymentDay}</div> : null}{mort.rate ? <div>Dobândă: {mort.rate}%</div> : null}</div>
        </div>}
      </Card>
    </Section>
  );
}

// ───────────────────────── AI-ul familiei (local, doar date comune) ─────────────────────────

function freeTime(s: AppState, me: string): string {
  const partnerShares = (s.col.fambusy || []).some((x: any) => x._fam && x._fam.owner !== me);
  const busyOf = (date: string) => [
    ...(s.events || []).filter((e) => e.date === date && !e.allDay),
    ...((s.col.fambusy || []) as any[]).filter((e) => e.date === date && !e.allDay),
  ].map((e) => [toMin(e.start || '00:00'), toMin(e.end || e.start || '23:59') || toMin(e.start || '00:00') + 60]);
  const out: string[] = [];
  for (let i = 0; i < 7 && out.length < 4; i++) {
    const d = addDays(today(), i);
    const wd = new Date(d + 'T12:00:00').getDay();
    const workday = s.settings.workDays.includes(wd);
    const from = workday ? Math.max(toMin(s.settings.workEnd) + 60, 17 * 60) : 9 * 60; const to = 22 * 60;
    if ((s.events || []).some((e) => e.date === d && e.allDay) || ((s.col.fambusy || []) as any[]).some((e) => e.date === d && e.allDay)) continue;
    const b = busyOf(d).sort((x, y) => x[0] - y[0]);
    let t = from; if (i === 0) t = Math.max(t, nowMin());
    let found: [number, number] | null = null;
    for (const [x, z] of b) { if (z <= t) continue; if (Math.min(x, to) - t >= 120) { found = [t, Math.min(x, to)]; break; } t = Math.max(t, z); }
    if (!found && to - t >= 120) found = [t, to];
    if (found) out.push(`${fmtDay(d)} ${hm(found[0])}–${hm(found[1])}`);
  }
  const head = partnerShares ? 'Ferestre libere (min. 2 ore) pentru amândoi în următoarele 7 zile:' : 'Partenerul nu partajează calendarul personal, așa că am folosit doar agenda ta și agenda familiei:';
  return out.length ? `${head}\n• ${out.join('\n• ')}` : `${head}\nNicio fereastră de 2 ore găsită.`;
}
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const nowMin = () => { const p = new Intl.DateTimeFormat('ro-RO', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':'); return Math.ceil((Number(p[0]) * 60 + Number(p[1])) / 30) * 30; };
const fmtDay = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('ro-RO', { weekday: 'short', day: 'numeric', month: 'short' });

function lucasSpend(s: AppState): string {
  const rx = /lucas/i;
  const list = (s.col.shared || []).filter((r) => rx.test(String(r.title || '')) || rx.test(String(r.notes || '')));
  if (!list.length) return 'Nu găsesc cheltuieli comune care să-l menționeze pe Lucas. Adaugă „Lucas” în titlul cheltuielii comune ca s-o pot număra.';
  const m = today().slice(0, 7);
  const month = list.filter((r) => String(r.date || '').startsWith(m)).reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const all = list.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  return `Din cheltuielile comune: luna aceasta ${lei(month)}, în total ${lei(all)} (${list.length} cheltuieli).`;
}

function gardenNext(s: AppState): string {
  const ev = (s.events || []).filter((e) => e.cat === 'gradina' && e.date >= today()).sort((a, b) => a.date.localeCompare(b.date))[0];
  const tasks = (s.tasks || []).filter((t) => t.cat === 'gradina' && !t.done);
  if (!ev && !tasks.length) return 'Nu am niciun eveniment sau sarcină pentru Grădină. (Grădina are acces separat — datele vin din aplicația Grădinii, dacă e legată.)';
  return [ev ? `Următorul eveniment: ${ev.title} · ${fmtDay(ev.date)}${ev.start ? ' ' + ev.start : ''}${ev.location ? ' · ' + ev.location : ''}` : 'Niciun eveniment programat.', tasks.length ? `De pregătit (${tasks.length}):\n• ${tasks.slice(0, 6).map((t) => t.title).join('\n• ')}` : 'Nicio sarcină deschisă pentru Grădină.'].join('\n');
}

function FamilyAI({ s, me }: { s: AppState; me: string }) {
  const brand = s.settings.ext?.brand === 'E' ? 'E•AI' : 'P•AI';
  const [q, setQ] = useState(''); const [a, setA] = useState('');
  const presets = useMemo(() => [
    { q: 'Când avem amândoi timp liber?', f: () => freeTime(s, me) },
    { q: 'Cât am cheltuit pentru Lucas?', f: () => lucasSpend(s) },
    { q: 'Ce pregătim pentru următorul eveniment de la Grădină?', f: () => gardenNext(s) },
  ], [s, me]);
  const ask = (text: string) => {
    const t = text.toLowerCase();
    const p = /liber|timp|când/.test(t) ? presets[0] : /lucas|cheltu/.test(t) ? presets[1] : /grădin|gradin|eveniment/.test(t) ? presets[2] : null;
    setA(p ? p.f() : 'Pot răspunde, local, despre timpul liber comun, cheltuielile pentru Lucas și următorul eveniment de la Grădină. Folosesc doar datele comune — nimic nu pleacă din aplicație.');
  };
  return (
    <Section title={<span className="flex items-center gap-1.5"><Sparkles size={13} />Întreabă familia · {brand}</span>}>
      <Card>
        <div className="flex flex-wrap gap-1.5">{presets.map((p) => <button key={p.q} onClick={() => { setQ(p.q); setA(p.f()); }} className="h-8 px-3 rounded-full bg-card2 border border-line text-[12.5px]">{p.q}</button>)}</div>
        <div className="flex gap-2 mt-2"><input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ask(q)} placeholder="Întreabă ceva despre familie…" /><Btn onClick={() => ask(q)}>Întreabă</Btn></div>
        {a && <div className="mt-3 whitespace-pre-line text-[13.5px] rounded-xl bg-card2 p-3">{a}</div>}
        <div className="text-[11px] text-mute mt-2">Răspunsuri calculate local, doar din datele comune (agenda familiei, cheltuieli comune, calendarul partajat).</div>
      </Card>
    </Section>
  );
}

// ───────────────────────── Profil P•OS / E•OS ─────────────────────────

function Profile({ s, setExt }: { s: AppState; setExt: (p: Record<string, any>) => void }) {
  const { update } = useStore();
  const brand = s.settings.ext?.brand === 'E' ? 'E' : 'P';
  const pick = (b: 'P' | 'E') => update((d) => { d.settings.ext = { ...(d.settings.ext || {}), brand: b }; d.settings.accent = b === 'E' ? 'rose' : 'orange'; });
  void setExt;
  return (
    <Section title="Profilul meu pe acest dispozitiv">
      <Card>
        <div className="grid grid-cols-2 gap-2">
          {([['P', 'P•OS', 'Titanium Black · portocaliu și albastru electric · P•AI', '#FF6B00'], ['E', 'E•OS', 'Champagne Luxury · rose gold și verde salvie · E•AI', '#D9A38F']] as const).map(([k, t, d, c]) => (
            <button key={k} onClick={() => pick(k)} className={cx('rounded-2xl p-3 text-left border', brand === k ? 'border-[var(--accent)] bg-card2' : 'border-line')}>
              <div className="text-[17px] font-bold" style={{ color: c }}>{t}</div>
              <div className="text-[11.5px] text-mute mt-0.5">{d}</div>
            </button>
          ))}
        </div>
        <div className="text-[11.5px] text-mute mt-2">Tema, numele asistentului și culoarea se schimbă doar pe acest dispozitiv. Culorile se pot ajusta în Setări → Aspect.</div>
      </Card>
    </Section>
  );
}
