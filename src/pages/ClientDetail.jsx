import React, { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api } from '@/api/client';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Pencil, Phone, Mail, MapPin, CalendarDays, HeartPulse, Sparkles, ShieldAlert, UserRound, ClipboardCheck, GraduationCap, Home, Target, NotebookPen, Receipt, CalendarClock, UsersRound, ChevronRight, AlertTriangle, Accessibility, Pill, FileText, ListChecks } from "lucide-react";
import ClientForm from "@/components/clients/ClientForm";
import GoalsCard from "@/components/clients/GoalsCard";
import MedicationsPanel from "@/components/clients/MedicationsPanel";
import DisabilityPanel from "@/components/clients/DisabilityPanel";
import HomeSafetyCard from "@/components/clients/HomeSafetyCard";
import HazardsPanel from "@/components/hazards/HazardsPanel";
import SupportActivitiesPanel from "@/components/activities/SupportActivitiesPanel";
import EquipmentPanel from "@/components/activities/EquipmentPanel";
import HouseCheckPanel from "@/components/hazards/HouseCheckPanel";
import NotesCard from "@/components/clients/NotesCard";
import SupportsCard from "@/components/clients/SupportsCard";
import SupportTeamCard from "@/components/clients/SupportTeamCard";
import { buildWorkerList } from "@/lib/workerList";
import TrainingRequirementsCard from "@/components/clients/TrainingRequirementsCard";
import BillingCard from "@/components/clients/BillingCard";
import ClientSettingDialog from "@/components/clients/ClientSettingDialog";
import SupportLocationSummary from "@/components/supports/SupportLocationSummary";
import { CLIENT_SETTINGS, hasHome, supportSetting } from "@/lib/supportSettings";
import ClientOnboardingCard from '@/components/clients/ClientOnboardingCard';
import InviteClientButton from "@/components/clients/InviteClientButton";
import ArchiveClientButton from '@/components/clients/ArchiveClientButton';
import { usePageRefresh } from '@/hooks/usePullToRefresh';

const STATUS_STYLES = {
  active: "bg-emerald-100 text-emerald-700",
  on_hold: "bg-amber-100 text-amber-700",
  inactive: "bg-slate-100 text-slate-500",
};

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3">
      <Icon className="w-4 h-4 text-primary shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="text-sm whitespace-pre-wrap">{value || "—"}</p>
      </div>
    </div>
  );
}

function ProfileCard({ client }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="w-4 h-4 text-primary" /> Profile
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <InfoRow icon={Mail} label="Email" value={client.email} />
        <InfoRow icon={Phone} label="Phone" value={client.phone} />
        <InfoRow icon={MapPin} label="Address" value={client.address} />
        <div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">Usual support setting</p><SupportLocationSummary record={client} client={client} /></div>
        <InfoRow icon={CalendarDays} label="Date of birth" value={client.date_of_birth} />
        <InfoRow icon={HeartPulse} label="Support needs" value={client.support_needs} />
        <InfoRow icon={Sparkles} label="Preferences" value={client.preferences} />
        <InfoRow icon={ShieldAlert} label="Emergency contact" value={client.emergency_contact} />
        <InfoRow icon={Accessibility} label="Disability details" value={client.disability_info} />
        <InfoRow icon={Pill} label="Medication guidelines" value={client.medication_info} />
        <div className="sm:col-span-2"><InfoRow icon={FileText} label="Support plan" value={client.plan_instructions} /></div>
      </CardContent>
    </Card>
  );
}

// Each part of the client record other than the profile opens on its own page.
const SECTIONS = [
  { key: "onboarding", label: "Onboarding", icon: ClipboardCheck },
  { key: "supports", label: "Supports & shifts", icon: CalendarClock },
  { key: "activities", label: "Support activities & checklists", icon: ListChecks },
  { key: "team", label: "Support team", icon: UsersRound },
  { key: "disability", label: "Disability & support needs", icon: Accessibility },
  { key: "medication", label: "Medication", icon: Pill },
  { key: "equipment", label: "Equipment & PPE", icon: Accessibility },
  { key: "goals", label: "Goals", icon: Target },
  { key: "notes", label: "Notes", icon: NotebookPen },
  { key: "billing", label: "Billing", icon: Receipt },
  { key: "training", label: "Training requirements", icon: GraduationCap },
  { key: "hazards", label: "Hazards", icon: AlertTriangle },
  { key: "house-check", label: "WHS house check", icon: Home, show: (c) => c.in_home_support || hasHome(c.support_setting) },
];

