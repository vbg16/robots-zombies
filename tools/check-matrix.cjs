'use strict';
// Usage: node tools/check-matrix.cjs matrix0.json matrix1.json
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ids=require('../builds.js').builds.map(b=>b.id);
const seeds=[20261130,20261201,20261202];
const attempts=new Map();
let baseline;
for(const file of process.argv.slice(2)){
 const reports=JSON.parse(fs.readFileSync(file,'utf8')).executions;
 assert.equal(reports.length,1,'Expected one execution per report');
 const [r]=reports;
 assert.ok(r.completed && !r.errors.length && !r.recipeOverride && !r.excludedCases.length);
 assert.deepEqual(r.seeds,seeds);
 assert.equal(r.duration,1200);
 assert.ok(!r.laserExperiment,'Experimental inputs cannot count toward the canonical matrix');
 assert.equal(r.pilotMode,'smart');
 assert.equal(r.chestPolicy,'safe');
 assert.ok(r.refitsEnabled);
 const signature=[r.sourceHashes,r.pilotHash,r.driverHash,r.harnessDriverHash,r.bootstrapHash,r.dt,r.version];
 baseline??=signature;
 assert.deepEqual(signature,baseline,'Inconsistent revisions');
 for(const [name,hash] of Object.entries(r.sourceHashes)){
  assert.ok(['game.js','balance.js','builds.js','tools/drone-maturity.js','tools/segment-circle.js','tools/rupture-chamber.js','tools/enemy-collision.js'].includes(name));
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(name)).digest('hex'),hash,name);
 }
 for(const a of r.attempts){
  const key=a.build+'/'+a.seed;
  assert.ok(ids.includes(a.build)&&seeds.includes(a.seed)&&!attempts.has(key),key);
  const viable=a.state==='won'&&a.time>=1200-1e-6&&a.bossKills>=3&&a.coreReached&&a.finite;
  assert.equal(a.viable,viable);
  attempts.set(key,a);
 }
}
assert.equal(attempts.size,30);
let total=0,each=true;
for(const id of ids){
 const rows=seeds.map(s=>attempts.get(id+'/'+s));
 const n=rows.filter(a=>a.viable).length;
 total+=n;each&&=n>=2;
 console.log(id,n+'/3',rows.map(a=>a.viable?'ok':[a.state,a.bossKills+' bosses',a.coreReached?'core':'missing core'].join(' ')).join(' | '));
}
console.log('Qualified:',total+'/30');
if(!each||total<27)process.exitCode=1;
