import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, LogOut, Plane, UserRound, ChevronRight, Siren } from 'lucide-react';
import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import ComplaintPortalLink from '@/components/complaints/ComplaintPortalLink';
import PushNotificationsCard from '@/components/help/PushNotificationsCard';

const Row = ({ icon: Icon, label, hint, ...props }) => {
  const Comp = props.to ? Link : 'button';
  return (
    <Comp type={props.to ? undefined : 'button'} {...props} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50">
      <Icon className="w-5 h-5 text-primary shrink-0" />
      <span className="flex-1 min-w-0"><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span>
      <ChevronRight className="w-4 h-4 text-muted-foreground" />
    </Comp>
  );
};

// My profile: contact details, leave, policies and guides, feedback, sign out.
export default function WorkerProfileTab({ user, upcomingCount, hoursDone, onEditProfile, onLeave }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-teal-500 flex items-center justify-center text-white"><UserRound className="w-7 h-7" /></div>
        <div className="min-w-0">
          <h1 className="font-heading text-xl font-bold truncate">{user.full_name || user.email}</h1>
          <p className="text-sm text-muted-foreground truncate">{user.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border bg-card px-4 py-3"><p className="text-xs text-muted-foreground">Upcoming shifts</p><p className="font-heading text-2xl font-extrabold">{upcomingCount}</p></div>
        <div className="rounded-xl border bg-card px-4 py-3"><p className="text-xs text-muted-foreground">Hours completed</p><p className="font-heading text-2xl font-extrabold">{hoursDone}</p></div>
      </div>

      <div className="rounded-xl border bg-card divide-y overflow-hidden">
        <Row icon={UserRound} label="My details" hint="Phone and address" onClick={onEditProfile} />
        <Row icon={Plane} label="Apply for leave / unavailability" hint="Subject to manager approval" onClick={onLeave} />
        <Row icon={Siren} label="My incident reports" to="/incidents" />
        <Row icon={BookOpen} label="Policies" to="/policies" />
        <Row icon={BookOpen} label="NDIS guide" to="/ndis-guide" />
      </div>

      <PushNotificationsCard />

      <ComplaintPortalLink type="internal" />

      <Button variant="outline" className="w-full" onClick={() => api.auth.logout()}><LogOut className="w-4 h-4" /> Sign out</Button>
    </div>
  );
}
