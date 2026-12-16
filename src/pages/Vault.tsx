import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Unlock, ShieldCheck, Plus, FileText, Eye, Trash2, Download, KeyRound } from 'lucide-react';
import { useStore } from '../lib/store';
import { createVault, unlockVault, storeEncrypted, readEncrypted, deleteEncrypted, vaultSession } from '../lib/vault';
import { daysUntil, fmtDate, today } from '../lib/date';
import { uid } from '../lib/db';
import { PageHeader, Card, Btn, Field, inputCls, Sheet, FormSheet, Row, DaysBadge, Empty, Pill, IconBtn, useToast } from '../components/ui';
import type { VaultItem } from '../lib/types';

const KINDS: Record<VaultItem['kind'], string> = { document: 'Document', garantie: 'Garanție', polita: 'Poliță', contract: 'Contract', act: 'Act de identitate', altele: 'Altele' };

export default function Vault() {
  const { s, update } = useStore();
  const toast = useToast();
  const [key, setKey] = useState<CryptoKey | null>(vaultSession.get());
  const [pass, setPass] = useState(''); const [pass2, setPass2] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ url: string; item: VaultItem } | null>(null);
  const [edit, setEdit] = useState<VaultItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lock = () => { vaultSession.set(null); setKey(null); setPass(''); };

  if (!s.vaultMeta || !key) {
    const creating = !s.vaultMeta;
    return (
      <div>
        <PageHeader title="P•OS Vault" subtitle="Seif digital criptat" backTo="more" />
        <Card className="max-w-md mx-auto">
          <div className="flex flex-col items-center text-center py-4">
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="size-20 rounded-[26px] bg-green/12 text-green grid place-items-center mb-4"><Lock size={34} /></motion.div>
            <div className="text-[20px] font-semibold">{creating ? 'Creează seiful' : 'Seif blocat'}</div>
            <div className="text-[13px] text-mute mt-1 max-w-xs">{creating ? 'Alege o parolă puternică. Documentele se criptează pe dispozitiv cu AES-256. Parola nu se salvează nicăieri și nu poate fi recuperată.' : `${s.vault.length} documente criptate`}</div>
          </div>
          <form onSubmit={async (e) => {
            e.preventDefault(); setErr(''); setBusy(true);
            try {
              if (creating) {
                if (pass.length < 8) throw new Error('Parola trebuie să aibă minimum 8 caractere');
                if (pass !== pass2) throw new Error('Parolele nu coincid');
                const { meta, key: k } = await createVault(pass); update((d) => { d.vaultMeta = meta; }); vaultSession.set(k); setKey(k); toast('Seif creat');
              } else { const k = await unlockVault(pass, s.vaultMeta!); vaultSession.set(k); setKey(k); }
            } catch (x: any) { setErr(x.message); } finally { setBusy(false); setPass(''); setPass2(''); }
          }}>
            <Field label="Parolă"><input type="password" autoComplete={creating ? 'new-password' : 'current-password'} className={inputCls} value={pass} onChange={(e) => setPass(e.target.value)} autoFocus /></Field>
            {creating && <Field label="Confirmă parola"><input type="password" autoComplete="new-password" className={inputCls} value={pass2} onChange={(e) => setPass2(e.target.value)} /></Field>}
            {err && <div className="text-[13px] text-red mb-2">{err}</div>}
            <Btn type="submit" variant="primary" className="w-full" disabled={busy || !pass} icon={creating ? <KeyRound size={16} /> : <Unlock size={16} />}>{busy ? 'Se procesează…' : creating ? 'Creează seiful' : 'Deblochează'}</Btn>
          </form>
        </Card>
      </div>
    );
  }

  const items = [...s.vault].sort((a, b) => (a.expires || '9').localeCompare(b.expires || '9'));
  return (
    <div>
      <PageHeader title="P•OS Vault" subtitle="Deblocat · se blochează automat după 5 minute" backTo="more" actions={<>
        <IconBtn label="Blochează" onClick={lock}><Lock size={17} /></IconBtn>
        <IconBtn label="Adaugă document" active onClick={() => fileRef.current?.click()}><Plus size={18} /></IconBtn>
      </>} />
      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPending(f); e.target.value = ''; }} />
      <Card className="mb-4 !p-4"><div className="flex items-center gap-3"><ShieldCheck size={20} className="text-green" /><div className="text-[13px] text-mute flex-1">Criptare locală AES-256-GCM. Fișierele criptate nu se sincronizează în cloud; sunt incluse în backup-ul JSON (tot criptate).</div></div></Card>
      <div className="space-y-2">
        {items.map((v) => (
          <Row key={v.id}>
            <div className="size-10 rounded-xl bg-card2 grid place-items-center text-green"><FileText size={18} /></div>
            <button className="flex-1 min-w-0 text-left" onClick={() => setEdit(v)}><div className="font-medium truncate">{v.title}</div><div className="text-[12px] text-mute">{KINDS[v.kind]} · {(v.size / 1024).toFixed(0)} KB{v.expires ? ` · expiră ${fmtDate(v.expires, { year: true })}` : ''}</div></button>
            {v.expires && <DaysBadge days={daysUntil(v.expires)} />}
            <IconBtn label="Vezi" onClick={async () => { try { const b = await readEncrypted(key, v.id, v.mime); setPreview({ url: URL.createObjectURL(b), item: v }); } catch (x: any) { toast(x.message, 'error'); } }}><Eye size={16} /></IconBtn>
          </Row>
        ))}
      </div>
      {!items.length && <Empty icon={<Lock size={20} />} title="Seiful este gol" text="Adaugă documente, garanții, polițe RCA/CASCO, contracte (imagini sau PDF)." action={<Btn variant="primary" onClick={() => fileRef.current?.click()}>Adaugă document</Btn>} />}

      <FormSheet open={!!pending} onClose={() => setPending(null)} title="Document nou"
        fields={[{ k: 'title', label: 'Denumire', type: 'text', required: true }, { k: 'kind', label: 'Tip', type: 'select', options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) }, { k: 'expires', label: 'Data expirării (opțional)', type: 'date' }, { k: 'notes', label: 'Notițe', type: 'textarea' }]}
        initial={{ title: pending?.name.replace(/\.[^.]+$/, ''), kind: 'document' }}
        onSave={async (v: any) => { const f = pending!; const id = uid(); await storeEncrypted(key, id, f); update((d) => { d.vault.push({ id, title: v.title, kind: v.kind, expires: v.expires || undefined, notes: v.notes, mime: f.type || 'application/octet-stream', size: f.size, createdAt: today() }); }); }}>
        <div className="text-[12px] text-mute">Fișier: {pending?.name} — va fi criptat înainte de salvare.</div>
      </FormSheet>
      {edit && <FormSheet open onClose={() => setEdit(null)} title="Editează documentul"
        fields={[{ k: 'title', label: 'Denumire', type: 'text', required: true }, { k: 'kind', label: 'Tip', type: 'select', options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) }, { k: 'expires', label: 'Data expirării', type: 'date' }, { k: 'notes', label: 'Notițe', type: 'textarea' }]}
        initial={edit} onDelete={() => { update((d) => { d.vault = d.vault.filter((x) => x.id !== edit.id); }); deleteEncrypted(edit.id); }}
        onSave={(v: any) => update((d) => { Object.assign(d.vault.find((x) => x.id === edit.id)!, { ...v, expires: v.expires || undefined }); })} />}
      <Sheet open={!!preview} onClose={() => { if (preview) URL.revokeObjectURL(preview.url); setPreview(null); }} title={preview?.item.title} wide>
        {preview && (preview.item.mime.startsWith('image/') ? <img src={preview.url} alt="" className="w-full rounded-2xl" /> : <iframe src={preview.url} className="w-full h-[65dvh] rounded-2xl bg-white" title="document" />)}
        {preview && <div className="flex gap-2 mt-3"><Btn icon={<Download size={15} />} onClick={() => { const a = document.createElement('a'); a.href = preview.url; a.download = preview.item.title; a.click(); }}>Descarcă</Btn>{preview.item.notes && <Pill>{preview.item.notes}</Pill>}</div>}
      </Sheet>
      {false && <Trash2 />}
    </div>
  );
}
