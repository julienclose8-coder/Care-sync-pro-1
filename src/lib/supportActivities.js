import { Bath, Briefcase, Bus, Dog, Dumbbell, GraduationCap, HandHeart, ListChecks, Pill, Shirt, ShoppingCart, SprayCan, Stethoscope, Trees, Users, Utensils } from 'lucide-react';

// Support activities are a client's own supports (e.g. "Going to work",
// "Cleaning", "Walking the dog"). Each has a checklist the worker ticks off on
// the shift. Each activity is linked to the NDIS support type it is delivered under.

export const ACTIVITY_ICONS = [
  { key: 'work', label: 'Work', icon: Briefcase },
  { key: 'cleaning', label: 'Cleaning', icon: SprayCan },
  { key: 'dog', label: 'Pets', icon: Dog },
  { key: 'personal_care', label: 'Personal care', icon: Bath },
  { key: 'social', label: 'Social', icon: Users },
  { key: 'community', label: 'Community', icon: Trees },
  { key: 'shopping', label: 'Shopping', icon: ShoppingCart },
  { key: 'meals', label: 'Meals', icon: Utensils },
  { key: 'laundry', label: 'Laundry', icon: Shirt },
  { key: 'transport', label: 'Transport', icon: Bus },
  { key: 'medication', label: 'Medication', icon: Pill },
  { key: 'health', label: 'Health', icon: Stethoscope },
  { key: 'exercise', label: 'Exercise', icon: Dumbbell },
  { key: 'learning', label: 'Learning', icon: GraduationCap },
  { key: 'care', label: 'Care', icon: HandHeart },
  { key: 'other', label: 'Other', icon: ListChecks },
];
export const activityIcon = (key) => (ACTIVITY_ICONS.find((i) => i.key === key) || ACTIVITY_ICONS[ACTIVITY_ICONS.length - 1]).icon;

// Starting points an admin can add with one tap, then rename and change.
export const ACTIVITY_TEMPLATES = [
  {
    name: 'Going to work', icon: 'work', support_type: 'Access community, social and recreational activities',
    checklist: ['Transport to and from work arranged', 'Worker screening clearance carried', 'Arrived on time and signed in at the workplace', 'Followed the workplace’s routines and rules', 'Breaks and lunch had', 'Supervisor or workplace contact spoken to if needed'],
  },
  {
    name: 'Cleaning', icon: 'cleaning', support_type: 'Household tasks',
    checklist: ['Kitchen benches and sink', 'Dishes washed and put away', 'Bathroom and toilet', 'Floors vacuumed and mopped', 'Bins emptied and taken out'],
  },
  {
    name: 'Walking the dog', icon: 'dog', support_type: 'Access community, social and recreational activities',
    checklist: ['Lead and poo bags taken', 'Dog walked with the client', 'Water and food bowls refilled'],
  },
  {
    name: 'Personal care', icon: 'personal_care', support_type: 'Assistance with self-care activities',
    checklist: ['Showering or bathing', 'Dressing', 'Grooming (hair, teeth, shaving)', 'Toileting support', 'Skin checked and any concerns reported'],
  },
  {
    name: 'Going to the pool', icon: 'exercise', support_type: 'Access community, social and recreational activities', what_to_wear: 'Swimmers, towel, thongs, sunscreen and a hat',
    checklist: ['Swimming bag packed (swimmers, towel, sunscreen)', 'Changed and showered', 'Supervised in and around the water', 'Wet things packed to take home'],
  },
  {
    name: 'Social and community', icon: 'social', support_type: 'Access community, social and recreational activities',
    checklist: ['Activity agreed with the client', 'Transport arranged', 'Client took part in the activity', 'Home safely at the end'],
  },
  {
    name: 'Shopping', icon: 'shopping', support_type: 'Access community, social and recreational activities',
    checklist: ['Shopping list made with the client', 'Client paid with their own money and kept the receipt', 'Shopping put away at home'],
  },
  {
    name: 'Meal preparation', icon: 'meals', support_type: 'Household tasks',
    checklist: ['Meal planned with the client', 'Meal cooked', 'Client ate and drank', 'Kitchen cleaned up'],
  },
  {
    name: 'Medication prompt', icon: 'medication', support_type: 'Assistance with self-care activities',
    checklist: ['Prompted at the right time', 'Medication taken as per the medication plan', 'Recorded in the medication chart'],
  },
];

export const cleanChecklist = (list) => (Array.isArray(list) ? list.map((s) => String(s || '').trim()).filter(Boolean) : []);

// The activities a shift covers: the ones the admin picked, or all of the
// client's activities when none were picked.
export const shiftActivities = (shift, activities = []) => {
  const mine = activities.filter((a) => a.client_id === shift?.client_id && a.active !== false);
  const picked = Array.isArray(shift?.activity_ids) ? shift.activity_ids : [];
  const chosen = picked.length ? mine.filter((a) => picked.includes(a.id)) : mine;
  return chosen.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || String(a.name).localeCompare(String(b.name)));
};

// Merge a saved shift record with the activity's current checklist, so ticks
// survive and new items show unticked.
export const checklistItems = (activity, record) => {
  const saved = Array.isArray(record?.items) ? record.items : [];
  const current = cleanChecklist(activity?.checklist);
  const items = current.map((label) => {
    const found = saved.find((i) => i.label === label);
    return { label, done: !!found?.done, done_at: found?.done_at || '', reason: found?.reason || '' };
  });
  // keep ticked items the admin has since removed or renamed, as evidence
  for (const item of saved) if (!current.includes(item.label) && (item.done || item.reason)) items.push({ ...item, removed: true });
  return items;
};
