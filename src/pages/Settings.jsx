import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useSaveSettings } from '@/components/settings/useSaveSettings';
import { SETTINGS_TOPICS } from '@/components/settings/SettingsTopics';
import { ArrowLeft, ChevronRight, Loader2, Settings2 } from 'lucide-react';

// Organisation setup. The main page lists the topics; each topic opens its own page.
export default function Settings() {
  const { topic } = useParams();
  const { user } = useAuth();
  const { settings, save, saving, message } = useSaveSettings();
  const canEdit = user?.role === 'admin' && user?.is_owner;
  const current = SETTINGS_TOPICS.find((t) => t.key === topic && t.component);

  if (settings.isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 p-4 pb-24 md:p-8">
      <header className="space-y-1">
        <Link to={current ? '/settings' : '/'} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{current ? 'Setup' : 'Back'}</Link>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-bold">
          {current ? <current.icon className="h-6 w-6 text-primary" /> : <Settings2 className="h-6 w-6 text-primary" />}{current ? current.label : 'Setup'}
        </h1>
        {!current && <p className="text-sm text-muted-foreground">Pick a topic to change the questions and lists the app uses for your organisation.</p>}
        {!canEdit && <p className="text-sm text-amber-700">Only the organisation owner can change these.</p>}
      </header>

      {current ? (
        <current.component key={current.key} ctx={{ settings, save, saving, message, canEdit }} />
      ) : topic ? (
        <p className="text-muted-foreground">This page doesn&apos;t exist. <Link to="/settings" className="underline">Back to Setup</Link></p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {SETTINGS_TOPICS.map((t) => (
            <Link key={t.key} to={t.href || `/settings/${t.key}`} className="flex items-center gap-3 rounded-xl border bg-card p-4 transition hover:border-primary hover:shadow-sm">
              <t.icon className="h-6 w-6 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t.label}{t.count ? <span className="ml-2 text-xs font-normal text-muted-foreground">{t.count(settings)}</span> : null}</p>
                <p className="text-xs text-muted-foreground">{t.description}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
