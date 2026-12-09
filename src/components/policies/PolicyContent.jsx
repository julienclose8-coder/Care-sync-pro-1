import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const LABEL = /^(Purpose|Scope|Policy|Procedure|Responsibilities|Meets|Never exempted|Worked example|Full medication documents|What we expect|Steps|Reportable incidents|Notifiable|Full policy|Support workers CAN|The NDIS WON'T pay for, and support workers must not do on a shift|Lawn mowing and gardening|Source|Testing|How testing is done|Consent and refusing a test|Keeping results private|After a non-negative or positive result|Getting help|Before workers help \(a manager checks\)|Workers must not|Storage|Smoking and vaping|Driving|PPE|Key external[^:]*):/;

// Longer documents (such as the medication policy, procedures and guide) are
// written in Markdown, with headings, bold text, tables and sub-steps.
const isMarkdown = (text) => /^(#{2,4} |\|.*\|\s*$)|\*\*\S/m.test(text);

// Each Markdown element gets the app's styling. react-markdown also passes a
// `node` prop, which must not reach the DOM.
const styled = (Tag, className) => {
  const Styled = ({ node: _node, ...props }) => <Tag className={className} {...props} />;
  return Styled;
};

const MARKDOWN = {
  h1: styled('h3', 'pt-2 font-semibold text-base text-foreground'),
  h2: styled('h3', 'pt-2 font-semibold text-base text-foreground'),
  h3: styled('h4', 'pt-1 font-semibold text-foreground'),
  h4: styled('h5', 'font-semibold text-foreground'),
  strong: styled('strong', 'font-semibold text-foreground'),
  ol: styled('ol', 'list-decimal space-y-1 pl-6 marker:font-semibold marker:text-primary'),
  ul: styled('ul', 'list-disc space-y-1 pl-6'),
  table: ({ node: _node, ...props }) => <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-xs" {...props} /></div>,
  th: styled('th', 'border-b bg-muted/60 px-2 py-1.5 font-semibold align-top'),
  td: styled('td', 'border-b px-2 py-1.5 align-top'),
  hr: styled('hr', 'my-2'),
};

function MarkdownContent({ text }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>{text}</ReactMarkdown>
    </div>
  );
}

// Shows a policy or procedure with its headings, numbered steps and bullets laid out.
export default function PolicyContent({ text }) {
  if (isMarkdown(String(text || ''))) return <MarkdownContent text={String(text)} />;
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
