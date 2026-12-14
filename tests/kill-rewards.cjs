'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const prefix=fs.readFileSync('tests/combat.cjs','utf8').split('assert.match(')[0];
const context=new Function('require',prefix+';return context;')(require);
const run=s=>vm.runInContext(s,context);
run("selectedRobot='prot';selectedWeapon='machine';reset();player.skills.killAmmo=player.skills.salvage=1;player.ammoKills=9;player.killCounter=19;player.hp=50;player.ammo=1");
function kill(source){
 context.testSource=source;
 run("damageEnemy(Object.assign(createEnemy(80,80),{hp:1}),2,testSource)");
 return Array.from(run('[kills,player.ammoKills,player.killCounter,player.hp,player.ammo]'));
}
let total=0;
for(const [source,name] of Object.entries({matrix:'Matriz de Rebites',reloadBlade:'Lâmina de Recarga',reloadPiston:'Pistão de Retorno',integrityPulse:'Pulso de Integridade'})){
 for(const id of ['salvage','killAmmo'])assert.ok(run("SKILLS.find(s=>s.id==='"+id+"').describe()").includes(name));
 assert.deepEqual(kill(source),[++total,9,19,50,1]);
}
assert.deepEqual(kill('bullet'),[5,0,0,70,2]);
console.log('Kill rewards OK');
