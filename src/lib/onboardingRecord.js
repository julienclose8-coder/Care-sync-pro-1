import { api } from '@/api/client';
import { buildOnboardingPdf, onboardingPdfName } from '@/lib/onboardingPdf';

// Makes the onboarding PDF for a client, keeps a copy in their onboarding
// evidence, and (optionally) downloads it. Returns the updated client.
export async function saveOnboardingPdf(client, { download = true } = {}) {
  const me = await api.auth.me().catch(() => ({}));
  const doc = buildOnboardingPdf(client, { preparedBy: me.full_name || me.email || '' });
  const name = onboardingPdfName(client);
  if (download) doc.save(name);
  const { file_url } = await api.files.upload(new File([doc.output('blob')], name, { type: 'application/pdf' }));
  const onboarding = client.onboarding || {};
  const evidence = [...(onboarding.evidence || []), { document: 'Onboarding record (PDF)', name, file_url, uploaded_date: new Date().toISOString() }];
  return api.entities.Client.update(client.id, { onboarding: { ...onboarding, evidence } });
}
