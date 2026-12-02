/* Demo Dive Centre UI. Fictional demo data only, kept in its own localStorage key (see store.js).
   No popups (alert/confirm/prompt): confirmations are inline. Never touches the logbook, map or Diver Profile data. */
import { ACTIVITIES, RULESET, checkDiver, clearance, canDecide, restrictedPlan } from './rules.js?v=6c1';
import { load, save, reset, log, newTrip } from './store.js?v=6c1';

const view = document.getElementById('dcview');
let S = load();
let ui = { confirmReset: false, msg: '' };

const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const person = id => S.people.find(p => p.id === id);
const site = id => S.sites.find(s => s.id === id);
const trip = id => S.trips.find(t => t.id === id);
const actor = () => person(S.actorId) || person('i1');
const plan = t => t.plans[t.planVersion];
const decisionsFor = (t, dId) => ((t.decisions[t.planVersion] || {})[dId]) || {};
const when = iso => { try { return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } };
const today = () => new Date().toISOString().slice(0, 10);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ROLE = { diver: 'Diver', instructor: 'Lead instructor', manager: 'Management' };

function commit(msg) {
  if (!save(S)) ui.msg = 'Could not save in this browser (storage full or blocked). Changes may be lost on reload.';
  else ui.msg = msg || '';
  render();
}

/* Warnings are written to the trip history the moment they appear, and are never removed. */
function recordWarnings(t, diverIds, by) {
  const p = plan(t);
  for (const dId of diverIds) {
    const d = person(dId); if (!d) continue;
    const c = checkDiver(p, d);
    for (const r of c.reasons) log(t, by, 'warning', `${d.name}: ${r.level === 'hard' ? 'HARD STOP' : 'Warning'}: ${r.text} ${r.detail}`);
  }
}

// First run: give the seeded trips their creation entry and initial warnings.
let fresh = false;
for (const t of S.trips) if (!t.history.length) { log(t, null, 'created', `Trip created (plan v1: ${plan(t).depth} m, ${ACTIVITIES[plan(t).activity]}).`); recordWarnings(t, t.diverIds, null); fresh = true; }
if (!S.actorId) { S.actorId = 'i1'; fresh = true; }
if (fresh) save(S);

/* ---------- views ---------- */
function badge(c) { return `<span class="dcbadge ${c.colour}">${esc(c.label)}</span>`; }
function tripSummary(t) {
  const counts = { red: 0, amber: 0, green: 0 };
  for (const dId of t.diverIds) { const d = person(dId); if (!d) continue; counts[clearance(checkDiver(plan(t), d), decisionsFor(t, dId)).colour]++; }
  return `<span class="dcdot green"></span>${counts.green} <span class="dcdot amber"></span>${counts.amber} <span class="dcdot red"></span>${counts.red}`;
}

function tabs(active) {
  const a = (k, l) => `<a href="#${k}" class="${active === k ? 'on' : ''}">${l}</a>`;
  return `<nav class="dctabs" aria-label="Demo centre sections">${a('trips', 'Trips')}${a('divers', 'Divers')}${a('sites', 'Sites')}${a('rules', 'Rules')}${a('data', 'Demo data')}</nav>`;
}

function actingBar() {
  const opts = ['instructor', 'manager', 'diver'].map(role =>
    `<optgroup label="${ROLE[role] === 'Lead instructor' ? 'Instructors' : ROLE[role]}">${S.people.filter(p => p.role === role).map(p =>
      `<option value="${p.id}"${p.id === S.actorId ? ' selected' : ''}>${esc(p.name)} (${esc(p.role)})</option>`).join('')}</optgroup>`).join('');
  return `<div class="dcact"><label for="dcactor">Acting as</label><select id="dcactor" data-act="actor">${opts}</select><small>Demo only: switch person to try each role. A real system would use sign-in.</small></div>`;
}

