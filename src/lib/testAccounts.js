// Logins that are for testing only. These get the floating Preview bar that
// flips between the Admin, Worker and Client screens. Every other admin login
// gets the portal chooser instead. Add or remove emails here (lower case).
export const TEST_ACCOUNT_EMAILS = ['julienclose8@gmail.com'];

export const isTestAccount = (email) => TEST_ACCOUNT_EMAILS.includes((email || '').trim().toLowerCase());

// Which portal an admin picked after signing in. Kept for this browser tab only
// and cleared on sign out, so every new sign in starts at the chooser.
const PORTAL_KEY = 'caresync.portal';
export const readPortal = () => { try { return sessionStorage.getItem(PORTAL_KEY); } catch { return null; } };
export const savePortal = (portal) => { try { portal ? sessionStorage.setItem(PORTAL_KEY, portal) : sessionStorage.removeItem(PORTAL_KEY); } catch { /* storage unavailable */ } };
