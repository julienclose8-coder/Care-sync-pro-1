import React, { useEffect, useState } from "react";
import { useSearchParams } from 'react-router-dom';
import { api } from '@/api/client';
import { HeartHandshake, Loader2, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import HelpRequestDialog from '@/components/help/HelpRequestDialog';
import CheckInDialog from '@/components/help/CheckInDialog';
import ClientInfoDialog from '@/components/portals/ClientInfoDialog';
import { workedHours } from "@/lib/format";
import { sydneyNow } from '@/lib/shiftTiming';
import NoteDialog from "@/components/notes/CareNoteDialog";
import ProfileDialog from "@/components/workers/ProfileDialog";
import LeaveRequestDialog from '@/components/leave/LeaveRequestDialog';
import { usePageRefresh } from '@/hooks/usePullToRefresh';
import usePageTheme from '@/hooks/usePageTheme';
import PullToRefresh from '@/components/mobile/PullToRefresh';
import CallInSickDialog from '@/components/portals/CallInSickDialog';
import AiNoteAssistantDialog from '@/components/notes/AiNoteAssistantDialog';
import WorkerBottomNav, { WORKER_TABS } from '@/components/portals/worker/WorkerBottomNav';
import WorkerHomeTab from '@/components/portals/worker/WorkerHomeTab';
import WorkerTimesheetTab from '@/components/portals/worker/WorkerTimesheetTab';
import WorkerNotesTab from '@/components/portals/worker/WorkerNotesTab';
import WorkerProfileTab from '@/components/portals/worker/WorkerProfileTab';

const NOTE_LOOKBACK_DAYS = 7;
const daysBefore = (date, days) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - days); return d.toISOString().slice(0, 10); };

