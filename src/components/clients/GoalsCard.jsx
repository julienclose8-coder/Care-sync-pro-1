import React, { useCallback, useEffect, useState } from "react";
import { api } from '@/api/client';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2, Target, Lightbulb } from "lucide-react";
import { formatDate } from "@/lib/format";
import { GOAL_TIPS, LIFE_AREAS, lifeArea } from "@/lib/ndis";

const STATUS_STYLES = {
  active: "bg-teal-100 text-teal-700",
  achieved: "bg-emerald-100 text-emerald-700",
  paused: "bg-amber-100 text-amber-700",
};

const EMPTY = { title: "", description: "", status: "active", target_date: "", term: "short", life_area: "", steps: "", supports: "" };
const TERMS = { short: "Short-term", medium: "Medium-term", long: "Long-term" };

export default function GoalsCard({ clientId }) {
  const [goals, setGoals] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.entities.Goal.filter({ client_id: clientId }, "-created_date")
      .then(setGoals)
      .catch(() => setGoals([]));
  }, [clientId]);

  useEffect(() => { load(); }, [load]);

  const openForm = (goal) => {
    setEditing(goal || null);
    setForm(goal ? { ...goal } : EMPTY);
    setOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { id, created_date, updated_date, created_by_id, client_id, ...payload } = form;
      if (editing?.id) await api.entities.Goal.update(editing.id, payload);
      else await api.entities.Goal.create({ ...payload, client_id: clientId });
      setOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (goal) => {
    if (!window.confirm(`Delete goal "${goal.title}"?`)) return;
    await api.entities.Goal.delete(goal.id);
    load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="w-4 h-4 text-primary" /> Goals
        </CardTitle>
        <Button size="sm" variant="outline" onClick={() => openForm(null)}>
          <Plus className="w-4 h-4 mr-1" /> Add goal
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <details className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><Lightbulb className="h-4 w-4 text-primary" />NDIS goal tips</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">{GOAL_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
        </details>
        {goals === null ? (
          <p className="text-sm text-muted-foreground">Loading goals…</p>
        ) : goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No goals yet. Add what this client wants to work towards, ideally the goals from their NDIS plan.
          </p>
        ) : (
          <div className="space-y-3">
            {goals.map((g) => (
              <div key={g.id} className="rounded-xl border px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{g.title}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {g.term && <Badge variant="outline">{TERMS[g.term] || g.term}</Badge>}
                      {lifeArea(g.life_area) && <Badge variant="outline">{lifeArea(g.life_area).label}</Badge>}
                    </div>
                    {g.description && <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{g.description}</p>}
                    {g.steps && <p className="text-sm mt-1 whitespace-pre-wrap"><span className="font-medium">Steps: </span>{g.steps}</p>}
                    {g.supports && <p className="text-sm mt-1 whitespace-pre-wrap"><span className="font-medium">How we support it: </span>{g.supports}</p>}
                    {g.target_date && (
                      <p className="text-xs text-muted-foreground mt-1.5">Target: {formatDate(g.target_date)}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge className={`${STATUS_STYLES[g.status] || ""} border-0`}>{g.status}</Badge>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openForm(g)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(g)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit goal" : "Add goal"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="goal_title">Goal *</Label>
              <Input id="goal_title" required value={form.title || ""}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="In the client’s words, e.g. I want to catch the bus to the shops on my own" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Type of goal</Label>
                <Select value={form.term || "short"} onValueChange={(v) => setForm((f) => ({ ...f, term: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(TERMS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>NDIS life area</Label>
                <Select value={form.life_area || "none"} onValueChange={(v) => setForm((f) => ({ ...f, life_area: v === "none" ? "" : v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="none">Not set</SelectItem>{LIFE_AREAS.map((a) => <SelectItem key={a.key} value={a.key}>{a.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal_description">Details</Label>
              <Textarea id="goal_description" rows={3} value={form.description || ""}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Why it matters and what success looks like" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal_steps">Steps to get there</Label>
              <Textarea id="goal_steps" rows={2} value={form.steps || ""}
                onChange={(e) => setForm((f) => ({ ...f, steps: e.target.value }))}
                placeholder="e.g. Practise the route with a worker, then go with the worker following, then on their own" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal_supports">How we support it</Label>
              <Textarea id="goal_supports" rows={2} value={form.supports || ""}
                onChange={(e) => setForm((f) => ({ ...f, supports: e.target.value }))}
                placeholder="e.g. 2 hours a week community access (Core) and travel training (Capacity Building)" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="goal_target">Target date</Label>
                <Input id="goal_target" type="date" value={form.target_date || ""}
                  onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status || "active"} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="achieved">Achieved</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !form.title}>
                {saving ? "Saving…" : editing?.id ? "Save changes" : "Add goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}