// Support workers can call in sick for a shift only on the day, or from
// 6 pm (Sydney time) the night before. Earlier than that is leave, not sick.
export const SICK_OPENS_HOUR = 18;

const sydneyParts = (now = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
};
const nextDay = (date: string) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };

export function canCallInSick(shiftDate: string, now = new Date()) {
  const { date, hour } = sydneyParts(now);
  if (shiftDate === date) return true;
  return shiftDate === nextDay(date) && hour >= SICK_OPENS_HOUR;
}
