import React from 'react';
import { Home, Clock, NotebookPen, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

export const WORKER_TABS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'timesheet', label: 'Timesheet', icon: Clock },
  { id: 'notes', label: 'Client notes', icon: NotebookPen },
  { id: 'profile', label: 'My profile', icon: UserRound },
];

// Phones: fixed bar along the bottom. Larger screens: a tab strip under the header.
export default function WorkerBottomNav({ tab, onChange, badges = {} }) {
  const item = ({ id, label, icon: Icon }, mobile) => (
    <button
      key={id}
      type="button"
      aria-current={tab === id ? 'page' : undefined}
      onClick={() => onChange(id)}
      className={cn(
        'relative flex items-center justify-center rounded-lg text-xs font-medium',
        mobile ? 'min-h-14 min-w-0 flex-col gap-1 px-1' : 'gap-2 px-4 py-2 text-sm',
        tab === id ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted',
      )}
    >
      <Icon aria-hidden="true" className="h-5 w-5" />
      <span className="truncate max-w-full">{label}</span>
      {badges[id] > 0 && <span className={cn('rounded-full bg-destructive px-1.5 text-[10px] font-bold leading-4 text-white', mobile && 'absolute right-2 top-1')}>{badges[id]}</span>}
    </button>
  );
  return (
    <>
      <nav aria-label="Worker sections" className="hidden md:flex max-w-4xl mx-auto gap-1 px-4 md:px-8 pt-4">
        {WORKER_TABS.map((t) => item(t, false))}
      </nav>
      <nav aria-label="Worker bottom navigation" className="bottom-tab-bar fixed bottom-0 inset-x-0 z-50 grid grid-cols-4 border-t bg-background px-2 py-2 md:hidden" style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}>
        {WORKER_TABS.map((t) => item(t, true))}
      </nav>
    </>
  );
}
