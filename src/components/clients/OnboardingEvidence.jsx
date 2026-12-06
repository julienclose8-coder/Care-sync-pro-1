import React, { useRef, useState } from 'react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Circle, FileDown, Loader2, Paperclip, Upload, X } from 'lucide-react';
import { buildOnboardingPdf, onboardingPdfName } from '@/lib/onboardingPdf';

const OTHER = 'Other evidence';
const ACCEPT = 'application/pdf,image/*,.doc,.docx';

// Evidence on file for each required onboarding document, plus the onboarding PDF.
export default function OnboardingEvidence({ client, onSaved }) {
  const ob = client.onboarding || {};
  const evidence = ob.evidence || [];
  const required = ob.required_documents || [];
  const [busy, setBusy] = useState(''); const [error, setError] = useState('');
  const input = useRef(null); const target = useRef('');

  const save = (next) => api.entities.Client.update(client.id, { onboarding: { ...ob, evidence: next } }).then(onSaved);

  const pick = (document) => { target.current = document; input.current?.click(); };
  const upload = async (event) => {
    const files = Array.from(event.target.files || []); event.target.value = '';
    if (!files.length) return;
    setBusy(target.current); setError('');
    try {
      const added = await Promise.all(files.map(async (file) => ({ document: target.current, name: file.name, file_url: (await api.files.upload(file)).file_url, uploaded_date: new Date().toISOString() })));
      await save([...evidence, ...added]);
    } catch (err) { setError(err.message || 'Upload failed. Please try again.'); }
    finally { setBusy(''); }
  };
  const remove = async (file) => {
    setError('');
    try { await save(evidence.filter((e) => e !== file)); } catch (err) { setError(err.message || 'Unable to remove the file.'); }
  };
  const open = async (file) => {
    const tab = window.open('', '_blank');
    try { const url = await api.files.openUrl(file.file_url); if (tab) tab.location = url; else window.location.href = url; }
    catch (err) { tab?.close(); setError(err.message || 'Unable to open the file.'); }
  };
  const makePdf = async () => {
    setBusy('pdf'); setError('');
    try {
      const me = await api.auth.me().catch(() => ({}));
      const doc = buildOnboardingPdf(client, { preparedBy: me.full_name || me.email || '' });
      const name = onboardingPdfName(client);
      doc.save(name);
      const file = new File([doc.output('blob')], name, { type: 'application/pdf' });
      const { file_url } = await api.files.upload(file);
      await save([...evidence, { document: 'Onboarding record (PDF)', name, file_url, uploaded_date: new Date().toISOString() }]);
    } catch (err) { setError(err.message || 'Unable to create the PDF.'); }
    finally { setBusy(''); }
  };

  const groups = [...required, ...new Set(evidence.map((e) => e.document).filter((d) => !required.includes(d)))];
  if (!groups.includes(OTHER)) groups.push(OTHER);
  const received = required.filter((d) => evidence.some((e) => e.document === d)).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Documents & evidence {required.length > 0 && <span className="font-normal text-muted-foreground">· {received} of {required.length} received</span>}</h3>
        <Button size="sm" variant="outline" onClick={makePdf} disabled={!!busy}>{busy === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />} Onboarding PDF</Button>
      </div>
      <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={upload} />
      <ul className="space-y-2">
        {groups.map((name) => {
          const files = evidence.filter((e) => e.document === name);
          const isRequired = required.includes(name);
          return (
            <li key={name} className="rounded-lg border p-3 space-y-2">
              <div className="flex items-center gap-2">
                {isRequired ? (files.length ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-muted-foreground shrink-0" />) : <Paperclip className="w-4 h-4 text-muted-foreground shrink-0" />}
                <span className="flex-1 text-sm font-medium break-words">{name}</span>
                <Button size="sm" variant="ghost" className="h-7" disabled={!!busy} onClick={() => pick(name)}>{busy === name ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Upload</Button>
              </div>
              {files.map((file, i) => (
                <div key={`${file.file_url}-${i}`} className="flex items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-xs">
                  <button type="button" className="flex-1 truncate text-left text-primary hover:underline" onClick={() => open(file)}>{file.name}</button>
                  <span className="text-muted-foreground shrink-0">{new Date(file.uploaded_date).toLocaleDateString('en-AU')}</span>
                  <button type="button" aria-label={`Remove ${file.name}`} onClick={() => remove(file)} disabled={!!busy}><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">Upload signed forms, plans or IDs as PDFs or photos. "Onboarding PDF" downloads the full record with a sign-off section and keeps a copy here.</p>
    </div>
  );
}