export default function WorkerPortal({ user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = WORKER_TABS.some((t) => t.id === tabParam) ? tabParam : 'home';
  const [shifts, setShifts] = useState(null);
  const [clientMap, setClientMap] = useState({});
  const [notes, setNotes] = useState([]);
  const [noteFor, setNoteFor] = useState(null); // { shift, existing }
  const [profileOpen, setProfileOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [clockBusy, setClockBusy] = useState(false);
  const [clockError, setClockError] = useState('');
  const [sickFor, setSickFor] = useState(null);
  const [aiFor, setAiFor] = useState(null);
  const [profileClient, setProfileClient] = useState(null);
  const [activities, setActivities] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(sydneyNow);
  // Help: opened from the Help buttons or the phone's home-screen shortcut (?help=1).
  const [helpOpen, setHelpOpen] = useState(() => searchParams.get('help') === '1');
  // Check-in after a shift ran over: from the notification (?checkin=<shift id>) or the working page.
  const [checkInId, setCheckInId] = useState(() => searchParams.get('checkin') || '');
  useEffect(() => { const id = searchParams.get('checkin'); if (id) setCheckInId(id); }, [searchParams]);

  const load = async () => {
    const [all, clients, myNotes] = await Promise.all([
      api.entities.Shift.filter({ worker_id: user.id }, "date"),
      api.entities.Client.list().catch(() => []),
      api.entities.CareNote.filter({ author_id: user.id }, "-created_date").catch(() => []),
    ]);
    setShifts(all);
    setClientMap(Object.fromEntries(clients.map((c) => [c.id, c])));
    setNotes(myNotes);
    setReloadKey((k) => k + 1);
    // Support activity bubbles. Missing tables (database not updated yet) just hide them.
    const shiftIds = all.filter((s) => s.status === 'scheduled').map((s) => s.id);
    const [acts, ticks] = await Promise.all([
      api.entities.ClientSupportActivity.filter({ active: true }, 'sort_order').catch(() => []),
      shiftIds.length ? api.entities.ShiftActivityChecklist.filter({ shift_id: { $in: shiftIds } }).catch(() => []) : [],
    ]);
    setActivities(acts);
    setChecklists(ticks);
  };

  usePageRefresh(load);
  usePageTheme('worker');

  useEffect(() => {
    load().catch(() => setShifts([]));
    const unsubscribe = api.entities.Shift.subscribe(() => load().catch(() => {}));
    // Keep "time to clock on" current while the app stays open.
    const timer = setInterval(() => setNow(sydneyNow()), 30000);
    return () => { unsubscribe?.(); clearInterval(timer); };
  }, []);

  const setTab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.delete('help');
    next.delete('checkin');
    if (id === 'home') next.delete('tab'); else next.set('tab', id);
    setSearchParams(next);
    window.scrollTo({ top: 0 });
  };

  if (!shifts)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );

  const today = now.date;
  const notesByShift = Object.fromEntries([...notes].reverse().filter((n) => n.shift_id).map((n) => [n.shift_id, n]));
  const shiftMap = Object.fromEntries(shifts.map((s) => [s.id, s]));
  const upcoming = shifts.filter((s) => s.status === "scheduled" && (s.date >= today || (s.clock_in && !s.clock_out))).sort((a, b) => Number(!!b.clock_in) - Number(!!a.clock_in) || (a.date + a.start_time).localeCompare(b.date + b.start_time));
  const cancelled = shifts.filter((s) => s.status === "cancelled" && s.date >= today).sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
  const completed = shifts.filter((s) => s.status === "completed");
  const hoursDone = completed.reduce((sum, s) => sum + workedHours(s), 0);
  const lookback = daysBefore(today, NOTE_LOOKBACK_DAYS);
  const needsNote = shifts
    .filter((s) => !notesByShift[s.id] && s.date >= lookback && s.date <= today && (s.status === 'completed' || (s.status === 'scheduled' && s.clock_in)))
    .sort((a, b) => (b.date + b.start_time).localeCompare(a.date + a.start_time));

  const clock = async (shift, direction) => {
    setClockBusy(true); setClockError('');
    try {
      await api.functions.invoke('workerTimesheet', { action: 'clock', shift_id: shift.id, direction });
      await load();
      if (direction === 'in' && tab !== 'home') setTab('home'); // open the working page
    }
    catch (err) { setClockError(err.response?.data?.error || 'Unable to record your time. Please try again.'); }
    finally { setClockBusy(false); }
  };

  const activeShift = shifts.find((s) => s.clock_in && !s.clock_out && s.status === 'scheduled') || null;
  const checkInShift = checkInId ? shifts.find((s) => s.id === checkInId && s.clock_in && !s.clock_out) || null : null;
  const openNote = (shift) => setNoteFor({ shift, existing: notesByShift[shift.id] || null });
  const editNote = (note) => setNoteFor({ shift: note.shift_id ? shiftMap[note.shift_id] || null : null, existing: note, clientId: note.client_id });
  const noteClient = noteFor ? clientMap[noteFor.shift?.client_id || noteFor.clientId] || { id: noteFor.shift?.client_id || noteFor.clientId } : null;

  const cardProps = (s) => ({
    client: clientMap[s.client_id],
    note: notesByShift[s.id],
    now,
    clockBusy,
    onClock: clock,
    onSick: setSickFor,
    onAi: setAiFor,
    onNote: openNote,
    onClientProfile: setProfileClient,
    activities,
    checklists,
    user,
    onSaved: load,
  });

  return (
    <div className="min-h-screen bg-slate-100/70">
      <header className="safe-area-top bg-zinc-950 text-white">
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-4 flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-heading font-extrabold leading-tight truncate">Hi {(user.full_name || '').split(' ')[0] || 'there'}</p>
            <p className="text-xs text-slate-300">Support worker</p>
          </div>
          <Button size="sm" variant="destructive" className="shrink-0 rounded-full px-4 font-bold" onClick={() => setHelpOpen(true)}><Siren className="w-4 h-4" /> Help</Button>
        </div>
        <div className="h-1 bg-gradient-to-r from-blue-600 via-blue-500 to-sky-400" aria-hidden="true" />
      </header>

      <WorkerBottomNav tab={tab} onChange={setTab} badges={{ notes: needsNote.length }} />

      <PullToRefresh as="main" onRefresh={load} className="worker-content max-w-4xl mx-auto p-4 md:p-8">
        {clockError && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{clockError}</p>}
        {tab === 'home' && <WorkerHomeTab user={user} upcoming={upcoming} cancelled={cancelled} now={now} cardProps={cardProps} onReload={load} onLeave={() => setLeaveOpen(true)} onHelp={() => setHelpOpen(true)} onCheckIn={(s) => setCheckInId(s.id)} />}
        {tab === 'timesheet' && <WorkerTimesheetTab workerId={user.id} hoursDone={hoursDone} reloadKey={reloadKey} />}
        {tab === 'notes' && <WorkerNotesTab needsNote={needsNote} notes={notes} shiftMap={shiftMap} clientMap={clientMap} onNote={openNote} onAi={setAiFor} onEditNote={editNote} />}
        {tab === 'profile' && <WorkerProfileTab user={user} upcomingCount={upcoming.length} hoursDone={hoursDone} onEditProfile={() => setProfileOpen(true)} onLeave={() => setLeaveOpen(true)} />}

        <HelpRequestDialog
          open={helpOpen}
          onOpenChange={(open) => { setHelpOpen(open); if (!open && searchParams.get('help')) { const next = new URLSearchParams(searchParams); next.delete('help'); setSearchParams(next, { replace: true }); } }}
          shift={activeShift}
          clientName={activeShift ? clientMap[activeShift.client_id]?.full_name : ''}
        />
        <ClientInfoDialog client={profileClient} user={user} onOpenChange={() => setProfileClient(null)} onSaved={load} />
        <CheckInDialog
          open={!!checkInShift}
          shift={checkInShift}
          clientName={checkInShift ? clientMap[checkInShift.client_id]?.full_name : ''}
          onOpenChange={(open) => { if (!open) { setCheckInId(''); if (searchParams.get('checkin')) { const next = new URLSearchParams(searchParams); next.delete('checkin'); setSearchParams(next, { replace: true }); } } }}
          onClockOff={(s) => clock(s, 'out')}
          onHelp={() => setHelpOpen(true)}
        />
        <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} onRequestLeave={() => setLeaveOpen(true)} />
        <LeaveRequestDialog open={leaveOpen} onOpenChange={setLeaveOpen} workerId={user.id} />
        <NoteDialog
          open={!!noteFor}
          onOpenChange={(open) => !open && setNoteFor(null)}
          shift={noteFor?.shift || null}
          client={noteClient}
          clientName={noteClient?.full_name || "Client"}
          existing={noteFor?.existing || null}
          user={user}
          onSaved={load}
        />
        <AiNoteAssistantDialog
          open={!!aiFor}
          onOpenChange={(open) => !open && setAiFor(null)}
          shift={aiFor}
          client={aiFor ? clientMap[aiFor.client_id] || { id: aiFor.client_id } : null}
          clientName={aiFor ? clientMap[aiFor.client_id]?.full_name || "Client" : ""}
          onSaved={load}
        />
        <CallInSickDialog
          open={!!sickFor}
          onOpenChange={(open) => !open && setSickFor(null)}
          shift={sickFor}
          client={sickFor ? clientMap[sickFor.client_id] : null}
          onDone={load}
        />
      </PullToRefresh>
    </div>
  );
}
