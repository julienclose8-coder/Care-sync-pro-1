// SCHADS Award (MA000100) rules for rostering and pay, shared by the app and the
// `api` Edge Function. Plain JavaScript with no imports so both can load it.
//
// Source: Fair Work Commission consolidated award, amendments to 1 December 2026
// (PR814259). Dollar amounts are from 1 July 2026. Update AWARD each 1 July and
// NSW_PUBLIC_HOLIDAYS each year (https://www.nsw.gov.au/about-nsw/public-holidays).

export const AWARD = {
  casualLoading: 0.25, // cl 10.4
  minimumEngagementHours: 2, // cl 10.5(b): disability services work, part-time and casual
  saturday: 1.5, // cl 26.1
  sunday: 2.0,
  publicHoliday: 2.5, // cl 34.2
  afternoonLoading: 0.125, // cl 29.3(a)
  nightLoading: 0.15, // cl 29.3(b)
  overtimeFirstTwoHours: 1.5, // cl 28.1
  overtimeAfterTwoHours: 2.0,
  overtimeSunday: 2.0,
  overtimePublicHoliday: 2.5,
  dailyOvertimeHours: 10, // cl 28.1(b)(ii)
  sleepoverShiftOvertimeHours: 12, // cl 28.1(b)(iii)
  weeklyOrdinaryHours: 38, // cl 28.1(b)(i)
  minBreakHours: 10, // cl 25.4(a)
  minBreakNextToSleepoverHours: 8, // cl 25.4(b), by agreement
  maxWorkDaysPerWeek: 5, // cl 25.3: two full days off each week
  brokenShiftOneBreak: 21.81, // cl 20.12(a)
  brokenShiftTwoBreaks: 28.87, // cl 20.12(b)
  brokenShiftSpanHours: 12, // cl 25.6(f)
  sleepoverAllowance: 62.87, // cl 25.7(d): 4.9% of the standard rate
  sleepoverAdjoiningMinimumHours: 4, // cl 25.7(f)
  sleepoverDisturbedMinimumMinutes: 60, // cl 25.7(e)
  cancellationWindowDays: 7, // cl 25.5(f)(i)
  makeUpNoticeHours: 12, // cl 25.5(f)(v)
  rosterPostDays: 14, // cl 25.5(a)
  rosterChangeNoticeDays: 7, // cl 25.5(d)
};

// cl 20.7: $1.05/km from 1 Sep 2026 to 28 Feb 2027, otherwise $1.01/km.
export const vehicleRatePerKm = (date) => (date >= '2026-09-01' && date <= '2027-02-28' ? 1.05 : 1.01);

// NSW public holidays, from the NSW Government list (checked 9 Dec 2026).
// Bank Holiday is not a public holiday and is left out.
export const NSW_PUBLIC_HOLIDAYS = {
  '2026-01-01': "New Year's Day", '2026-01-26': 'Australia Day', '2026-04-03': 'Good Friday',
  '2026-04-04': 'Easter Saturday', '2026-04-05': 'Easter Sunday', '2026-04-06': 'Easter Monday',
  '2026-04-25': 'Anzac Day', '2026-04-27': 'Anzac Day (additional day)', '2026-06-08': "King's Birthday",
  '2026-10-05': 'Labour Day', '2026-12-25': 'Christmas Day', '2026-12-26': 'Boxing Day',
  '2026-12-28': 'Boxing Day (additional day)',
  '2027-01-01': "New Year's Day", '2027-01-26': 'Australia Day', '2027-03-26': 'Good Friday',
  '2027-03-27': 'Easter Saturday', '2027-03-28': 'Easter Sunday', '2027-03-29': 'Easter Monday',
  '2027-04-25': 'Anzac Day', '2027-04-26': 'Anzac Day (additional day)', '2027-06-14': "King's Birthday",
  '2027-10-04': 'Labour Day', '2027-12-25': 'Christmas Day', '2027-12-26': 'Boxing Day',
  '2027-12-27': 'Christmas Day (additional day)', '2027-12-28': 'Boxing Day (additional day)',
};
export const PUBLIC_HOLIDAYS_LOADED_TO = '2027-12-31';

