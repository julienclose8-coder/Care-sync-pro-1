import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ClipboardCheck } from 'lucide-react';
import { formatDate } from '@/lib/format';

// The ticked checklists workers saved on this client's shifts, newest first.
export default function ShiftChecklistHistory({ clientId }) {
  const [rows, setRows] = useState(null);
  const [shifts, setShifts] = useState({});
  const [openId, setOpenId] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.entities.ShiftActivityChecklist.filter({ client_id: clientId }, '-updated_date', 100),
      api.entities.Shift.filter({ client_id: clientId }).catch(() => []),
    ]).then(([list, s]) => { if (!cancelled) { setRows(list); setShifts(Object.fromEntries(s.map((x) => [x.id, x]))); } })
      .catch(() => !cancelled && setRows([]));
    return () => { cancelled = true; };
  }, [clientId]);

  const sorted = [...(rows || [])].sort((a, b) => String(shifts[b.shift_id]?.date || '').localeCompare(String(shifts[a.shift_id]?.date || '')));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><ClipboardCheck className="w-4 h-4 text-primary" /> Completed checklists</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {rows === null ? <p className="text-sm text-muted-foreground">Loading…</p>
          : sorted.length === 0 ? <p className="text-sm text-muted-foreground">No checklists saved on shifts yet.</p>
          : sorted.map((r) => {
            const shift = shifts[r.shift_id];
            const open = openId === r.id;
            const items = Array.isArray(r.items) ? r.items : [];
            return (
              <div key={r.id} className="rounded-lg border">
                <button type="button" onClick={() => setOpenId(open ? '' : r.id)} className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm">
                  <span className="font-medium">{r.activity_name}</span>
                  <span className="text-xs text-muted-foreground">{shift ? formatDate(shift.date) : 'Shift removed'} · {r.done_count}/{r.total_count} done{r.completed_by_name ? ` · ${r.completed_by_name}` : ''}</span>
                </button>
                {open && (
                  <div className="space-y-1 border-t px-3 py-2 text-sm">
                    {items.map((i, n) => (
                      <p key={n} className={i.done ? '' : 'text-muted-foreground'}>{i.done ? '✓' : '✗'} {i.label}{!i.done && i.reason ? ` (${i.reason})` : ''}</p>
                    ))}
                    {r.notes && <p className="pt-1 text-muted-foreground whitespace-pre-wrap">Notes: {r.notes}</p>}
                  </div>
                )}
              </div>
            );
          })}
      </CardContent>
    </Card>
  );
}
