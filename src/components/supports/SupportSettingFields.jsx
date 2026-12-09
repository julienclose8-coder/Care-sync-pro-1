import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from '@/api/client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLIENT_SETTINGS, SUPPORT_SETTINGS, hasCentre } from "@/lib/supportSettings";

const OTHER = "__other";

// allowBoth: for a client's usual setting, which can be both.
export default function SupportSettingFields({ value, onChange, editCentre = true, allowBoth = false }) {
  const showCentre = editCentre && hasCentre(value.support_setting);
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium mb-2">Support setting *</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(allowBoth ? CLIENT_SETTINGS : SUPPORT_SETTINGS).map(([key, label]) => <Button key={key} type="button" variant={value.support_setting === key ? "default" : "outline"} aria-pressed={value.support_setting === key} onClick={() => onChange({ support_setting: key })}>{label}</Button>)}
      </div>
      {!value.support_setting && <p className="text-xs text-muted-foreground">Choose where this support will take place.</p>}
      {showCentre && <CentrePicker value={value} onChange={onChange} />}
    </fieldset>
  );
}

// Pick one of the organisation's day centres; its name and address are copied
// in. centre_id is only set where the record already has that field (clients,
// once the column exists), so shifts and older databases still save.
function CentrePicker({ value, onChange }) {
  const { data: centres = [], isLoading } = useQuery({
    queryKey: ['day-centres', 'active'],
    queryFn: () => api.entities.DayCentre.filter({ active: true }, 'name'),
    staleTime: 60_000,
  });
  const linked = centres.find((c) => (value.centre_id && c.id === value.centre_id))
    || centres.find((c) => c.name.trim().toLowerCase() === (value.centre_name || "").trim().toLowerCase());
  const [other, setOther] = React.useState(false);
  const typed = other || (!linked && !!value.centre_name);
  const selected = typed ? OTHER : linked?.id || "";
  const withId = (id) => ("centre_id" in value ? { centre_id: id } : {});

  const pick = (id) => {
    if (id === OTHER) { setOther(true); onChange({ ...withId(""), centre_name: linked ? "" : value.centre_name || "", centre_address: linked ? "" : value.centre_address || "" }); return; }
    const c = centres.find((x) => x.id === id);
    setOther(false);
    onChange({ ...withId(c.id), centre_name: c.name, centre_address: c.address || "" });
  };

  return <div className="space-y-3">
    <div className="space-y-1.5">
      <Label htmlFor="setting-centre">Centre *</Label>
      <Select value={selected} onValueChange={pick} disabled={isLoading}>
        <SelectTrigger id="setting-centre"><SelectValue placeholder={isLoading ? "Loading centres…" : "Choose a centre"} /></SelectTrigger>
        <SelectContent>
          {centres.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          <SelectItem value={OTHER}>Other (type a name)</SelectItem>
        </SelectContent>
      </Select>
      {!isLoading && centres.length === 0 && <p className="text-xs text-muted-foreground">No centres set up yet. <Link to="/centres" className="underline">Add a day centre</Link> to pick it here.</p>}
      {linked && !typed && linked.address && <p className="text-xs text-muted-foreground">{linked.address}</p>}
    </div>
    {typed && <>
      <div className="space-y-1.5"><Label htmlFor="setting-centre-name">Centre name *</Label><Input id="setting-centre-name" required value={value.centre_name || ""} onChange={(e) => onChange({ centre_name: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor="setting-centre-address">Centre address</Label><Input id="setting-centre-address" value={value.centre_address || ""} onChange={(e) => onChange({ centre_address: e.target.value })} /></div>
    </>}
    {!typed && !linked && <input tabIndex={-1} aria-hidden className="sr-only" required value="" onChange={() => {}} />}
  </div>;
}
