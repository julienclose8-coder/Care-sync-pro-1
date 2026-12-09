import React, { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import CareNotesWorkspace from '@/components/notes/CareNotesWorkspace';
import HazardsPanel from '@/components/hazards/HazardsPanel';
import EquipmentPanel from '@/components/activities/EquipmentPanel';
import MedicationsPanel from '@/components/clients/MedicationsPanel';
import { DisabilityNeedsView } from '@/components/clients/DisabilityNeedsEditor';
import HouseCheckPanel from '@/components/hazards/HouseCheckPanel';
import { CLIENT_SETTINGS, hasHome, supportSetting } from '@/lib/supportSettings';
import { lifeArea } from '@/lib/ndis';
import { Accessibility, ClipboardList, HeartHandshake, Home, KeyRound, MapPin, NotebookPen, Phone, Pill, ShieldAlert, Sparkles, Target, UserRound, Wallet } from 'lucide-react';

const TERMS = { short: 'Short-term', medium: 'Medium-term', long: 'Long-term' };
const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

function Section({ icon: Icon, title, children }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-primary" />{title}</h3>
      {children}
    </section>
  );
}

function Field({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3 py-2 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="whitespace-pre-wrap break-words text-sm">{children}</div>
      </div>
    </div>
  );
}

const Empty = ({ children }) => <p className="text-sm text-muted-foreground">{children}</p>;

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

  const setting = client ? supportSetting(client) : '';
  const showHouseCheck = client && (client.in_home_support || hasHome(setting));
  const hasPlan = client && (client.disability_info || client.support_needs || client.plan_instructions || (client.disabilities || []).length || (client.support_need_items || []).length);
  const contact = client ? [
    ['Phone', Phone, client.phone && <a href={`tel:${client.phone.replace(/\s+/g, '')}`} className="text-primary underline-offset-2 hover:underline">{client.phone}</a>],
    ['Address', MapPin, client.address && <a href={`https://maps.google.com/?q=${encodeURIComponent(client.address)}`} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">{client.address}</a>],
    ['How to get in', KeyRound, home?.access_details],
    ['Emergency contact', ShieldAlert, client.emergency_contact],
  ].filter(([, , v]) => v) : [];

  return (
    <Dialog open={!!client} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:rounded-2xl [&>button:last-child]:right-3 [&>button:last-child]:top-3 [&>button:last-child]:flex [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:rounded-full [&>button:last-child]:!bg-white/20 [&>button:last-child]:p-2 [&>button:last-child]:!text-primary-foreground [&>button:last-child]:opacity-100">
        {client && <>
          <div className="bg-gradient-to-br from-primary to-primary/80 px-5 pb-4 pt-5 text-primary-foreground">
            <div className="flex items-center gap-3 pr-8">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg font-bold">{initials(client.full_name)}</div>
              <div className="min-w-0">
                <DialogTitle className="truncate text-xl font-bold">{client.full_name}</DialogTitle>
                <DialogDescription className="text-sm text-primary-foreground/80">Client information for your shifts</DialogDescription>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {setting && <Badge className="border-0 bg-white/20 text-primary-foreground hover:bg-white/20">{CLIENT_SETTINGS[setting] || setting}</Badge>}
              {client.funding_type && <Badge className="border-0 bg-white/20 text-primary-foreground hover:bg-white/20">{client.funding_type}</Badge>}
              {(client.disabilities || []).slice(0, 3).map((d) => <Badge key={d.key} className="border-0 bg-white/20 text-primary-foreground hover:bg-white/20">{d.label}</Badge>)}
            </div>
          </div>

          <Tabs defaultValue="about" className="flex min-h-0 flex-1 flex-col">
            <div className="border-b bg-background px-3 pt-3">
              <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto bg-transparent p-0 pb-2 [scrollbar-width:none]">
                {[['about', 'About', UserRound], ['plan', 'Support plan', ClipboardList], ['meds', 'Medication', Pill], ['safety', 'Safety', ShieldAlert], ['notes', 'Notes', NotebookPen]].map(([value, label, Icon]) => (
                  <TabsTrigger key={value} value={value} className="shrink-0 gap-1.5 rounded-full border border-transparent px-3 py-1.5 text-sm data-[state=active]:border-primary/30 data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none">
                    <Icon className="h-4 w-4" />{label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4">
              <TabsContent value="about" className="mt-0 focus-visible:outline-none focus-visible:ring-0 space-y-3">
                <Section icon={Phone} title="Contact and access">
                  {contact.length ? <div className="divide-y">{contact.map(([label, Icon, value]) => <Field key={label} icon={Icon} label={label}>{value}</Field>)}</div> : <Empty>No contact details recorded yet.</Empty>}
                </Section>
                <Section icon={Sparkles} title="Preferences">
                  {client.preferences ? <p className="whitespace-pre-wrap text-sm">{client.preferences}</p> : <Empty>No preferences recorded yet.</Empty>}
                </Section>
                {client.funding_type && <Section icon={Wallet} title="Funding"><p className="text-sm">{client.funding_type}{client.plan_manager ? ` · Plan manager: ${client.plan_manager}` : ''}</p></Section>}
              </TabsContent>

              <TabsContent value="plan" className="mt-0 focus-visible:outline-none focus-visible:ring-0 space-y-3">
                {!hasPlan && <Section icon={ClipboardList} title="Support plan"><Empty>No support plan details recorded yet. Ask the office if you need more information.</Empty></Section>}
                {((client.disabilities || []).length > 0 || (client.support_need_items || []).length > 0) && <Section icon={HeartHandshake} title="Disability and support needs"><DisabilityNeedsView client={client} /></Section>}
                {client.disability_info && <Section icon={Accessibility} title="Disability details"><p className="whitespace-pre-wrap text-sm">{client.disability_info}</p></Section>}
                {client.support_needs && <Section icon={HeartHandshake} title="More about their support needs"><p className="whitespace-pre-wrap text-sm">{client.support_needs}</p></Section>}
                {client.plan_instructions && <Section icon={ClipboardList} title="How to support them"><p className="whitespace-pre-wrap text-sm">{client.plan_instructions}</p></Section>}
                {goals.length > 0 && (
                  <Section icon={Target} title="Goals">
                    <ul className="space-y-3">
                      {goals.map((g) => (
                        <li key={g.id} className="rounded-lg border-l-4 border-primary bg-muted/40 px-3 py-2">
                          <p className="text-sm font-medium">{g.title}</p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {g.term && <Badge variant="outline" className="text-xs">{TERMS[g.term] || g.term}</Badge>}
                            {lifeArea(g.life_area) && <Badge variant="outline" className="text-xs">{lifeArea(g.life_area).label}</Badge>}
                          </div>
                          {g.supports && <p className="mt-1 text-sm text-muted-foreground"><span className="font-medium text-foreground">How we help: </span>{g.supports}</p>}
                          {!g.supports && g.description && <p className="mt-1 text-sm text-muted-foreground">{g.description}</p>}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
              </TabsContent>

              <TabsContent value="meds" className="mt-0 focus-visible:outline-none focus-visible:ring-0"><MedicationsPanel client={client} /></TabsContent>

              <TabsContent value="safety" className="mt-0 focus-visible:outline-none focus-visible:ring-0 space-y-4">
                <HazardsPanel clientId={client.id} />
                <EquipmentPanel clientId={client.id} />
                {showHouseCheck && <HouseCheckPanel clientId={client.id} />}
                {!showHouseCheck && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Home className="h-3.5 w-3.5" />No home visits, so there is no house check for this client.</p>}
              </TabsContent>

              <TabsContent value="notes" className="mt-0 focus-visible:outline-none focus-visible:ring-0">
                <CareNotesWorkspace key={client.id} clientId={client.id} clientName={client.full_name} />
              </TabsContent>
            </div>
          </Tabs>
        </>}
      </DialogContent>
    </Dialog>
  );
}
