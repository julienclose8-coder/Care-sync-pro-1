// Payroll uses the SCHADS Award engine shared with the Edge Function.
// See supabase/functions/_shared/schadsAward.js for the rules and amounts.
import { awardPay, cancellationPayable } from "../../supabase/functions/_shared/schadsAward.js";

export { AWARD, EMPLOYMENT_TYPES, NSW_PUBLIC_HOLIDAYS, cancellationPayable, cancellationNoticeHours, rosterAwardWarnings } from "../../supabase/functions/_shared/schadsAward.js";

// Shifts that count towards a pay run: completed with both clock times, or
// cancelled late for permanent staff (client cancellation pay, cl 25.5(f)).
export const payableShift = (shift, employmentType) =>
  (shift.status === "completed" && !!shift.clock_in && !!shift.clock_out) || cancellationPayable(shift, employmentType);

// totals for a set of shifts for one worker
export const payRun = (shifts, rates = {}) => awardPay(shifts, rates);
