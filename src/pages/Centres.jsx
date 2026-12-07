import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { RATIOS } from '@/lib/ratios';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, DoorOpen, Loader2, MapPin, Pencil, Phone, Plus, School, Trash2, Users } from 'lucide-react';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' }).format(new Date());
const addDays = (date, n) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
const overlaps = (a, b) => a.start_time < b.end_time && b.start_time < a.end_time;
const fmtTime = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const fmtDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const errText = (err, fallback) => err?.response?.data?.error || err?.message || fallback;

// Day program centres: make centres with rooms, run weekly programs and book rooms.
export default function Centres() {
  const { id } = useParams();
  const { user } = useAuth();
  const canEdit = user?.role === 'admin';
  return (
    <main className="mx-auto min-h-screen max-w-4xl space-y-6 p-4 pb-24 md:p-8">
      {id ? <CentreDetail id={id} canEdit={canEdit} /> : <CentreList canEdit={canEdit} />}
    </main>
  );
}

function CentreList({ canEdit }) {
  const navigate = useNavigate();
  const [centres, setCentres] = useState(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    api.entities.DayCentre.filter({ active: true }, 'name').then(setCentres).catch((err) => { setCentres([]); setError(errText(err, 'Centres could not be loaded.')); });
  }, []);
  return (
    <>
      <header className="space-y-1">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Back</Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 font-heading text-2xl font-bold"><School className="h-6 w-6 text-primary" />Day centres</h1>
          {canEdit && <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add centre</Button>}
        </div>
        <p className="text-sm text-muted-foreground">Day program centres, their rooms, weekly programs and room bookings.</p>
      </header>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {centres === null ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : centres.length === 0 ? (
        <Card><CardContent className="pt-6 text-sm text-muted-foreground">No centres yet.{canEdit ? ' Add your first day program centre to start building programs and booking rooms.' : ''}</CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {centres.map((c) => (
            <Link key={c.id} to={`/centres/${c.id}`} className="rounded-xl border bg-card p-4 transition hover:border-primary hover:shadow-sm">
              <p className="font-semibold">{c.name}</p>
              {c.address && <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{c.address}</p>}
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><DoorOpen className="h-3.5 w-3.5" />{(c.rooms || []).length} rooms</p>
            </Link>
          ))}
        </div>
      )}
      <CentreForm open={adding} onOpenChange={setAdding} onSaved={(c) => navigate(`/centres/${c.id}`)} />
    </>
  );
}