function tripsView() {
  const list = [...S.trips].sort((a, b) => a.date.localeCompare(b.date)).map(t => {
    const s = site(t.siteId), p = plan(t), lead = person(t.leadInstructorId);
    return `<a class="dccard dctrip" href="#trip/${t.id}"><b>${esc(t.name)}</b><span>${esc(t.date)} · ${esc(s ? s.name : '?')}</span><span>Plan v${t.planVersion}: ${p.depth} m, ${esc(ACTIVITIES[p.activity])} · Lead: ${esc(lead ? lead.name : '?')}</span><span class="dcsum">${t.diverIds.length} divers · ${tripSummary(t)}</span></a>`;
  }).join('') || '<p class="dcempty">No trips yet.</p>';
  return `<div class="dchead"><h2>Trips</h2><a class="dcb pink" href="#new">+ New trip</a></div>${list}`;
}

function tripForm() {
  const instructors = S.people.filter(p => p.role === 'instructor');
  const divers = S.people.filter(p => p.role === 'diver');
  return `<div class="dchead"><h2>New trip</h2><a class="dcb grey sm" href="#trips">Back</a></div>
  <form class="dccard dcform" data-form="trip">
    <label class="wall">Trip name<input name="name" required maxlength="80" value="Afternoon dive"></label>
    <label>Site<select name="siteId">${S.sites.map(s => `<option value="${s.id}">${esc(s.name)} (max ${s.maxDepth} m)</option>`).join('')}</select></label>
    <label>Date<input type="date" name="date" required value="${today()}"></label>
    <label>Lead instructor<select name="leadInstructorId">${instructors.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
    <label>Planned depth (m)<input type="number" name="depth" min="1" max="60" step="1" required value="18"></label>
    <label>Activity<select name="activity">${Object.entries(ACTIVITIES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
    <fieldset class="wall"><legend>Divers</legend>${divers.map(d => `<label class="dcchk"><input type="checkbox" name="divers" value="${d.id}"> ${esc(d.name)} <small>${esc(d.cert)}, ${d.certDepth} m</small></label>`).join('')}</fieldset>
    <p class="dchint wall">Warnings are checked against the <b>planned</b> depth, not the site's maximum. The planned depth cannot be deeper than the site.</p>
    <div class="wall"><button class="dcb pink" type="submit">Create trip</button></div>
  </form>`;
}

function decisionRow(t, d, role, check, dec) {
  const rec = dec[role];
  const who = rec ? `<span class="dcrec ${rec.value === 'yes' ? 'yes' : 'no'}">${rec.value === 'yes' ? (role === 'diver' ? 'Accepted the warning' : 'Approved') : (role === 'diver' ? 'Declined' : 'Refused')} · ${esc(rec.by.name)} (${esc(ROLE[role])}) · ${esc(when(rec.at))}</span>` : '<span class="dcrec none">No decision yet</span>';
  const a = actor();
  const why = canDecide(role, a, t, d.id, check, dec);
  let btns = '';
  if (!why) {
    const [y, n] = role === 'diver' ? ['I understand and want to dive', 'I decline'] : role === 'instructor' ? ['Approve (instructor)', 'Refuse'] : ['Record management approval', 'Refuse'];
    btns = `<div class="dcbtns"><button class="dcb green sm" data-act="decide" data-trip="${t.id}" data-diver="${d.id}" data-role="${role}" data-value="yes">${y}</button><button class="dcb red sm" data-act="decide" data-trip="${t.id}" data-diver="${d.id}" data-role="${role}" data-value="no">${n}</button></div>`;
  } else if (!rec && clearance(check, dec).next === role) {
    const who2 = role === 'diver' ? d.name : role === 'instructor' ? (person(t.leadInstructorId) || {}).name : 'a manager';
    btns = `<p class="dchint">Next: switch "Acting as" to ${esc(who2)} to record this decision.</p>`;
  }
  return `<div class="dcdec"><b>${ROLE[role]}${role === 'manager' ? ' <small>(optional, can refuse)</small>' : role === 'instructor' ? ' <small>(required)</small>' : ''}</b>${who}${btns}</div>`;
}