export const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full-time' },
  { value: 'part_time', label: 'Part-time' },
  { value: 'casual', label: 'Casual' },
];
export const isPermanent = (type) => type === 'full_time' || type === 'part_time';

const MIN = 60000;
const DAY = 86400000;
const round2 = (n) => Math.round(n * 100) / 100;
const toMs = (date, time) => Date.parse(`${date}T${time || '00:00'}:00Z`);
const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const dow = (ms) => new Date(ms).getUTCDay(); // 0 Sunday … 6 Saturday
const minuteOfDay = (ms) => Math.floor((ms % DAY) / MIN);
const weekStart = (date) => {
  const ms = toMs(date);
  return isoDate(ms - ((dow(ms) + 6) % 7) * DAY);
};
const hoursText = (minutes) => `${round2(minutes / 60)} hrs`;
const pct = (mult) => `${Math.round(mult * 1000) / 10}%`;
const money = (n) => `$${(Math.round(n * 100) / 100).toFixed(2)}`;

// A shift's worked window. Times after midnight roll into the next day.
export function shiftWindow(shift, { actual = false } = {}) {
  const startTime = (actual && shift.clock_in) || shift.start_time;
  const endTime = (actual && shift.clock_out) || shift.end_time;
  const start = toMs(shift.date, startTime);
  let end = toMs(shift.date, endTime);
  if (end <= start) end += DAY;
  return { start, end };
}

// The sleep period of a sleepover shift, inside the shift's window.
export function sleepWindow(shift, window = shiftWindow(shift)) {
  if (!shift.is_sleepover || !shift.sleep_start || !shift.sleep_end) return null;
  for (const offset of [0, DAY, -DAY]) {
    const start = toMs(shift.date, shift.sleep_start) + offset;
    let end = toMs(shift.date, shift.sleep_end) + offset;
    if (end <= start) end += DAY;
    const s = Math.max(start, window.start), e = Math.min(end, window.end);
    if (e > s) return { start: s, end: e };
  }
  return null;
}

// cl 29.2 / 25.6(e): loading for a period of work that starts on a weekday.
function shiftLoading(start, end, broken) {
  const day = dow(start);
  if (day === 0 || day === 6) return { rate: 0, label: '' };
  const startsBefore6 = minuteOfDay(start) < 360;
  const endDayOffset = Math.floor(end / DAY) - Math.floor(start / DAY);
  const endMinute = minuteOfDay(end);
  const finishesAfterMidnight = endDayOffset > 1 || (endDayOffset === 1 && endMinute > 0);
  if (finishesAfterMidnight || (startsBefore6 && !broken)) return { rate: AWARD.nightLoading, label: 'night shift' };
  if (endDayOffset === 1 || endMinute > 20 * 60) return { rate: AWARD.afternoonLoading, label: 'afternoon shift' };
  return { rate: 0, label: '' };
}

const dayKind = (ms) => {
  const date = isoDate(ms);
  if (NSW_PUBLIC_HOLIDAYS[date]) return 'ph';
  const d = dow(ms);
  return d === 6 ? 'sat' : d === 0 ? 'sun' : 'weekday';
};

// Shift times are Sydney wall-clock times; cancelled_at is a real timestamp.
const sydneyOffsetMs = (ms) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) - Math.floor(ms / MIN) * MIN;
};
export const shiftStartUtc = (shift) => {
  const local = shiftWindow(shift).start;
  return local - sydneyOffsetMs(local - sydneyOffsetMs(local));
};

// Who gets paid for a cancelled shift (cl 25.5(f)): permanent staff whose
// shift was cancelled within 7 days of its start, unless make-up time or other
// work was given instead.
export function cancellationPayable(shift, employmentType) {
  if (shift.status !== 'cancelled' || !shift.worker_id || !shift.cancelled_at) return false;
  if (!isPermanent(employmentType)) return false;
  if (['make_up', 'other_work', 'not_payable'].includes(shift.cancellation_pay)) return false;
  const notice = shiftStartUtc(shift) - Date.parse(shift.cancelled_at);
  return notice < AWARD.cancellationWindowDays * DAY;
}
// Hours between the cancellation (or now, if not cancelled yet) and the shift's start.
export function cancellationNoticeHours(shift, now = Date.now()) {
  if (!shift?.date || !shift.start_time) return null;
  return round2((shiftStartUtc(shift) - (shift.cancelled_at ? Date.parse(shift.cancelled_at) : now)) / 3600000);
}