function CentreForm({ open, onOpenChange, centre, onSaved }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setForm({ name: centre?.name || '', address: centre?.address || '', phone: centre?.phone || '', notes: centre?.notes || '', rooms: (centre?.rooms || []).map((r) => ({ ...r, capacity: r.capacity ?? '' })) });
    setError('');
  }, [open, centre]);
  const setRoom = (i, patch) => setForm((f) => ({ ...f, rooms: f.rooms.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give the centre a name.');
    setSaving(true); setError('');
    try {
      const payload = { name: form.name.trim(), address: form.address.trim(), phone: form.phone.trim(), notes: form.notes.trim(),
        rooms: form.rooms.filter((r) => r.name.trim()).map((r) => ({ id: r.id || newId(), name: r.name.trim(), capacity: r.capacity === '' ? null : Number(r.capacity) })) };
      const saved = centre?.id ? await api.entities.DayCentre.update(centre.id, payload) : await api.entities.DayCentre.create(payload);
      onOpenChange(false); onSaved?.(saved);
    } catch (err) { setError(errText(err, 'Unable to save the centre.')); }
    finally { setSaving(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{centre?.id ? 'Edit centre' : 'Add day centre'}</DialogTitle></DialogHeader>
        {form.rooms && <form id="centre-form" onSubmit={submit} className="space-y-3">
          <div className="space-y-1"><Label>Centre name *</Label><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Muswellbrook Day Program" /></div>
          <div className="space-y-1"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></div>
          <div className="space-y-1"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
          <div className="space-y-1"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Opening hours, parking, access" /></div>
          <div className="space-y-2">
            <Label>Rooms</Label>
            {form.rooms.map((r, i) => (
              <div key={r.id || i} className="flex items-center gap-2">
                <Input value={r.name} onChange={(e) => setRoom(i, { name: e.target.value })} placeholder="Room name, e.g. Art room" />
                <Input type="number" min="1" className="w-28" value={r.capacity} onChange={(e) => setRoom(i, { capacity: e.target.value })} placeholder="People" />
                <Button type="button" size="icon" variant="ghost" aria-label="Remove room" onClick={() => setForm((f) => ({ ...f, rooms: f.rooms.filter((_, j) => j !== i) }))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setForm((f) => ({ ...f, rooms: [...f.rooms, { id: '', name: '', capacity: '' }] }))}><Plus className="h-4 w-4" />Add room</Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>}
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="centre-form" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CentreDetail({ id, canEdit }) {
  const navigate = useNavigate();
  const [centre, setCentre] = useState(undefined);
  const [programs, setPrograms] = useState([]);
  const [clients, setClients] = useState([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([api.entities.DayCentre.get(id), api.entities.CentreProgram.filter({ centre_id: id, active: true }, 'start_time')]);
      setCentre(c); setPrograms(p);
    } catch (err) { setCentre(null); setError(errText(err, 'This centre could not be loaded.')); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (canEdit) api.entities.Client.filter({ status: 'active' }, 'full_name').then(setClients).catch(() => setClients([])); }, [canEdit]);
  const remove = async () => {
    if (!window.confirm(`Remove ${centre.name}? Its programs and bookings will be hidden.`)) return;
    try { await api.entities.DayCentre.update(centre.id, { active: false }); navigate('/centres'); }
    catch (err) { setError(errText(err, 'Unable to remove the centre.')); }
  };

  if (centre === undefined) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;
  if (!centre) return <p className="text-muted-foreground">{error || 'Centre not found.'} <Link to="/centres" className="underline">Back to centres</Link></p>;
  const rooms = centre.rooms || [];
  return (
    <>
      <header className="space-y-1">
        <Link to="/centres" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Day centres</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 font-heading text-2xl font-bold"><School className="h-6 w-6 text-primary" />{centre.name}</h1>
          {canEdit && <div className="flex gap-2"><Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Edit centre & rooms</Button><Button variant="ghost" onClick={remove}><Trash2 className="h-4 w-4" /></Button></div>}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {centre.address && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{centre.address}</span>}
          {centre.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{centre.phone}</span>}
          <span className="flex items-center gap-1"><DoorOpen className="h-3.5 w-3.5" />{rooms.map((r) => `${r.name}${r.capacity ? ` (${r.capacity})` : ''}`).join(', ') || 'No rooms yet'}</span>
        </div>
        {centre.notes && <p className="text-sm whitespace-pre-wrap">{centre.notes}</p>}
      </header>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Tabs defaultValue="programs">
        <TabsList><TabsTrigger value="programs">Programs</TabsTrigger><TabsTrigger value="bookings">Room bookings</TabsTrigger></TabsList>
        <TabsContent value="programs"><ProgramsTab centre={centre} programs={programs} clients={clients} canEdit={canEdit} onChanged={load} /></TabsContent>
        <TabsContent value="bookings"><BookingsTab centre={centre} programs={programs} canEdit={canEdit} /></TabsContent>
      </Tabs>
      <CentreForm open={editing} onOpenChange={setEditing} centre={centre} onSaved={load} />
    </>
  );
}

function ProgramsTab({ centre, programs, clients, canEdit, onChanged }) {
  const [editing, setEditing] = useState(null);
  const roomName = (rid) => (centre.rooms || []).find((r) => r.id === rid)?.name || '';
  const clientName = (cid) => clients.find((c) => c.id === cid)?.full_name;
  return (
    <div className="space-y-4 pt-2">
      {canEdit && <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />Add program</Button>}
      {programs.length === 0 && <p className="text-sm text-muted-foreground">No programs yet. Programs repeat every week on the same day and time.</p>}
      {WEEK_ORDER.map((d) => {
        const list = programs.filter((p) => p.day_of_week === d);
        if (!list.length) return null;
        return (
          <div key={d} className="space-y-2">
            <p className="text-sm font-semibold">{DAYS[d]}</p>
            {list.map((p) => {
              const attending = p.client_ids || [];
              return (
                <div key={p.id} className="rounded-xl border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-sm text-muted-foreground">{fmtTime(p.start_time)} to {fmtTime(p.end_time)}{roomName(p.room_id) ? ` · ${roomName(p.room_id)}` : ''}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {p.support_ratio && <Badge variant="outline">{p.support_ratio}</Badge>}
                      <Badge variant="secondary"><Users className="mr-1 h-3 w-3" />{attending.length}{p.capacity ? ` / ${p.capacity}` : ''}</Badge>
                      {canEdit && <Button size="icon" variant="ghost" aria-label="Edit program" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /></Button>}
                    </div>
                  </div>
                  {p.description && <p className="mt-1 text-sm whitespace-pre-wrap">{p.description}</p>}
                  {p.staff && <p className="mt-1 text-sm"><span className="font-medium">Staff: </span>{p.staff}</p>}
                  {canEdit && attending.length > 0 && <p className="mt-1 text-sm"><span className="font-medium">Clients: </span>{attending.map(clientName).filter(Boolean).join(', ')}</p>}
                </div>
              );
            })}
          </div>
        );
      })}
      <ProgramForm program={editing} centre={centre} programs={programs} clients={clients} onClose={() => setEditing(null)} onSaved={onChanged} />
    </div>
  );
}

function ProgramForm({ program, centre, programs, clients, onClose, onSaved }) {
  const open = !!program;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  useEffect(() => {
    if (!program) return;
    setForm({ name: program.name || '', description: program.description || '', day_of_week: String(program.day_of_week ?? 1), start_time: program.start_time || '09:00', end_time: program.end_time || '15:00',
      room_id: program.room_id || '', capacity: program.capacity ?? '', support_ratio: program.support_ratio || '', staff: program.staff || '', client_ids: program.client_ids || [] });
    setError(''); setClientFilter('');
  }, [program]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleClient = (cid) => setForm((f) => ({ ...f, client_ids: f.client_ids.includes(cid) ? f.client_ids.filter((x) => x !== cid) : [...f.client_ids, cid] }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give the program a name.');
    if (!(form.start_time < form.end_time)) return setError('The end time must be after the start time.');
    const day = Number(form.day_of_week);
    if (form.room_id) {
      const clash = programs.find((p) => p.id !== program.id && p.room_id === form.room_id && p.day_of_week === day && overlaps(p, form));
      if (clash) return setError(`That room is already used by ${clash.name} on ${DAYS[day]} ${fmtTime(clash.start_time)} to ${fmtTime(clash.end_time)}.`);
    }
    if (form.capacity !== '' && form.client_ids.length > Number(form.capacity)) return setError(`This program is full: ${form.client_ids.length} clients for ${form.capacity} places.`);
    setSaving(true); setError('');
    try {
      const payload = { ...form, name: form.name.trim(), day_of_week: day, capacity: form.capacity === '' ? null : Number(form.capacity), centre_id: centre.id };
      if (program.id) await api.entities.CentreProgram.update(program.id, payload); else await api.entities.CentreProgram.create(payload);
      onClose(); onSaved();
    } catch (err) { setError(errText(err, 'Unable to save the program.')); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${program.name}?`)) return;
    try { await api.entities.CentreProgram.update(program.id, { active: false }); onClose(); onSaved(); }
    catch (err) { setError(errText(err, 'Unable to remove the program.')); }
  };
  const shownClients = useMemo(() => clients.filter((c) => c.full_name.toLowerCase().includes(clientFilter.toLowerCase())), [clients, clientFilter]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{program?.id ? 'Edit program' : 'Add program'}</DialogTitle></DialogHeader>
        {form && <form id="program-form" onSubmit={submit} className="space-y-3">
          <div className="space-y-1"><Label>Program name *</Label><Input value={form.name} onChange={set('name')} placeholder="e.g. Art and craft, Cooking group, Life skills" /></div>
          <div className="space-y-1"><Label>What happens</Label><Textarea rows={2} value={form.description} onChange={set('description')} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1"><Label>Day</Label>
              <Select value={form.day_of_week} onValueChange={(v) => setForm((f) => ({ ...f, day_of_week: v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{WEEK_ORDER.map((d) => <SelectItem key={d} value={String(d)}>{DAYS[d]}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Start</Label><Input type="time" value={form.start_time} onChange={set('start_time')} /></div>
            <div className="space-y-1"><Label>End</Label><Input type="time" value={form.end_time} onChange={set('end_time')} /></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1"><Label>Room</Label>
              <Select value={form.room_id || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, room_id: v === 'none' ? '' : v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="none">No room</SelectItem>{(centre.rooms || []).map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Places</Label><Input type="number" min="1" value={form.capacity} onChange={set('capacity')} /></div>
            <div className="space-y-1"><Label>Ratio</Label>
              <Select value={form.support_ratio || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, support_ratio: v === 'none' ? '' : v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="none">Not set</SelectItem>{RATIOS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div className="space-y-1"><Label>Staff</Label><Input value={form.staff} onChange={set('staff')} placeholder="Who runs it" /></div>
          <div className="space-y-1">
            <Label>Clients attending ({form.client_ids.length})</Label>
            <Input value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} placeholder="Search clients" />
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2">
              {shownClients.length === 0 && <p className="text-sm text-muted-foreground">No clients found.</p>}
              {shownClients.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><Checkbox checked={form.client_ids.includes(c.id)} onCheckedChange={() => toggleClient(c.id)} />{c.full_name}</label>)}
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>}
        <DialogFooter className="gap-2">{program?.id && <Button variant="ghost" className="mr-auto text-destructive" onClick={remove}>Remove</Button>}<Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="program-form" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BookingsTab({ centre, programs, canEdit }) {
  const { user } = useAuth();
  const [date, setDate] = useState(todayISO());
  const [bookings, setBookings] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const rooms = centre.rooms || [];
  const load = useCallback(() => {
    setBookings(null);
    api.entities.RoomBooking.filter({ centre_id: centre.id, booking_date: date }, 'start_time').then(setBookings).catch((err) => { setBookings([]); setError(errText(err, 'Bookings could not be loaded.')); });
  }, [centre.id, date]);
  useEffect(() => { load(); }, [load]);
  const dayPrograms = programs.filter((p) => p.day_of_week === weekday(date) && p.room_id);

  const save = async (form) => {
    if (!form.title.trim()) return 'Say what the room is booked for.';
    if (!form.room_id) return 'Pick a room.';
    if (!(form.start_time < form.end_time)) return 'The end time must be after the start time.';
    const sameDay = form.booking_date === date ? bookings || [] : await api.entities.RoomBooking.filter({ centre_id: centre.id, booking_date: form.booking_date });
    const clash = sameDay.find((b) => b.id !== form.id && b.room_id === form.room_id && overlaps(b, form));
    if (clash) return `That room is already booked for ${clash.title}, ${fmtTime(clash.start_time)} to ${fmtTime(clash.end_time)}.`;
    const prog = programs.find((p) => p.room_id === form.room_id && p.day_of_week === weekday(form.booking_date) && overlaps(p, form));
    if (prog) return `${prog.name} uses that room every ${DAYS[prog.day_of_week]} ${fmtTime(prog.start_time)} to ${fmtTime(prog.end_time)}.`;
    const { id, ...payload } = form;
    try {
      if (id) await api.entities.RoomBooking.update(id, { ...payload, title: form.title.trim() });
      else await api.entities.RoomBooking.create({ ...payload, title: form.title.trim(), centre_id: centre.id, booked_by_name: user?.full_name || user?.email || '' });
    } catch (err) { return errText(err, 'Unable to save the booking.'); }
    setEditing(null); if (form.booking_date !== date) setDate(form.booking_date); else load();
    return '';
  };
  const remove = async (b) => {
    if (!window.confirm(`Cancel the booking for ${b.title}?`)) return;
    try { await api.entities.RoomBooking.delete(b.id); load(); } catch (err) { setError(errText(err, 'Unable to cancel the booking.')); }
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" variant="outline" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></Button>
        <Input type="date" className="w-44" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <Button size="icon" variant="outline" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}><ChevronRight className="h-4 w-4" /></Button>
        <span className="text-sm font-medium">{fmtDate(date)}</span>
        {canEdit && rooms.length > 0 && <Button className="ml-auto" onClick={() => setEditing({ room_id: rooms[0].id, booking_date: date, start_time: '09:00', end_time: '10:00', title: '', notes: '' })}><Plus className="h-4 w-4" />Book a room</Button>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rooms.length === 0 ? <p className="text-sm text-muted-foreground">Add rooms to this centre first (Edit centre & rooms).</p> : bookings === null ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rooms.map((r) => {
            const items = [
              ...dayPrograms.filter((p) => p.room_id === r.id).map((p) => ({ key: `p${p.id}`, title: p.name, start_time: p.start_time, end_time: p.end_time, program: true })),
              ...bookings.filter((b) => b.room_id === r.id).map((b) => ({ key: b.id, ...b })),
            ].sort((a, b) => a.start_time.localeCompare(b.start_time));
            return (
              <Card key={r.id}>
                <CardContent className="space-y-2 pt-4">
                  <p className="flex items-center gap-1.5 font-semibold"><DoorOpen className="h-4 w-4 text-primary" />{r.name}{r.capacity ? <span className="text-xs font-normal text-muted-foreground">{r.capacity} people</span> : null}</p>
                  {items.length === 0 && <p className="text-sm text-muted-foreground">Free all day.</p>}
                  {items.map((it) => (
                    <div key={it.key} className={`flex items-start justify-between gap-2 rounded-lg px-3 py-2 text-sm ${it.program ? 'bg-primary/10' : 'bg-muted'}`}>
                      <div className="min-w-0">
                        <p className="font-medium">{it.title}{it.program && <Badge variant="outline" className="ml-2">Program</Badge>}</p>
                        <p className="text-xs text-muted-foreground">{fmtTime(it.start_time)} to {fmtTime(it.end_time)}{it.booked_by_name ? ` · booked by ${it.booked_by_name}` : ''}</p>
                        {it.notes && <p className="text-xs whitespace-pre-wrap">{it.notes}</p>}
                      </div>
                      {canEdit && !it.program && <div className="flex shrink-0"><Button size="icon" variant="ghost" aria-label="Edit booking" onClick={() => setEditing(it)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Cancel booking" onClick={() => remove(it)}><Trash2 className="h-4 w-4" /></Button></div>}
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <BookingForm booking={editing} rooms={rooms} onClose={() => setEditing(null)} onSave={save} />
    </div>
  );
}

function BookingForm({ booking, rooms, onClose, onSave }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!booking) return;
    setForm({ id: booking.id, room_id: booking.room_id, booking_date: booking.booking_date, start_time: booking.start_time, end_time: booking.end_time, title: booking.title || '', notes: booking.notes || '' });
    setError('');
  }, [booking]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => { e.preventDefault(); setSaving(true); setError(await onSave(form)); setSaving(false); };
  return (
    <Dialog open={!!booking} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" />{booking?.id ? 'Edit booking' : 'Book a room'}</DialogTitle></DialogHeader>
        {form && <form id="booking-form" onSubmit={submit} className="space-y-3">
          <div className="space-y-1"><Label>What for *</Label><Input value={form.title} onChange={set('title')} placeholder="e.g. Family meeting, Music session" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><Label>Room</Label>
              <Select value={form.room_id} onValueChange={(v) => setForm((f) => ({ ...f, room_id: v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Date</Label><Input type="date" value={form.booking_date} onChange={set('booking_date')} /></div>
            <div className="space-y-1"><Label>Start</Label><Input type="time" value={form.start_time} onChange={set('start_time')} /></div>
            <div className="space-y-1"><Label>End</Label><Input type="time" value={form.end_time} onChange={set('end_time')} /></div>
          </div>
          <div className="space-y-1"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={set('notes')} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>}
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="booking-form" disabled={saving}>{saving ? 'Saving…' : 'Save booking'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
