// Standard disability list, grouped by category, with suggested support needs.
// The organisation can change all of it on the Setup page. Category groups follow
// the NDIA's primary disability groups.

export const DISABILITY_CATEGORIES = [
  { key: 'neurodevelopmental', label: 'Autism, ADHD & development' },
  { key: 'intellectual', label: 'Intellectual disability' },
  { key: 'psychosocial', label: 'Psychosocial (mental health)' },
  { key: 'neurological', label: 'Neurological & brain injury' },
  { key: 'physical', label: 'Physical' },
  { key: 'sensory', label: 'Sensory & communication' },
  { key: 'other', label: 'Other' },
];

// Support needs: [label, life area key]. Life areas are in src/lib/ndis.js.
const N = {
  routine: ['Support to stay on track with daily routines and tasks (prompts, visual schedules)', 'daily_living'],
  meds: ['Prompting and supervision to take medication as prescribed', 'health'],
  regulation: ['Emotional regulation support and co-regulation', 'health'],
  sensory: ['Support with sensory needs and avoiding sensory overload', 'health'],
  transitions: ['Support with changes in routine and transitions', 'daily_living'],
  social: ['Support to build social skills and keep friendships', 'relationships'],
  community: ['Support to take part in community, social and recreational activities', 'social'],
  transport: ['Transport and travel support to activities and appointments', 'social'],
  publicTransport: ['Training to use public transport independently', 'social'],
  money: ['Support with money handling and budgeting', 'choice'],
  planning: ['Support with planning, problem solving and decision making', 'choice'],
  communication: ['Communication support (visual aids, AAC, extra time to process)', 'relationships'],
  personalCare: ['Assistance with personal care (showering, dressing, grooming)', 'daily_living'],
  meals: ['Support with meal planning and preparation', 'daily_living'],
  household: ['Support with household tasks (cleaning, laundry)', 'home'],
  lifeSkills: ['Building daily living skills to live more independently', 'daily_living'],
  safety: ['Safety awareness support at home and in the community', 'daily_living'],
  appointments: ['Support to attend and follow up health appointments', 'health'],
  behaviour: ['Positive behaviour support strategies from the behaviour support plan', 'health'],
  work: ['Support to find and keep a job', 'work'],
  study: ['Support to attend study or training', 'learning'],
  mentalHealth: ['Support with mental health recovery and wellbeing routines', 'health'],
  isolation: ['Support to reduce isolation and connect with others', 'relationships'],
  sleep: ['Support with sleep and evening routines', 'health'],
  memory: ['Memory prompts and cognitive supports (reminders, checklists)', 'daily_living'],
  fatigue: ['Fatigue management and pacing activities', 'health'],
  mobility: ['Mobility support and help with transfers', 'daily_living'],
  manualHandling: ['Manual handling and hoist transfers by trained staff', 'daily_living'],
  continence: ['Continence support', 'daily_living'],
  mealtime: ['Mealtime support from the mealtime management plan', 'health'],
  seizure: ['Seizure monitoring and following the epilepsy management plan', 'health'],
  exercise: ['Support to stay active and keep up exercise or therapy programs', 'health'],
  orientation: ['Orientation and mobility support (getting around safely)', 'daily_living'],
  auslan: ['Communication access (Auslan, captions, hearing devices)', 'relationships'],
  reading: ['Support with reading mail, forms and information', 'choice'],
};
const needs = (...keys) => keys.map((k) => ({ label: N[k][0], area: N[k][1] }));

