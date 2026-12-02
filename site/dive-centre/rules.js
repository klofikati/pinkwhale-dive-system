/* Neutral demo check. Production rules must come from the centre's selected, sourced agency standards. */
export const ACTIVITIES = { reef:'Reef dive', wall:'Wall dive', 'wreck-exterior':'Wreck, outside only', 'wreck-penetration':'Wreck penetration (overhead)', deep:'Deep dive' };
export const PARTIES = ['diver','instructor','manager'];
export const PARTY_LABEL = { diver:'Diver', instructor:'Instructor', manager:'Dive centre' };

export function checkDiver(plan, diver) {
  const depth=Number(plan?.depth)||0, limit=Number(diver?.certDepth)||0;
  const note=limit>0 && depth>limit ? `Potential standards issue: the planned depth is ${depth} m, while this demo profile lists ${limit} m for ${diver.cert||'this qualification'}.` : '';
  return { discrepancy:!!note, note, reasons:note?[{text:note}]:[] };
}

export function recordStatus(check, responses={}) {
  const missing=PARTIES.filter(p=>!responses[p]), no=PARTIES.filter(p=>responses[p]?.value==='no');
  const recorded=PARTIES.length-missing.length;
  return { state:check.discrepancy?'notice':'none', label:check.discrepancy?`Potential standards issue · ${recorded}/3 responses recorded`:'No demo discrepancy found', colour:no.length?'red':missing.length?'amber':'green', missing, no };
}

/* Each participant responds independently. A No never affects anyone else's response. */
export function canRespond(party,actor,trip,diverId,check,responses={}) {
  if(!check.discrepancy)return 'No response is needed.';
  if(!PARTIES.includes(party))return 'Unknown participant.';
  if(responses[party])return 'This participant has already responded; the original response is kept.';
  if(!actor)return 'Choose who is acting first.';
  if(party==='diver'&&!(actor.role==='diver'&&actor.id===diverId))return 'Only this diver can respond for themselves.';
  if(party==='instructor'&&!(actor.role==='instructor'&&actor.id===trip.leadInstructorId))return 'Only the trip instructor can respond.';
  if(party==='manager'&&actor.role!=='manager')return 'Only dive centre staff can respond for the dive centre.';
  return null;
}