function alternatives(t, d) {
  const others = S.trips.filter(o => o.id !== t.id && o.date >= today() && !o.diverIds.includes(d.id) && checkDiver(plan(o), d).level === 'ok');
  const rp = restrictedPlan(plan(t), d);
  const s = site(t.siteId);
  const rpCheck = checkDiver(rp, d);
  let h = '<div class="dcalt"><b>Alternatives</b>';
  h += others.length ? others.map(o => `<div class="dcaltrow"><span>${esc(o.name)} (${esc(o.date)}, ${plan(o).depth} m, ${esc(ACTIVITIES[plan(o).activity])}): within limits</span><button class="dcb sm" data-act="move" data-trip="${t.id}" data-diver="${d.id}" data-to="${o.id}">Move here</button></div>`).join('') : '<p class="dchint">No other upcoming trip is within this diver\'s limits.</p>';
  if (rpCheck.level !== 'hard' && rp.depth > 0) h += `<div class="dcaltrow"><span>New restricted group at ${esc(s ? s.name : 'this site')}: ${rp.depth} m, ${esc(ACTIVITIES[rp.activity])}${rpCheck.level === 'advisory' ? ' (still has a warning to acknowledge)' : ''}</span><button class="dcb sm" data-act="restricted" data-trip="${t.id}" data-diver="${d.id}">Create and move</button></div>`;
  return h + '</div>';
}