export const DISABILITIES = [
  { key: 'autism', label: 'Autism', category: 'neurodevelopmental', needs: needs('routine', 'regulation', 'sensory', 'transitions', 'social', 'communication', 'community') },
  { key: 'adhd', label: 'ADHD', category: 'neurodevelopmental', needs: needs('routine', 'meds', 'planning', 'regulation', 'money', 'study') },
  { key: 'audhd', label: 'AuDHD (Autism and ADHD)', category: 'neurodevelopmental', needs: needs('routine', 'meds', 'regulation', 'sensory', 'transitions', 'planning', 'social') },
  { key: 'developmental_delay', label: 'Developmental delay', category: 'neurodevelopmental', needs: needs('lifeSkills', 'communication', 'social', 'routine') },
  { key: 'global_developmental_delay', label: 'Global developmental delay', category: 'neurodevelopmental', needs: needs('lifeSkills', 'communication', 'personalCare', 'safety') },
  { key: 'intellectual_disability', label: 'Intellectual disability', category: 'intellectual', needs: needs('money', 'planning', 'lifeSkills', 'safety', 'publicTransport', 'meds', 'reading', 'work') },
  { key: 'down_syndrome', label: 'Down syndrome', category: 'intellectual', needs: needs('lifeSkills', 'money', 'communication', 'appointments', 'community', 'work') },
  { key: 'fragile_x', label: 'Fragile X syndrome', category: 'intellectual', needs: needs('sensory', 'regulation', 'routine', 'lifeSkills', 'social') },
  { key: 'prader_willi', label: 'Prader-Willi syndrome', category: 'intellectual', needs: needs('meals', 'behaviour', 'routine', 'exercise', 'safety') },
  { key: 'schizophrenia', label: 'Schizophrenia', category: 'psychosocial', needs: needs('meds', 'mentalHealth', 'appointments', 'routine', 'isolation', 'household', 'money') },
  { key: 'bipolar', label: 'Bipolar disorder', category: 'psychosocial', needs: needs('meds', 'mentalHealth', 'routine', 'money', 'sleep', 'appointments') },
  { key: 'depression', label: 'Major depression', category: 'psychosocial', needs: needs('mentalHealth', 'routine', 'isolation', 'household', 'meals', 'community') },
  { key: 'anxiety', label: 'Anxiety disorder', category: 'psychosocial', needs: needs('regulation', 'community', 'publicTransport', 'appointments', 'isolation') },
  { key: 'ptsd', label: 'PTSD (post-traumatic stress)', category: 'psychosocial', needs: needs('regulation', 'mentalHealth', 'sleep', 'community', 'routine') },
  { key: 'bpd', label: 'Borderline personality disorder', category: 'psychosocial', needs: needs('regulation', 'mentalHealth', 'social', 'planning', 'behaviour') },
  { key: 'ocd', label: 'Obsessive-compulsive disorder', category: 'psychosocial', needs: needs('mentalHealth', 'routine', 'household', 'community') },
  { key: 'abi', label: 'Acquired brain injury', category: 'neurological', needs: needs('memory', 'planning', 'fatigue', 'regulation', 'meds', 'mobility', 'publicTransport') },
  { key: 'stroke', label: 'Stroke', category: 'neurological', needs: needs('mobility', 'personalCare', 'communication', 'exercise', 'meals', 'appointments') },
  { key: 'epilepsy', label: 'Epilepsy', category: 'neurological', needs: needs('seizure', 'meds', 'safety', 'transport', 'sleep') },
  { key: 'cerebral_palsy', label: 'Cerebral palsy', category: 'neurological', needs: needs('mobility', 'manualHandling', 'personalCare', 'communication', 'mealtime', 'exercise') },
  { key: 'multiple_sclerosis', label: 'Multiple sclerosis', category: 'neurological', needs: needs('fatigue', 'mobility', 'personalCare', 'household', 'continence', 'exercise') },
  { key: 'parkinsons', label: 'Parkinson’s disease', category: 'neurological', needs: needs('mobility', 'meds', 'personalCare', 'meals', 'exercise', 'safety') },
  { key: 'mnd', label: 'Motor neurone disease', category: 'neurological', needs: needs('manualHandling', 'personalCare', 'communication', 'mealtime', 'continence') },
  { key: 'huntingtons', label: 'Huntington’s disease', category: 'neurological', needs: needs('mobility', 'mealtime', 'memory', 'personalCare', 'regulation') },
  { key: 'younger_dementia', label: 'Younger onset dementia', category: 'neurological', needs: needs('memory', 'routine', 'meds', 'safety', 'personalCare', 'community') },
  { key: 'spinal_cord_injury', label: 'Spinal cord injury', category: 'physical', needs: needs('personalCare', 'manualHandling', 'continence', 'mobility', 'household', 'transport') },
  { key: 'muscular_dystrophy', label: 'Muscular dystrophy', category: 'physical', needs: needs('mobility', 'manualHandling', 'personalCare', 'fatigue', 'exercise') },
  { key: 'spina_bifida', label: 'Spina bifida', category: 'physical', needs: needs('mobility', 'continence', 'personalCare', 'appointments') },
  { key: 'amputation', label: 'Amputation / limb loss', category: 'physical', needs: needs('mobility', 'household', 'transport', 'exercise') },
  { key: 'physical_other', label: 'Other physical disability', category: 'physical', needs: needs('mobility', 'personalCare', 'household', 'transport') },
  { key: 'vision', label: 'Vision impairment / blindness', category: 'sensory', needs: needs('orientation', 'reading', 'transport', 'household', 'meals') },
  { key: 'hearing', label: 'Hearing impairment / Deaf', category: 'sensory', needs: needs('auslan', 'communication', 'appointments', 'social') },
  { key: 'deafblind', label: 'Deafblind', category: 'sensory', needs: needs('communication', 'orientation', 'reading', 'personalCare', 'transport') },
  { key: 'speech', label: 'Speech or language impairment', category: 'sensory', needs: needs('communication', 'social', 'appointments') },
];

// Merge the organisation's saved list (Setup page) over the standard one.
export function disabilityLibrary(raw = {}) {
  const categories = Array.isArray(raw.disability_categories) && raw.disability_categories.length ? raw.disability_categories : DISABILITY_CATEGORIES;
  const items = Array.isArray(raw.disability_library) && raw.disability_library.length ? raw.disability_library : DISABILITIES;
  return { disabilityCategories: categories, disabilities: items };
}
