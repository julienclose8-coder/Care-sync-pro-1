import { jsPDF } from 'jspdf';
import { formatCurrency } from '@/lib/format';

const fmtDate = (value) => (value ? new Date(value).toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney' }) : '');
const fmtDateTime = (value) => new Date(value).toLocaleString('en-AU', { timeZone: 'Australia/Sydney' });

// Builds the onboarding record as a PDF: client details, support needs,
// quotation, and which required documents have evidence on file.
export function buildOnboardingPdf(client, { preparedBy = '', organisation = '' } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const left = 16, width = 178, bottom = 280;
  let y = 18;
  const ensure = (h) => { if (y + h > bottom) { doc.addPage(); y = 18; } };
  const heading = (text) => { ensure(12); y += 3; doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(text, left, y); y += 2; doc.setDrawColor(25, 123, 110); doc.line(left, y, left + width, y); y += 6; };
  const row = (label, value) => {
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(String(value || '—'), width - 58);
    doc.setFont('helvetica', 'bold');
    const labelLines = doc.splitTextToSize(String(label), 54);
    const rows = Math.max(lines.length, labelLines.length);
    ensure(rows * 5 + 2);
    doc.text(labelLines, left, y);
    doc.setFont('helvetica', 'normal'); doc.text(lines, left + 58, y);
    y += rows * 5 + 1.5;
  };

  const ob = client.onboarding || {};
  const now = new Date().toISOString();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('Client onboarding record', left, y); y += 7;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  if (organisation) { doc.text(organisation, left, y); y += 5; }
  doc.text(`Generated ${fmtDateTime(now)}${preparedBy ? ` by ${preparedBy}` : ''}`, left, y); y += 4;

  heading('Client details');
  row('Full name', client.full_name);
  row('Date of birth', fmtDate(client.date_of_birth));
  row('Email', client.email);
  row('Phone', client.phone);
  row('Address', client.address);
  row('Emergency contact', client.emergency_contact);
  row('Funding type', client.funding_type);
  row('Plan manager', client.plan_manager);

  heading('Support needs');
  row('Support type', ob.service_type);
  row('Disabilities', (client.disabilities || []).map((d) => d.label).join(', '));
  row('Support needs', [...(client.support_need_items || []).map((n) => `- ${n.label}`), client.support_needs].filter(Boolean).join('\n'));
  row('Preferences', client.preferences);

  heading('Quotation (estimate, not an invoice)');
  row('Weekly hours', ob.weekly_hours);
  row('Quoted hourly rate', ob.quoted_hourly_rate != null ? formatCurrency(ob.quoted_hourly_rate) : '');
  row('Weekly estimate', ob.weekly_estimate != null ? formatCurrency(ob.weekly_estimate) : '');
  row('Conditions', ob.quotation_notes);
  row('Onboarding completed', fmtDate(ob.completed_at));

  if (ob.answers?.length) {
    heading('Other questions');
    ob.answers.forEach((x) => row(x.label, x.answer));
  }

  heading('Documents and evidence');
  const evidence = ob.evidence || [];
  const required = ob.required_documents || [];
  if (!required.length && !evidence.length) row('Documents', 'None recorded');
  required.forEach((name) => {
    const files = evidence.filter((e) => e.document === name);
    row(name, files.length ? `Received: ${files.map((f) => `${f.name} (${fmtDate(f.uploaded_date)})`).join(', ')}` : 'NOT YET RECEIVED');
  });
  evidence.filter((e) => !required.includes(e.document)).forEach((f) => row(f.document || 'Other evidence', `${f.name} (${fmtDate(f.uploaded_date)})`));

  heading('Sign-off');
  ensure(30);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text('Client / representative: ____________________________   Date: ____________', left, y); y += 12;
  doc.text('Staff member: ______________________________________   Date: ____________', left, y);

  return doc;
}

export const onboardingPdfName = (client) =>
  `Onboarding-${(client.full_name || 'client').replace(/[^\w]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.pdf`;
