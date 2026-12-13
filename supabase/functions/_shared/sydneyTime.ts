// Shift dates and times are Sydney wall-clock times. These turn them into real
// instants (milliseconds), handling daylight saving.
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

const offsetAt = (epoch: number) => {
  const p = Object.fromEntries(fmt.formatToParts(new Date(epoch)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(epoch / 1000) * 1000;
};

export function sydneyEpoch(date: string, time: string) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = String(time || '00:00').split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h || 0, mi || 0);
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}

export function sydneyDate(epoch = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(epoch));
}

export const shiftTimes = (shift: { date: string; start_time: string; end_time: string }) => {
  const start = sydneyEpoch(shift.date, shift.start_time);
  let end = sydneyEpoch(shift.date, shift.end_time);
  if (end <= start) end += 24 * 3600 * 1000; // overnight
  return { start, end };
};

export const clockText = (epoch: number) => new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', minute: '2-digit' }).format(new Date(epoch));
