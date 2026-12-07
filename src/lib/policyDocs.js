// Policies and procedures sort by their number ("2." before "10."), then by title.
export const sortDocs = (docs) => [...docs].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'en', { numeric: true }));

export const matchesSearch = (doc, text) => {
  const q = text.trim().toLowerCase();
  return !q || `${doc.title}\n${doc.content || ''}`.toLowerCase().includes(q);
};

// Adds On the Ball's standard policy manual and procedures (from the
// Policies and Procedures Manual), skipping any title that already exists.
export async function importStandardPolicies(api) {
  const { default: set } = await import('@/data/ontheballPolicies.json');
  const existing = new Set((await api.entities.PolicyDocument.list()).map((d) => d.title.trim().toLowerCase()));
  const missing = set.filter((d) => !existing.has(d.title.trim().toLowerCase()));
  for (const doc of missing) await api.entities.PolicyDocument.create(doc);
  return missing.length;
}
