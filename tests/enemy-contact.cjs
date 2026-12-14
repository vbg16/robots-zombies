'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const prefix=fs.readFileSync('tests/combat.cjs','utf8').split('assert.match(')[0];
const {context}=new Function('require',prefix+';return {context};')(require);
const run=s=>vm.runInContext(s,context);
run(`globalThis.originalHurt=hurtPlayer;
hurtPlayer=(...args)=>{calls++;return originalHurt(...args)}`);
function check(name,x,speed,phase,hits,dt=.04){
 run(`reset();spawn=hordeDirector.cooldown=bossIndex=1e6;boss=null;player.inv=0;
 globalThis.calls=0;globalThis.initialHp=player.hp;
 globalThis.foe=Object.assign(createEnemy(player.x+(${x}),player.y),{r:14,speed:${speed},enemyType:'common'});
 enemies=[foe];
 ${phase?("Object.assign(foe,{enemyType:'shieldPolice',shieldHp:0,policePhase:'"+phase+"',chargeTimer:.7,chargeDx:-1,chargeDy:0,chargeRemaining:200});"):''}
 tick(${dt});`);
 assert.equal(run('calls'),hits,name);
 assert.equal(run('player.hp<initialHp'),Boolean(hits),name);
 console.log('PASS',name);
}
check('enters range this frame',30,100,null,1);
check('crosses both edges',40,2000,null,1);
check('outside',40,100,null,0);
check('stationary overlap',20,0,null,1);
check('exact boundary',28,0,null,0);
check('charge starts inside, single attempt',20,0,'charge',1);
check('charge crosses both edges',40,0,'charge',1,.25);
check('aim overlap',20,0,'aim',1);
