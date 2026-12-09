import React from 'react';
import { Link } from 'react-router-dom';
import { Siren } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Worker portal: one big button to report an incident, plus their past reports.
export default function IncidentReportLink() {
  return <section className="space-y-3 rounded-xl border-2 border-red-200 bg-card p-4">
    <h2 className="font-heading font-semibold">Incidents</h2>
    <p className="text-sm text-muted-foreground">Something happened on shift? Report it here and it goes straight to your manager. Do it before the end of your shift.</p>
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="destructive" className="min-h-[48px]"><Link to="/incidents?new=1"><Siren className="h-4 w-4" />Report an incident</Link></Button>
      <Button asChild variant="outline" className="min-h-[48px]"><Link to="/incidents">My reports</Link></Button>
    </div>
  </section>;
}
