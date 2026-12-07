// NDIS reference lists used across the app. Wording follows the NDIS where it can.

// The NDIS outcome areas ("life areas") that goals and support needs sit under.
export const LIFE_AREAS = [
  { key: 'daily_living', label: 'Daily living' },
  { key: 'home', label: 'Home' },
  { key: 'health', label: 'Health and wellbeing' },
  { key: 'learning', label: 'Lifelong learning' },
  { key: 'work', label: 'Work' },
  { key: 'social', label: 'Social and community participation' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'choice', label: 'Choice and control' },
];
export const lifeArea = (key) => LIFE_AREAS.find((a) => a.key === key) || null;

// Support types a support worker provider bills the NDIS for, with the NDIS
// budget and support category each one is claimed under.
export const NDIS_SUPPORT_TYPES = [
  { label: 'Assistance with self-care activities', budget: 'Core', category: 'Assistance with Daily Life', examples: 'Showering, dressing, grooming, eating, medication prompts, toileting.' },
  { label: 'Household tasks', budget: 'Core', category: 'Assistance with Daily Life', examples: 'Cleaning, laundry, meal preparation, and house or yard maintenance the person cannot do because of their disability.' },
  { label: 'Assistance in shared living arrangements', budget: 'Core', category: 'Assistance with Daily Life', examples: 'Daily support in supported independent living (SIL) or a shared home.' },
  { label: 'Short term accommodation (respite)', budget: 'Core', category: 'Assistance with Daily Life', examples: 'Short stays away from home, including care and activities.' },
  { label: 'Access community, social and recreational activities', budget: 'Core', category: 'Assistance with Social, Economic and Community Participation', examples: 'Support to go out, join clubs, sport, volunteering, shopping with the person.' },
  { label: 'Group and centre based activities', budget: 'Core', category: 'Assistance with Social, Economic and Community Participation', examples: 'Day programs and group activities at a centre or in the community.' },
  { label: 'Transport', budget: 'Core', category: 'Transport', examples: 'Getting to activities, work, study and appointments. Worker kilometres can also be claimed with a support.' },
  { label: 'Development of daily living and life skills', budget: 'Capacity Building', category: 'Improved Daily Living Skills', examples: 'Teaching skills like cooking, budgeting, catching public transport, so the person can do more on their own.' },
  { label: 'Innovative community participation', budget: 'Capacity Building', category: 'Increased Social and Community Participation', examples: 'Community-based programs that build skills and connections.' },
  { label: 'Support coordination', budget: 'Capacity Building', category: 'Support Coordination', examples: 'Helping the person use and organise their plan. Usually a support coordinator, not a support worker.' },
];

// What support workers can and cannot do on an NDIS-funded shift.
export const CAN_DO = [
  'Personal care: showering, dressing, grooming, eating and toileting support.',
  'Prompting and supervising medication as set out in the client’s medication plan.',
  'Household tasks the client cannot do because of their disability: cleaning, laundry, cooking.',
  'Yard maintenance only when it is in the client’s plan under household tasks and their disability stops them doing it. It is often done by a gardening service.',
  'Going out with the client: shopping, appointments, social, sport and community activities.',
  'Transport to and from activities, appointments, work and study.',
  'Teaching skills so the client can do more on their own (cooking, budgeting, public transport).',
  'Group and centre-based programs.',
  'Supporting the client to work on the goals in their plan.',
];
export const CANT_DO = [
  'Paying for day-to-day living costs: rent, groceries, bills, takeaway or food delivery.',
  'Paying for tickets or entry to events, cinema, concerts or sport, or the cost of the activity itself. The worker’s support time can be funded, the ticket can’t.',
  'Holidays, cruises, airfares or holiday accommodation.',
  'Gambling, alcohol or sexual services.',
  'Standard home repairs and upkeep: fencing, gates, building repairs, or work for the whole household that isn’t because of the client’s disability.',
  'Jobs for other people in the home, such as other family members’ cleaning or mowing.',
  'Tutoring or school and education fees.',
  'Medical or nursing tasks the worker isn’t trained and approved for, or things the health system pays for.',
  'Anything not linked to the client’s disability or their plan.',
];

export const GOAL_TIPS = [
  'Write the goal in the client’s own words, e.g. “I want to learn to cook dinner for myself twice a week.”',
  'Short-term goals are steps towards a bigger, long-term goal.',
  'Goals don’t buy funding directly. They help the NDIS decide which supports go in the plan, and each support must help the person pursue their goals.',
  'Goals can be changed at any time without a new plan. Progress against them is looked at when the plan is reviewed.',
];
