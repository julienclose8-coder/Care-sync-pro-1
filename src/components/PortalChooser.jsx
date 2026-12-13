import React from 'react';
import { HeartHandshake, LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { api } from '@/api/client';

const PORTALS = [
  { value: 'worker', title: 'Support Worker', text: 'Your shifts, clock on and off, care notes and timesheet.', icon: HeartHandshake },
  { value: 'admin', title: 'Admin', text: 'Clients, workers, rostering, billing and settings.', icon: LayoutDashboard },
  { value: 'client', title: 'Client view', text: 'See the app the way a client sees it. Read-only.', icon: UserRound },
];

// Shown to admins after signing in so they can pick which side of the app to use.
export default function PortalChooser({ user, onChoose }) {
  return (
    <div className="safe-area-top min-h-screen bg-slate-100/70 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-heading text-2xl font-bold">Welcome back{user?.full_name ? `, ${user.full_name}` : ''}</h1>
          <p className="text-sm text-muted-foreground">Where would you like to go?</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {PORTALS.map(({ value, title, text, icon: Icon }) => (
            <Card key={value} className="transition hover:border-primary hover:shadow-md">
              <button type="button" className="w-full text-left" onClick={() => onChoose(value)}>
                <CardContent className="p-6 space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Icon className="w-5 h-5" /></div>
                  <div className="font-heading text-lg font-semibold">{title}</div>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </CardContent>
              </button>
            </Card>
          ))}
        </div>
        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={() => api.auth.logout()}><LogOut className="w-4 h-4" /> Sign out</Button>
        </div>
      </div>
    </div>
  );
}

// Small button that takes an admin back to the chooser.
export function SwitchPortalButton({ portal, onClick }) {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={onClick}
      className={`fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] right-4 z-50 inline-flex h-11 min-h-11 items-center justify-center rounded-full border bg-background px-4 text-sm font-medium leading-none text-foreground shadow-lg ${portal === 'admin' || portal === 'worker' ? 'preview-admin' : ''}`}
    >
      Switch portal
    </Button>
  );
}
