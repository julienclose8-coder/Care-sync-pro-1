import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { DEFAULT_SUPPORTS } from '@/lib/supportSettings';
import { HOUSE_CHECK_SECTIONS } from '@/lib/hazards';
import { disabilityLibrary } from '@/lib/disabilities';

// Organisation-wide setup, stored in organisations.settings (jsonb):
//   onboarding_questions: [{ id, label, type: 'text'|'long'|'yesno'|'choice', options: [], required }]
//   house_check_sections: [{ title, items: [[key, label], ...] }]   (empty = standard list)
//   support_types: ['Personal Care', ...]                            (empty = standard list)
//   hazard_categories: ['Fire', ...]                                 (older: extra categories)
//   hazard_category_list: [{ key, label }]                           (full list, replaces the above)
//   disability_categories: [{ key, label }], disability_library: [{ key, label, category, needs: [{ label, area }] }]
export const ORG_SETTINGS_KEY = ['org-settings'];

export function useOrgSettings() {
  const { user } = useAuth();
  const orgId = user?.organisation_id;
  const query = useQuery({
    queryKey: [...ORG_SETTINGS_KEY, orgId],
    enabled: !!orgId,
    staleTime: 60_000,
    queryFn: async () => (await api.entities.Organisation.get(orgId))?.settings || {},
  });
  const raw = query.data || {};
  return {
    ...query,
    orgId,
    raw,
    onboardingQuestions: Array.isArray(raw.onboarding_questions) ? raw.onboarding_questions.filter((q) => q?.label) : [],
    houseCheckSections: Array.isArray(raw.house_check_sections) && raw.house_check_sections.some((s) => s?.items?.length) ? raw.house_check_sections : HOUSE_CHECK_SECTIONS,
    supportTypes: Array.isArray(raw.support_types) && raw.support_types.filter(Boolean).length ? raw.support_types.filter(Boolean) : DEFAULT_SUPPORTS,
    hazardCategorySetting: Array.isArray(raw.hazard_category_list) && raw.hazard_category_list.length ? raw.hazard_category_list
      : Array.isArray(raw.hazard_categories) ? raw.hazard_categories.filter(Boolean) : [],
    ...disabilityLibrary(raw),
  };
}

export const slugKey = (text, taken = new Set()) => {
  const base = String(text || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'item';
  let key = base, n = 2;
  while (taken.has(key)) key = `${base}_${n++}`;
  taken.add(key);
  return key;
};