function tripView(id) {
  const t = trip(id);
  if (!t) return `<p class="dcempty">Trip not found. <a href="#trips">Back to trips</a></p>`;
  const p = plan(t), s = site(t.siteId), lead = person(t.leadInstructorId);
  const diversHtml = t.diverIds.map(dId => {
    const d = person(dId); if (!d) return '';
    const check = checkDiver(p, d), dec = decisionsFor(t, dId), c = clearance(check, dec);
    const reasons = check.reasons.map(r => `<li class="${r.level}"><b>${r.level === 'hard' ? 'Hard stop' : 'Warning'}:</b> ${esc(r.text)} <small>${esc(r.detail)}</small></li>`).join('');
    return `<article class="dccard dcdiver" id="diver-${d.id}">
      <div class="dcdtop"><div><b>${esc(d.name)}</b><small>${esc(d.cert)} · cert depth ${d.certDepth} m · ${d.dives} dives · last dive ${esc(d.lastDive)}${d.training.length ? ' · training: ' + esc(d.training.join(', ')) : ''}</small></div>${badge(c)}</div>
      ${reasons ? `<ul class="dcreasons">${reasons}</ul>` : ''}
      ${check.level === 'advisory' ? ['diver', 'instructor', 'manager'].map(r => decisionRow(t, d, r, check, dec)).join('') : ''}
      ${c.state === 'blocked' || c.state === 'refused' ? alternatives(t, d) : ''}
      <div class="dcrm" data-rm="${d.id}"><button class="dcb grey sm" data-act="askremove" data-diver="${d.id}">Remove from trip</button></div>
    </article>`;
  }).join('') || '<p class="dcempty">No divers on this trip yet.</p>';
  const notOn = S.people.filter(x => x.role === 'diver' && !t.diverIds.includes(x.id));
  const hist = [...t.history].reverse().map(h => `<li><time>${esc(when(h.at))}</time> <span class="dcpv">v${h.planVersion}</span> <b>${esc(h.type)}</b> · ${esc(h.by.name)}${h.by.role !== 'system' ? ' (' + esc(h.by.role) + ')' : ''}<br>${esc(h.detail)}</li>`).join('');
  return `<div class="dchead"><h2>${esc(t.name)}</h2><a class="dcb grey sm" href="#trips">All trips</a></div>
  <div class="dccard"><div class="dcrow"><span>Date</span><b>${esc(t.date)}</b></div><div class="dcrow"><span>Site</span><b>${esc(s ? s.name : '?')} (site max ${s ? s.maxDepth : '?'} m)</b></div><div class="dcrow"><span>Lead instructor</span><b>${esc(lead ? lead.name : '?')}</b></div><div class="dcrow"><span>Plan (version ${t.planVersion})</span><b>${p.depth} m · ${esc(ACTIVITIES[p.activity])}</b></div>
  <details class="dcplan"><summary>Change the plan</summary><form class="dcform" data-form="plan" data-trip="${t.id}">
    <label>Planned depth (m)<input type="number" name="depth" min="1" max="60" step="1" required value="${p.depth}"></label>
    <label>Activity<select name="activity">${Object.entries(ACTIVITIES).map(([k, v]) => `<option value="${k}"${k === p.activity ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <p class="dchint wall">A new plan version starts fresh: every diver with a warning must decide again. Earlier decisions and warnings stay in the history.</p>
    <div class="wall"><button class="dcb pink sm" type="submit">Save new plan version</button></div></form></details></div>
  <h3 class="dcsub">Divers</h3>${diversHtml}
  ${notOn.length ? `<form class="dccard dcform dcadd" data-form="adddiver" data-trip="${t.id}"><label>Add a diver<select name="diverId">${notOn.map(x => `<option value="${x.id}">${esc(x.name)} (${esc(x.cert)})</option>`).join('')}</select></label><div><button class="dcb sm" type="submit">Add</button></div></form>` : ''}
  <h3 class="dcsub">History <small>(permanent, newest first)</small></h3><ol class="dchist">${hist}</ol>`;
}

function diversView() {
  return `<div class="dchead"><h2>Divers (demo)</h2></div>` + S.people.filter(p => p.role === 'diver').map(d => {
    const on = S.trips.filter(t => t.diverIds.includes(d.id)).map(t => `<a href="#trip/${t.id}">${esc(t.name)}</a> ${badge(clearance(checkDiver(plan(t), d), decisionsFor(t, d.id)))}`).join('<br>') || 'Not on a trip';
    return `<div class="dccard"><b>${esc(d.name)}</b><div class="dcrow"><span>Certification (demo, unverified)</span><b>${esc(d.cert)}</b></div><div class="dcrow"><span>Certification depth</span><b>${d.certDepth} m</b></div><div class="dcrow"><span>Training</span><b>${esc(d.training.join(', ') || 'none')}</b></div><div class="dcrow"><span>Dives / last dive</span><b>${d.dives} / ${esc(d.lastDive)}</b></div><div class="dctrips">${on}</div></div>`;
  }).join('') + `<p class="dchint">Staff: ${S.people.filter(p => p.role !== 'diver').map(p => `${esc(p.name)} (${esc(p.title)})`).join(', ')}.</p>`;
}

function sitesView() {
  return `<div class="dchead"><h2>Sites (fictional)</h2></div>` + S.sites.map(s => `<div class="dccard"><b>${esc(s.name)}</b><div class="dcrow"><span>Type</span><b>${esc(s.type)}</b></div><div class="dcrow"><span>Site maximum depth</span><b>${s.maxDepth} m</b></div></div>`).join('') +
  `<form class="dccard dcform" data-form="site"><label class="wall">Site name<input name="name" required maxlength="60"></label><label>Maximum depth (m)<input type="number" name="maxDepth" min="1" max="200" required value="20"></label><label>Type<select name="type"><option>reef</option><option>wall</option><option>wreck</option><option>other</option></select></label><div class="wall"><button class="dcb sm" type="submit">Add site</button></div></form>`;
}

function rulesView() {
  return `<div class="dchead"><h2>Demo rules</h2></div><div class="dcwarn">These are simple demo rules to show the workflow. They are not agency standards and must not be used to clear real dives.</div>
  <div class="dccard"><b>Hard stops</b> <small>(cannot be acknowledged away; choose an alternative)</small><ul>${RULESET.filter(r => r.level === 'hard').map(r => `<li>${esc(r.text)}</li>`).join('')}</ul>
  <b>Warnings</b> <small>(need decisions)</small><ul>${RULESET.filter(r => r.level === 'advisory').map(r => `<li>${esc(r.text)}</li>`).join('')}</ul></div>
  <div class="dccard"><b>Who decides on a warning, in this order</b><ol><li>The <b>diver</b> accepts the warning, or declines. If the diver declines, they do not dive.</li><li>The trip's <b>lead instructor</b> must approve. If the instructor refuses, the diver does not dive, and nobody can override that.</li><li><b>Management</b> may also record a decision. It can refuse, but it can never override a refusal.</li></ol><p class="dchint">Each decision records the person, their role and the time. Changing the plan starts a new version; earlier decisions and warnings stay in the history.</p></div>`;
}

function dataView() {
  return `<div class="dchead"><h2>Demo data</h2></div><div class="dccard"><p>All demo data lives only in this browser, under its own storage key. It never touches your logbook, dive map or Diver Profile.</p>
  <div class="dcbtns"><button class="dcb sm" data-act="export">Download demo data (JSON)</button>${ui.confirmReset ? `<span class="dcconfirm">Reset deletes all demo changes in this browser. <button class="dcb red sm" data-act="reset">Yes, reset the demo</button><button class="dcb grey sm" data-act="cancelreset">Cancel</button></span>` : '<button class="dcb grey sm" data-act="askreset">Reset demo</button>'}</div></div>`;
}

function render() {
  const h = (location.hash || '#trips').slice(1);
  const [route, arg] = h.split('/');
  let body;
  if (route === 'trip') body = tripView(arg);
  else if (route === 'new') body = tripForm();
  else if (route === 'divers') body = diversView();
  else if (route === 'sites') body = sitesView();
  else if (route === 'rules') body = rulesView();
  else if (route === 'data') body = dataView();
  else body = tripsView();
  view.innerHTML = actingBar() + tabs(route === 'trip' || route === 'new' ? 'trips' : route || 'trips') + (ui.msg ? `<div class="dcmsg" role="status">${esc(ui.msg)}</div>` : '') + body;
}

/* ---------- actions ---------- */
function moveDiver(from, to, dId, why) {
  const d = person(dId), a = actor();
  from.diverIds = from.diverIds.filter(x => x !== dId);
  log(from, a, 'diver-moved', `${d.name} moved to "${to.name}" (${why}).`);
  if (!to.diverIds.includes(dId)) to.diverIds.push(dId);
  log(to, a, 'diver-added', `${d.name} moved here from "${from.name}" (${why}).`);
  recordWarnings(to, [dId], a);
}

view.addEventListener('change', e => {
  if (e.target.dataset.act === 'actor') { S.actorId = e.target.value; ui.msg = ''; commit(`Now acting as ${actor().name}.`); }
});

view.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const act = b.dataset.act, t = trip(b.dataset.trip), a = actor();
  if (act === 'decide') {
    const dId = b.dataset.diver, role = b.dataset.role, value = b.dataset.value === 'yes' ? 'yes' : 'no';
    const d = person(dId), check = checkDiver(plan(t), d);
    t.decisions[t.planVersion] = t.decisions[t.planVersion] || {};
    const dec = t.decisions[t.planVersion][dId] = t.decisions[t.planVersion][dId] || {};
    const why = canDecide(role, a, t, dId, check, dec);
    if (why) { ui.msg = why; return render(); }
    dec[role] = { value, by: { id: a.id, name: a.name, role: a.role }, at: new Date().toISOString() };
    log(t, a, 'decision', `${ROLE[role]} ${value === 'yes' ? (role === 'diver' ? 'accepted the warning' : 'approved') : (role === 'diver' ? 'declined' : 'refused')} for ${d.name}. Result: ${clearance(check, dec).label}`);
    return commit('Decision recorded.');
  }
  if (act === 'move') { const to = trip(b.dataset.to); moveDiver(t, to, b.dataset.diver, 'alternative within limits'); location.hash = '#trip/' + to.id; return commit('Diver moved.'); }
  if (act === 'restricted') {
    const d = person(b.dataset.diver), rp = restrictedPlan(plan(t), d);
    const nt = newTrip({ id: uid('t'), name: `${t.name}: restricted group`, siteId: t.siteId, date: t.date, leadInstructorId: t.leadInstructorId, plan: rp, diverIds: [] });
    S.trips.push(nt);
    log(nt, a, 'created', `Restricted group created from "${t.name}" (plan v1: ${rp.depth} m, ${ACTIVITIES[rp.activity]}).`);
    moveDiver(t, nt, d.id, 'restricted plan');
    location.hash = '#trip/' + nt.id;
    return commit('Restricted group created.');
  }
  if (act === 'askremove') {
    const box = b.parentElement;
    box.innerHTML = `<span class="dcconfirm">Remove this diver from the trip? <button class="dcb red sm" data-act="remove" data-trip="${(location.hash.split('/')[1] || '')}" data-diver="${b.dataset.diver}">Yes, remove</button><button class="dcb grey sm" data-act="norm">Cancel</button></span>`;
    return;
  }
  if (act === 'norm') return render();
  if (act === 'remove') { const d = person(b.dataset.diver); t.diverIds = t.diverIds.filter(x => x !== d.id); log(t, a, 'diver-removed', `${d.name} removed from the trip.`); return commit('Diver removed. The history keeps the record.'); }
  if (act === 'askreset') { ui.confirmReset = true; return render(); }
  if (act === 'cancelreset') { ui.confirmReset = false; return render(); }
  if (act === 'reset') { S = reset(); ui.confirmReset = false; for (const x of S.trips) { log(x, null, 'created', `Trip created (plan v1: ${plan(x).depth} m, ${ACTIVITIES[plan(x).activity]}).`); recordWarnings(x, x.diverIds, null); } S.actorId = 'i1'; return commit('Demo reset to the starting data.'); }
  if (act === 'export') {
    const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    const l = document.createElement('a'); l.href = url; l.download = `demo-dive-centre-${today()}.json`; document.body.appendChild(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});

view.addEventListener('submit', e => {
  const f = e.target; e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), a = actor();
  if (f.dataset.form === 'trip') {
    const s = site(v.siteId), depth = Math.round(Number(v.depth));
    if (!v.name.trim() || !v.date) { ui.msg = 'Please give the trip a name and a date.'; return render(); }
    if (!(depth > 0) || depth > s.maxDepth) { ui.msg = `Planned depth must be between 1 m and the site maximum (${s.maxDepth} m).`; return render(); }
    const t = newTrip({ id: uid('t'), name: v.name.trim().slice(0, 80), siteId: s.id, date: v.date, leadInstructorId: v.leadInstructorId, plan: { depth, activity: v.activity in ACTIVITIES ? v.activity : 'reef' }, diverIds: new FormData(f).getAll('divers') });
    S.trips.push(t);
    log(t, a, 'created', `Trip created (plan v1: ${depth} m, ${ACTIVITIES[plan(t).activity]}).`);
    recordWarnings(t, t.diverIds, a);
    location.hash = '#trip/' + t.id;
    return commit('Trip created.');
  }
  if (f.dataset.form === 'plan') {
    const t = trip(f.dataset.trip), s = site(t.siteId), depth = Math.round(Number(v.depth)), old = plan(t);
    const activity = v.activity in ACTIVITIES ? v.activity : old.activity;
    if (!(depth > 0) || depth > s.maxDepth) { ui.msg = `Planned depth must be between 1 m and the site maximum (${s.maxDepth} m).`; return render(); }
    if (depth === old.depth && activity === old.activity) { ui.msg = 'The plan is unchanged.'; return render(); }
    t.planVersion += 1;
    t.plans[t.planVersion] = { depth, activity, at: new Date().toISOString() };
    t.decisions[t.planVersion] = {};
    log(t, a, 'plan-changed', `Plan v${t.planVersion - 1} (${old.depth} m, ${ACTIVITIES[old.activity]}) replaced by v${t.planVersion} (${depth} m, ${ACTIVITIES[activity]}). Earlier decisions stay recorded under v${t.planVersion - 1}.`);
    recordWarnings(t, t.diverIds, a);
    return commit(`Plan version ${t.planVersion} saved.`);
  }
  if (f.dataset.form === 'adddiver') {
    const t = trip(f.dataset.trip), d = person(v.diverId);
    if (!d || t.diverIds.includes(d.id)) return render();
    t.diverIds.push(d.id);
    log(t, a, 'diver-added', `${d.name} added to the trip.`);
    recordWarnings(t, [d.id], a);
    return commit(`${d.name} added.`);
  }
  if (f.dataset.form === 'site') {
    const m = Math.round(Number(v.maxDepth));
    if (!v.name.trim() || !(m > 0)) { ui.msg = 'Please give the site a name and a maximum depth.'; return render(); }
    S.sites.push({ id: uid('s'), name: v.name.trim().slice(0, 60), maxDepth: m, type: v.type });
    return commit('Site added.');
  }
});

window.addEventListener('hashchange', () => { ui.msg = ''; ui.confirmReset = false; render(); window.scrollTo(0, 0); });
render();
