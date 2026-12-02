/* Demo Dive Centre: Dive Standards Exception & Acknowledgement Record.
   Pure functions, no storage, no page access, so they can be unit tested.

   Pinkwhale documents and makes things transparent. It is NOT an enforcement authority:
   - nothing here blocks a dive;
   - every party (diver, lead instructor, centre management) answers independently, in any order;
   - a "No" never stops another person's answer from being recorded, and nothing overwrites an answer;
   - nothing here changes a diver's certification or turns an exception into a qualification.

   IMPORTANT: the checks are a DEMO set for showing the workflow, not an agency standard.
   Real limits must come from sourced agency standards (see docs/V6-INSPECTION-REPORT.md). */

export const ACTIVITIES = {
  'reef': 'Reef dive',
  'wall': 'Wall dive',
  'wreck-exterior': 'Wreck, outside only',
  'wreck-penetration': 'Wreck penetration (overhead)',
  'deep': 'Deep dive'
};

export const PARTIES = ['diver', 'instructor', 'manager'];
export const PARTY_LABEL = { diver: 'Diver', instructor: 'Lead instructor', manager: 'Dive centre management' };

export const OUTCOMES = {
  'dived-as-planned': 'Dived as planned',
  'dived-changed': 'Dived with a changed plan',
  'did-not-dive': 'Did not dive',
  'other': 'Other (see note)'
};

export const RULESET = [
  { id: 'over-40', text: 'Planned depth deeper than 40 m (beyond recreational diving limits).', suggest: 'Plan a dive of 40 m or shallower, or ask about technical diver training.' },
  { id: 'deep-no-training', text: 'Planned depth deeper than 30 m with no deep training on record.', suggest: 'Ask about a deep diving course, or plan within your certification depth.' },
  { id: 'over-limit', text: 'Planned depth deeper than the depth on the diver\'s certification.', suggest: 'Ask about the next course level, or plan within your certification depth.' },
  { id: 'penetration', text: 'Wreck penetration (overhead environment) with no wreck-penetration training on record.', suggest: 'Ask about a wreck diving course, or dive around the outside of the wreck only.' },
  { id: 'deep-activity', text: 'Planned as a deep dive with no deep training on record.', suggest: 'Ask about a deep diving course, or join a shallower reef dive.' },
  { id: 'inactive', text: 'No dive recorded in the last 12 months: a refresher is recommended.', suggest: 'Do a refresher (skills review) before this dive.' },
  { id: 'site-experience', text: 'The site goes deeper than the diver\'s certification depth and the diver has fewer than 20 logged dives.', suggest: 'Stay close to the guide and watch the depth, or choose a shallower site.' }
];
const RULE = Object.fromEntries(RULESET.map(r => [r.id, r]));

/* Compare ONE planned dive with ONE diver. Uses the planned depth, never the site maximum.
   With the site, it also notes when the site may not suit the diver's experience.
   Returns the discrepancies found, each with the reason and a suggestion. It only describes; it never decides. */
export function checkDiver(plan, diver, today = new Date(), site = null) {
  const out = [];
  const depth = Number(plan.depth) || 0;
  const limit = Number(diver.certDepth) || 0;
  const t = diver.training || [];
  if (depth > 40) out.push({ rule: 'over-40', detail: `Planned ${depth} m.` });
  else if (depth > 30 && !t.includes('deep')) out.push({ rule: 'deep-no-training', detail: `Planned ${depth} m.` });
  else if (depth > limit) out.push({ rule: 'over-limit', detail: `Planned ${depth} m, certification depth ${limit} m.` });
  if (plan.activity === 'wreck-penetration' && !t.includes('wreck-penetration')) out.push({ rule: 'penetration', detail: 'No wreck-penetration training on record.' });
  if (plan.activity === 'deep' && !t.includes('deep') && depth <= 30) out.push({ rule: 'deep-activity', detail: 'Planned as a deep dive.' });
  if (diver.lastDive) {
    const days = (today - new Date(diver.lastDive)) / 864e5;
    if (days > 365) out.push({ rule: 'inactive', detail: `Last dive ${diver.lastDive}.` });
  }
  if (site && Number(site.maxDepth) > limit && (Number(diver.dives) || 0) < 20) out.push({ rule: 'site-experience', detail: `Site max ${site.maxDepth} m, certification ${limit} m, ${Number(diver.dives) || 0} dives.` });
  const reasons = out.map(r => ({ ...r, text: RULE[r.rule].text, suggest: RULE[r.rule].suggest }));
  return { discrepancy: reasons.length > 0, reasons };
}

/* responses = { diver:{value,by,at}, instructor:{...}, manager:{...} } for the current plan version.
   Describes the record. Never returns "blocked": the dive centre decides what happens and records it. */
export function recordStatus(check, responses = {}) {
  if (!check.discrepancy) return { state: 'none', label: 'No discrepancy found', colour: 'green', missing: [], no: [] };
  const missing = PARTIES.filter(p => !responses[p]);
  const no = PARTIES.filter(p => responses[p] && responses[p].value === 'no');
  let label, colour;
  if (no.length) { label = `Disagreement recorded: ${no.map(p => PARTY_LABEL[p]).join(', ')} said No`; colour = 'red'; }
  else if (missing.length) { label = `Discrepancy: waiting for ${missing.map(p => PARTY_LABEL[p]).join(', ')}`; colour = 'amber'; }
  else { label = 'Discrepancy acknowledged: all three said Yes'; colour = 'blue'; }
  return { state: no.length ? 'disagreement' : missing.length ? 'open' : 'acknowledged', label, colour, missing, no };
}

/* May this person record this party's answer now? Checks identity only, plus "one answer per party,
   never overwritten". It does not depend on anyone else's answer. Returns null if allowed, else the reason. */
export function canRespond(party, actor, trip, diverId, check, responses = {}) {
  if (!check.discrepancy) return 'No discrepancy, so no response is needed.';
  if (!PARTIES.includes(party)) return 'Unknown party.';
  if (responses[party]) return `${PARTY_LABEL[party]} has already answered. Answers are kept and never overwritten.`;
  if (!actor) return 'Choose who is acting first.';
  if (party === 'diver' && !(actor.role === 'diver' && actor.id === diverId)) return 'Only this diver can answer for themselves.';
  if (party === 'instructor' && !(actor.role === 'instructor' && actor.id === trip.leadInstructorId)) return 'Only the lead instructor of this trip can answer.';
  if (party === 'manager' && actor.role !== 'manager') return 'Only dive centre management can answer.';
  return null;
}

/* Who may record what actually happened: staff (instructors or management). */
export function canRecordOutcome(actor) {
  return actor && (actor.role === 'instructor' || actor.role === 'manager') ? null : 'Only dive centre staff can record what happened.';
}
