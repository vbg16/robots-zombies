'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const hook="vm.runInContext(fs.readFileSync('game.js','utf8'),context);";
const prefix=fs.readFileSync('tests/combat.cjs','utf8').split('assert.match(')[0]
 .replace(hook,"window.localStorage=localStorage;vm.runInContext(fs.readFileSync('balance.js','utf8'),context);"+hook);
const context=new Function('require',prefix+';return context;')(require);
const run=code=>vm.runInContext(code,context);
const check=code=>assert.equal(run(code),true,code);
const reset=()=>run('reset();spawn=100000; bossIndex=100; enemies=[]');
const install=(...ids)=>{for(const id of ids){
 const expr=JSON.stringify(id);
 check(`SKILLS.find(s=>s.id===${expr}).available()`);
 run(`state='upgrade';offeredSkills=SKILLS.filter(s=>s.id===${expr});chooseSkill(${expr},++offerVersion)`);
}};
reset();
check('SKILLS.filter(s=>s.requirements?.length===3).length===15');
install('burn','ignition');
check('!availableSkills().some(s=>s.id==="emberSpread")');
install('afterburn');
run('upgrade()');
check('offeredSkills.some(s=>s.id==="emberSpread")');
check('chooseSkill("emberSpread",offerVersion)');
run(`enemies=[0,40,80,200].map(dx=>createEnemy(player.x+250+dx,player.y));
 enemies[0].burnTime=2; enemies[0].burnDps=20;
 damageEnemy(enemies[0],enemies[0].hp);`);
check('enemies[1].burnDps===10&&enemies[2].burnDps===10&&!enemies[3].burnDps');
run('enemies[3].x=enemies[1].x+30;damageEnemy(enemies[1],enemies[1].hp)');
check('!enemies[3].burnDps');

reset();
install('armor','regen','rate','extra','siegeMount');
run('player.stationary=.6;emitProjectiles(0)');
check('bullets.length===3');
run('bullets=[];player.stationary=0;emitProjectiles(0)');
check('bullets.length===2');

reset();
install('dash','speed','magnet','xp','fieldScavenge');
run('player.ammo=10;keys.add("d");gems=[{x:player.x,y:player.y},{x:player.x,y:player.y}];tick(.01)');
check('player.ammo===11');
run('gems=[{x:player.x,y:player.y}];tick(.01)');
check('player.ammo===11');

reset();
install('freeze','pierce','coldReload','cryoBurst');
run('enemies=[createEnemy(player.x+250,player.y),createEnemy(player.x+290,player.y)];enemies[0].slowTime=2;damageEnemy(enemies[0],enemies[0].hp,"bullet")');
check('enemies[1].slowTime===1.5');
console.log('Power tree: legal offers, three requirements, fire transfer, siege, mobile ammo and cryo shrapnel passed.');
