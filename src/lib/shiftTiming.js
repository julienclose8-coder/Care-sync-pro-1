// Shift timing helpers for the support worker home screen. All times are
// Sydney time, matching the server's clock-in rules.

// The clock-on card moves to the top of the home screen this many minutes
// before the shift starts.
export const CLOCK_ON_LEAD_MINUTES = 15;

export function sydneyNow(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMinutes = (t) => {
  const [h, m] = String(t || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const dayDiff = (from, to) => Math.round((new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 86400000);

// Minutes from now until the shift starts (negative once it has started).
export function minutesUntilStart(shift, now = sydneyNow()) {
  return dayDiff(now.date, shift.date) * 1440 + toMinutes(shift.start_time) - now.minutes;
}

const endMinutes = (shift) => {
  const start = toMinutes(shift.start_time);
  const end = toMinutes(shift.end_time);
  return end > start ? end : end + 1440; // overnight shifts end the next day
};

// The shift the worker should act on right now: one they are clocked on to,
// or one on today's roster whose clock-on time has arrived and has not ended.
export function shiftToActOn(shifts, now = sydneyNow()) {
  const active = shifts.find((s) => s.clock_in && !s.clock_out && !s.needs_replacement);
  if (active) return active;
  return shifts.find((s) => s.date === now.date && !s.clock_in && !s.needs_replacement
    && toMinutes(s.start_time) - CLOCK_ON_LEAD_MINUTES <= now.minutes && now.minutes < endMinutes(s)) || null;
}

// "in 25 min", "in 3 h 10 min", "tomorrow", "in 4 days"
export function startsIn(shift, now = sydneyNow()) {
  const mins = minutesUntilStart(shift, now);
  if (mins <= 0) return 'now';
  const days = dayDiff(now.date, shift.date);
  if (days === 0 || mins < 720) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `in ${h ? `${h} h ` : ''}${m || !h ? `${m} min` : ''}`.trim();
  }
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

// Minutes since the shift's rostered finish (negative before it). Handles overnight shifts.
export function minutesPastEnd(shift, now = sydneyNow()) {
  const length = endMinutes(shift) - toMinutes(shift.start_time);
  return -minutesUntilStart(shift, now) - length;
}

export const formatMinutes = (mins) => {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
};
