import React from 'react';

const LABEL = /^(Purpose|Scope|Policy|Procedure|Responsibilities|Meets|Never exempted|Worked example|What we expect|Steps|Reportable incidents|Notifiable|Full policy|Support workers CAN|The NDIS WON'T pay for, and support workers must not do on a shift|Lawn mowing and gardening|Source|Testing|How testing is done|Consent and refusing a test|Keeping results private|After a non-negative or positive result|Getting help|Before workers help \(a manager checks\)|Workers must not|Storage|Smoking and vaping|Driving|PPE|Key external[^:]*):/;

// Shows a policy or procedure with its headings, numbered steps and bullets laid out.
export default function PolicyContent({ text }) {
  const blocks = String(text || '').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((block, i) => {
        if (/^Part [A-Z] –/.test(block)) return <p key={i} className="text-xs font-semibold uppercase tracking-wide text-primary">{block}</p>;
        const num = block.match(/^(\d+)\.\s+(.*)$/s);
        if (num) return <div key={i} className="flex gap-2 pl-1"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{num[1]}</span><p className="whitespace-pre-wrap">{num[2]}</p></div>;
        if (block.split('\n').every((l) => l.startsWith('• '))) return <ul key={i} className="list-disc space-y-1 pl-6">{block.split('\n').map((l) => <li key={l}>{l.slice(2)}</li>)}</ul>;
        return (
          <div key={i} className="space-y-1">
            {block.split('\n').map((line, j) => {
              const m = line.match(LABEL);
              if (!m) return <p key={j} className="whitespace-pre-wrap">{line}</p>;
              const rest = line.slice(m[0].length).trim();
              return <p key={j} className="whitespace-pre-wrap"><span className="font-semibold text-foreground">{m[1]}:</span>{rest ? ` ${rest}` : ''}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
