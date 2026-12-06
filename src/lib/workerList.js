const norm = (email) => (email || '').trim().toLowerCase();

// One list of everyone who can be rostered:
// - people with a login (profiles) who aren't admins,
// - admins who also work shifts: an admin whose email is on a record under
//   Workers is listed under their login, so shifts show in their Support
//   Worker portal,
// - worker records that don't have a login yet.
// A worker record whose email already has a login is left out (no duplicates).
export function buildWorkerList(users = [], records = []) {
  const recordEmails = new Set(records.map((r) => norm(r.email)).filter(Boolean));
  const loginEmails = new Set(users.map((u) => norm(u.email)).filter(Boolean));
  const withLogin = users.map((u) =>
    u.role === 'admin' && recordEmails.has(norm(u.email))
      ? { ...u, role: 'worker', is_admin: true, worker_source: 'user' }
      : { ...u, worker_source: 'user' });
  const recordsOnly = records
    .filter((r) => !r.email || !loginEmails.has(norm(r.email)))
    .map((r) => ({ ...r, role: 'worker', worker_source: 'profile' }));
  return [...withLogin, ...recordsOnly];
}
