// Privacy: strip identifiers from text before it is sent to the AI provider, which
// processes it outside Australia (APP 8). The NDIS Commission expects participant
// information sent to AI tools to be de-identified, so the AI only ever sees a
// first name plus the care details it needs to write the note.

const PATTERNS: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]'],
  // Australian mobile and landline numbers, with or without +61, spaces or dashes.
  [/(\+?61[\s-]?|\b0)[2-478](?:[\s-]?\d){8}\b/g, '[phone]'],
  [/\b1[38]00(?:[\s-]?\d){6}\b/g, '[phone]'],
  // Medicare (10 or 11 digits) and NDIS numbers (9 digits starting 43), with spaces.
  [/\b\d{4}[\s-]?\d{5}[\s-]?\d(?:[\s-]?\d)?\b/g, '[ID number]'],
  [/\b43\d{7}\b/g, '[NDIS number]'],
  // Street addresses such as "12 Smith Street" or "4/88 Main Rd".
  [/\b\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)?\s+(?:[A-Z][a-z']+\s){1,3}(?:Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Lane|Ln|Court|Ct|Crescent|Cres|Place|Pl|Parade|Pde|Way|Close|Cl|Terrace|Tce|Highway|Hwy|Boulevard|Blvd|Circuit|Cct)\b\.?/g, '[address]'],
  // Dates of birth written as "DOB 01/02/1990" or "born 1 Feb 1990".
  [/\b(?:DOB|D\.O\.B\.?|date of birth|born)[:\s]+[\w\s/.-]{6,20}?\d{4}\b/gi, '[date of birth]'],
];

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// names: full names whose surnames (and any middle names) should be removed. The
// first name is kept so the note still reads naturally.
export function redactForAI(text: unknown, names: string[] = []): string {
  let out = typeof text === 'string' ? text : '';
  if (!out) return out;
  for (const [pattern, label] of PATTERNS) out = out.replace(pattern, label);
  for (const name of names) {
    const parts = String(name || '').trim().split(/\s+/).filter((p) => p.length > 1);
    if (parts.length < 2) continue;
    // Whole name first (keeping the first name), then each other part on its own.
    out = out.replace(new RegExp(`\\b${escape(parts.join(' '))}\\b`, 'gi'), parts[0]);
    for (const part of parts.slice(1)) out = out.replace(new RegExp(`\\b${escape(part)}\\b`, 'gi'), '[surname]');
  }
  return out;
}

export function firstNameOnly(name: unknown, fallback = 'the client') {
  return String(name || '').trim().split(/\s+/)[0] || fallback;
}