export default function ClientDetail() {
  const { id, section } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState(undefined);
  const [shifts, setShifts] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [formOpen, setFormOpen] = useState(false);

  const loadCore = useCallback(async () => {
    const [c, s, w, records] = await Promise.all([
      api.entities.Client.get(id),
      api.entities.Shift.filter({ client_id: id }),
      api.entities.User.list(),
      api.entities.Worker.list().catch(() => []),
    ]);
    setClient(c);
    setShifts(s);
    setWorkers(buildWorkerList(w, records).filter((x) => x.role !== "admin"));
  }, [id]);

  usePageRefresh(loadCore);

  useEffect(() => {
    loadCore().catch(() => setClient(null));
  }, [loadCore]);

  return (
    <div className="safe-area-top min-h-screen bg-muted/40 p-4 md:p-8 [--safe-padding-top:1rem] md:[--safe-padding-top:2rem]">
      {client === undefined && (
        <p className="text-center text-muted-foreground py-20">Loading client…</p>
      )}
      {client === null && (
        <div className="text-center space-y-4 py-20">
          <p className="text-muted-foreground">Client not found.</p>
          <Button variant="outline" onClick={() => navigate("/")}>Back to dashboard</Button>
        </div>
      )}
      {client && (
        <div className="space-y-6 max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 max-w-full">
              <Button variant="ghost" size="sm" className="-ml-2 mb-1 text-muted-foreground" onClick={() => navigate(section ? `/clients/${client.id}` : "/")}>
                <ArrowLeft className="w-4 h-4 mr-1" /> {section ? "Back to client profile" : "Back to dashboard"}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="min-w-0 break-words font-heading text-2xl md:text-3xl font-extrabold tracking-tight">{client.full_name}{section && SECTIONS.find((s) => s.key === section) ? <span className="text-muted-foreground font-semibold"> · {SECTIONS.find((s) => s.key === section).label}</span> : null}</h1>
                <Badge className={`${STATUS_STYLES[client.status] || ""} border-0`}>
                  {(client.status || "active").replace("_", " ")}
                </Badge>
                {supportSetting(client) && <Badge variant="outline" className="text-primary border-primary/30">{CLIENT_SETTINGS[supportSetting(client)]}</Badge>}
              </div>
              <p className="text-muted-foreground mt-1">
                {client.funding_type || "Funding not set"}{client.plan_manager ? ` · ${client.plan_manager}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ClientSettingDialog client={client} onSaved={loadCore} />
              <InviteClientButton client={client} /><Button variant="outline" onClick={() => setFormOpen(true)}><Pencil className="w-4 h-4 mr-1.5" /> Edit profile</Button>
              <ArchiveClientButton client={client} onSaved={loadCore} />
            </div>
          </div>

          {section ? (
            <div className="max-w-3xl space-y-4">
              {section === "onboarding" && <ClientOnboardingCard client={client} onSaved={loadCore} />}
              {section === "supports" && <SupportsCard client={client} workers={workers} shifts={shifts} onChanged={loadCore} />}
              {section === "activities" && <SupportActivitiesPanel clientId={client.id} />}
              {section === "equipment" && <EquipmentPanel clientId={client.id} canEdit />}
              {section === "team" && <SupportTeamCard client={client} shifts={shifts} workers={workers} onChanged={loadCore} />}
              {section === "disability" && <DisabilityPanel client={client} onChanged={loadCore} />}
              {section === "medication" && <MedicationsPanel client={client} canEdit onChanged={loadCore} />}
              {section === "goals" && <GoalsCard clientId={client.id} />}
              {section === "notes" && <NotesCard clientId={client.id} />}
              {section === "billing" && <BillingCard client={client} onChanged={loadCore} />}
              {section === "training" && <TrainingRequirementsCard client={client} onChanged={loadCore} />}
              {section === "hazards" && <HazardsPanel clientId={client.id} canEdit />}
              {section === "house-check" && <><HouseCheckPanel clientId={client.id} /><HomeSafetyCard clientId={client.id} /></>}
              {!SECTIONS.some((s) => s.key === section) && <p className="text-muted-foreground">This page doesn&apos;t exist.</p>}
            </div>
          ) : (
            <div className="space-y-4">
              <ProfileCard client={client} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {SECTIONS.filter((s) => !s.show || s.show(client)).map(({ key, label, icon: Icon }) => (
                  <Button key={key} asChild variant="outline" className="h-auto justify-between gap-3 bg-card px-4 py-4 text-left">
                    <Link to={`/clients/${client.id}/${key}`}>
                      <span className="flex items-center gap-3"><Icon className="w-5 h-5 text-primary" /><span className="font-medium">{label}</span></span>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </Link>
                  </Button>
                ))}
              </div>
            </div>
          )}

          <ClientForm open={formOpen} onOpenChange={setFormOpen} initial={client} onSaved={loadCore} />
        </div>
      )}
    </div>
  );
}