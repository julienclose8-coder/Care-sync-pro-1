import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { ORG_SETTINGS_KEY, useOrgSettings } from '@/lib/orgSettings';

// Saves part of organisations.settings, keeping everything else as it is.
export function useSaveSettings() {
  const settings = useOrgSettings();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const save = async (patch) => {
    setSaving(true); setMessage('');
    try {
      const fresh = (await api.entities.Organisation.get(settings.orgId))?.settings || {};
      await api.entities.Organisation.update(settings.orgId, { settings: { ...fresh, ...patch } });
      await queryClient.invalidateQueries({ queryKey: ORG_SETTINGS_KEY });
      setMessage('Saved. Changes apply from now on; past records keep what they had.');
    } catch (err) {
      setMessage(err?.response?.data?.error || err.message || 'Unable to save.');
    } finally { setSaving(false); }
  };
  return { settings, save, saving, message };
}
