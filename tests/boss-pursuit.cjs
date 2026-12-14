'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const prefix=fs.readFileSync('tests/combat.cjs','utf8').split('assert.match(')[0];
const context=new Function('require',prefix+';return context;')(require);
const run=s=>vm.runInContext(s,context);
// Isolate pursuit from shooting and loot. Nano with Pernas Hidráulicas runs at 330 px/s.
for(let i=0;i<4;i++){
 const setup=()=>run(`selectedRobot='nano';selectedWeapon='harpoon';reset();bossIndex=${i};spawnBoss();player.speed*=2;syncCamera()`);
 setup();
 const id=run('boss.id');
 assert.equal(run('player.speed'),330);
 run('boss.y=player.y;boss.x=player.x-300;globalThis.x0=boss.x;tickBoss(.01)');
 assert.ok(run('Math.abs(boss.x-x0-boss.speed*.01)<1e-8'),id+' visible speed');
 run('boss.x=camera.x-boss.r-1;regroupBoss(boss,.1)');
 assert.ok(run('Math.abs(boss.x+boss.r-camera.x)<1e-8'),id+' edge clamp');
 run('boss.x-=2000;x0=boss.x;boss.stunTime=1;tickBoss(.01)');
 assert.equal(run('boss.x-x0'),0,id+' stun');
 run('boss.stunTime=0;tickBoss(.01);globalThis.step=boss.x-x0;boss.x=x0;boss.slowTime=1;tickBoss(.01)');
 assert.ok(run('step>0&&step<12&&Math.abs(boss.x-x0-step/2)<1e-8'),id+' continuous, slowed pursuit');
 run("boss.phase='tellDash';x0=boss.x;regroupBoss(boss,.01)");
 assert.equal(run('boss.x-x0'),0,id+' no acceleration during warnings');
 setup();
 const distance=run(`for(let k=0;k<1800;k++){
  player.x+=player.speed/60;syncCamera(1/60);tickBoss(1/60)
 };Math.hypot(player.x-boss.x,player.y-boss.y)`);
 assert.ok(distance<1200,id+' lag after 30s: '+distance);
 console.log(id,Math.round(distance),'px');
}
for(let index=0;index<4;index++){
 run(`reset();bossIndex=${index};spawnBoss();syncCamera();boss.x=player.x-300;boss.y=player.y;clock=boss.spawnTime+14.99`);
 assert.equal(run('regroupBoss(boss,.2);player.x-boss.x'),300);
 assert.equal(run("clock+=.02;regroupBoss(boss,2);player.x-boss.x"),135);
 assert.match(run('bossMessage()'),/PERSEGUIÇÃO/);
 run("boss.x=player.x-300;boss.stunTime=1;regroupBoss(boss,.2)");
 assert.equal(run('player.x-boss.x'),300);
 run("boss.stunTime=0;boss.phase='tellLaser';regroupBoss(boss,.2)");
 assert.equal(run('player.x-boss.x'),300);
}
