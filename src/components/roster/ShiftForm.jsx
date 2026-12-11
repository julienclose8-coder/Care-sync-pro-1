import React, { useEffect, useState } from "react";
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { todayStr, availabilitySummary, formatTime, shiftHours } from "@/lib/format";
import { hasAllTrainings } from "@/lib/trainings";
import { addWeeks, format, isSameWeek, parseISO } from "date-fns";
import RecurringShiftFields from "./RecurringShiftFields";
import ShiftGoalsField from "./ShiftGoalsField";
import ShiftActivitiesField from "./ShiftActivitiesField";
import ShiftActivityBubbles from "@/components/activities/ShiftActivityBubbles";
import { useAuth } from "@/lib/AuthContext";
import SupportSettingFields from "@/components/supports/SupportSettingFields";
import { Checkbox } from "@/components/ui/checkbox";
import { settingDefaults, supportSetting, visitDefaults } from "@/lib/supportSettings";
import { RATIOS, ratioSize } from "@/lib/ratios";
import { useOrgSettings } from "@/lib/orgSettings";
import { AWARD, cancellationNoticeHours, rosterAwardWarnings } from "@/lib/payroll";


export default function ShiftForm({ open, onOpenChange, initial, clients, workers, goals = [], team = [], shifts = [], onSaved, defaultClientId }) {
  const [form, setForm] = useState({});
  const { supportTypes: SERVICES } = useOrgSettings();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activities, setActivities] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const { user } = useAuth();

  useEffect(() => {
    setError("");
    const client = clients.find((c) => c.id === (initial?.client_id || defaultClientId));
    setForm(
      initial?.id
        ? { ...settingDefaults(client), support_ratio: "1:1", ...initial, support_setting: supportSetting(initial, client) === "both" ? "" : supportSetting(initial, client) }
        : {
            client_id: defaultClientId || "", worker_id: "", date: todayStr(), start_time: "09:00",
            end_time: "12:00", service_type: SERVICES[0] || "", goal_ids: [], notes: "", status: "scheduled",
            is_sleepover: false, sleep_start: "", sleep_end: "",
            recurrence_mode: "none", recurrence_count: 4, recurrence_end_date: "", support_ratio: "1:1", group_client_ids: [], ...visitDefaults(client),
          }
    );
  }, [initial, open]);

  // The client's support activities (bubbles). If the database hasn't been updated
  // for them yet, the list is empty and the shift is saved without them.
  const loadActivities = () => {
    if (!open || !form.client_id) { setActivities([]); setChecklists([]); return; }
    api.entities.ClientSupportActivity.filter({ client_id: form.client_id, active: true }, "sort_order").then(setActivities).catch(() => setActivities([]));
    if (initial?.id) api.entities.ShiftActivityChecklist.filter({ shift_id: initial.id }).then(setChecklists).catch(() => setChecklists([]));
    else setChecklists([]);
  };
  useEffect(loadActivities, [open, form.client_id, initial?.id]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.client_id || !form.support_setting) return;
    setError("");
    setSaving(true);
    try {
      const worker = (workers || []).find((w) => w.id === form.worker_id);
      const { recurrence_count, id, created_date, updated_date, created_by_id, group_client_ids, centre_id, ...storedForm } = form;
      if (storedForm.support_setting !== "centre_based") { storedForm.centre_name = ""; storedForm.centre_address = ""; }
      if (!storedForm.is_sleepover) { storedForm.sleep_start = ""; storedForm.sleep_end = ""; storedForm.sleepover_disturbed_minutes = 0; }
      // SCHADS fields: sent as numbers, and left out when unused.
      for (const key of ["work_km", "sleepover_disturbed_minutes"]) {
        const value = key === "work_km" ? Number(storedForm[key]) || 0 : Math.round(Number(storedForm[key]) || 0);
        if (value > 0 || Number(initial?.[key]) > 0) storedForm[key] = value; else delete storedForm[key];
      }
      if (!storedForm.cancellation_pay && !initial?.cancellation_pay) delete storedForm.cancellation_pay;
      delete storedForm.cancelled_at; delete storedForm.cancelled_by;
      const dates = [form.date];
      if (!initial?.id && form.recurrence_mode === "week_count") {
        for (let index = 1; index < Math.min(104, Number(recurrence_count) || 1); index += 1) dates.push(format(addWeeks(parseISO(form.date), index), "yyyy-MM-dd"));
      }
      if (!initial?.id && form.recurrence_mode === "end_date" && form.recurrence_end_date) {
        for (let index = 1; index < 104; index += 1) { const date = format(addWeeks(parseISO(form.date), index), "yyyy-MM-dd"); if (date > form.recurrence_end_date) break; dates.push(date); }
      }
      if (!initial?.id && form.recurrence_mode === "ongoing") {
        for (let index = 1; index < 52; index += 1) dates.push(format(addWeeks(parseISO(form.date), index), "yyyy-MM-dd"));
      }
      const seriesId = dates.length > 1 ? crypto.randomUUID() : "";
      const payload = { ...storedForm, recurrence_series_id: initial?.recurrence_series_id || seriesId, recurrence_week_count: dates.length, worker_name: worker ? worker.full_name || worker.email : "" };
      if (!payload.recurrence_end_date) delete payload.recurrence_end_date;
      if (activities.length) payload.activity_ids = (payload.activity_ids || []).filter((aid) => activities.some((a) => a.id === aid));
      else delete payload.activity_ids;
      // A group shift (e.g. 1:3) is saved as one shift per client, same worker and time.
      const groupIds = !initial?.id && groupSize > 1 ? (group_client_ids || []).filter((cid) => cid && cid !== form.client_id).slice(0, groupSize - 1) : [];
      await api.functions.invoke('saveRosterShifts', { shift_id: initial?.id, expected_updated_at: initial?.updated_date, shift: payload, dates });
      for (const clientId of groupIds) {
        await api.functions.invoke('saveRosterShifts', { shift: { ...payload, client_id: clientId, goal_ids: [], ...("activity_ids" in payload ? { activity_ids: [] } : {}) }, dates });
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Unable to save the shift.");
    } finally {
      setSaving(false);
    }
  };

  const availableWorkers = (workers || []).filter((w) => w.role !== "admin");
  const selectedWorker = (workers || []).find((w) => w.id === form.worker_id);
  const selectedClient = (clients || []).find((c) => c.id === form.client_id);
  const serviceOptions = [...new Set([...SERVICES, ...(selectedClient?.support_rates || []).map((rate) => rate.name).filter(Boolean)])];
  const requirements = selectedClient?.training_requirements || [];
  const approvedTeamIds = (team || [])
    .filter((m) => m.client_id === form.client_id && m.status === "approved")
    .map((m) => m.worker_id);
  const eligibleWorkers = availableWorkers.filter(
    (w) => approvedTeamIds.includes(w.id) && hasAllTrainings(w, requirements)
  );
  // a worker is blocked out if they already have a shift overlapping this date/time,
  // unless every overlapping shift is a group shift (e.g. 1:3) with room left.
  const groupSize = ratioSize(form.support_ratio);
  const newShiftCount = initial?.id ? 1 : 1 + Math.min((form.group_client_ids || []).filter((cid) => cid !== form.client_id).length, groupSize - 1);
  const busyShifts = (shifts || []).filter(
    (s) =>
      s.id !== initial?.id &&
      s.worker_id &&
      s.status !== "cancelled" &&
      s.date === form.date &&
      s.start_time < form.end_time &&
      s.end_time > form.start_time
  );
  const blockingShift = (workerId) => {
    const overlapping = busyShifts.filter((s) => s.worker_id === workerId);
    if (!overlapping.length) return null;
    const room = Math.min(groupSize, ...overlapping.map((s) => ratioSize(s.support_ratio)));
    if (groupSize > 1 && overlapping.every((s) => ratioSize(s.support_ratio) > 1) && overlapping.length + newShiftCount <= room) return null;
    return overlapping[0];
  };
  const busyWorkerIds = new Set(busyShifts.map((s) => s.worker_id).filter((wid) => blockingShift(wid)));
  const freeWorkers = eligibleWorkers.filter((w) => !busyWorkerIds.has(w.id));
  // keep an already-assigned worker selectable when editing an existing shift
  const assignedWorker = initial?.worker_id
    ? availableWorkers.find((w) => w.id === initial.worker_id)
    : null;
  const workerOptions =
    assignedWorker && !freeWorkers.some((w) => w.id === assignedWorker.id)
      ? [...freeWorkers, assignedWorker]
      : freeWorkers;
  const selectedWorkerBusyShift = form.worker_id ? blockingShift(form.worker_id) : null;
  const weeklyLimit = Number(selectedWorker?.weekly_hour_limit ?? 38);
  const existingWeeklyHours = selectedWorker && form.date
    ? (shifts || []).filter((s) => s.id !== initial?.id && s.worker_id === selectedWorker.id && s.status !== "cancelled" && isSameWeek(parseISO(s.date), parseISO(form.date), { weekStartsOn: 1 })).reduce((acc, s) => {
        // a group shift slot is worked once, however many clients share it
        const key = `${s.date} ${s.start_time}-${s.end_time}`;
        if (ratioSize(s.support_ratio) > 1) { if (acc.seen.has(key)) return acc; acc.seen.add(key); }
        return { ...acc, sum: acc.sum + shiftHours(s.start_time, s.end_time) };
      }, { sum: 0, seen: new Set() })
    : { sum: 0, seen: new Set() };
  const joinsGroupSlot = groupSize > 1 && existingWeeklyHours.seen.has(`${form.date} ${form.start_time}-${form.end_time}`);
  const proposedHours = joinsGroupSlot ? 0 : shiftHours(form.start_time, form.end_time);
  const weeklyTotal = existingWeeklyHours.sum + proposedHours;
  const weeklyLimitExceeded = !!selectedWorker && weeklyTotal > weeklyLimit;
  const blockWeeklyLimit = weeklyLimitExceeded && selectedWorker.hour_limit_action === "block";
  const awardWarnings = selectedWorker && form.date && form.start_time && form.end_time
    ? rosterAwardWarnings({ ...form, id: initial?.id }, (shifts || []).filter((s) => s.worker_id === selectedWorker.id), selectedWorker)
    : [];
  const noticeHours = initial?.id && form.status === "cancelled" ? cancellationNoticeHours(initial.status === "cancelled" ? initial : { ...initial, cancelled_at: "" }) : null;
  const makeUpAllowed = noticeHours == null || noticeHours >= AWARD.makeUpNoticeHours;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial?.id ? "Edit shift" : "Add shift"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Client *</Label>
            <Select value={form.client_id || ""} onValueChange={(v) => setForm((f) => ({ ...f, client_id: v, activity_ids: [], group_client_ids: (f.group_client_ids || []).filter((id) => id !== v), ...visitDefaults(clients.find((c) => c.id === v)) }))}>
              <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Support worker</Label>
            <Select
              value={form.worker_id || "none"}
              onValueChange={(v) => setForm((f) => ({ ...f, worker_id: v === "none" ? "" : v }))}
            >
              <SelectTrigger><SelectValue placeholder="Assign worker" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {workerOptions.map((w) => (
                  <SelectItem key={w.id} value={w.id}>{w.full_name || w.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedWorker?.availability?.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Usually available: {availabilitySummary(selectedWorker.availability)}
              </p>
            )}
            {availableWorkers.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Invite support workers to the app to assign them here.
              </p>
            )}
            {form.client_id && (
              <p className="text-xs text-muted-foreground">
                {requirements.length > 0
                  ? `Requires ${requirements.join(", ")} — only approved team members with these trainings can be rostered.`
                  : "Only workers approved for this client's support team can be rostered."}
                {eligibleWorkers.length === 0 && " No eligible workers yet — approve them on the client's profile."}
                {busyShifts.length > 0 && " Workers already rostered at this time are hidden to avoid double-booking."}
              </p>
            )}
            {selectedWorkerBusyShift && (
              <p className="text-xs text-destructive">
                This worker is already rostered {formatTime(selectedWorkerBusyShift.start_time)} – {formatTime(selectedWorkerBusyShift.end_time)} that day. Adjust the times or pick another worker.
              </p>
            )}
            {weeklyLimitExceeded && (
              <p className={blockWeeklyLimit ? "text-xs text-destructive" : "text-xs text-amber-700"}>
                This shift brings the worker to {weeklyTotal.toFixed(2)} of {weeklyLimit} allowed hours this week. {blockWeeklyLimit ? "This worker's profile blocks shifts over the limit." : "You can continue because this worker's profile is set to warning only."}
              </p>
            )}
            {awardWarnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800 space-y-1" data-award-warnings>
                <p className="font-semibold">SCHADS Award check</p>
                {awardWarnings.map((w) => <p key={w}>{w}</p>)}
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5 col-span-3 sm:col-span-1">
              <Label htmlFor="date">Date *</Label>
              <Input id="date" type="date" required value={form.date || ""} onChange={set("date")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="start_time">Start *</Label>
              <Input id="start_time" type="time" required value={form.start_time || ""} onChange={set("start_time")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="end_time">End *</Label>
              <Input id="end_time" type="time" required value={form.end_time || ""} onChange={set("end_time")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Support ratio (worker : clients)</Label>
            <div className="flex flex-wrap gap-2">
              {RATIOS.map((r) => (
                <button key={r} type="button" onClick={() => setForm((f) => ({ ...f, support_ratio: r }))}
                  className={`rounded-full border px-3 py-1 text-sm font-medium ${form.support_ratio === r ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-accent"}`}>{r}</button>
              ))}
            </div>
            {groupSize > 1 && !initial?.id && (
              <div className="rounded-xl border p-3 space-y-2">
                <p className="text-sm font-medium">Other clients in this group <span className="font-normal text-muted-foreground">(up to {groupSize - 1})</span></p>
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {clients.filter((c) => c.id !== form.client_id && c.status !== "inactive").map((c) => {
                    const chosen = (form.group_client_ids || []).includes(c.id);
                    const full = !chosen && (form.group_client_ids || []).filter((cid) => cid !== form.client_id).length >= groupSize - 1;
                    return (
                      <label key={c.id} className={`flex items-center gap-2 text-sm ${full ? "opacity-50" : ""}`}>
                        <Checkbox checked={chosen} disabled={full} onCheckedChange={(v) => setForm((f) => ({ ...f, group_client_ids: v === true ? [...(f.group_client_ids || []), c.id] : (f.group_client_ids || []).filter((cid) => cid !== c.id) }))} />
                        {c.full_name}
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">One shift is created for each client, with the same worker and times. The worker must be approved on each client&apos;s support team.</p>
              </div>
            )}
            {groupSize > 1 && initial?.id && <p className="text-xs text-muted-foreground">Group shift. The worker can have up to {groupSize} clients at this time.</p>}
          </div>
          <div className="rounded-xl border p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="is_sleepover"
                checked={!!form.is_sleepover}
                onCheckedChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    is_sleepover: v === true,
                    ...(v === true
                      ? { sleep_start: f.sleep_start || "22:00", sleep_end: f.sleep_end || "06:00" }
                      : { sleep_start: "", sleep_end: "" }),
                  }))
                }
              />
              <Label htmlFor="is_sleepover" className="cursor-pointer">Sleepover shift</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Pays the SCHADS sleepover allowance (${AWARD.sleepoverAllowance} a night, or the worker&apos;s own rate if higher) plus awake time. Roster at least 4 hours&apos; work before or after the sleep. Overtime starts after 12 hours of work in a sleepover shift.
            </p>
            {form.is_sleepover && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sleep_start">Sleep starts</Label>
                  <Input id="sleep_start" type="time" value={form.sleep_start || ""} onChange={set("sleep_start")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sleep_end">Sleep ends</Label>
                  <Input id="sleep_end" type="time" value={form.sleep_end || ""} onChange={set("sleep_end")} />
                </div>
                {initial?.id && (
                  <div className="space-y-1.5 col-span-2">
                    <Label htmlFor="sleepover_disturbed_minutes">Minutes worked when woken</Label>
                    <Input id="sleepover_disturbed_minutes" type="number" min="0" max="720" step="5" value={form.sleepover_disturbed_minutes || ""} onChange={set("sleepover_disturbed_minutes")} placeholder="0" />
                    <p className="text-xs text-muted-foreground">Paid at the overtime rate, at least 1 hour each time.</p>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Service type</Label>
            <Select value={form.service_type} onValueChange={(v) => setForm((f) => ({ ...f, service_type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {serviceOptions.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SupportSettingFields value={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />
          <ShiftGoalsField goals={goals.filter((goal) => goal.client_id === form.client_id)} selected={form.goal_ids || []} onChange={(goal_ids) => setForm((current) => ({ ...current, goal_ids }))} />
          <ShiftActivitiesField activities={activities} selected={form.activity_ids || []} onChange={(activity_ids) => setForm((current) => ({ ...current, activity_ids }))} />
          {initial?.id && initial.client_id === form.client_id && <ShiftActivityBubbles shift={initial} activities={activities} records={checklists} canTick user={user} onSaved={loadActivities} />}
          <RecurringShiftFields form={{ ...form, id: initial?.id }} onChange={(patch) => setForm((current) => ({ ...current, ...patch }))} />
          {initial?.id && (
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["scheduled", "completed", "cancelled"].map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {initial?.id && form.status !== "cancelled" && (
            <div className="space-y-1.5">
              <Label htmlFor="work_km">Kilometres in the worker&apos;s own car</Label>
              <Input id="work_km" type="number" min="0" max="5000" step="0.1" value={form.work_km || ""} onChange={set("work_km")} placeholder="0" />
              <p className="text-xs text-muted-foreground">Paid in the pay run at the SCHADS vehicle allowance (${form.date >= "2026-09-01" && form.date <= "2027-02-28" ? "1.05" : "1.01"} per km).</p>
            </div>
          )}
          {initial?.id && form.status === "cancelled" && (
            <div className="space-y-1.5">
              <Label>Pay for the cancelled shift</Label>
              <Select value={form.cancellation_pay || "pay"} onValueChange={(v) => setForm((f) => ({ ...f, cancellation_pay: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pay">Pay the shift as rostered</SelectItem>
                  <SelectItem value="make_up" disabled={!makeUpAllowed}>Make-up time given instead</SelectItem>
                  <SelectItem value="other_work">Worker did other work in those hours</SelectItem>
                  <SelectItem value="not_payable">Not payable (worker asked, or 7+ days&apos; notice)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {noticeHours != null ? `Cancelled ${noticeHours} hours before the start. ` : ""}
                For full-time and part-time staff, a cancellation within 7 days is paid unless they get other work or make-up time. Make-up time needs at least 12 hours&apos; notice of the cancellation, 7 days&apos; notice of the new time, and must be worked within 6 weeks. Casuals are not covered.
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={2} value={form.notes || ""} onChange={set("notes")} placeholder="Anything the worker should know…" />
          </div>
          <p className="text-xs text-muted-foreground">A client is required; a worker can be assigned later. Shifts lock seven days before support. Changes to a locked assignment create a request in the worker’s portal for acknowledgement.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !form.client_id || !form.support_setting || !!selectedWorkerBusyShift || blockWeeklyLimit}>
              {saving ? "Saving…" : initial?.id ? "Save changes" : "Add shift"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}