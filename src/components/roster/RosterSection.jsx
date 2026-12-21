import React, { useMemo, useState } from "react";
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { Plus, Check, X, Pencil, Trash2, CalendarDays, List, Sparkles, Loader2, CircleAlert } from "lucide-react";
import RosterCalendar from "./RosterCalendar";
import SupportLocationSummary from "@/components/supports/SupportLocationSummary";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ShiftForm from "./ShiftForm";
import SectionBanner from "@/components/SectionBanner";
import { formatDate, formatTime, shiftHours, todayStr } from "@/lib/format";
import PullToRefresh from '@/components/mobile/PullToRefresh';
import useAdminViewState from '@/hooks/useAdminViewState';
import useOptimisticRosterStatus from '@/hooks/useOptimisticRosterStatus';
import { rosterState } from '@/lib/rosterState';
import { AWARD, rosterAwardWarnings } from '@/lib/payroll';
import { addDays, format, parseISO } from 'date-fns';

export default function RosterSection({ data, onChanged }) {
  const { clients, workers } = data;
  const cache = useQueryClient();
  const { shifts, pending, setStatus } = useOptimisticRosterStatus(data.shifts, onChanged);
  const [filter, setFilter] = useAdminViewState('roster:filter', 'all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [view, setView] = useAdminViewState('roster:view', 'calendar');
  const [insights, setInsights] = useState(null);
  const [insightLoading, setInsightLoading] = useState(false);

  const clientName = (id) => clients.find((c) => c.id === id)?.full_name || "Unknown client";
  const visible = filter === "all" ? shifts : shifts.filter((s) => s.status === filter);

  const byDate = useMemo(() => {
    const groups = {};
    visible.forEach((s) => {
      (groups[s.date] = groups[s.date] || []).push(s);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [visible]);

  const handleDelete = async (shift) => {
    if (!window.confirm("Delete this shift?")) return;
    await api.functions.invoke('saveRosterShifts', { action: 'delete', shift_id: shift.id });
    await Promise.all([onChanged(), cache.invalidateQueries({ queryKey: ['roster-calendar'] })]);
  };

  const today = todayStr();
  const unassignedCount = shifts.filter((shift) => shift.status === "scheduled" && shift.date >= today && !shift.worker_id).length;

  // SCHADS cl 25.5: post rosters 2 weeks ahead; check the next fortnight against the award.
  const postBy = format(addDays(parseISO(today), AWARD.rosterPostDays), "yyyy-MM-dd");
  const fortnight = shifts.filter((shift) => shift.status === "scheduled" && shift.date >= today && shift.date <= postBy);
  const unassignedFortnight = fortnight.filter((shift) => !shift.worker_id).length;
  const awardIssues = useMemo(() => {
    const seen = new Set();
    const issues = [];
    for (const shift of fortnight) {
      if (!shift.worker_id) continue;
      const worker = (workers || []).find((w) => w.id === shift.worker_id) || {};
      const same = shifts.filter((other) => other.worker_id === shift.worker_id);
      for (const message of rosterAwardWarnings(shift, same, worker)) {
        if (message.includes("public holiday") || message.startsWith("This makes a broken shift (1")) continue;
        const key = `${shift.worker_id} ${message}`;
        if (seen.has(key)) continue;
        seen.add(key);
        issues.push({ id: `${shift.id}-${issues.length}`, text: `${shift.worker_name || "Worker"}, ${formatDate(shift.date)}: ${message}` });
      }
    }
    return issues;
  }, [shifts, workers, today]);

  const fetchInsights = async () => {
    setInsightLoading(true);
    try {
      const res = await api.functions.invoke("rosterInsights", {});
      setInsights(res.data.insights || []);
    } finally {
      setInsightLoading(false);
    }
  };

  return (
    <PullToRefresh onRefresh={onChanged} className="space-y-6">
      <SectionBanner
        tone="roster"
        icon={CalendarDays}
        title="Roster"
        subtitle={<>
          {shifts.length} shifts on the books
          {unassignedCount > 0 && <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-zinc-950">{unassignedCount} need a worker</span>}
        </>}
      >
            <div className="inline-flex rounded-lg bg-white/10 p-0.5">
              <Button size="sm" variant="ghost" className={`h-8 ${view === "calendar" ? "bg-green-600 text-white hover:bg-green-600 hover:text-white" : "text-zinc-200 hover:bg-white/10 hover:text-white"}`} onClick={() => setView("calendar")}>
                <CalendarDays className="w-4 h-4 mr-1" /> Calendar
              </Button>
              <Button size="sm" variant="ghost" className={`h-8 ${view === "list" ? "bg-green-600 text-white hover:bg-green-600 hover:text-white" : "text-zinc-200 hover:bg-white/10 hover:text-white"}`} onClick={() => setView("list")}>
                <List className="w-4 h-4 mr-1" /> List
              </Button>
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-36 border-white/20 bg-white/10 text-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["all", "scheduled", "completed", "cancelled"].map((f) => (
                <SelectItem key={f} value={f}>
                  {f === "all" ? "All shifts" : f}
                </SelectItem>
              ))}
              </SelectContent>
            </Select>
            <Button className="bg-green-600 text-white hover:bg-green-500" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="w-4 h-4 mr-1.5" /> Add shift
            </Button>
      </SectionBanner>

      {unassignedCount > 0 && (
        <div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive bg-destructive/10 px-4 py-3 text-destructive">
          <CircleAlert className="h-5 w-5 shrink-0" />
          <p className="text-sm font-semibold">{unassignedCount} upcoming shift{unassignedCount === 1 ? " is" : "s are"} not assigned to a worker.</p>
        </div>
      )}

      <details className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900" data-award-roster-check>
        <summary className="cursor-pointer text-sm font-semibold">
          SCHADS Award roster check · {awardIssues.length ? `${awardIssues.length} to fix in the next 2 weeks` : "no issues in the next 2 weeks"}
          {unassignedFortnight ? ` · ${unassignedFortnight} unassigned` : ""}
        </summary>
        <p className="mt-2 text-xs">Post the roster for every day up to {formatDate(postBy)} now (at least 2 weeks ahead). Changes need 7 days&apos; notice unless the worker agrees, it&apos;s a swap they asked for, or you are covering sickness or an emergency.</p>
        {awardIssues.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs list-disc pl-4">
            {awardIssues.slice(0, 20).map((issue) => <li key={issue.id}>{issue.text}</li>)}
          </ul>
        )}
      </details>

      <div className="rounded-2xl border bg-gradient-to-br from-green-50 to-card border-green-200 p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <p className="text-sm font-bold">AI roster insights</p>
          </div>
          <Button size="sm" variant="outline" onClick={fetchInsights} disabled={insightLoading}>
            {insightLoading ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 mr-1" />
            )}
            {insightLoading ? "Analysing…" : "Analyse roster"}
          </Button>
        </div>
        {insights && (insights.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {insights.map((it, i) => (
              <li key={i} className="rounded-xl border bg-card px-3 py-2">
                <p className="text-xs font-bold uppercase tracking-wide text-primary">{it.title}</p>
                <p className="text-sm text-muted-foreground mt-0.5">{it.detail}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground mt-2">
            No suggestions right now — add more shifts so patterns can form.
          </p>
        ))}
      </div>

      {view === "calendar" ? (
        <RosterCalendar workers={workers} status={filter} clientName={clientName} onChanged={onChanged} onEdit={(shift) => { setEditing(shift); setFormOpen(true); }} />
      ) : byDate.length === 0 ? (
        <div className="border border-dashed rounded-xl py-14 text-center text-muted-foreground">
          No shifts here yet — add your first shift to build the roster.
        </div>
      ) : (
        byDate.map(([date, dayShifts]) => (
          <div key={date} className="space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="font-heading font-bold">{formatDate(date)}</h2>
              {date === today && <Badge className="bg-primary text-primary-foreground border-0">Today</Badge>}
            </div>
            {dayShifts.map((s) => (
              <div
                key={s.id}
                data-shift-id={s.id}
                aria-busy={pending(s.id)}
                className={`rounded-2xl border p-4 shadow-sm flex flex-wrap items-center gap-x-6 gap-y-2 ${rosterState(s).colour}`}
              >
                <div className="min-w-32">
                  <p className="text-sm font-semibold">{formatTime(s.start_time)} – {formatTime(s.end_time)}</p>
                  <p className="text-xs text-muted-foreground">{shiftHours(s.start_time, s.end_time)} hrs</p>
                </div>
                <div className="flex-1 min-w-44">
                  <p className="text-sm font-medium">{clientName(s.client_id)}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.service_type || "Support"}{s.support_ratio && s.support_ratio !== "1:1" ? ` (${s.support_ratio})` : ""} · <span className={s.status === "scheduled" && !s.worker_id ? "font-semibold text-destructive" : ""}>{s.worker_name || "Unassigned"}</span>
                  </p>
                  <SupportLocationSummary record={s} client={clients.find((c) => c.id === s.client_id)} showAddress={false} />
                </div>
                <Badge variant="outline">{rosterState(s).label}</Badge>
                <div className="flex gap-1">
                  {s.status === "scheduled" && (
                    <>
                      <Button size="icon" variant="ghost" disabled={pending(s.id)} title="Mark completed" onClick={() => setStatus(s, "completed")}>
                        <Check className="w-4 h-4 text-emerald-600" />
                      </Button>
                      <Button size="icon" variant="ghost" disabled={pending(s.id)} title="Cancel shift" onClick={() => setStatus(s, "cancelled")}>
                        <X className="w-4 h-4 text-muted-foreground" />
                      </Button>
                    </>
                  )}
                  <Button size="icon" variant="ghost" disabled={pending(s.id)} title="Edit" onClick={() => { setEditing(s); setFormOpen(true); }}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="ghost" disabled={pending(s.id)} title="Delete" onClick={() => handleDelete(s)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ))
      )}

      <ShiftForm
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editing}
        clients={clients}
        workers={workers}
        goals={data.goals || []}
        team={data.team}
        shifts={shifts}
        onSaved={() => Promise.all([onChanged(), cache.invalidateQueries({ queryKey: ['roster-calendar'] })])}
      />
    </PullToRefresh>
  );
}