// Where a visit happens. A shift or request is always one of these.
export const SUPPORT_SETTINGS = { in_home: "In-home", centre_based: "Centre-based" };
// A client's usual setting can also be both.
export const CLIENT_SETTINGS = { ...SUPPORT_SETTINGS, both: "In-home & centre-based" };
export const DEFAULT_SUPPORTS = ["Personal Care", "Domestic Assistance", "Community Access", "Respite", "Transport", "Other"];
export const hasCentre = (setting) => setting === "centre_based" || setting === "both";
export const hasHome = (setting) => setting === "in_home" || setting === "both";
export function supportSetting(record, client) {
  return record?.support_setting || client?.support_setting || ((record?.in_home_support || client?.in_home_support) ? "in_home" : "");
}
export function settingDefaults(client) {
  // centre_id links a client to a day centre; only carried when the clients
  // table has that column (see app-sql/client_centre_link.sql).
  const link = client && "centre_id" in client ? { centre_id: client.centre_id || "" } : {};
  return { support_setting: supportSetting(client), centre_name: client?.centre_name || "", centre_address: client?.centre_address || "", ...link };
}
// Defaults for a single visit (shift or request): a client who has both
// settings has to pick one for each visit.
export function visitDefaults(client) {
  const { centre_id, ...defaults } = settingDefaults(client);
  return defaults.support_setting === "both" ? { ...defaults, support_setting: "" } : defaults;
}
export function supportsForSetting(client, setting, fallback = DEFAULT_SUPPORTS) {
  const configured = (client?.setting_supports?.[setting] || []).map((s) => s.trim()).filter(Boolean);
  return [...new Set(configured.length ? configured : fallback)];
}
export function settingPayload(form) {
  const centre = hasCentre(form.support_setting);
  const link = "centre_id" in form ? { centre_id: centre && form.centre_id ? form.centre_id : "" } : {};
  return { ...link, support_setting: form.support_setting, in_home_support: hasHome(form.support_setting), centre_name: centre ? (form.centre_name || "").trim() : "", centre_address: centre ? (form.centre_address || "").trim() : "", setting_supports: Object.fromEntries(Object.keys(SUPPORT_SETTINGS).map((key) => [key, [...new Set((form.setting_supports?.[key] || []).map((s) => s.trim()).filter(Boolean))]])) };
}
