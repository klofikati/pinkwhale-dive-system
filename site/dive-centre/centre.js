/* Demo Dive Centre UI: Dive Standards Exception & Acknowledgement Record.
   Documents what was known, what was communicated, who agreed, who disagreed and what happened.
   It never blocks a dive and never changes a diver's certification.
   Fictional demo data only, in its own localStorage key (see store.js). No popups: confirmations are inline.
   Never touches the logbook, map or Diver Profile data. */
import { ACTIVITIES, PARTIES, PARTY_LABEL, OUTCOMES, RULESET, checkDiver, recordStatus, canRespond, canRecordOutcome } from './rules.js?v=6c2';
import { load, save, reset, log, newTrip } from './store.js?v=6c2';

const view = document.getElementById('dcview');
let S = load();
let ui = { confirmReset: false, msg: '' };

const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const person = id => S.people.find(p => p.id === id);
const site = id => S.sites.find(s => s.id === id);
const trip = id => S.trips.find(t => t.id === id);
const actor = () => person(S.actorId) || person('i1');
const plan = t => t.plans[t.planVersion];
const check = (t, d) => checkDiver(plan(t), d, new Date(), site(t.siteId));
const responsesFor = (t, dId) => ((t.responses[t.planVersion] || {})[dId]) || {};
const noticeFor = (t, dId) => (t.notices[t.planVersion] || {})[dId];
const when = iso => { try { return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } };
const today = () => new Date().toISOString().slice(0, 10);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const NOTE = 'This record does not change the diver\'s certification and is not a qualification.';
const answerWord = v => v === 'yes' ? 'Yes' : 'No';

function commit(msg) {
  ui.msg = save(S) ? (msg || '') : 'Could not save in this browser (storage full or blocked). Changes may be lost on reload.';
  render();
}

/* Discrepancies are shown to the diver (the "notification") and written to the history at once.
   The original wording is kept for good, even if the plan changes later. */
function notify(t, diverIds, by) {
  const p = plan(t), v = t.planVersion;
  t.notices[v] = t.notices[v] || {};
  for (const dId of diverIds) {
    const d = person(dId); if (!d) continue;
    const c = check(t, d);
    if (!c.discrepancy || t.notices[v][dId]) continue;
    t.notices[v][dId] = { at: new Date().toISOString(), reasons: c.reasons.map(r => `${r.text} ${r.detail} Suggestion: ${r.suggest}`) };
    log(t, by, 'discrepancy', `${d.name} notified: ${c.reasons.map(r => `${r.text} ${r.detail} Suggestion: ${r.suggest}`).join(' | ')}`);
  }
}

// First run (or data from an earlier demo build): make sure every discrepancy has its notice and history entry.
let fresh = false;
for (const t of S.trips) {
  if (!t.history.length) { log(t, null, 'created', `Trip created (plan v1: ${plan(t).depth} m, ${ACTIVITIES[plan(t).activity]}).`); fresh = true; }
  const before = t.history.length; notify(t, t.diverIds, null); if (t.history.length !== before) fresh = true;
}
if (!S.actorId) { S.actorId = 'i1'; fresh = true; }
if (fresh) save(S);

/* ---------- views ---------- */
const badge = st => `<span class="dcbadge ${st.colour}">${esc(st.label)}</span>`;

function tripSummary(t) {
  let disc = 0, missing = 0, no = 0;
  for (const dId of t.diverIds) { const d = person(dId); if (!d) continue; const st = recordStatus(check(t, d), responsesFor(t, dId)); if (st.state !== 'none') disc++; missing += st.missing.length; no += st.no.length; }
  return disc ? `${disc} with a discrepancy · ${missing} answers missing${no ? ` · ${no} No` : ''}` : 'No discrepancies';
}

/* What the person acting now still needs to answer. */
function pending(a) {
  const out = [];
  for (const t of S.trips) for (const dId of t.diverIds) {
    const d = person(dId); if (!d) continue;
    const c = check(t, d), r = responsesFor(t, dId);
    for (const party of PARTIES) if (!canRespond(party, a, t, dId, c, r)) out.push({ t, d, party });
  }
  return out;
}