// Pay for one worker's shifts under the award.
// rates: { hourly_pay_rate, saturday_rate, sunday_rate, sleepover_flat_rate, overtime_rate, employment_type }
// hourly_pay_rate is the ordinary (permanent) rate; casuals get the 25% loading on top.
export function awardPay(shifts, rates = {}) {
  const base = Number(rates.hourly_pay_rate) || 0;
  const type = rates.employment_type || '';
  const casual = type === 'casual';
  const loading = casual ? AWARD.casualLoading : 0;
  const warnings = new Set();
  if (!type) warnings.add('Set this worker’s employment type (full-time, part-time or casual) so casual loading and cancellation pay are right.');

  const worked = (shifts || []).filter((s) => s.status === 'completed' && s.clock_in && s.clock_out);
  const cancelledPaid = (shifts || []).filter((s) => cancellationPayable(s, type));

  // A group shift (e.g. 1:3) has one record per client but is worked once.
  const seen = new Set();
  const items = [];
  for (const s of [...worked.map((s) => ({ s, cancelled: false })), ...cancelledPaid.map((s) => ({ s, cancelled: true }))]) {
    const window = shiftWindow(s.s, { actual: !s.cancelled });
    const key = `${window.start}-${window.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ shift: s.s, cancelled: s.cancelled, window });
  }
  items.sort((a, b) => a.window.start - b.window.start);

  // Periods of work: a sleepover's sleep time is removed from its window.
  const periods = [];
  for (const item of items) {
    const sleep = sleepWindow(item.shift, item.window);
    const parts = sleep
      ? [{ start: item.window.start, end: sleep.start }, { start: sleep.end, end: item.window.end }].filter((p) => p.end > p.start)
      : [item.window];
    parts.forEach((p) => periods.push({ ...p, item, date: item.shift.date }));
  }

  // Broken shifts (cl 25.6): non-sleepover periods on the same day, less than 10 hours apart.
  const byDate = new Map();
  for (const p of periods) {
    if (p.item.shift.is_sleepover) continue;
    if (!byDate.has(p.date)) byDate.set(p.date, []);
    byDate.get(p.date).push(p);
  }
  const brokenDays = [];
  for (const [date, list] of byDate) {
    list.sort((a, b) => a.start - b.start);
    const merged = [];
    for (const p of list) {
      const last = merged[merged.length - 1];
      if (last && p.start <= last.end) last.end = Math.max(last.end, p.end);
      else merged.push({ start: p.start, end: p.end });
    }
    const gaps = merged.slice(1).map((p, i) => p.start - merged[i].end);
    const breaks = gaps.filter((g) => g < AWARD.minBreakHours * 3600000).length;
    if (breaks > 0) {
      brokenDays.push({ date, breaks, spanEnd: merged[0].start + AWARD.brokenShiftSpanHours * 3600000 });
      list.forEach((p) => { p.broken = true; });
      if (breaks > 2) warnings.add(`${date}: more than 2 unpaid breaks in one day is not allowed for a broken shift.`);
    }
  }
  const brokenOn = new Map(brokenDays.map((d) => [d.date, d]));

  // Walk the worked minutes in order, splitting ordinary time from overtime.
  const buckets = new Map(); // label -> { minutes, amount }
  const add = (label, minutes, amount) => {
    const b = buckets.get(label) || { minutes: 0, amount: 0 };
    b.minutes += minutes; b.amount += amount;
    buckets.set(label, b);
  };
  const ordinaryRate = (kind, loadingRate) => {
    if (kind === 'ph') return { mult: AWARD.publicHoliday + loading, label: 'public holiday' };
    if (kind === 'sat') return { mult: AWARD.saturday + loading, label: 'Saturday', override: Number(rates.saturday_rate) || 0 };
    if (kind === 'sun') return { mult: AWARD.sunday + loading, label: 'Sunday', override: Number(rates.sunday_rate) || 0 };
    return { mult: 1 + loadingRate + loading, label: '' };
  };
  const overtimeMult = (kind, otMinutesSoFar) => {
    if (kind === 'ph') return AWARD.overtimePublicHoliday + loading;
    if (kind === 'sun') return AWARD.overtimeSunday + loading;
    return (otMinutesSoFar < 120 ? AWARD.overtimeFirstTwoHours : AWARD.overtimeAfterTwoHours) + loading;
  };
  const hourly = (mult, override = 0) => Math.max(base * mult, override);

  const dailyWorked = new Map(); // date -> minutes
  const dailyOvertime = new Map();
  const weeklyOrdinary = new Map(); // week -> minutes
  let totalMinutes = 0;

  for (const p of periods.sort((a, b) => a.start - b.start)) {
    const shift = p.item.shift;
    const dayLimit = (shift.is_sleepover ? AWARD.sleepoverShiftOvertimeHours : AWARD.dailyOvertimeHours) * 60;
    const load = shiftLoading(p.start, p.end, !!p.broken);
    const broken = brokenOn.get(p.date);
    const week = weekStart(p.date);
    const tag = p.item.cancelled ? ' (cancelled shift, paid)' : '';
    let lastMult = 1 + load.rate + loading;
    for (let t = p.start; t < p.end; t += MIN) {
      const kind = dayKind(t);
      const done = dailyWorked.get(p.date) || 0;
      const weekDone = weeklyOrdinary.get(week) || 0;
      dailyWorked.set(p.date, done + 1);
      totalMinutes += 1;
      const beyondSpan = broken && t >= broken.spanEnd;
      if (beyondSpan || done >= dayLimit || weekDone >= AWARD.weeklyOrdinaryHours * 60) {
        const otSoFar = dailyOvertime.get(p.date) || 0;
        dailyOvertime.set(p.date, otSoFar + 1);
        const mult = beyondSpan ? AWARD.overtimeAfterTwoHours + loading : overtimeMult(kind, otSoFar);
        const label = beyondSpan ? `double time past 12-hour broken shift span${tag}` : `overtime @ ${pct(mult)}${tag}`;
        add(label, 1, hourly(mult, Number(rates.overtime_rate) || 0) / 60);
      } else {
        weeklyOrdinary.set(week, weekDone + 1);
        const r = ordinaryRate(kind, load.rate);
        lastMult = r.mult;
        const label = `${r.label || load.label || 'ordinary'} @ ${pct(r.mult)}${tag}`;
        add(label, 1, hourly(r.mult, r.override) / 60);
      }
    }
    p.lastMult = lastMult;
  }

  // Minimum engagement: 2 hours per shift or broken-shift period (cl 10.5), and
  // 4 hours of work next to a sleepover (cl 25.7(f)).
  let topUpMinutes = 0, topUpAmount = 0;
  if (type !== 'full_time') {
    for (const p of periods) {
      if (p.item.shift.is_sleepover) continue;
      const short = AWARD.minimumEngagementHours * 60 - Math.round((p.end - p.start) / MIN);
      if (short > 0) { topUpMinutes += short; topUpAmount += short * hourly(p.lastMult) / 60; }
    }
  }
  const sleepovers = items.filter((i) => i.shift.is_sleepover && sleepWindow(i.shift, i.window));
  for (const item of sleepovers) {
    const awake = periods.filter((p) => p.item === item).reduce((m, p) => m + Math.round((p.end - p.start) / MIN), 0);
    const short = AWARD.sleepoverAdjoiningMinimumHours * 60 - awake;
    if (short > 0) {
      const mult = periods.find((p) => p.item === item)?.lastMult || 1 + loading;
      topUpMinutes += short; topUpAmount += short * hourly(mult) / 60;
    }
  }
  if (topUpMinutes) add('minimum engagement top-up', topUpMinutes, topUpAmount);

  const lines = [...buckets.entries()].map(([label, b]) => ({ label: `${hoursText(b.minutes)} ${label}`, amount: round2(b.amount) }));

  // Sleepover allowance and time worked when woken (cl 25.7(d)-(e)).
  if (sleepovers.length) {
    const each = Math.max(Number(rates.sleepover_flat_rate) || 0, AWARD.sleepoverAllowance);
    lines.push({ label: `${sleepovers.length} sleepover allowance${sleepovers.length > 1 ? 's' : ''} @ ${money(each)}`, amount: round2(each * sleepovers.length) });
    let disturbedAmount = 0, disturbedMinutes = 0;
    for (const item of sleepovers) {
      const minutes = Number(item.shift.sleepover_disturbed_minutes) || 0;
      if (minutes <= 0) continue;
      const paid = Math.max(minutes, AWARD.sleepoverDisturbedMinimumMinutes);
      const kind = dayKind(sleepWindow(item.shift, item.window).start);
      const first = Math.min(paid, 120), rest = paid - first;
      const m1 = kind === 'ph' ? AWARD.overtimePublicHoliday : kind === 'sun' ? AWARD.overtimeSunday : AWARD.overtimeFirstTwoHours;
      const m2 = kind === 'ph' ? AWARD.overtimePublicHoliday : kind === 'sun' ? AWARD.overtimeSunday : AWARD.overtimeAfterTwoHours;
      disturbedAmount += first * hourly(m1 + loading) / 60 + rest * hourly(m2 + loading) / 60;
      disturbedMinutes += paid;
    }
    if (disturbedMinutes) {
      lines.push({ label: `${hoursText(disturbedMinutes)} woken during sleepover (overtime rate)`, amount: round2(disturbedAmount) });
      totalMinutes += disturbedMinutes;
    }
  }

  // Broken shift allowance (cl 20.12).
  for (const d of brokenDays) {
    const amount = d.breaks >= 2 ? AWARD.brokenShiftTwoBreaks : AWARD.brokenShiftOneBreak;
    lines.push({ label: `Broken shift allowance ${d.date} (${d.breaks} break${d.breaks > 1 ? 's' : ''})`, amount });
  }

  // Vehicle allowance (cl 20.7).
  let km = 0, kmAmount = 0;
  for (const item of items) {
    const k = Number(item.shift.work_km) || 0;
    if (k > 0 && !item.cancelled) { km += k; kmAmount += k * vehicleRatePerKm(item.shift.date); }
  }
  if (km) lines.push({ label: `${round2(km)} km in own car`, amount: round2(kmAmount) });

  if (items.some((i) => i.shift.date > PUBLIC_HOLIDAYS_LOADED_TO)) warnings.add(`Public holidays after ${PUBLIC_HOLIDAYS_LOADED_TO} aren’t loaded yet. Check public holiday pay by hand.`);
  if (!base) warnings.add('No hourly pay rate is set for this worker.');

  const dates = items.map((i) => i.shift.date).sort();
  const pay = round2(lines.reduce((sum, l) => sum + l.amount, 0));
  const parts = [];
  if (brokenDays.length) parts.push(`${brokenDays.length} broken shift${brokenDays.length > 1 ? 's' : ''}`);
  if (sleepovers.length) parts.push(`${sleepovers.length} sleepover${sleepovers.length > 1 ? 's' : ''}`);
  const otMinutes = [...dailyOvertime.values()].reduce((a, b) => a + b, 0);
  if (otMinutes) parts.push(`${round2(otMinutes / 60)} OT hrs`);
  if (items.some((i) => NSW_PUBLIC_HOLIDAYS[i.shift.date])) parts.push('public holiday');
  if (cancelledPaid.length) parts.push(`${cancelledPaid.length} cancelled shift${cancelledPaid.length > 1 ? 's' : ''} paid`);
  if (km) parts.push(`${round2(km)} km`);
  return {
    hours: round2((totalMinutes + topUpMinutes) / 60),
    pay,
    lines,
    from: dates[0] || '',
    to: dates[dates.length - 1] || '',
    breakdown: parts.join(' · '),
    warnings: [...warnings],
  };
}

// Award checks for rostering one shift. `others` are the same worker's other
// shifts (any status); `worker` may carry employment_type. Returns plain-English warnings.
export function rosterAwardWarnings(shift, others = [], worker = {}) {
  const warnings = [];
  if (!shift?.date || !shift.start_time || !shift.end_time || shift.status === 'cancelled') return warnings;
  const type = worker?.employment_type || '';
  const win = shiftWindow(shift);
  const sleep = sleepWindow(shift, win);
  const awakeMinutes = (win.end - win.start - (sleep ? sleep.end - sleep.start : 0)) / MIN;
  const live = others.filter((o) => o && o.status !== 'cancelled' && o.date && o.start_time && o.end_time && o.id !== shift.id);
  const slot = (s) => `${s.date} ${s.start_time}-${s.end_time}`;
  const distinct = live.filter((o) => slot(o) !== slot(shift));

  if (!shift.is_sleepover && awakeMinutes < AWARD.minimumEngagementHours * 60 && type !== 'full_time') {
    warnings.push('Shorter than 2 hours: part-time and casual staff must be paid for at least 2 hours.');
  }
  if (sleep && awakeMinutes < AWARD.sleepoverAdjoiningMinimumHours * 60) {
    warnings.push('Sleepover: the worker must be rostered or paid for at least 4 hours’ work before or after the sleepover.');
  }
  const dayLimit = shift.is_sleepover ? AWARD.sleepoverShiftOvertimeHours : AWARD.dailyOvertimeHours;
  if (awakeMinutes > dayLimit * 60) warnings.push(`Over ${dayLimit} hours of work in one shift: the extra time is overtime.`);

  // Breaks between shifts, and broken shifts on the same day.
  const sameDay = [];
  for (const o of distinct) {
    const ow = shiftWindow(o);
    if (ow.start < win.end && ow.end > win.start) continue; // overlaps are checked elsewhere
    const gapMs = ow.start >= win.end ? ow.start - win.end : win.start - ow.end;
    const gapHours = gapMs / 3600000;
    if (gapHours >= AWARD.minBreakHours) continue;
    const nextToSleepover = !!(shift.is_sleepover || o.is_sleepover);
    if (o.date === shift.date && !nextToSleepover) { sameDay.push(o); continue; }
    if (gapMs === 0 && nextToSleepover) continue; // work joined to a sleepover is one shift
    const h = round2(gapHours);
    if (nextToSleepover && gapHours >= AWARD.minBreakNextToSleepoverHours) {
      warnings.push(`Only ${h} hours’ break from the shift on ${o.date} (${o.start_time}–${o.end_time}). Next to a sleepover this is allowed only if the worker agrees (minimum 8 hours).`);
    } else {
      warnings.push(`Only ${h} hours’ break from the shift on ${o.date} (${o.start_time}–${o.end_time}). The award needs at least 10 hours between shifts.`);
    }
  }
  if (sameDay.length) {
    const windows = [win, ...sameDay.map((o) => shiftWindow(o))].sort((a, b) => a.start - b.start);
    const span = (Math.max(...windows.map((w) => w.end)) - windows[0].start) / 3600000;
    const breaks = windows.length - 1;
    warnings.push(breaks >= 2
      ? `This makes a broken shift with ${breaks} unpaid breaks. 2 breaks need the worker’s agreement first, and more than 2 aren’t allowed. Allowance $${AWARD.brokenShiftTwoBreaks}.`
      : `This makes a broken shift (1 unpaid break). Broken shift allowance $${AWARD.brokenShiftOneBreak} applies.`);
    if (span > AWARD.brokenShiftSpanHours) warnings.push(`The broken shift spans ${round2(span)} hours. Work past 12 hours is paid at double time.`);
  }

  // Two full days off each week for permanent staff (cl 25.3).
  if (type !== 'casual') {
    const week = weekStart(shift.date);
    const days = new Set([shift.date, ...live.filter((o) => weekStart(o.date) === week).map((o) => o.date)]);
    if (days.size > AWARD.maxWorkDaysPerWeek) warnings.push(`This is the worker’s ${days.size}th work day this week. Permanent staff need 2 full days off a week (or 4 a fortnight).`);
  }

  // Public holiday.
  if (NSW_PUBLIC_HOLIDAYS[shift.date]) warnings.push(`${NSW_PUBLIC_HOLIDAYS[shift.date]} is a public holiday: paid at ${casualPct(type, AWARD.publicHoliday)}.`);
  return warnings;
}
const casualPct = (type, mult) => `${Math.round((mult + (type === 'casual' ? AWARD.casualLoading : 0)) * 100)}%`;
