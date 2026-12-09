// Incident report choices, shared by the app and the `incidents` server function.
// Wording follows the NDIS (Incident Management and Reportable Incidents) Rules 2018
// and On the Ball's policies 9 (Incident Management and Reportable Incidents) and
// 43 (Hazard Reporting and Home Safety Assessments).

export const INCIDENT_TYPES = [
  ['participant_injury', 'Participant injured'],
  ['worker_injury', 'Worker injured'],
  ['fall', 'Fall'],
  ['near_miss', 'Near miss'],
  ['behaviour', 'Behaviour of concern'],
  ['medication', 'Medication error'],
  ['abuse_neglect', 'Suspected abuse or neglect'],
  ['assault', 'Assault or unlawful physical contact'],
  ['sexual', 'Unlawful sexual contact or sexual misconduct'],
  ['restrictive_practice', 'Unauthorised restrictive practice'],
  ['missing', 'Participant missing'],
  ['hazard', 'Hazard or unsafe situation'],
  ['vehicle', 'Vehicle incident'],
  ['property', 'Property damage'],
  ['death', 'Death of a participant'],
  ['other', 'Something else'],
];

// Types that are always NDIS reportable incidents (s73Z of the NDIS Act).
export const REPORTABLE_TYPES = ['death', 'abuse_neglect', 'assault', 'sexual', 'restrictive_practice'];

export const REPORTABLE_CATEGORIES = [
  ['death', 'Death of a participant'],
  ['serious_injury', 'Serious injury of a participant'],
  ['abuse_neglect', 'Abuse or neglect of a participant'],
  ['unlawful_contact', 'Unlawful sexual or physical contact with, or assault of, a participant'],
  ['sexual_misconduct', 'Sexual misconduct against a participant'],
  ['restrictive_practice', 'Unauthorised use of a restrictive practice'],
];

export const BODY_PARTS = [
  ['head', 'Head'], ['face', 'Face'], ['eyes', 'Eyes'], ['neck', 'Neck'],
  ['left_shoulder', 'Left shoulder'], ['right_shoulder', 'Right shoulder'],
  ['chest', 'Chest'], ['stomach', 'Stomach'], ['back', 'Back'], ['hips', 'Hips or bottom'],
  ['left_arm', 'Left arm'], ['right_arm', 'Right arm'], ['left_hand', 'Left hand'], ['right_hand', 'Right hand'],
  ['left_leg', 'Left leg'], ['right_leg', 'Right leg'], ['left_knee', 'Left knee'], ['right_knee', 'Right knee'],
  ['left_foot', 'Left foot'], ['right_foot', 'Right foot'], ['other', 'Other'],
];

export const INJURY_KINDS = [
  ['bruise', 'Bruise'], ['cut', 'Cut or graze'], ['skin_tear', 'Skin tear'], ['burn', 'Burn'],
  ['sprain', 'Sprain or strain'], ['swelling', 'Swelling'], ['bite', 'Bite or scratch'],
  ['head_knock', 'Knock to the head'], ['fracture', 'Possible broken bone'], ['pain', 'Pain'], ['other', 'Other'],
];

export const TREATMENTS = [
  ['none', 'No treatment needed'],
  ['first_aid', 'First aid given'],
  ['gp', 'Seen by a GP'],
  ['ambulance', 'Ambulance called'],
  ['hospital', 'Went to hospital'],
];

// Treatment that suggests a serious injury (possibly reportable for a participant).
export const SERIOUS_TREATMENTS = ['ambulance', 'hospital'];

export const PERSON_ROLES = [
  ['participant', 'Participant'],
  ['support_worker', 'Support worker'],
  ['family_carer', 'Family or carer'],
  ['witness', 'Witness'],
  ['public', 'Member of the public'],
  ['other', 'Other'],
];

export const EMERGENCY_SERVICES = [['ambulance', 'Ambulance'], ['police', 'Police'], ['fire', 'Fire brigade']];

export const INCIDENT_STATUSES = [
  ['submitted', 'Sent to manager'],
  ['under_review', 'Being reviewed'],
  ['actioned', 'Actioned'],
  ['closed', 'Closed'],
];

export const label = (list, value) => list.find(([key]) => key === value)?.[1] || value || '';
export const keys = list => list.map(([key]) => key);

// A first, automatic flag. The manager confirms whether it is reportable.
export function looksReportable({ incident_types = [], injuries = [] }) {
  if (incident_types.some(t => REPORTABLE_TYPES.includes(t))) return true;
  return injuries.some(i => i.role === 'participant' && SERIOUS_TREATMENTS.includes(i.treatment));
}
