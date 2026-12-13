import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import WeeklyTimesheet from '@/components/timesheets/WeeklyTimesheet';

// The worker's own weekly timesheet, inside the worker app.
export default function WorkerTimesheetTab({ workerId, hoursDone, reloadKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    try { const response = await api.functions.invoke('workerTimesheet', { action: 'list', worker_id: workerId }); setData(response.data); }
    catch (err) { setError(err.response?.data?.error || 'Unable to load your timesheet.'); }
  };
  useEffect(() => { load(); }, [workerId, reloadKey]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-2xl font-bold">My timesheet</h1>
        <p className="text-sm text-muted-foreground">Weekly supports, recorded times and correction requests. {hoursDone} hours completed so far.</p>
      </div>
      {error ? (
        <div role="alert" className="text-destructive space-y-2"><p>{error}</p><Button variant="outline" onClick={load}>Try again</Button></div>
      ) : !data ? (
        <p role="status" className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-5 h-5 animate-spin" /> Loading timesheet…</p>
      ) : (
        <WeeklyTimesheet data={data} onChanged={load} />
      )}
    </div>
  );
}
