import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// Big tap-friendly choice buttons. `multiple` picks many; otherwise one.
export default function Chips({ options, value, onChange, multiple = false, tone = 'primary', disabled, label }) {
  const chosen = multiple ? (value || []) : [value];
  const toggle = key => {
    if (!multiple) return onChange(key === value ? '' : key);
    onChange(chosen.includes(key) ? chosen.filter(k => k !== key) : [...chosen, key]);
  };
  const on = tone === 'danger' ? 'border-red-500 bg-red-50 text-red-800' : 'border-primary bg-primary/10 text-primary';
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">
    {options.map(([key, text]) => {
      const active = chosen.includes(key);
      return <button key={key} type="button" disabled={disabled} aria-pressed={active} onClick={() => toggle(key)}
        className={cn('inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50', active ? on : 'border-border bg-background hover:bg-muted')}>
        {active && <Check aria-hidden="true" className="h-4 w-4" />}{text}
      </button>;
    })}
  </div>;
}
