import React, { useEffect, useState } from "react";
import { api } from '@/api/client';
import { Loader2 } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import WorkerPortal from "@/components/portals/WorkerPortal";
import ClientPortal from "@/components/portals/ClientPortal";
import ClientPreview from "@/components/portals/ClientPreview";
import PreviewSwitcher from "@/components/PreviewSwitcher";
import RoleSettingsLink from '@/components/access/RoleSettingsLink';
import { toast } from '@/components/ui/use-toast';
import PortalChooser, { SwitchPortalButton } from '@/components/PortalChooser';
import { isTestAccount, readPortal, savePortal } from '@/lib/testAccounts';

export default function Home() {
  const [view, setView] = useState(null);
  const [preview, setPreview] = useState(null); // admin only: 'worker' | 'client'
  const [demoData, setDemoData] = useState(null);
  const [portal, setPortal] = useState(readPortal); // real admin logins: 'worker' | 'admin'
  const choosePortal = (next) => { savePortal(next); setPortal(next); };

  useEffect(() => {
    const resolve = async () => {
      const me = await api.auth.me();
      if (me.role === "admin") return setView({ type: "admin", user: me });
      const clients = await api.entities.Client.filter({ email: me.email });
      if (clients.length > 0) return setView({ type: "client", user: me, client: clients[0] });
      setView({ type: "worker", user: me });
    };
    resolve().catch(() => setView({ type: "worker", user: { id: "", email: "", full_name: "" } }));
  }, []);

  // Owner-only preview switching between the three portal UIs
  const handlePreview = async (mode) => {
    if (mode === "admin") return setPreview(null);
    if (mode === "worker") {
      const users = await api.entities.User.list().catch(() => []);
      const worker = users.find((u) => u.role !== "admin") || view.user;
      setDemoData((d) => ({ ...(d || {}), worker }));
      setPreview("worker");
    }
    if (mode === "client") {
      const clients = await api.entities.Client.list().catch(() => []);
      const client = clients[0];
      if (!client) {
        toast({ title: 'No clients yet', description: 'Add a client first, then you can preview the client portal as them.' });
        return;
      }
      setDemoData((d) => ({
        ...(d || {}),
        client,
        clientUser: { id: "", email: client.email || "", full_name: client.full_name },
      }));
      setPreview("client");
    }
  };

  const testAccount = view?.type === 'admin' && isTestAccount(view.user.email);

  useEffect(() => {
    if (view?.type !== 'admin' || new URLSearchParams(window.location.search).get('preview') !== 'worker') return;
    if (testAccount) handlePreview('worker');
    else choosePortal('worker');
  }, [view]);

  if (!view)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );

  if (view.type !== "admin")
    return <><RoleSettingsLink />{view.type === "client" ? (
      <ClientPortal user={view.user} client={view.client} />
    ) : (
      <WorkerPortal user={view.user} />
    )}</>;

  // Real admin logins: pick Support Worker or Admin after signing in, no Preview bar
  if (!testAccount) {
    if (!['worker', 'admin', 'client'].includes(portal)) return <PortalChooser user={view.user} onChoose={choosePortal} />;
    return (
      <>
        {portal === 'worker' ? <WorkerPortal user={view.user} /> : portal === 'client' ? <ClientPreview /> : <AdminShell user={view.user} />}
        <SwitchPortalButton portal={portal} onClick={() => choosePortal(null)} />
      </>
    );
  }

  // Test account: render the admin view, or the selected portal preview, with the Preview bar
  return (
    <>
      {preview === "worker" && demoData?.worker ? (
        <WorkerPortal user={demoData.worker} />
      ) : preview === "client" && demoData?.client ? (
        <ClientPortal preview user={demoData.clientUser} client={demoData.client} />
      ) : (
        <AdminShell user={view.user} />
      )}
      <PreviewSwitcher
        value={preview || "admin"}
        onChange={(m) => handlePreview(m).catch(() => {})}
      />
    </>
  );
}