import React from 'react';
import { cn } from '@/lib/utils';

// Black page header with a coloured stripe and icon.
// tone 'roster' = green with an amber touch, 'worker' = blue with a sky touch.
const TONES = {
  roster: { stripe: 'from-green-500 via-green-400 to-amber-400', icon: 'bg-green-600' },
  worker: { stripe: 'from-blue-600 via-blue-500 to-sky-400', icon: 'bg-blue-600' },
};

export default function SectionBanner({ tone = 'roster', icon: Icon, title, subtitle, children, className }) {
  const colours = TONES[tone] || TONES.roster;
  return (
    <div className={cn('overflow-hidden rounded-2xl bg-zinc-950 text-white shadow-md', className)}>
      <div className={cn('h-1.5 bg-gradient-to-r', colours.stripe)} aria-hidden="true" />
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 md:p-5">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', colours.icon)}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-heading text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
            {subtitle && <div className="text-sm text-zinc-300">{subtitle}</div>}
          </div>
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
