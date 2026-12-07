import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

// Edit a list of named items: rename in place, move up/down, remove, add.
// Items are { key, label, ...rest }; the key stays the same when renamed so
// records that use it still line up.
export default function ListEditor({ items, onChange, addLabel = 'Add', placeholder = 'Name', newItem = () => ({ key: '', label: '' }), renderExtra }) {
  const set = (i, patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i, d) => { const next = [...items]; const [it] = next.splice(i, 1); next.splice(i + d, 0, it); onChange(next); };
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={it.key || `new-${i}`} className="rounded-lg border p-2 space-y-2">
          <div className="flex items-center gap-1">
            <Input value={it.label} onChange={(e) => set(i, { label: e.target.value })} placeholder={placeholder} />
            <Button type="button" size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
            <Button type="button" size="icon" variant="ghost" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
          </div>
          {renderExtra?.(it, (patch) => set(i, patch))}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, newItem()])}><Plus className="h-4 w-4" /> {addLabel}</Button>
    </div>
  );
}
