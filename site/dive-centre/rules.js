/* Demo Dive Centre: qualification checks and the three-party decision rules.
   Pure functions, no storage, no page access, so they can be unit tested.

   IMPORTANT: this is a DEMO rule set for showing the workflow. It is not an agency standard.
   Real limits must come from sourced agency standards (see docs/V6-INSPECTION-REPORT.md). */

export const ACTIVITIES = {
  'reef': 'Reef dive',
  'wall': 'Wall dive',
  'wreck-exterior': 'Wreck, outside only',
  'wreck-penetration': 'Wreck penetration (overhead)',
  'deep': 'Deep dive'
};

export const RULESET = [
  { id: 'over-40', level: 'hard', text: 'Planned depth deeper than 40 m (beyond recreational diving).' },
  { id: 'penetration', level: 'hard', text: 'Wreck penetration (overhead environment) without wreck-penetration training.' },
  { id: 'deep-no-training', level: 'hard', text: 'Planned depth deeper than 30 m without deep training.' },
  { id: 'over-limit', level: 'advisory', text: 'Planned depth deeper than the depth on the diver\'s certification.' },
  { id: 'deep-activity', level: 'advisory', text: 'Deep dive planned without deep training recorded.' },
  { id: 'inactive', level: 'advisory', text: 'No dive in the last 12 months: refresher recommended.' }
];
const RULE = Object.fromEntries(RULESET.map(r => [r.id, r]));

/* Compare ONE planned dive with ONE diver. Uses the planned depth, never the site maximum. */
export function checkDiver(plan, diver, today = new Date()) {
  const out = [];
  const depth = Number(plan.depth) || 0;
  const limit = Number(diver.certDepth) || 0;
  const t = diver.training || [];
  if (depth > 40) out.push({ rule: 'over-40', detail: `Planned ${depth} m.` });
  else if (depth > 30 && !t.includes('deep')) out.push({ rule: 'deep-no-training', detail: `Planned ${depth} m, no deep training on record.` });
  else if (depth > limit) out.push({ rule: 'over-limit', detail: `Planned ${depth} m, certification depth ${limit} m.` });
  if (plan.activity === 'wreck-penetration' && !t.includes('wreck-penetration')) out.push({ rule: 'penetration', detail: 'No wreck-penetration training on record.' });
  if (plan.activity === 'deep' && !t.includes('deep') && depth <= 30) out.push({ rule: 'deep-activity', detail: 'Planned as a deep dive.' });
  if (diver.lastDive) {
    const days = (today - new Date(diver.lastDive)) / 864e5;
    if (days > 365) out.push({ rule: 'inactive', detail: `Last dive ${diver.lastDive}.` });
  }
  const reasons = out.map(r => ({ ...r, level: RULE[r.rule].level, text: RULE[r.rule].text }));
  const level = reasons.some(r => r.level === 'hard') ? 'hard' : reasons.length ? 'advisory' : 'ok';
  return { level, reasons };
}

/* decisions = { diver:{value,by,at}, instructor:{...}, manager:{...} } for the current plan version.
   Returns what the trip may do with this diver, and which decision is next. */
export function clearance(check, decisions = {}) {
  const d = decisions.diver && decisions.diver.value;
  const i = decisions.instructor && decisions.instructor.value;
  const m = decisions.manager && decisions.manager.value;
  if (check.level === 'hard') return { state: 'blocked', label: 'Not allowed on this plan. Choose an alternative.', colour: 'red', next: null };
  if (check.level === 'ok') return { state: 'clear', label: 'Within limits', colour: 'green', next: null };
  // advisory: diver -> lead instructor (mandatory) -> management (recorded, can refuse)
  if (d === 'no') return { state: 'refused', label: 'Cannot dive: the diver declined.', colour: 'red', next: null };
  if (i === 'no') return { state: 'refused', label: 'Cannot dive: the lead instructor refused. Management cannot override this.', colour: 'red', next: null };
  if (m === 'no') return { state: 'refused', label: 'Cannot dive: management refused.', colour: 'red', next: null };
  if (d !== 'yes') return { state: 'waiting', label: 'Waiting for the diver', colour: 'amber', next: 'diver' };
  if (i !== 'yes') return { state: 'waiting', label: 'Waiting for the lead instructor', colour: 'amber', next: 'instructor' };
  if (m === 'yes') return { state: 'approved', label: 'Approved with acknowledged warning (diver, instructor and management)', colour: 'green', next: null };
  return { state: 'approved', label: 'Approved with acknowledged warning (diver and instructor). Management may add its decision.', colour: 'green', next: 'manager' };
}

/* Who may decide now. Enforces order, roles and "no override". Returns null if allowed, else the reason. */
export function canDecide(role, actor, trip, diverId, check, decisions = {}) {
  if (check.level !== 'advisory') return 'No decision is needed or possible for this diver on this plan.';
  const c = clearance(check, decisions);
  if (c.state === 'refused') return 'This diver cannot dive on this plan. A refusal cannot be overridden.';
  if (role === 'diver') {
    if (!actor || actor.role !== 'diver' || actor.id !== diverId) return 'Only this diver can answer for themselves.';
    if (decisions.diver) return 'The diver has already answered.';
    return null;
  }
  if (role === 'instructor') {
    if (!actor || actor.role !== 'instructor' || actor.id !== trip.leadInstructorId) return 'Only the lead instructor of this trip can decide.';
    if (!decisions.diver || decisions.diver.value !== 'yes') return 'The diver must agree first.';
    if (decisions.instructor) return 'The instructor has already decided.';
    return null;
  }
  if (role === 'manager') {
    if (!actor || actor.role !== 'manager') return 'Only management can record this decision.';
    if (!decisions.instructor || decisions.instructor.value !== 'yes') return 'The lead instructor must approve first.';
    if (decisions.manager) return 'Management has already decided.';
    return null;
  }
  return 'Unknown role.';
}

/* A safer plan for this diver: shallower and without overhead. */
export function restrictedPlan(plan, diver) {
  const t = diver.training || [];
  let depth = Math.min(Number(plan.depth) || 0, Number(diver.certDepth) || 18, t.includes('deep') ? 40 : 30);
  let activity = plan.activity;
  if (activity === 'wreck-penetration' && !t.includes('wreck-penetration')) activity = 'wreck-exterior';
  if (activity === 'deep' && !t.includes('deep')) activity = 'reef';
  return { depth, activity };
}
