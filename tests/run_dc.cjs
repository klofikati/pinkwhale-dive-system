// Focused tests for the simple, non-blocking Dive Centre workflow.
const assert=require('node:assert/strict');
(async()=>{
 const R=await import('../site/dive-centre/rules.js');
 const issue=R.checkDiver({depth:24},{id:'d1',cert:'Open Water Diver',certDepth:18});
 assert.equal(issue.discrepancy,true);assert.match(issue.note,/24 m/);assert.match(issue.note,/18 m/);
 assert.equal(R.checkDiver({depth:18},{certDepth:18}).discrepancy,false);
 const trip={leadInstructorId:'i1'},diver={id:'d1',role:'diver'},instructor={id:'i1',role:'instructor'},manager={id:'m1',role:'manager'},other={id:'i2',role:'instructor'},no={value:'no'},yes={value:'yes'};
 assert.equal(R.canRespond('manager',manager,trip,'d1',issue,{}),null);
 assert.equal(R.canRespond('instructor',instructor,trip,'d1',issue,{}),null);
 assert.equal(R.canRespond('diver',diver,trip,'d1',issue,{}),null);
 assert.equal(R.canRespond('instructor',instructor,trip,'d1',issue,{diver:no}),null);
 assert.equal(R.canRespond('manager',manager,trip,'d1',issue,{diver:yes,instructor:no}),null);
 assert.notEqual(R.canRespond('diver',instructor,trip,'d1',issue,{}),null);
 assert.notEqual(R.canRespond('instructor',other,trip,'d1',issue,{}),null);
 assert.notEqual(R.canRespond('manager',instructor,trip,'d1',issue,{}),null);
 assert.notEqual(R.canRespond('instructor',instructor,trip,'d1',issue,{instructor:no}),null);
 const status=R.recordStatus(issue,{diver:yes,instructor:no});assert.equal(status.missing.includes('manager'),true);assert.equal(status.no.includes('instructor'),true);assert.match(status.label,/2\/3 responses recorded/);
 const S=await import('../site/dive-centre/store.js');
 const t=S.newTrip({id:'t1',name:'Test',siteId:'s1',date:'2026-12-03',leadInstructorId:'i1',plan:{depth:24},diverIds:['d1']});
 assert.deepEqual(t.responses,{1:{}});assert.deepEqual(t.notices,{1:{}});assert.equal(Object.hasOwn(t,'outcomes'),false);
 console.log('Dive Centre tests: 19 passed, 0 failed');
})().catch(e=>{console.error(e);process.exit(1);});
