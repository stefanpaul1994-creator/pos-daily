import { useEffect, useState } from 'react';
import { GardenTop } from '../components/Overviews';
import { Plus, ExternalLink, Users, FileSignature, UserCheck, Wallet, TrendingUp, TrendingDown, Target, Database, CalendarDays, RefreshCw, LogOut, Link2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { useWeather, wmo } from '../lib/weather';
import { daysUntil, fmtDate, today, zile } from '../lib/date';
import { money, pct, sum } from '../lib/format';
import { openUrl } from '../lib/router';
import { uid } from '../lib/db';
import { PageHeader, Card, IconBtn, Btn, FormSheet, Section, Row, Ring, Pill, Empty, Money, cx, AnimNum } from '../components/ui';
import { WeatherIcon } from '../components/WeatherIcon';
import type { BizEvent, BizTx } from '../lib/types';
import { allBiz } from '../lib/insights';
import { fetchGradinaEvents, gradinaErrorText, gradinaSignIn, gradinaSignOut, gradinaUser } from '../lib/gradina';
import { useToast } from '../components/ui';

const STATUS: Record<string, [string, string]> = { optiune: ['Opțiune', '#8E8E93'], rezervat: ['Rezervat', '#FF6B00'], finalizat: ['Finalizat', '#30D158'], anulat: ['Anulat', '#FF453A'] };

export default function Business() {
  const { s, update } = useStore();
  const P = s.settings.privacy;
  const [sheet, setSheet] = useState<null | { k: 'ev' | 'tx' | 'target'; item?: any }>(null);
  const close = () => setSheet(null);
  const t = today(); const y = t.slice(0, 4); const m = t.slice(0, 7);
  const toast = useToast();
  const [gr, setGr] = useState<{ busy: boolean; err?: string }>({ busy: false });
  const linked = !!s.settings.gradinaLinked;

  async function pull(interactive: boolean) {
    setGr({ busy: true });
    try {
      let u = await gradinaUser();
      if (!u && interactive) u = await gradinaSignIn();
      if (!u) { setGr({ busy: false, err: interactive ? undefined : 'Sesiunea a expirat. Conectează-te din nou.' }); return; }
      const ev = await fetchGradinaEvents();
      update((d) => { d.bizRemote = ev; d.settings.gradinaLinked = true; d.settings.gradinaSync = new Date().toISOString(); d.settings.gradinaEmail = u!.email || undefined; }, { silent: true });
      setGr({ busy: false });
      if (interactive) toast(`Preluate ${ev.length} evenimente din Grădină`);
    } catch (e) { setGr({ busy: false, err: gradinaErrorText(e) }); }
  }
  async function unlink() {
    await gradinaSignOut().catch(() => {});
    update((d) => { d.bizRemote = []; d.settings.gradinaLinked = false; d.settings.gradinaSync = undefined; d.settings.gradinaEmail = undefined; });
  }
  useEffect(() => {
    if (!linked) return;
    const stale = !s.settings.gradinaSync || Date.now() - new Date(s.settings.gradinaSync).getTime() > 10 * 60000;
    if (stale && navigator.onLine) pull(false);
    const h = () => pull(false);
    window.addEventListener('pos:refresh', h);
    return () => window.removeEventListener('pos:refresh', h);
  }, [linked]);

  const active = allBiz(s).filter((b) => b.status !== 'anulat');
  const upcoming = active.filter((b) => b.date >= t).sort((a, b) => a.date.localeCompare(b.date));
  const next = upcoming[0];
  const yearEv = active.filter((b) => b.date.startsWith(y));
  const monthEv = active.filter((b) => b.date.startsWith(m));
  const advToCollect = sum(upcoming, (b) => Math.max(0, (b.advanceDue || 0) - (b.advancePaid || 0)));
  const firm = upcoming.filter((b) => b.status === 'rezervat' || !b.source);
  const unsigned = firm.filter((b) => !b.contractSigned);
  const staff = firm.filter((b) => !b.staffConfirmed);
  // încasările se contorizează după data plății (evenimentele din Grădină au fiecare plată cu data ei)
  const remotePaid = sum((s.bizRemote || []).filter((b) => b.status !== 'anulat').flatMap((b) => b.payments || []).filter((p) => p.date.startsWith(y)), (p) => p.amount);
  const localEv = s.biz.filter((b) => b.status !== 'anulat' && b.date.startsWith(y));
  const income = remotePaid + sum(localEv, (b) => (b.advancePaid || 0) + (b.paid || 0)) + sum(s.bizTx.filter((x) => x.type === 'income' && x.date.startsWith(y)), (x) => x.amount);
  const expenses = sum(s.bizTx.filter((x) => x.type === 'expense' && x.date.startsWith(y)), (x) => x.amount);
  const contracted = sum(yearEv, (b) => b.total || 0);
  const profit = Math.max(contracted, income) - expenses;
  const garden = s.locations.find((l) => /movili/i.test(l.name));
  const wx = useWeather(garden);

  return (
    <div>
      <PageHeader bare title="Grădina cu Trandafiri" subtitle="Business · Movilița, Ialomița" backTo="more" actions={<>
        <IconBtn label="Deschide aplicația Grădinii" onClick={() => openUrl(s.settings.gradinaUrl)}><ExternalLink size={17} /></IconBtn>
        <IconBtn label="Eveniment nou" active onClick={() => setSheet({ k: 'ev' })}><Plus size={18} /></IconBtn>
      </>} />
      <GardenTop />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Card className="col-span-2" onClick={next ? () => (next.source ? openUrl(s.settings.gradinaUrl) : setSheet({ k: 'ev', item: next })) : undefined}>
          <div className="text-[12px] text-mute uppercase tracking-wider">Următorul eveniment</div>
          {next ? <>
            <div className="text-[22px] font-semibold mt-1 truncate">{next.title}{next.client ? '' : ''}</div>
            <div className="text-[14px] text-mute">{fmtDate(next.date, { weekday: true, year: true })}{next.client ? ` · ${next.client}` : ''}</div>
            <div className="flex gap-6 mt-3">
              <div><div className="num text-[30px] font-semibold text-[var(--accent)] leading-none"><AnimNum value={daysUntil(next.date)} /></div><div className="text-[11px] text-mute">zile rămase</div></div>
              <div><div className="num text-[30px] font-semibold leading-none">{next.guests ?? '—'}</div><div className="text-[11px] text-mute">invitați</div></div>
            </div>
          </> : <div className="text-mute mt-2">Niciun eveniment viitor.</div>}
        </Card>
        <Card><div className="text-[12px] text-mute flex items-center gap-1"><CalendarDays size={13} />Luna aceasta</div><div className="num text-[28px] font-semibold">{monthEv.length}</div><div className="text-[11px] text-mute">evenimente · {yearEv.length} în {y} · {active.filter((b) => b.date.startsWith(String(+y + 1))).length} în {+y + 1}</div></Card>
        <Card><div className="text-[12px] text-mute flex items-center gap-1"><Wallet size={13} />Avansuri de încasat</div><Money value={advToCollect} className="text-[22px] font-semibold" /></Card>
        <Card><div className="text-[12px] text-mute flex items-center gap-1"><FileSignature size={13} />Contracte nesemnate</div><div className={cx('num text-[28px] font-semibold', unsigned.length > 0 && 'text-orange')}>{unsigned.length}</div></Card>
        <Card><div className="text-[12px] text-mute flex items-center gap-1"><UserCheck size={13} />Personal de confirmat</div><div className={cx('num text-[28px] font-semibold', staff.length > 0 && 'text-orange')}>{staff.length}</div></Card>
        <Card className="col-span-2" onClick={() => setSheet({ k: 'target' })}>
          <div className="flex items-center gap-4">
            <Ring value={s.settings.bizTarget ? pct(income, s.settings.bizTarget) : 0} size={84} stroke={9}><Target size={20} className="text-[var(--accent)]" /></Ring>
            <div className="flex-1 grid grid-cols-3 gap-2">
              <div><div className="text-[11px] text-mute flex items-center gap-1"><TrendingUp size={11} />Încasări {y}</div><div className="num text-[15px] font-semibold">{money(income, P)}</div></div>
              <div><div className="text-[11px] text-mute flex items-center gap-1"><TrendingDown size={11} />Cheltuieli</div><div className="num text-[15px] font-semibold">{money(expenses, P)}</div></div>
              <div><div className="text-[11px] text-mute">Profit estimat</div><div className="num text-[15px] font-semibold text-green">{money(profit, P)}</div></div>
              <div className="col-span-3 text-[12px] text-mute">{s.settings.bizTarget ? `Obiectiv anual ${money(s.settings.bizTarget, P)} · ${Math.round(pct(income, s.settings.bizTarget))}% atins` : 'Apasă pentru a seta obiectivul anual'}</div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-x-4">
        <Section title="Evenimente viitoare" action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'ev' })}>Eveniment</Btn>}>
          <div className="space-y-2">{upcoming.map((b) => {
            const w = wx.data?.daily.find((d) => d.date === b.date);
            return (
              <Row key={b.id} onClick={() => (b.source ? openUrl(s.settings.gradinaUrl) : setSheet({ k: 'ev', item: b }))}>
                <div className="text-center w-12 shrink-0"><div className="num text-[20px] font-semibold leading-none">{b.date.slice(8)}</div><div className="text-[10px] text-mute uppercase">{fmtDate(b.date).split(' ')[1]}</div></div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{b.title}{b.client ? <span className="text-mute font-normal"> · {b.client}</span> : null}</div>
                  <div className="text-[12px] text-mute flex gap-2 flex-wrap items-center"><span className="flex items-center gap-0.5"><Users size={11} />{b.guests ?? '—'}</span>{b.total ? <span>{money(b.total, P)}</span> : null}{b.source && b.paid ? <span className="text-green">încasat {money(b.paid, P)}</span> : null}{b.source && <span className="text-blue">Grădina</span>}{!b.contractSigned && b.status !== 'optiune' && <span className="text-orange">contract nesemnat</span>}{!b.staffConfirmed && <span className="text-yellow">personal neconfirmat</span>}</div>
                </div>
                {w && <div className="flex flex-col items-center text-[11px] num"><WeatherIcon code={w.code} size={18} /><span>{Math.round(w.max)}° · {w.precipProb}%</span></div>}
                <Pill color={STATUS[b.status][1]}>{b.source && b.rawStatus === 'cerere' ? 'Cerere' : b.source && b.rawStatus === 'asteptare' ? 'În așteptare' : STATUS[b.status][0]}</Pill>
              </Row>
            );
          })}{!upcoming.length && <Empty title="Niciun eveniment viitor" />}</div>
          {upcoming.some((b) => daysUntil(b.date) <= 16) && !garden && <div className="text-[12px] text-mute mt-2">Adaugă Movilița în locațiile meteo pentru prognoză.</div>}
          {wx.data && upcoming.some((b) => daysUntil(b.date) <= 15) && <div className="text-[11px] text-mute mt-2">Prognoza Open-Meteo pentru Movilița (disponibilă pentru următoarele 16 zile).</div>}
        </Section>

        <div>
          <Section title="Încasări & cheltuieli" action={<Btn size="sm" icon={<Plus size={14} />} onClick={() => setSheet({ k: 'tx' })}>Tranzacție</Btn>}>
            <div className="space-y-1.5">{[...s.bizTx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map((x) => (
              <Row key={x.id} className="!py-2.5" onClick={() => setSheet({ k: 'tx', item: x })}><div className="flex-1"><div className="text-[14px]">{x.title}</div><div className="text-[11.5px] text-mute">{fmtDate(x.date, { year: true })}</div></div><span className={cx('num', x.type === 'income' && 'text-green')}>{x.type === 'income' ? '+' : '−'}{money(x.amount, P)}</span></Row>
            ))}{!s.bizTx.length && <div className="text-[13px] text-mute px-1">Avansurile și plățile evenimentelor se contorizează automat din fișa evenimentului.</div>}</div>
          </Section>
          <Section title="Conexiune aplicație Grădina">
            <Card>
              <div className="flex items-start gap-3"><Database size={18} className={cx('mt-0.5', linked ? 'text-green' : 'text-orange')} /><div className="flex-1 text-[13px] text-mute">
                {linked
                  ? <>Conectat{s.settings.gradinaEmail ? <> ca <span className="text-ink">{s.settings.gradinaEmail}</span></> : null}. {(s.bizRemote || []).length} evenimente preluate (doar citire). Ultima sincronizare: <span className="num text-ink">{s.settings.gradinaSync ? fmtDate(s.settings.gradinaSync.slice(0, 10)) + ' ' + new Date(s.settings.gradinaSync).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' }) : '—'}</span>. Evenimentele se modifică în aplicația Grădinii.</>
                  : <>Preia automat evenimentele, invitații, plățile, contractele și personalul din aplicația Grădinii (proiect <span className="num text-ink">gradina-cu-trandafiri-c2768</span>). Te conectezi cu contul Google de administrator; P•OS doar citește, nu modifică nimic.</>}
              </div></div>
              {gr.err && <div className="text-[12.5px] text-red mt-2">{gr.err}</div>}
              <div className="flex gap-2 mt-3 flex-wrap">
                {linked
                  ? <><Btn size="sm" variant="primary" icon={<RefreshCw size={14} className={gr.busy ? 'animate-spin' : ''} />} onClick={() => pull(true)}>{gr.busy ? 'Se sincronizează…' : 'Sincronizează'}</Btn><Btn size="sm" icon={<LogOut size={14} />} onClick={unlink}>Deconectează</Btn></>
                  : <Btn size="sm" variant="primary" icon={<Link2 size={14} />} onClick={() => pull(true)}>{gr.busy ? 'Se conectează…' : 'Conectează cu Google'}</Btn>}
                <Btn size="sm" icon={<ExternalLink size={14} />} onClick={() => openUrl(s.settings.gradinaUrl)}>Deschide aplicația</Btn>
              </div>
              <div className="text-[11.5px] text-mute mt-2">Sumele de încasat se calculează în aplicația Grădinii; aici apar plățile deja înregistrate.</div>
            </Card>
          </Section>
        </div>
      </div>

      <FormSheet open={sheet?.k === 'ev'} onClose={close} title={sheet?.item ? 'Fișa evenimentului' : 'Eveniment nou'}
        fields={[
          { k: 'title', label: 'Eveniment', type: 'text', required: true, placeholder: 'ex. Botez, Nuntă' }, { k: 'client', label: 'Client', type: 'text' }, { k: 'phone', label: 'Telefon', type: 'text' },
          { k: 'date', label: 'Data', type: 'date', required: true }, { k: 'guests', label: 'Număr invitați', type: 'number' },
          { k: 'status', label: 'Status', type: 'select', options: Object.entries(STATUS).map(([value, [label]]) => ({ value, label })) },
          { k: 'total', label: 'Valoare totală (lei)', type: 'number' }, { k: 'advanceDue', label: 'Avans stabilit (lei)', type: 'number' }, { k: 'advancePaid', label: 'Avans încasat (lei)', type: 'number' }, { k: 'paid', label: 'Alte încasări (lei)', type: 'number' },
          { k: 'contractSigned', label: 'Contract semnat', type: 'toggle' }, { k: 'staffConfirmed', label: 'Personal confirmat', type: 'toggle' }, { k: 'notes', label: 'Notițe', type: 'textarea' },
        ]}
        initial={sheet?.item || { status: 'rezervat', date: t, contractSigned: false, staffConfirmed: false }}
        onDelete={sheet?.item ? () => update((d) => { d.biz = d.biz.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.biz.find((x) => x.id === sheet.item.id)!, v); else d.biz.push({ ...(v as BizEvent), id: uid() }); })}>
        {sheet?.item?.date && daysUntil(sheet.item.date) >= 0 && <div className="text-[12px] text-mute">Mai sunt {zile(daysUntil(sheet.item.date))} până la eveniment.{wx.data?.daily.find((d) => d.date === sheet.item.date) ? ` Prognoză: ${wmo(wx.data.daily.find((d) => d.date === sheet.item.date)!.code).label.toLowerCase()}.` : ''}</div>}
      </FormSheet>
      <FormSheet open={sheet?.k === 'tx'} onClose={close} title={sheet?.item ? 'Editează tranzacția' : 'Tranzacție business'}
        fields={[{ k: 'type', label: 'Tip', type: 'select', options: [{ value: 'expense', label: 'Cheltuială' }, { value: 'income', label: 'Încasare' }] }, { k: 'title', label: 'Descriere', type: 'text', required: true }, { k: 'amount', label: 'Sumă (lei)', type: 'number', required: true }, { k: 'date', label: 'Data', type: 'date', required: true }]}
        initial={sheet?.item || { type: 'expense', date: t }}
        onDelete={sheet?.item ? () => update((d) => { d.bizTx = d.bizTx.filter((x) => x.id !== sheet.item.id); }) : undefined}
        onSave={(v: any) => update((d) => { if (sheet?.item) Object.assign(d.bizTx.find((x) => x.id === sheet.item.id)!, v); else d.bizTx.push({ ...(v as BizTx), id: uid() }); })} />
      <FormSheet open={sheet?.k === 'target'} onClose={close} title="Obiectiv anual" fields={[{ k: 'bizTarget', label: `Obiectiv încasări ${y} (lei)`, type: 'number' }]} initial={{ bizTarget: s.settings.bizTarget }}
        onSave={(v: any) => update((d) => { d.settings.bizTarget = v.bizTarget || undefined; })} />
    </div>
  );
}
