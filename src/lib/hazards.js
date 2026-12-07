import { PawPrint, Brain, Footprints, Dumbbell, Stethoscope, Droplets, Home, FlaskConical, Car, CircleAlert } from 'lucide-react';

// Hazard categories, shown as bubbles. A hazard's category is stored by key;
// an unknown key (e.g. from an older version) shows under "Other".
export const HAZARD_CATEGORIES = [
  { key: 'pets', label: 'Pets & animals', icon: PawPrint },
  { key: 'behaviour', label: 'Behaviour', icon: Brain },
  { key: 'mobility', label: 'Mobility & falls', icon: Footprints },
  { key: 'manual_handling', label: 'Manual handling', icon: Dumbbell },
  { key: 'medical', label: 'Medical', icon: Stethoscope },
  { key: 'infection', label: 'Infection control', icon: Droplets },
  { key: 'environment', label: 'Home & environment', icon: Home },
  { key: 'chemicals', label: 'Chemicals & equipment', icon: FlaskConical },
  { key: 'travel', label: 'Travel & vehicles', icon: Car },
  { key: 'other', label: 'Other', icon: CircleAlert },
];

const iconFor = (key) => (HAZARD_CATEGORIES.find((c) => c.key === key) || {}).icon || CircleAlert;
const OTHER = HAZARD_CATEGORIES[HAZARD_CATEGORIES.length - 1];

// The organisation's categories (Setup page). `setting` is either the full list
// [{ key, label }] the organisation saved, or (older) extra names to add to the
// standard list, stored as "custom:<name>". "Other" is always last.
export const allHazardCategories = (setting = []) => {
  if (setting.length && typeof setting[0] === 'object') {
    return [...setting.filter((c) => c?.label && c.key !== 'other').map((c) => ({ key: c.key, label: c.label, icon: iconFor(c.key) })), OTHER];
  }
  return [
    ...HAZARD_CATEGORIES.slice(0, -1),
    ...setting.map((name) => ({ key: `custom:${name}`, label: name, icon: CircleAlert })),
    OTHER,
  ];
};
export const hazardCategory = (key, setting = []) => {
  const found = allHazardCategories(setting).find((c) => c.key === key);
  if (found) return found;
  if (typeof key === 'string' && key.startsWith('custom:')) return { key, label: key.slice(7), icon: CircleAlert };
  return OTHER;
};

// Who or what the hazard is about.
export const HAZARD_APPLIES_TO = [
  { key: 'client', label: 'Client' },
  { key: 'home', label: 'Home / environment' },
  { key: 'worker', label: 'Worker' },
];

export const RISK_LEVELS = [
  { key: 'low', label: 'Low', bubble: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  { key: 'medium', label: 'Medium', bubble: 'bg-amber-50 text-amber-900 border-amber-300', dot: 'bg-amber-500' },
  { key: 'high', label: 'High', bubble: 'bg-red-50 text-red-800 border-red-300', dot: 'bg-red-500' },
];
export const riskLevel = (key) => RISK_LEVELS.find((r) => r.key === key) || RISK_LEVELS[1];

// WHS house check: sections of yes / no / not applicable questions.
// "Yes" is the safe answer; "No" is an issue and needs a note.
export const HOUSE_CHECK_SECTIONS = [
  { title: 'Access & outside', items: [
    ['parking_access', 'Safe place to park and get to the door'],
    ['paths_steps', 'Paths and steps are even, clear and well lit'],
    ['gates_fences', 'Gates and fences secure (animals contained)'],
  ] },
  { title: 'Inside the home', items: [
    ['walkways_exits', 'Walkways and exits are clear'],
    ['floors_rugs', 'No trip hazards (rugs, cords, clutter)'],
    ['lighting', 'Lighting is adequate in work areas'],
    ['stairs_rails', 'Stairs have hand rails'],
  ] },
  { title: 'Fire & electrical', items: [
    ['smoke_alarms', 'Smoke alarms installed and tested'],
    ['electrical', 'Electrical cords, plugs and outlets are safe'],
    ['heaters_appliances', 'Heaters and appliances are safe to use'],
    ['fire_plan', 'Exits and fire plan known to workers'],
  ] },
  { title: 'Bathroom & kitchen', items: [
    ['bathroom_rails', 'Bathroom has rails / non-slip surfaces where needed'],
    ['hot_water', 'Hot water is at a safe temperature'],
    ['kitchen', 'Kitchen equipment is safe to use'],
  ] },
  { title: 'Equipment & manual handling', items: [
    ['equipment_serviced', 'Aids and equipment are serviced and suitable'],
    ['space_for_equipment', 'Enough space to use equipment and assist safely'],
  ] },
  { title: 'Chemicals, medication & infection', items: [
    ['chemicals_stored', 'Chemicals labelled and stored safely'],
    ['medications_secured', 'Medications stored securely'],
    ['sharps_waste', 'Sharps and waste disposed of safely'],
    ['hand_washing', 'Hand washing facilities available'],
  ] },
  { title: 'People & animals', items: [
    ['pets_managed', 'Pets are restrained or managed during visits'],
    ['others_present', 'Other people in the home are known and safe'],
    ['no_smoking', 'No smoking during support'],
    ['weapons', 'No weapons or firearms accessible'],
  ] },
  { title: 'Communication & emergencies', items: [
    ['phone_reception', 'Mobile reception or a phone is available'],
    ['emergency_contacts', 'Emergency contacts and numbers are on hand'],
  ] },
];

export const HOUSE_CHECK_ITEMS = HOUSE_CHECK_SECTIONS.flatMap((s) => s.items);