function tabs(active) {
  const a = (k, l) => `<a href="#${k}" class="${active === k ? 'on' : ''}">${l}</a>`;
  return `<nav class="dctabs" aria-label="Demo centre sections">${a('trips', 'Trips')}${a('divers', 'Divers')}${a('sites', 'Sites')}${a('rules', 'How it works')}${a('data', 'Demo data')}</nav>`;
}

function actingBar() {
  const groups = { instructor: 'Instructors', manager: 'Management', diver: 'Divers' };
  const opts = Object.keys(groups).map(role => `<optgroup label="${groups[role]}">${S.people.filter(p => p.role === role).map(p =>
    `<option value="${p.id}"${p.id === S.actorId ? ' selected' : ''}>${esc(p.name)} (${esc(p.role)})</option>`).join('')}</optgroup>`).join('');
  const todo = pending(actor());
  const notes = todo.length
    ? `<div class="dcnotif" role="status"><b>🔔 ${todo.length} waiting for your answer</b>${todo.map(x => `<a href="#trip/${x.t.id}">${esc(x.t.name)}: ${esc(x.d.name)}${x.party === 'diver' ? '' : ' (' + esc(PARTY_LABEL[x.party]) + ')'}</a>`).join('')}</div>`
    : '';
  return `<div class="dcact"><label for="dcactor">Acting as</label><select id="dcactor" data-act="actor">${opts}</select><small>Demo only: switch person to try each role. A real system would use sign-in.</small></div>${notes}`;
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
    <p class="dchint wall">Discrepancies are checked against the <b>planned</b> depth, not the site's maximum. The planned depth cannot be deeper than the site.</p>
    <div class="wall"><button class="dcb pink" type="submit">Create trip</button></div>
  </form>`;
}

const QUESTION = {
  diver: 'Do you still want to do this dive, knowing the reason above?',
  instructor: 'Do you, as lead instructor, approve this diver on this plan?',
  manager: 'Does dive centre management approve this diver on this plan?'
};

function responseRow(t, d, party, chk, res, notice) {
  const rec = res[party];
  const shown = rec
    ? `<span class="dcrec ${rec.value}">${answerWord(rec.value)} · ${esc(rec.by.name)} (${esc(PARTY_LABEL[party])}) · ${esc(when(rec.at))}</span>`
    : `<span class="dcrec none">No response yet${notice ? ' · notified ' + esc(when(notice.at)) : ''}</span>`;
  let btns = '';
  if (!canRespond(party, actor(), t, d.id, chk, res)) {
    btns = `<p class="dcq">${esc(QUESTION[party])}</p><div class="dcbtns"><button class="dcb green sm" data-act="respond" data-trip="${t.id}" data-diver="${d.id}" data-party="${party}" data-value="yes">Yes</button><button class="dcb red sm" data-act="respond" data-trip="${t.id}" data-diver="${d.id}" data-party="${party}" data-value="no">No</button></div>`;
  }
  return `<div class="dcdec"><b>${esc(PARTY_LABEL[party])}</b>${shown}${btns}</div>`;
}

function outcomeBlock(t, d) {
  const list = (t.outcomes || []).filter(o => o.diverId === d.id).slice().reverse().map(o =>
    `<li><b>${esc(OUTCOMES[o.value] || o.value)}</b> <span class="dcpv">plan v${o.planVersion}</span> · ${esc(o.by.name)} (${esc(o.by.role)}) · ${esc(when(o.at))}${o.note ? `<br>${esc(o.note)}` : ''}<br><small>Answers at that time: ${esc(o.answersAtTime)}</small></li>`).join('');
  const form = canRecordOutcome(actor()) ? '' : `<form class="dcform dcout" data-form="outcome" data-trip="${t.id}" data-diver="${d.id}">
      <label>What happened<select name="value">${Object.entries(OUTCOMES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
      <label>Note <small>(optional)</small><input name="note" maxlength="300" placeholder="e.g. dived to 18 m with the instructor"></label>
      <div class="wall"><button class="dcb sm" type="submit">Record</button></div></form>`;
  return `<details class="dcoutc"${list ? ' open' : ''}><summary>What actually happened${list ? '' : ' (not recorded yet)'}</summary>${list ? `<ul class="dcouts">${list}</ul>` : ''}${form || '<p class="dchint">Staff (instructors or management) record this.</p>'}</details>`;
}

function answersSummary(res) {
  return PARTIES.map(p => `${PARTY_LABEL[p]}: ${res[p] ? answerWord(res[p].value) : 'no response'}`).join(', ');
}

function tripView(id) {
  const t = trip(id);
  if (!t) return `<p class="dcempty">Trip not found. <a href="#trips">Back to trips</a></p>`;
  const p = plan(t), s = site(t.siteId), lead = person(t.leadInstructorId);
  const diversHtml = t.diverIds.map(dId => {
    const d = person(dId); if (!d) return '';
    const chk = check(t, d), res = responsesFor(t, dId), st = recordStatus(chk, res), notice = noticeFor(t, dId);
    const reasons = chk.reasons.map(r => `<li><b>Why:</b> ${esc(r.text)} <small>${esc(r.detail)}</small><br><span class="dcsug"><b>Suggestion:</b> ${esc(r.suggest)}</span></li>`).join('');
    return `<article class="dccard dcdiver" id="diver-${d.id}">
      <div class="dcdtop"><div><b>${esc(d.name)}</b><small>${esc(d.cert)} · cert depth ${d.certDepth} m · ${d.dives} dives · last dive ${esc(d.lastDive)}${d.training.length ? ' · training: ' + esc(d.training.join(', ')) : ''}</small></div>${badge(st)}</div>
      ${chk.discrepancy ? `<div class="dcdisc"><b>Standards discrepancy</b>${notice ? ` <small>shown to the diver ${esc(when(notice.at))}</small>` : ''}<ul class="dcreasons">${reasons}</ul><p class="dchint">${NOTE}</p></div>
      ${PARTIES.map(party => responseRow(t, d, party, chk, res, notice)).join('')}` : ''}
      ${outcomeBlock(t, d)}
      <div class="dcrm"><button class="dcb grey sm" data-act="askremove" data-trip="${t.id}" data-diver="${d.id}">Remove from trip</button></div>
    </article>`;
  }).join('') || '<p class="dcempty">No divers on this trip yet.</p>';
  const notOn = S.people.filter(x => x.role === 'diver' && !t.diverIds.includes(x.id));
  const hist = [...t.history].reverse().map(h => `<li><time>${esc(when(h.at))}</time> <span class="dcpv">v${h.planVersion}</span> <b>${esc(h.type)}</b> · ${esc(h.by.name)}${h.by.role !== 'system' ? ' (' + esc(h.by.role) + ')' : ''}<br>${esc(h.detail)}</li>`).join('');
  return `<div class="dchead"><h2>${esc(t.name)}</h2><a class="dcb grey sm" href="#trips">All trips</a></div>
  <div class="dccard"><div class="dcrow"><span>Date</span><b>${esc(t.date)}</b></div><div class="dcrow"><span>Site</span><b>${esc(s ? s.name : '?')} (site max ${s ? s.maxDepth : '?'} m)</b></div><div class="dcrow"><span>Lead instructor</span><b>${esc(lead ? lead.name : '?')}</b></div><div class="dcrow"><span>Plan (version ${t.planVersion})</span><b>${p.depth} m · ${esc(ACTIVITIES[p.activity])}</b></div>
  <details class="dcplan"><summary>Change the plan</summary><form class="dcform" data-form="plan" data-trip="${t.id}">
    <label>Planned depth (m)<input type="number" name="depth" min="1" max="60" step="1" required value="${p.depth}"></label>
    <label>Activity<select name="activity">${Object.entries(ACTIVITIES).map(([k, v]) => `<option value="${k}"${k === p.activity ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <p class="dchint wall">A new plan version asks everyone again. Earlier discrepancies and answers stay in the history.</p>
    <div class="wall"><button class="dcb pink sm" type="submit">Save new plan version</button></div></form></details></div>
  <h3 class="dcsub">Divers</h3>${diversHtml}
  ${notOn.length ? `<form class="dccard dcform dcadd" data-form="adddiver" data-trip="${t.id}"><label>Add a diver<select name="diverId">${notOn.map(x => `<option value="${x.id}">${esc(x.name)} (${esc(x.cert)})</option>`).join('')}</select></label><div><button class="dcb sm" type="submit">Add</button></div></form>` : ''}
  <h3 class="dcsub">History <small>(permanent, newest first)</small></h3><ol class="dchist">${hist}</ol>`;
}

function diversView() {
  return `<div class="dchead"><h2>Divers (demo)</h2></div>` + S.people.filter(p => p.role === 'diver').map(d => {
    const on = S.trips.filter(t => t.diverIds.includes(d.id)).map(t => `<a href="#trip/${t.id}">${esc(t.name)}</a> ${badge(recordStatus(check(t, d), responsesFor(t, d.id)))}`).join('<br>') || 'Not on a trip';
    return `<div class="dccard"><b>${esc(d.name)}</b><div class="dcrow"><span>Certification (demo, unverified)</span><b>${esc(d.cert)}</b></div><div class="dcrow"><span>Certification depth</span><b>${d.certDepth} m</b></div><div class="dcrow"><span>Training</span><b>${esc(d.training.join(', ') || 'none')}</b></div><div class="dcrow"><span>Dives / last dive</span><b>${d.dives} / ${esc(d.lastDive)}</b></div><div class="dctrips">${on}</div></div>`;
  }).join('') + `<p class="dchint">Staff: ${S.people.filter(p => p.role !== 'diver').map(p => `${esc(p.name)} (${esc(p.title)})`).join(', ')}.</p>`;
}

function sitesView() {
  return `<div class="dchead"><h2>Sites (fictional)</h2></div>` + S.sites.map(s => `<div class="dccard"><b>${esc(s.name)}</b><div class="dcrow"><span>Type</span><b>${esc(s.type)}</b></div><div class="dcrow"><span>Site maximum depth</span><b>${s.maxDepth} m</b></div></div>`).join('') +
  `<form class="dccard dcform" data-form="site"><label class="wall">Site name<input name="name" required maxlength="60"></label><label>Maximum depth (m)<input type="number" name="maxDepth" min="1" max="200" required value="20"></label><label>Type<select name="type"><option>reef</option><option>wall</option><option>wreck</option><option>other</option></select></label><div class="wall"><button class="dcb sm" type="submit">Add site</button></div></form>`;
}

function rulesView() {
  return `<div class="dchead"><h2>How it works</h2></div>
  <div class="dccard"><b>Dive Standards Exception &amp; Acknowledgement Record</b><p>Pinkwhale documents what happened. It is not an enforcement authority and never blocks a dive. It keeps a clear, factual history of what was known, what was told to the diver, who agreed, who disagreed and what finally happened.</p>
  <ol><li>The system spots a difference between the plan and the diver's records, and shows the reason to the diver.</li><li>The diver, the lead instructor and dive centre management each answer Yes or No, independently and in any order.</li><li>Every answer keeps the person's name, role and time. Missing answers stay visible. Nothing is overwritten or hidden, and a No never stops anyone else from answering.</li><li>Staff record what actually happened, even if not everyone answered. The answers at that moment are saved with it.</li></ol>
  <p class="dchint">${NOTE}</p></div>
  <div class="dcwarn">The checks below are a simple demo set to show the workflow. They are not agency standards.</div>
  <div class="dccard"><b>Demo checks</b><ul>${RULESET.map(r => `<li>${esc(r.text)}<br><small>Suggestion: ${esc(r.suggest)}</small></li>`).join('')}</ul></div>`;
}

function dataView() {
  return `<div class="dchead"><h2>Demo data</h2></div><div class="dccard"><p>All demo data lives only in this browser, under its own storage key. It never touches your logbook, dive map or Diver Profile.</p>
  <div class="dcbtns"><button class="dcb sm" data-act="export">Download demo data (JSON)</button>${ui.confirmReset ? `<span class="dcconfirm">Reset deletes all demo changes in this browser. <button class="dcb red sm" data-act="reset">Yes, reset the demo</button><button class="dcb grey sm" data-act="cancelreset">Cancel</button></span>` : '<button class="dcb grey sm" data-act="askreset">Reset demo</button>'}</div></div>`;
}

function render() {
  const [route, arg] = (location.hash || '#trips').slice(1).split('/');
  const views = { trip: () => tripView(arg), new: tripForm, divers: diversView, sites: sitesView, rules: rulesView, data: dataView };
  const body = (views[route] || tripsView)();
  view.innerHTML = actingBar() + tabs(route === 'trip' || route === 'new' ? 'trips' : route || 'trips') + (ui.msg ? `<div class="dcmsg" role="status">${esc(ui.msg)}</div>` : '') + body;
}

/* ---------- actions ---------- */
view.addEventListener('change', e => {
  if (e.target.dataset.act === 'actor') { S.actorId = e.target.value; commit(`Now acting as ${actor().name}.`); }
});

view.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const act = b.dataset.act, t = trip(b.dataset.trip), a = actor();
  if (act === 'respond') {
    const dId = b.dataset.diver, party = b.dataset.party, value = b.dataset.value === 'yes' ? 'yes' : 'no';
    const d = person(dId), chk = check(t, d);
    const v = t.planVersion;
    t.responses[v] = t.responses[v] || {};
    const res = t.responses[v][dId] = t.responses[v][dId] || {};
    const why = canRespond(party, a, t, dId, chk, res);
    if (why) { ui.msg = why; return render(); }
    res[party] = { value, by: { id: a.id, name: a.name, role: a.role }, at: new Date().toISOString() };
    log(t, a, 'response', `${PARTY_LABEL[party]} answered ${answerWord(value)} for ${d.name}. Now: ${answersSummary(res)}.`);
    return commit('Answer recorded.');
  }
  if (act === 'askremove') {
    b.parentElement.innerHTML = `<span class="dcconfirm">Remove this diver from the trip? <button class="dcb red sm" data-act="remove" data-trip="${t.id}" data-diver="${b.dataset.diver}">Yes, remove</button><button class="dcb grey sm" data-act="norm">Cancel</button></span>`;
    return;
  }
  if (act === 'norm') return render();
  if (act === 'remove') { const d = person(b.dataset.diver); t.diverIds = t.diverIds.filter(x => x !== d.id); log(t, a, 'diver-removed', `${d.name} removed from the trip.`); return commit('Diver removed. The history keeps the record.'); }
  if (act === 'askreset') { ui.confirmReset = true; return render(); }
  if (act === 'cancelreset') { ui.confirmReset = false; return render(); }
  if (act === 'reset') {
    S = reset(); ui.confirmReset = false; S.actorId = 'i1';
    for (const x of S.trips) { log(x, null, 'created', `Trip created (plan v1: ${plan(x).depth} m, ${ACTIVITIES[plan(x).activity]}).`); notify(x, x.diverIds, null); }
    return commit('Demo reset to the starting data.');
  }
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
    notify(t, t.diverIds, a);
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
    t.responses[t.planVersion] = {}; t.notices[t.planVersion] = {};
    log(t, a, 'plan-changed', `Plan v${t.planVersion - 1} (${old.depth} m, ${ACTIVITIES[old.activity]}) replaced by v${t.planVersion} (${depth} m, ${ACTIVITIES[activity]}). Answers to v${t.planVersion - 1} stay recorded.`);
    notify(t, t.diverIds, a);
    return commit(`Plan version ${t.planVersion} saved.`);
  }
  if (f.dataset.form === 'adddiver') {
    const t = trip(f.dataset.trip), d = person(v.diverId);
    if (!d || t.diverIds.includes(d.id)) return render();
    t.diverIds.push(d.id);
    log(t, a, 'diver-added', `${d.name} added to the trip.`);
    notify(t, [d.id], a);
    return commit(`${d.name} added.`);
  }
  if (f.dataset.form === 'outcome') {
    const t = trip(f.dataset.trip), d = person(f.dataset.diver);
    const why = canRecordOutcome(a); if (why) { ui.msg = why; return render(); }
    const value = v.value in OUTCOMES ? v.value : 'other', note = (v.note || '').trim().slice(0, 300);
    const answersAtTime = check(t, d).discrepancy ? answersSummary(responsesFor(t, d.id)) : 'no discrepancy on this plan';
    t.outcomes.push({ diverId: d.id, planVersion: t.planVersion, value, note, answersAtTime, by: { id: a.id, name: a.name, role: a.role }, at: new Date().toISOString() });
    log(t, a, 'outcome', `${d.name}: ${OUTCOMES[value]}${note ? ' (' + note + ')' : ''}. Answers at that time: ${answersAtTime}.`);
    return commit('Recorded what happened.');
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
