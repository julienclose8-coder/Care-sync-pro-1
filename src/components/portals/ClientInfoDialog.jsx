import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CareNotesWorkspace from '@/components/notes/CareNotesWorkspace';
import HazardsPanel from '@/components/hazards/HazardsPanel';
import MedicationsPanel from '@/components/clients/MedicationsPanel';
import { DisabilityNeedsView } from '@/components/clients/DisabilityNeedsEditor';
import HouseCheckPanel from '@/components/hazards/HouseCheckPanel';

// What a support worker sees about a client they support.
export default function ClientInfoDialog({ client, onOpenChange }) {
  const [goals, setGoals] = useState([]);
  const [home, setHome] = useState(null);

  useEffect(() => {
    if (!client) return;
    setGoals([]); setHome(null);
    api.entities.Goal.filter({ client_id: client.id }).then((rows) => setGoals(rows.filter((g) => g.status !== 'achieved' && g.status !== 'archived'))).catch(() => {});
    api.entities.HomeAssessment.filter({ client_id: client.id }).then((rows) => setHome(rows[0] || null)).catch(() => {});
  }, [client?.id]);

  const details = (rows) => rows.filter(([, value]) => value).map(([label, value]) => (
    <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap break-words text-sm">{value}</dd></div>
  ));

  return (
    <Dialog open={!!client} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="w-[calc(100%-2rem)] sm:w-full sm:max-w-2xl grid-cols-1 max-h-[90dvh] overflow-y-auto">
        {client && <>
          <DialogHeader><DialogTitle>{client.full_name}</DialogTitle></DialogHeader>
          <Tabs defaultValue="about" className="min-w-0">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="about">About</TabsTrigger>
              <TabsTrigger value="plan">Support plan</TabsTrigger>
              <TabsTrigger value="meds">Medication</TabsTrigger>
              <TabsTrigger value="safety">Safety</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
            </TabsList>

            <TabsContent value="about" className="space-y-3">
              <dl className="space-y-3 rounded-lg border bg-muted/30 p-4">
                {details([['Phone', client.phone], ['Address', client.address], ['How to get in', home?.access_details], ['Funding', client.funding_type], ['Emergency contact', client.emergency_contact], ['Preferences', client.preferences]])}
              </dl>
            </TabsContent>

            <TabsContent value="plan" className="space-y-3">
              <dl className="space-y-3 rounded-lg border bg-muted/30 p-4">
                {details([['Disability details', client.disability_info], ['Support needs', client.support_needs], ['Support plan', client.plan_instructions], ['Medication guidelines', client.medication_info]])}
                {!client.disability_info && !client.support_needs && !client.plan_instructions && !client.medication_info && <p className="text-sm text-muted-foreground">No support plan details recorded yet.</p>}
              </dl>
              <DisabilityNeedsView client={client} />
              {goals.length > 0 && (
                <div className="rounded-lg border p-4 space-y-2">
                  <p className="text-sm font-semibold">Goals</p>
                  <ul className="space-y-1.5">{goals.map((g) => <li key={g.id} className="text-sm"><span className="font-medium">{g.title}</span>{g.description ? <span className="text-muted-foreground"> · {g.description}</span> : null}</li>)}</ul>
                </div>
              )}
            </TabsContent>

            <TabsContent value="meds">
              <MedicationsPanel client={client} />
            </TabsContent>

            <TabsContent value="safety" className="space-y-4">
              <HazardsPanel clientId={client.id} />
              {client.in_home_support && <HouseCheckPanel clientId={client.id} />}
            </TabsContent>

            <TabsContent value="notes">
              <CareNotesWorkspace key={client.id} clientId={client.id} clientName={client.full_name} />
            </TabsContent>
          </Tabs>
        </>}
      </DialogContent>
    </Dialog>
  );
}
