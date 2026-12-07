import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, BookOpen, Check, Target, X } from 'lucide-react';
import { CAN_DO, CANT_DO, GOAL_TIPS, LIFE_AREAS, NDIS_SUPPORT_TYPES } from '@/lib/ndis';

// Plain-English NDIS guide for admins and support workers.
export default function NdisGuide() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-6 p-4 pb-24 md:p-8">
      <header className="space-y-1">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Back</Link>
        <h1 className="flex items-center gap-2 font-heading text-2xl font-bold"><BookOpen className="h-6 w-6 text-primary" />NDIS guide</h1>
        <p className="text-sm text-muted-foreground">A quick guide to what NDIS funding covers on a support shift. Every support must be linked to the client&apos;s disability and their plan. If you&apos;re unsure, ask the office before you do it.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base text-emerald-700"><Check className="h-5 w-5" />Support workers can</CardTitle></CardHeader>
          <CardContent><ul className="space-y-2">{CAN_DO.map((t) => <li key={t} className="flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{t}</li>)}</ul></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base text-destructive"><X className="h-5 w-5" />The NDIS won&apos;t pay for</CardTitle></CardHeader>
          <CardContent><ul className="space-y-2">{CANT_DO.map((t) => <li key={t} className="flex gap-2 text-sm"><X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />{t}</li>)}</ul></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">NDIS support types</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {NDIS_SUPPORT_TYPES.map((t) => (
              <li key={t.label} className="text-sm"><p className="font-medium">{t.label}</p><p className="text-xs text-muted-foreground">{t.budget} budget · {t.category}</p><p className="text-muted-foreground">{t.examples}</p></li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Target className="h-5 w-5 text-primary" />Goals</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <ul className="list-disc space-y-1 pl-5 text-sm">{GOAL_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="text-sm">Goals sit under the NDIS life areas: {LIFE_AREAS.map((a) => a.label).join(', ')}.</p>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">Based on the NDIS (Supports for Participants) Rules 2024 and NDIS guidance on goals. Check the current NDIS Pricing Arrangements for price limits and line items.</p>
    </main>
  );
}
