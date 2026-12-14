'use strict';
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),el=id=>document.getElementById(id);
const keys=new Set(),random=(a,b)=>a+Math.random()*(b-a);
const HORDE={initialDelay:2,interval:6.4,minInterval:1.5,ramp:.008,waveSize:15,minSpeed:24,maxSpeed:42};
const HORDE_DIRECTOR=Object.freeze({initialCap:60,maxCap:180,capPerMinute:12,killTrigger:8,moveTrigger:320,minCooldown:3,farMultiplier:2.5});
let hordeDirector={cooldown:2,lastKills:0,x:0,y:0,lastReason:'initial'};
const PLAYER_KNOCKBACK=48;
const RUN_DURATION=20*60;
const UPGRADE_BREATHER=Object.freeze({radius:280,distance:120,stun:.5});
// Keep build choices reachable before the horde's late-game acceleration.
const PROGRESSION=Object.freeze({initialNeed:6,growth:1.2,baseMagnet:95});
const REPAIR_CELL=Object.freeze({everyKills:25,healing:12});
const ROTORS=Object.freeze({damage:.55,period:3,range:72,radius:10,maxStep:Math.PI/24});
function sound(name){window.ScrewAudio?.play(name);}
const WEAPONS=Object.freeze(Object.fromEntries(Object.entries({
 machine:{name:'Metralhadora',damage:22,rate:.32,pellets:1,spread:0,life:1.8,description:'Precisão a distância. 22 de dano · 1 projétil · 0,32 s.'},
 shotgun:{name:'Escopeta',damage:12,rate:.8,pellets:5,spread:.34,life:.65,description:'Cone de curto alcance. 12 de dano × 5 · 0,80 s.'},
 burst:{name:'Fuzil de rajada',damage:14,rate:.65,pellets:1,spread:0,life:1.5,burst:3,description:'Três tiros em sequência enquanto segura disparo. 14 por tiro · ciclo 0,65 s.'},
 sniper:{name:'Canhão de precisão',damage:88,rate:1.15,pellets:1,spread:0,life:1.2,speed:1050,pierce:3,description:'Tiro veloz que atravessa quatro alvos. 88 de dano · 1,15 s.'},
 laser:{name:'Emissor laser',damage:10,rate:.09,pellets:1,spread:0,life:.5,speed:1600,radius:4,description:'Pulsos finos e rápidos, sem autoaim. 10 de dano · 0,09 s.'},
 flame:{name:'Lança-chamas',damage:5,rate:.12,pellets:3,spread:.45,life:.6,speed:300,burn:true,description:'Cone curto; aplica queimadura por 3 s. 5 de dano × 3 · 0,12 s.'},
 cryo:{name:'Lançador criogênico',damage:22,rate:.36,pellets:1,spread:0,life:1.6,speed:420,freeze:true,description:'Projétil gélido desacelera por 2 s. 22 de dano · 0,36 s.'},
 rocket:{name:'Lança-foguetes',damage:70,rate:1.3,pellets:1,spread:0,life:2.4,speed:280,explosion:96,splash:1,description:'Explosão de 96 px no impacto. 70 de dano · 1,30 s.'},
 grenade:{name:'Lança-granadas',damage:45,rate:1,pellets:1,spread:0,life:1.1,speed:320,explosion:90,splash:1,detonate:true,description:'Explode por contato ou ao fim de 1,1 s. 45 de dano · 1 s.'},
 tesla:{name:'Carabina Tesla',damage:24,rate:.55,pellets:1,spread:0,life:1,speed:720,chain:2,description:'Impacto descarrega em dois outros alvos. 24 de dano · 0,55 s.'},
 disc:{name:'Disco de retorno',damage:24,rate:.85,pellets:1,spread:0,life:1.8,speed:360,returning:true,description:'Atravessa alvos e retorna; pode acertar uma vez por trecho. 24 · 0,85 s.'},
 harpoon:{name:'Arpão pneumático',damage:60,rate:1.05,pellets:1,spread:0,life:1.3,speed:750,pierce:1,knock:65,description:'Atravessa dois alvos e empurra. 60 de dano · 1,05 s.'}
}).map(([id,w])=>[id,Object.freeze(w)])));
const AMMO=Object.freeze({machine:[24,1.4],shotgun:[6,2.2],burst:[30,1.8],sniper:[3,2.6],laser:[60,1.6],flame:[80,2.4],cryo:[12,2.4],rocket:[1,4.8],grenade:[4,3.6],tesla:[8,3],disc:[3,3.4],harpoon:[2,2.4]});
const WEAPON_EVOLUTION_LEVEL=20;
// Temporary refits of the equipped weapon. No gear IDs, profile data or original catalog entries change.
const WEAPON_EVOLUTIONS=Object.freeze(Object.fromEntries(Object.entries({
 machine:[
  ['heavyFeed','ALIMENTAÇÃO PESADA','Dano por projétil ×1,3.','Tempo de recarga ×1,2.',{damage:1.3,reloadMult:1.2}],
  ['beltFeed','ESTEIRA DE MUNIÇÃO','Capacidade do carregador ×1,5.','Tempo de recarga ×1,15. Não repõe munição ao instalar.',{magazineMult:1.5,reloadMult:1.15}]],
 shotgun:[
  ['choke','GARGALO DE PRECISÃO','Dispersão ×0,5 e dano ×1,15.','Intervalo entre disparos ×1,15.',{spreadMult:.5,damage:1.15,rate:1.15}],
  ['wideBore','CÂMARA DE VARREDURA','Dois pellets adicionais por emissão, antes dos multiplicadores.','Dano por pellet ×0,8 e tempo de recarga ×1,2.',{damage:.8,reloadMult:1.2},{pellets:2}]],
 burst:[
  ['fourStroke','CICLO DE QUATRO TEMPOS','Uma bala adicional em cada rajada.','Intervalo entre rajadas ×1,2 e tempo de recarga ×1,15.',{rate:1.2,reloadMult:1.15},{burst:1}],
  ['quickBreech','CULATRA ÁGIL','Tempo de recarga ×0,75.','Dano por bala ×0,9.',{reloadMult:.75,damage:.9}]],
 sniper:[
  ['railDrill','BROCA FERROVIÁRIA','Atravessa três alvos adicionais e dano ×1,2.','Intervalo entre disparos ×1,2.',{damage:1.2,rate:1.2},{pierce:3}],
  ['cyclingBolt','FERROLHO CÍCLICO','Intervalo entre disparos ×0,75.','Dano por projétil ×0,9.',{rate:.75,damage:.9}]],
 laser:[
  ['pulseClock','OSCILADOR DE PULSOS','Intervalo entre disparos ×0,75.','Tempo de recarga ×1,25.',{rate:.75,reloadMult:1.25}],
  ['longLens','LENTE DE LONGO CURSO','Duração do projétil ×1,5 e dano ×1,2.','Intervalo entre disparos ×1,2.',{projectileLife:1.5,damage:1.2,rate:1.2}]],
 flame:[
  ['fuelMixer','MISTURADOR DE COMBUSTÍVEL','Dano da queimadura aplicada ×1,5.','Dano direto ×0,8; também reduz a base da queimadura.',{damage:.8},{},{burnMult:1.5}],
  ['longNozzle','BICO DE LONGO ALCANCE','Duração dos projéteis ×1,75.','Intervalo entre disparos ×1,2.',{projectileLife:1.75,rate:1.2}]],
 cryo:[
  ['iceDrill','BROCA GLACIAL','Atravessa dois alvos adicionais.','Dano por projétil ×0,85.',{damage:.85},{pierce:2}],
  ['deepCooling','REFRIGERAÇÃO PROFUNDA','Resfriamento por impacto dura mais 1 s; dano ×1,15.','Intervalo entre disparos ×1,15.',{damage:1.15,rate:1.15},{},{coldBonus:1}]],
 rocket:[
  ['siegeWarhead','OGIVA DE CERCO','Raio intrínseco da explosão ×1,5.','Dano ×0,85 e tempo de recarga ×1,15.',{damage:.85,reloadMult:1.15},{},{explosionMult:1.5}],
  ['guidedTube','TUBO DE PRESSÃO','Velocidade dos projéteis ×1,6 e dano ×1,25.','Raio intrínseco da explosão ×0,75. A mira continua manual.',{projectileSpeed:1.6,damage:1.25},{},{explosionMult:.75}]],
 grenade:[
  ['pressureShell','CASCO DE PRESSÃO','Raio intrínseco da explosão ×1,3.','Duração até detonar ×1,25.',{projectileLife:1.25},{},{explosionMult:1.3}],
  ['doubleShell','CARGA BIFURCADA','Uma granada adicional por emissão; dispersão em leque.','Dano por granada ×0,65 e tempo de recarga ×1,25.',{damage:.65,reloadMult:1.25},{pellets:1},{minSpread:.25}]],
 tesla:[
  ['branchCoil','BOBINA RAMIFICADA','Descargas intrínsecas alcançam dois alvos adicionais.','Dano direto e base elétrica ×0,85.',{damage:.85},{chain:2}],
  ['focusedCoil','BOBINA CONCENTRADA','Dano direto e base elétrica ×1,5.','Um alvo intrínseco a menos; intervalo entre disparos ×1,15.',{damage:1.5,rate:1.15},{chain:-1}]],
 disc:[
  ['fastRotor','ROTOR DE ALTA ROTAÇÃO','Velocidade dos projéteis ×1,4 e dano ×1,2.','Duração do projétil ×0,8.',{projectileSpeed:1.4,damage:1.2,projectileLife:.8}],
  ['impactRim','ARO DE IMPACTO','Impactos ganham explosão intrínseca de raio 48, com metade do dano.','Dano direto ×0,85 e tempo de recarga ×1,2.',{damage:.85,reloadMult:1.2},{},{explosion:48,splash:.5}]],
 harpoon:[
  ['longShaft','HASTE TRANSFIXANTE','Atravessa três alvos adicionais e dano ×1,15.','Intervalo entre disparos ×1,2.',{damage:1.15,rate:1.2},{pierce:3}],
  ['pressurePiston','PISTÃO DE PRESSÃO','Empurrão intrínseco +40; dano ×1,3 e velocidade do projétil ×1,3.','Tempo de recarga ×1,2. Chefes mantêm resistência ao empurrão.',{damage:1.3,projectileSpeed:1.3,reloadMult:1.2},{knock:40}]]
}).map(([weapon,entries])=>[weapon,Object.freeze(entries.map(([id,name,benefit,cost,multipliers,additions={},traits={}])=>Object.freeze({id:weapon+'-'+id,weapon,name,benefit,cost,multipliers:Object.freeze(multipliers),additions:Object.freeze(additions),traits:Object.freeze(traits)})))])));
const TREE_INFO=Object.freeze({reserveBank:{name:'Reserva e manutenção',category:'Defensivo'},rotors:{name:'Rotores de sucata',category:'Suporte'},sensor:{name:'Sensores de campo',category:'Controle'},corrosion:{name:'Reagentes de sucata',category:'Controle'},damage:{name:'Dano de impacto',category:'Ofensivo'},rate:{name:'Arsenal acelerado',category:'Ofensivo'},armor:{name:'Defesa pesada',category:'Defensivo'},magnet:{name:'Coleta e manutenção',category:'Suporte'},burn:{name:'Fogo industrial',category:'Ofensivo'},freeze:{name:'Controle criogênico',category:'Controle'},shock:{name:'Rede elétrica',category:'Controle'},dash:{name:'Mobilidade e reação',category:'Mobilidade'},blast:{name:'Demolição reativa',category:'Ofensivo'},drones:{name:'Enxame de manutenção',category:'Suporte'}});
const BOSS_SCHEDULE=Object.freeze([{at:60,id:'brute',name:'BRUTAMONTES',hp:650,r:32,speed:28},{at:240,id:'scrapper',name:'SUCATEIRO',hp:1300,r:30,speed:24},{at:420,id:'coil',name:'BOBINA-RAINHA',hp:1800,r:34,speed:20},{at:720,id:'prism',name:'PRISMA DE CERCO',hp:2500,r:40,speed:17}]);
const BOSS_MINIONS=Object.freeze({
 brute:Object.freeze({type:'runner',badge:'CORREDOR',role:'CORREDORES',title:'CÃES DE SUCATA',count:2,hp:55,speed:62,r:13,variant:2,color:'#ffb66c'}),
 scrapper:Object.freeze({type:'gunner',badge:'ATIRADOR',role:'ATIRADORES',title:'TALHA-BOTS',count:2,hp:48,speed:25,r:12,variant:0,color:'#b6d38d'}),
 coil:Object.freeze({type:'conductor',badge:'RAJADA',role:'RAJADAS',title:'FAÍSCAS ERRANTES',count:3,hp:36,speed:40,r:11,variant:1,color:'#c3b6ed'}),
 prism:Object.freeze({type:'gunner',badge:'LENTE',role:'SENTINELAS',title:'LENTES DE GUARDA',count:2,hp:80,speed:28,r:13,variant:1,color:'#8fe5f5'})
});
// Rare boss hardware lasts for this attempt; never enters the ordinary skill pool or profile.
const BOSS_RELICS=Object.freeze([
 {id:'thermalRelay',name:'CÂMARA DE COMBUSTÃO',icon:'burn',benefit:'Queimaduras causam +50% de dano.',eligible:()=>player.skills.burn||weaponSlots.some(s=>s.weapon.burn),apply:()=>{player.relicBurnMult=1.5;}},
 {id:'cryoLens',name:'CRISTAL DE ESTASE',icon:'freeze',benefit:'Resfriamento dos impactos dura +50%.',eligible:()=>player.skills.freeze||weaponSlots.some(s=>s.weapon.freeze),apply:()=>{player.relicColdMult=1.5;}},
 {id:'arcCapacitor',name:'CAPACITOR DE TEMPESTADE',icon:'shock',benefit:'Descargas causam +40% de dano.',eligible:()=>player.skills.shock||weaponSlots.some(s=>s.weapon.chain),apply:()=>{player.relicShockMult=1.4;}},
 {id:'droneRack',name:'BAIA DE COMANDO',icon:'drones',benefit:'Drones: dano +50% e alcance +20%. Aos 30/60/90 s ativos, o treino aumenta o dano já modificado em +10%/+20%/+30%.',eligible:()=>droneCount()>0,apply:()=>{player.droneDamageMult*=1.5;player.droneRange*=1.2;player.droneGrowthStart=clock;}},
 {id:'vitalLink',name:'ACOPLAMENTO VITAL',icon:'vitalLink',benefit:'Cada ataque de drone recebe dano extra igual a 2,5% da sua integridade atual, limitado ao dano-base do próprio drone. Máximo próprio ×2; não cria drones nem muda a cadência.',eligible:()=>droneCount()>0,apply:()=>{}},
 {id:'scanArray',name:'MATRIZ DE CAÇA',icon:'sensor',benefit:'Sensores causam +50% de dano e pulsam 20% mais rápido.',eligible:()=>player.skills.sensor,apply:()=>{player.sensorDamageMult*=1.5;player.sensorIntervalMult*=.8;}},
 {id:'rotorBearing',name:'ROLAMENTO DE CERÂMICA',icon:'rotors',benefit:'Rotores causam +50% de dano e completam a volta 20% mais rápido.',eligible:()=>player.skills.rotors,apply:()=>{player.rotorDamageMult*=1.5;player.rotorPeriodMult*=.8;}},
 {id:'corrosionChamber',name:'CÁPSULA REAGENTE',icon:'corrosion',benefit:'Novas cargas corrosivas causam +50% de dano e detonam 25% antes.',eligible:()=>player.skills.corrosion,apply:()=>{player.corrosionDamageMult*=1.5;player.corrosionDelayMult*=.75;}},
 {id:'precisionBreech',name:'CULATRA ANTITITÃ',icon:'bossHunter',benefit:'Canhão de precisão e arpão causam +40% de dano.',eligible:()=>weaponSlots.some(s=>['sniper','harpoon'].includes(s.weapon.id)),apply:()=>{for(const s of weaponSlots)if(['sniper','harpoon'].includes(s.weapon.id))s.damage*=1.4;}},
 {id:'blastManifold',name:'COLETOR DE DEMOLIÇÃO',icon:'blast',benefit:'Lança-foguetes e lança-granadas causam +40% de dano.',eligible:()=>weaponSlots.some(s=>['rocket','grenade'].includes(s.weapon.id)),apply:()=>{for(const s of weaponSlots)if(['rocket','grenade'].includes(s.weapon.id))s.damage*=1.4;}},
 {id:'feedServo',name:'SERVO DE ALIMENTAÇÃO',icon:'killAmmo',benefit:'Todas as armas recarregam 25% mais rápido. Não repõe munição ao instalar.',eligible:()=>true,apply:()=>{for(const s of weaponSlots)s.reloadMult*=.75;}},
 {id:'reactorHeart',name:'CORAÇÃO DO REATOR',icon:'armor',benefit:'Ganha 30 de integridade máxima e recupera até 30 de integridade.',eligible:()=>true,apply:()=>{player.maxHp+=30;healPlayer(30);}},
 {id:'overclockCore',name:'NÚCLEO DE POTÊNCIA',icon:'damage',benefit:'Todas as armas causam +25% de dano.',eligible:()=>true,apply:()=>{for(const s of weaponSlots)s.damage*=1.25;}},
 {id:'fieldCollimator',name:'COLIMADOR DE CAMPO',icon:'range',benefit:'Ao mirar, fixa um campo por 4 s; repete a cada 6 s. Tiros que o atravessam ganham +35% de dano uma única vez.',eligible:()=>true,apply:()=>{player.collimator={cooldown:0,field:null};}},
 {id:'rivetMatrix',name:'MATRIZ DE REBITES',icon:'sensor',benefit:'E ou botão MATRIZ: instala na mira, entre 48 e 180 px, por 18 s. Seus tiros a alimentam; uma carga completa dispara 3 rebites com +10% de energia. Até 3 salvas; tiros absorvidos são consumidos.',eligible:()=>true,apply:()=>{player.rivetMatrix=null;}},
 {id:'reloadBlade',name:'LÂMINA DE RECARGA',icon:'rotors',benefit:'Nas próximas recargas, segure o disparo para cortar à frente da mira. A lâmina ganha força durante a recarga; soltar o disparo interrompe o corte. Cada arma tem sua própria lâmina.',eligible:()=>true,apply:()=>{}},
 {id:'reloadPiston',name:'PISTÃO DE RETORNO',icon:'reloadPiston',benefit:'Ao concluir as próximas recargas, invoca um pistão na direção da mira. Dano de 90% do cartucho, proporcional à munição reposta; atravessa até 3 corpos em 216 px. Um por arma; sem mira válida, não invoca.',eligible:()=>true,apply:()=>{}},
 {id:'integrityPulse',name:'PULSO DE INTEGRIDADE',icon:'integrityPulse',benefit:'Consumir o último cartucho emitido libera um pulso em raio 90. Dano igual a 20% da integridade máxima, dividido pelo número de armas. Uma vez por cartucho; recarregar não ativa.',eligible:()=>true,apply:()=>{}},
 {id:'compactFeed',name:'ALIMENTADOR COMPACTO',icon:'compactFeed',benefit:'Na próxima recarga válida de cada arma, cada cartucho reposto leva 20% menos tempo. Preserva munição atual e recargas em curso.',cost:'Capacidade ×0,75, arredondada para baixo (mínimo 1). Consuma abaixo do novo limite para ativar; R não descarta munição.',eligible:()=>true,apply:()=>{for(const slot of weaponSlots)slot.compactPending=true;}},
 {id:'recoveryDrive',name:'DÍNAMO DE RECUPERAÇÃO',icon:'recoveryDrive',benefit:'Cada munição realmente recuperada por abates ou carga elétrica dá +4% de cadência à arma receptora por 4 s. Até 5 estágios (+20%); novo ganho renova o prazo. Recarga não ativa.',eligible:()=>player.skills.killAmmo||player.specialization==='chargeRecovery',apply:()=>{}},
 {id:'vitalGrowth',name:'MEMÓRIA DE REPARO',icon:'vitalGrowth',benefit:'Após instalar, cada 10 de integridade realmente recuperada em combate aumenta em 1% o dano dos tiros futuros, até +15%. Excesso, reserva e cura em telas de escolha não contam. Não cura ao instalar.',eligible:()=>true,apply:()=>{player.vitalHealing=0;}},
 {id:'reagentGrowth',name:'MEMÓRIA REAGENTE',icon:'reagentGrowth',benefit:'Cada detonação primária de corrosão que retirar vida em combate fortalece novas cargas em 1%, até +15%. Respingo não avança; cargas existentes preservam o dano.',eligible:()=>!!player.skills.corrosion,apply:()=>{player.reagentStages=0;}},
 {id:'ruptureChamber',name:'CULATRA DE RUPTURA',icon:'damage',benefit:'Cada cartucho gasto guarda 1 carga (máx. 60/arma). O último soma +25% por carga, contando a dele. Recarregar antes descarta as cargas.',eligible:()=>true,apply:()=>{for(const slot of weaponSlots)slot.ruptureCharge=0;}}
]);
let bossChests=[],offeredRelics=[];
const ROBOTS=Object.freeze({
 prot:Object.freeze({name:'PROT-0001',hp:100,speed:190,armor:0,description:'Equilibrado · 100 integridade · velocidade190 · 1 slot.',portrait:'assets/robots/prot-0001-simple.png',sprite:'prot',accent:'#71d7f2'}),
 bastion:Object.freeze({weaponSlots:2,name:'BAST-0002',hp:120,speed:155,armor:1,description:'Blindado · 120 integridade · velocidade 155 · armadura1 · até2 armas.',sprite:'bastion',portrait:'assets/robots/bast-0002-portrait-v3.svg',accent:'#a8c0da'}),
 forge:Object.freeze({name:'FORJ-0003',hp:90,speed:180,armor:0,description:'Forja móvel · queimadura ×1,35 · dano direto ×0,9 · 1 slot.',sprite:'bastion',portrait:'assets/robots/forj-0003-portrait-v3.svg',accent:'#ffad6b',fallbackFilter:'sepia(.7) saturate(2) hue-rotate(335deg)'}),
 volt:Object.freeze({name:'VOLT-0004',hp:85,speed:190,armor:0,description:'Condutor · descarga ×1,35 · dano direto ×0,9 · 1 slot.',sprite:'bastion',portrait:'assets/robots/volt-0004-portrait-v3.svg',accent:'#c8b7ff',fallbackFilter:'sepia(.4) saturate(2) hue-rotate(220deg)'}),
 nano:Object.freeze({name:'NANO-0005',hp:110,speed:165,armor:0,description:'Oficina móvel · recarga cura até3 proporcionalmente · 1 slot.',sprite:'bastion',portrait:'assets/robots/nano-0005-portrait-v3.svg',accent:'#99e6b0',fallbackFilter:'sepia(.4) saturate(1.8) hue-rotate(70deg)'}),
 swarm:Object.freeze({weaponSlots:3,name:'ENXA-0006',hp:95,speed:170,armor:0,description:'Enxame · um drone de apoio desde o início · até3 armas.',sprite:'bastion',portrait:'assets/robots/enxa-0006-portrait-v3.svg',accent:'#ffe6a0',fallbackFilter:'sepia(.6) saturate(1.8)'})
});
const GARAGE_PRICES=Object.freeze({
 robots:Object.freeze({bastion:Object.freeze({bolts:24}),forge:Object.freeze({bolts:28,part:'brute'}),volt:Object.freeze({bolts:28,part:'coil'}),nano:Object.freeze({bolts:24,part:'scrapper'}),swarm:Object.freeze({bolts:30,part:'coil'})}),
 weapons:Object.freeze({shotgun:Object.freeze({bolts:8}),burst:Object.freeze({bolts:12}),flame:Object.freeze({bolts:14}),disc:Object.freeze({bolts:16}),cryo:Object.freeze({bolts:18}),sniper:Object.freeze({bolts:22,part:'brute'}),harpoon:Object.freeze({bolts:24,part:'brute'}),grenade:Object.freeze({bolts:20,part:'scrapper'}),rocket:Object.freeze({bolts:26,part:'scrapper'}),laser:Object.freeze({bolts:22,part:'coil'}),tesla:Object.freeze({bolts:24,part:'coil'})})
});
const PROFILE_KEY='screwvivors.profile.v1';
const BOSS_PART_NAMES=Object.freeze({brute:'BRUTAMONTES',scrapper:'SUCATEIRO',coil:'BOBINA-RAINHA'});
const BLESSING_LEVELS=Object.freeze([]);
let GAMBARRAS=Object.freeze([]);
let BOSS_EXPERIMENTS=Object.freeze([]);
function emptyProfile(){return {version:2,bolts:0,bossParts:{brute:0,scrapper:0,coil:0},unlockedRobots:ownedGear({},ROBOTS,'prot'),unlockedWeapons:ownedGear({},WEAPONS,'machine')};}
function profileCount(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.min(999999999,Math.floor(n)):0;}
function ownedGear(saved,available,starting){return Object.fromEntries(Object.keys(available).map(id=>[id,id===starting||saved?.[id]===true]));}
let profileStorageAvailable=true;
function loadProfile(){
 try{
  const saved=JSON.parse(localStorage.getItem(PROFILE_KEY)||'null');
  if(saved?.version===1){const migrated={version:2,bolts:profileCount(saved.bolts),bossParts:Object.fromEntries(Object.keys(BOSS_PART_NAMES).map(id=>[id,profileCount(saved.bossParts?.[id])])),unlockedRobots:Object.fromEntries(Object.keys(ROBOTS).map(id=>[id,['prot','bastion'].includes(id)])),unlockedWeapons:Object.fromEntries(Object.keys(WEAPONS).map(id=>[id,true]))};try{localStorage.setItem(PROFILE_KEY,JSON.stringify(migrated));profileStorageAvailable=true;}catch{profileStorageAvailable=false;}return migrated;}
  if(saved?.version!==2)return emptyProfile();
  return {version:2,bolts:profileCount(saved.bolts),bossParts:Object.fromEntries(Object.keys(BOSS_PART_NAMES).map(id=>[id,profileCount(saved.bossParts?.[id])])),unlockedRobots:ownedGear(saved.unlockedRobots,ROBOTS,'prot'),unlockedWeapons:ownedGear(saved.unlockedWeapons,WEAPONS,'machine')};
 }catch{profileStorageAvailable=false;return emptyProfile();}
}
let profile=loadProfile();
function renderProfileResources(){
 const bolts=el('profile-bolts'),parts=el('profile-parts'),status=el('profile-save-status');
 if(bolts)bolts.textContent='PARAFUSOS · '+profile.bolts.toLocaleString(window.ScrewEnglish?.language||'pt-BR');
 if(parts)parts.textContent=Object.entries(BOSS_PART_NAMES).map(([id,name])=>name+' · '+profile.bossParts[id]).join('   /   ');
 if(status){status.textContent=profileStorageAvailable?'SALVO NESTE DISPOSITIVO':'SALVAMENTO LOCAL INDISPONÍVEL';status.style.color=profileStorageAvailable?'#81d7be':'#ff8b8b';}
}
function saveProfile(){
 try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));profileStorageAvailable=true;}catch{profileStorageAvailable=false;}
 renderProfileResources();return profileStorageAvailable;
}
function awardBossPart(id){
 if(!Object.hasOwn(profile.bossParts,id))return false;
 profile.bossParts[id]++;saveProfile();toast('PEÇA DE GARAGEM SALVA: '+BOSS_PART_NAMES[id],'#ffd27c');return true;
}
function gearPrice(kind,id){return GARAGE_PRICES[kind]?.[id]||null;}
function gearOwned(kind,id){return profile[kind==='robots'?'unlockedRobots':'unlockedWeapons']?.[id]===true;}
function gearPriceText(kind,id){const price=gearPrice(kind,id);if(!price)return '';return price.bolts+' PARAFUSOS'+(price.part?' + 1 PEÇA '+BOSS_PART_NAMES[price.part]:'');}
function selectGear(kind,id){if(kind==='robots')return selectRobot(id);if(kind==='weapons')return selectWeapon(id);return false;}
function activateGear(kind,id){if(state!=='garage')return false;return gearOwned(kind,id)?selectGear(kind,id):purchaseGear(kind,id);}
function purchaseGear(kind,id){
 if(state!=='garage'||!['robots','weapons'].includes(kind)||!Object.hasOwn(kind==='robots'?ROBOTS:WEAPONS,id)||gearOwned(kind,id))return false;
 const price=gearPrice(kind,id);if(!price)return false;
 if(profile.bolts<price.bolts||(price.part&&profile.bossParts[price.part]<1)){el('garage-feedback').textContent='RECURSOS INSUFICIENTES · '+gearPriceText(kind,id);el((kind==='robots'?'robot-status-':'weapon-status-')+id).textContent='FALTAM RECURSOS';return false;}
 const next={...profile,bolts:profile.bolts-price.bolts,bossParts:{...profile.bossParts},unlockedRobots:{...profile.unlockedRobots},unlockedWeapons:{...profile.unlockedWeapons}};
 if(price.part)next.bossParts[price.part]--;
 (kind==='robots'?next.unlockedRobots:next.unlockedWeapons)[id]=true;
 profile=next;
 if(!saveProfile()){profile={...next,bolts:next.bolts+price.bolts,bossParts:{...next.bossParts,...(price.part?{[price.part]:next.bossParts[price.part]+1}:{})},unlockedRobots:{...next.unlockedRobots},unlockedWeapons:{...next.unlockedWeapons}};(kind==='robots'?profile.unlockedRobots:profile.unlockedWeapons)[id]=false;renderProfileResources();el('garage-feedback').textContent='COMPRA NÃO SALVA · RECURSOS DEVOLVIDOS';renderLoadout();return false;}
 if(kind==='robots')selectedRobot=id;else selectedWeapon=id;
 el('garage-feedback').textContent=(ROBOTS[id]?.name||WEAPONS[id].name)+' DESBLOQUEADO';
 renderLoadout();return true;
}
let width=1000,height=600,state='title',last=0,clock=0,spawn=0,shot=0,kills=0,level=1,xp=0,need=PROGRESSION.initialNeed;
let policeUnlocked=false;
let bossIndex=0,bossKills=0,commonWaveIndex=0,hazards=[],cooldownNodes=[],cooldownLayout='';
let selectedRobot='prot',runRobot=null,burstQueue=[],robotSprite=null,protSprite=null,protAnimation=null,chassisAnimations=new Map(),arenaTile=null,arenaPattern=null;
const ZOMBIE_VARIANTS=[
 {name:'ex-mechanico',src:'assets/enemies/zombie-mechanic.png'},
 {name:'catador',src:'assets/enemies/zombie-scavenger.png'},
 {name:'seguranca',src:'assets/enemies/zombie-security-brute.png'}
];
let zombieSprites=[];
if(typeof Image!=='undefined'){robotSprite=new Image();robotSprite.src='assets/robots/bast-0002-walk.svg';protSprite=new Image();protSprite.src='assets/robots/prot-0001-simple.png';arenaTile=new Image();arenaTile.src='assets/arena/blue-asphalt-tile.png';zombieSprites=ZOMBIE_VARIANTS.map(({src})=>{const sprite=new Image();sprite.src=src;return sprite;});}
const LOADOUT_COST=Object.freeze({1:Object.freeze({damage:1,speed:1}),2:Object.freeze({damage:.7,speed:.9}),3:Object.freeze({damage:.55,speed:.8})});
let selectedAuxWeapons=[],weaponFireCursor=0,weaponHudNodes=[];
let weaponSlots=[];
let selectedWeapon='machine',runWeapon=null,player=null,enemies=[],bullets=[],gems=[],scrap=[],sparks=[],feedback=[],effects=[],hostile=[];
// Cosmetic state only: never used by damage, AI, loot or combat randomness.
let sparkStream=null,feedbackMembers=null;
const DEFERRED_DAMAGE_TEXT=Symbol('deferred damage text');
const DAMAGE_FEEDBACK_COLORS=Object.freeze({burn:'#ffbd80',electric:'#ceb8ff',corrosion:'#b5ed8c',drone:'#ffe6a0',sensor:'#91dcff',rotor:'#d6e4e8',explosion:'#ffcb91'});
let combatNotices=[],noticeLayout='',damageFeedbackTargets=new WeakMap(),damageFeedbackSerial=0;
let touchController=null,touchMode=false,touchEnabled=false,touchSyncing=false,firingOwner=null,mouseFirePointer=null;
let touchMove={x:0,y:0},touchAim={x:1,y:0,active:false,hasDirection:false};
// Weapon-local state is explicit; legacy player fields remain aliases of slot zero.
// Helpers accept a slot instead of swapping player/runWeapon during another weapon's work.
const WEAPON_STAT_FIELDS=Object.freeze(['baseDamage','damage','rate','magazineMult','reloadMult','projectileMult','projectileSpeed','projectileSize','projectileLife','spreadMult']);
const WEAPON_STATE_FIELDS=Object.freeze([...WEAPON_STAT_FIELDS,'ammo','reloadTime','reloadTotal','reloadMissing','reloadCapacity','shotCount','weaponKick','weaponEvolution']);
function createWeaponState(id,index=0){
 const weapon=Object.freeze({...WEAPONS[id],id});
 return {index,weapon,cooldown:0,bursts:[],baseDamage:weapon.damage,damage:weapon.damage*(['forge','volt'].includes(runRobot.id)?.9:1),rate:weapon.rate,magazineMult:1,reloadMult:1,projectileMult:1,projectileSpeed:1,projectileSize:1,projectileLife:1,spreadMult:1,ammo:AMMO[id][0],reloadTime:0,reloadTotal:0,reloadMissing:0,reloadCapacity:1,shotCount:0,weaponKick:0,weaponEvolution:null};
}
function bindPrimaryWeaponState(){
 const slot=createWeaponState(runWeapon.id);for(const field of WEAPON_STATE_FIELDS)slot[field]=player[field];
 slot.weapon=runWeapon;weaponSlots=[slot];
 for(const field of WEAPON_STATE_FIELDS)Object.defineProperty(player,field,{enumerable:true,configurable:true,get:()=>slot[field],set:value=>{slot[field]=value;}});
 // Preserve diagnostic/test access to the established primary bindings.
 let localCooldown=0,localBursts=[];
 Object.defineProperties(slot,{cooldown:{enumerable:true,configurable:true,get:()=>weaponSlots[0]===slot?shot:localCooldown,set:value=>{localCooldown=value;if(weaponSlots[0]===slot)shot=value;}},bursts:{enumerable:true,configurable:true,get:()=>weaponSlots[0]===slot?burstQueue:localBursts,set:value=>{localBursts=value;if(weaponSlots[0]===slot)burstQueue=value;}}});
}
function primaryWeaponState(){return weaponSlots[0];}
function selectedLoadout(){
 const capacity=ROBOTS[selectedRobot].weaponSlots||1,ids=[selectedWeapon];
 for(const id of selectedAuxWeapons)if(ids.length<capacity&&WEAPONS[id]&&gearOwned('weapons',id)&&!ids.includes(id))ids.push(id);
 return ids;
}
function sanitizeAuxWeapons(){selectedAuxWeapons=selectedLoadout().slice(1);}
function selectAuxWeapon(index,id){
 if(state!=='garage'||!Number.isInteger(index)||index<0||index>=(ROBOTS[selectedRobot].weaponSlots||1)-1)return false;
 if(id&&(!WEAPONS[id]||!gearOwned('weapons',id)||id===selectedWeapon||selectedAuxWeapons.some((other,i)=>i!==index&&other===id)))return false;
 if(!id)selectedAuxWeapons.splice(index,1);else selectedAuxWeapons[index]=id;
 sanitizeAuxWeapons();renderLoadout();return true;
}
function loadoutCostText(count){return count===1?'Uma arma · atributos originais.':count+' armas · dano de CADA arma '+Math.round(LOADOUT_COST[count].damage*100)+'% · movimento '+Math.round(LOADOUT_COST[count].speed*100)+'%. Recargas independentes; R recarrega o conjunto.';}
function renderAuxWeapons(){
 const box=el('aux-weapon-options');box.replaceChildren();const capacity=ROBOTS[selectedRobot].weaponSlots||1;box.hidden=capacity===1;
 for(let index=0;index<capacity-1;index++){
  const label=document.createElement('label'),title=document.createElement('span'),select=document.createElement('select');title.textContent='ARMA '+(index+2)+' / OPCIONAL';select.id='aux-weapon-'+index;select.setAttribute('aria-label','Arma opcional '+(index+2));
  const empty=document.createElement('option');empty.value='';empty.textContent='SEM ARMA ADICIONAL';select.append(empty);
  for(const [id,weapon] of Object.entries(WEAPONS))if(gearOwned('weapons',id)&&id!==selectedWeapon&&!selectedAuxWeapons.some((other,i)=>i!==index&&other===id)){const option=document.createElement('option');option.value=id;option.textContent=weapon.name;select.append(option);}
  select.value=selectedAuxWeapons[index]||'';select.addEventListener('change',()=>selectAuxWeapon(index,select.value));label.append(title,select);
  if(selectedAuxWeapons[index]){
   const id=selectedAuxWeapons[index],detail=document.createElement('p'),refits=document.createElement('details'),summary=document.createElement('summary');detail.className='aux-weapon-detail';detail.textContent=WEAPONS[id].description+' Carregador '+AMMO[id][0]+' · recarga '+AMMO[id][1]+' s.';refits.className='weapon-refit-manual';summary.textContent='GAMBIARRAS · NÍVEL 20';refits.append(summary);
   for(const item of WEAPON_EVOLUTIONS[id]){const row=document.createElement('p');row.textContent=item.name+': '+item.benefit+' Custo: '+item.cost;refits.append(row);}label.append(detail,refits);
  }
  box.append(label);
 }
 el('loadout-cost').textContent=loadoutCostText(selectedLoadout().length);el('loadout-cost').hidden=capacity===1;
}
function reloadAllWeapons(){let started=false;for(const slot of weaponSlots)started=startReload(slot)||started;return started;}
function weaponOrigin(slot,angle){const offset=weaponSlots.length===1?0:slot.index===0?-16:slot.index===1?16:32;return {x:player.x-Math.sin(angle)*offset,y:player.y+Math.cos(angle)*offset};}
function weaponSource(origin){return {slot:origin?.slot??0,directDamage:origin?.directDamage??player.damage};}
function sourceWeapon(origin){return weaponSlots[origin?.slot]||primaryWeaponState();}
function recoverWeaponAmmo(slot,amount,source=null){
 if(state!=='playing'||player.hp<=0||!weaponSlots.includes(slot)||!Number.isFinite(amount)||amount<=0)return 0;
 const before=slot.ammo;slot.ammo=Math.min(magazineSize(slot),slot.ammo+Math.floor(amount));const gained=Math.max(0,slot.ammo-before);
 if(gained>0&&player.relics.has('recoveryDrive')&&['killAmmo','chargeRecovery'].includes(source)){const stacks=recoveryDriveStacks(slot);slot.recoveryDrive={stacks:Math.min(5,stacks+gained),until:clock+4};if(stacks<slot.recoveryDrive.stacks)sound('ammoCharge');}
 return gained;
}

let SPECIALIZATIONS=Object.freeze({
 prot:[
  {id:'tailDecoy',name:'ISCA DE CAUDA',benefit:'Após sofrer dano não letal, deixa um eco por 1,5 s que atrai perseguidores comuns. Recarga 24 s.',cost:'Chefes, lacaios e atiradores ignoram o eco.'},
  {id:'predatorMark',name:'MARCA DO PREDADOR',benefit:'O primeiro acerto marca um alvo por 2,5 s. Acertos seguintes nele causam +25% de dano.',cost:'Só um alvo marcado; acertar outro transfere a marca.'},
  {id:'nineLives',name:'ALERTA DE NOVE VIDAS',benefit:'Ao cruzar abaixo de 20% de integridade, empurra comuns próximos em 90 px e interrompe por 0,5 s. Raio 100 px; recarga 30 s.',cost:'Não cura nem concede invulnerabilidade; exige sobreviver ao golpe.'}
 ],
 bastion:[
  {id:'grounding',name:'ATERRAMENTO DE CAMPO',benefit:'Recebe 30% menos dano das zonas de perigo dos chefes.',cost:'Não reduz contato nem projéteis.'},
  {id:'magneticBrake',name:'FREIO ELETROMAGNÉTICO',benefit:'Projéteis hostis dentro de 90 px movem-se 25% mais devagar.',cost:'Não afeta investidas nem projéteis do jogador.'},
  {id:'threatReader',name:'PROTOCOLO DE LEITURA',benefit:'Avisos de chefe iniciados a até 180 px duram 20% mais.',cost:'Não retarda a execução dos ataques nem altera o relógio.'}
 ]
});
let specializationOffered=false,offeredSpecializations=[];
let weaponEvolutionOffered=false,offeredWeaponEvolutions=[],evolutionSlotIndex=0,evolutionPendingSlots=[];
function finishWeaponEvolution(){
 offerVersion++;clearInput();if(evolutionPendingSlots.length){evolutionSlotIndex=evolutionPendingSlots.shift();renderWeaponEvolution();return;}state='playing';el('overlay').hidden=true;updateHUD();el('pause').focus();
}
function chooseWeaponEvolution(id,version){return false;}
function installWeaponEvolution(slot,item){
 if(!item||item.weapon!==slot.weapon.id||slot.weaponEvolution)return false;
 // Installation preserves ammo, reload progress and old projectiles.
 for(const [key,factor] of Object.entries(item.multipliers))slot[key]*=factor;
 const refit={...slot.weapon};for(const [key,value] of Object.entries(item.additions))refit[key]=(refit[key]||0)+value;
 if(item.traits.explosionMult)refit.explosion*=item.traits.explosionMult;
 if(item.traits.explosion){refit.explosion=item.traits.explosion;refit.splash=item.traits.splash;}
 if(item.traits.minSpread)refit.spread=Math.max(refit.spread,item.traits.minSpread);
 slot.weaponEvolution=item;slot.weapon=Object.freeze(refit);if(slot===primaryWeaponState())runWeapon=slot.weapon;slot.ammo=Math.min(slot.ammo,magazineSize(slot));return true;
}
function declineWeaponEvolution(version){return false;}
function offerWeaponEvolution(){return false;}
function renderWeaponEvolution(){return false;}
SPECIALIZATIONS={...SPECIALIZATIONS,
 forge:[{id:'furnaceDuration',name:'CÂMARA DE FORNALHA',benefit:'Duração da queimadura ×1,5.',cost:'Afeta queimaduras aplicadas após a escolha.'},{id:'thermalAmplifier',name:'AMPLIFICADOR TÉRMICO',benefit:'Queimadura em alvos resfriados causa +25% de dano.',cost:'Exige resfriar o alvo.'},{id:'heatRecovery',name:'RECUPERADOR DE CALOR',benefit:'Abates por queimadura recuperam1 de integridade. Recarga2s.',cost:'Sem cura em integridade cheia.'}],
 volt:[{id:'extraFork',name:'DERIVAÇÃO ADICIONAL',benefit:'Descargas atingem um alvo adicional.',cost:'Exige arma elétrica ou Descarga.'},{id:'chargeRecovery',name:'RECUPERAÇÃO DE CARGA',benefit:'A cada6 alvos eletrocutados repõe uma munição. Recarga0,25s.',cost:'Não ultrapassa o carregador.'},{id:'groundPulse',name:'PULSO DE ATERRAMENTO',benefit:'Descargas interrompem comuns por mais0,35s; chefes por0,1s.',cost:'Não cancela ataques já preparados.'}],
 nano:[{id:'repairCharge',name:'CARGA DE REPARO',benefit:'Cura real fortalece o próximo disparo em50% e acrescenta2 perfurações.',cost:'Não acumula; uma emissão consome a carga.'},{id:'repairPlating',name:'REVESTIMENTO REPARADOR',benefit:'Cura real concede redução2 de dano por2s.',cost:'Não acumula proteção.'},{id:'coolantLoop',name:'CIRCUITO REFRIGERANTE',benefit:'Recarga de ao menos50% resfria inimigos em80px por2s.',cost:'Exige recarregar metade do carregador.'}],
 swarm:[{id:'droneSalvage',name:'RECICLAGEM DO ENXAME',benefit:'Abates por drone curam1 de integridade. Recarga1,5s.',cost:'Somente abates do drone.'},{id:'droneBossFocus',name:'FOCO ANTICHEFE',benefit:'Drones priorizam chefe no alcance e causam +25% de dano nele.',cost:'Não aumenta alcance.'},{id:'droneRelay',name:'RELÉ DO ENXAME',benefit:'Alcance dos drones +100px; coleta ×1,25.',cost:'Não aumenta o número de drones.'}]
};
const GAMBIARRA_LEVEL=20;
let gambiarraOffered=false,gambiarraDraft=null;
function gambiarraReady(version){return state==='gambiarra'&&version===offerVersion&&gambiarraDraft&&level===GAMBIARRA_LEVEL;}
function chooseGambiarraChassis(id,version){
 if(!gambiarraReady(version)||!SPECIALIZATIONS[runRobot.id].some(item=>item.id===id))return false;
 gambiarraDraft.chassis=id;renderGambiarra();document.querySelector('[data-gambiarra-chassis="'+id+'"]')?.focus();return true;
}
function chooseGambiarraWeapon(index,id,version){
 const slot=weaponSlots[index];if(!gambiarraReady(version)||!slot||!WEAPON_EVOLUTIONS[slot.weapon.id].some(item=>item.id===id))return false;
 gambiarraDraft.weapons[index]=id;renderGambiarra();document.querySelector('[data-gambiarra-weapon-'+index+'="'+id+'"]')?.focus();return true;
}
function finishGambiarra(){
 offerVersion++;gambiarraDraft=null;state='playing';clearInput();el('overlay').hidden=true;updateHUD();el('pause').focus();
}
function declineGambiarra(version){if(!gambiarraReady(version))return false;finishGambiarra();return true;}
function confirmGambiarra(version){
 if(!gambiarraReady(version)||player.specialization||weaponSlots.some(slot=>slot.weaponEvolution))return false;
 const chassis=SPECIALIZATIONS[runRobot.id].find(item=>item.id===gambiarraDraft.chassis);
 const parts=weaponSlots.map((slot,index)=>WEAPON_EVOLUTIONS[slot.weapon.id].find(item=>item.id===gambiarraDraft.weapons[index]));
 if(!chassis||parts.some(item=>!item))return false;
 // All selections are validated before touching combat state. Installation is one transaction.
 player.specialization=chassis.id;applyRunBalance(chassis.id,()=>{if(chassis.id==='droneRelay')player.magnet*=1.25;});
 for(const [index,slot] of weaponSlots.entries())installWeaponEvolution(slot,parts[index]);
 player.gambiarra={chassis:chassis.id,weapons:parts.map(item=>item.id)};
 sound('upgrade');upgradeFlash=1;toast('GAMBIARRA DO BIRUTA INSTALADA','#ffd27c');finishGambiarra();applyUpgradeBreather();return true;
}
function offerGambiarra(){
 if(state!=='playing'||gambiarraOffered||level!==GAMBIARRA_LEVEL||player.specialization||weaponSlots.some(slot=>slot.weaponEvolution))return false;
 gambiarraOffered=true;
 if(!SPECIALIZATIONS[runRobot.id].length){upgrade();return true;}
 gambiarraDraft={chassis:null,weapons:weaponSlots.map(()=>null)};state='gambiarra';offerVersion++;clearInput();return renderGambiarra();
}
function renderGambiarra(){
 if(state!=='gambiarra'||!gambiarraDraft)return false;
 show('GAMBIARRAS DO BIRUTA','Nível 20 · Monte uma única gambiarra: escolha um efeito do seu robô e uma modificação para cada arma equipada. Só nesta partida. Confira os ganhos e custos antes de instalar.','');
 const version=offerVersion,panel=document.createElement('section');panel.className='gambiarra-builder';
 const group=(label,items,selected,choose,attribute)=>{
  const section=document.createElement('section'),heading=document.createElement('h3');heading.textContent=label;section.className='gambiarra-group';section.append(heading);
  for(const item of items){const button=document.createElement('button'),title=document.createElement('strong'),benefit=document.createElement('span'),cost=document.createElement('span');
   button.className='upgrade-card gambiarra-option';button.setAttribute(attribute,item.id);button.setAttribute('aria-pressed',String(selected===item.id));title.textContent=item.name;benefit.className='skill-benefit';benefit.textContent=item.benefit;cost.className='skill-cost';cost.textContent='CONDIÇÕES / CUSTOS: '+(item.cost||'Sem penalidade.');button.append(title,benefit,cost);button.onclick=()=>choose(item.id,version);section.append(button);
  }panel.append(section);
 };
 group('ROBÔ · '+runRobot.name,SPECIALIZATIONS[runRobot.id],gambiarraDraft.chassis,chooseGambiarraChassis,'data-gambiarra-chassis');
 for(const [index,slot] of weaponSlots.entries())group('ARMA '+(index+1)+' · '+slot.weapon.name,WEAPON_EVOLUTIONS[slot.weapon.id],gambiarraDraft.weapons[index],(id,v)=>chooseGambiarraWeapon(index,id,v),'data-gambiarra-weapon-'+index);
 const actions=document.createElement('div'),confirm=document.createElement('button'),skip=document.createElement('button');actions.className='gambiarra-actions';
 confirm.textContent='INSTALAR GAMBIARRA [ENTER]';confirm.setAttribute('data-confirm-gambiarra','');confirm.disabled=!gambiarraDraft.chassis||gambiarraDraft.weapons.some(id=>!id);confirm.onclick=()=>confirmGambiarra(version);
 skip.textContent='CONTINUAR SEM GAMBIARRA [R]';skip.onclick=()=>declineGambiarra(version);actions.append(confirm,skip);el('choices').append(panel,actions);return true;
}

function specializationInfo(){return Object.values(SPECIALIZATIONS).flat().find(s=>s.id===player?.specialization);}
function commonPursuer(z){return !z.minionType&&!z.minionOwner&&['chaser','heavy'].includes(z.enemyType);}
function chooseSpecialization(id,version){return false;}
function offerSpecialization(){return false;}
let camera={x:0,y:0},aim={x:0,y:0,active:false},firing=false,upgradeFlash=0,boss=null,bossSpawned=false,bossDefeated=false,bossReward=false,offerVersion=0,offerSource='level',offeredBlessings=[],offeredExperiments=[];
const BATTERY_COUNT=5,HP_PER_BATTERY=20;
let displayedHealth=null;
function renderHealth(hp){
 const max=player?.maxHp||100;hp=Math.max(0,Math.min(max,hp));const key=hp+'/'+max;if(displayedHealth===key)return;displayedHealth=key;
 const health=el('health');health.setAttribute('aria-valuemax',String(max));health.setAttribute('aria-valuenow',String(hp));health.setAttribute('aria-valuetext',Math.ceil(hp)+' de '+max+' de integridade');
 el('health-fill').style.width=(hp/max*100)+'%';el('health-value').textContent=Math.ceil(hp)+' / '+max;
}

function clearWeaponBursts(){burstQueue=[];for(const slot of weaponSlots)slot.bursts=[];}
function clearInput(){keys.clear();firing=false;try{if(mouseFirePointer!=null&&canvas.hasPointerCapture?.(mouseFirePointer))canvas.releasePointerCapture(mouseFirePointer);}catch(_){}firingOwner=null;mouseFirePointer=null;clearWeaponBursts();touchMove={x:0,y:0};touchAim.active=false;touchAim.hasDirection=false;touchEnabled=false;touchController?.setEnabled(false);touchController?.reset();}
function touchVector(value){const x=Number(value?.x),y=Number(value?.y);if(!Number.isFinite(x)||!Number.isFinite(y))return {x:0,y:0};const length=Math.max(1,Math.hypot(x,y));return {x:x/length,y:y/length};}
function syncTouchControls(){
 if(touchSyncing)return;touchSyncing=true;
 try{
  touchMode=touchMode||(!!window.matchMedia?.('(pointer:coarse)')?.matches&&(typeof navigator==='undefined'||navigator.maxTouchPoints>0));
  const portrait=touchMode&&height>width,inCombat=!el('combat').hidden;
  el('combat').classList?.toggle('touch-active',touchMode);
  el('landscape-hint').hidden=!portrait||!inCombat||['over','won'].includes(state);
  if(portrait&&inCombat&&state==='playing')pause();
  if(touchMode&&!touchController&&window.ScrewTouchControls){
   touchController=window.ScrewTouchControls.mount(el('touch-controls'),{
    onMove:value=>{touchMove=touchEnabled&&state==='playing'?touchVector(value):{x:0,y:0};},
    onAim:value=>{
     const direction=touchVector(value),active=touchEnabled&&state==='playing'&&!!value?.active&&Math.hypot(direction.x,direction.y)>.001;
     if(active){touchAim={...direction,active:true,hasDirection:true};firing=true;firingOwner='touch';syncTouchAim();}
     else{touchAim.active=false;if(firingOwner==='touch'){firing=false;firingOwner=null;clearWeaponBursts();}}
    },
    onReload:()=>{if(touchEnabled&&state==='playing')reloadAllWeapons();},
    onDash:()=>{if(touchEnabled&&state==='playing')activateDash();},
    onMatrix:()=>{if(touchEnabled&&state==='playing')deployRivetMatrix();}
   });
  }
  const enabled=touchMode&&inCombat&&!portrait&&state==='playing';
  if(enabled!==touchEnabled){touchEnabled=enabled;touchController?.setEnabled(enabled);}
  touchController?.setDashAvailable(!!player?.skills.dash);
  touchController?.setMatrixAvailable?.(!!player?.relics?.has('rivetMatrix')&&!player.rivetMatrix);
 }finally{touchSyncing=false;}
}
function syncTouchAim(){if(touchEnabled&&touchAim.hasDirection){aim={x:player.x-camera.x+touchAim.x*180,y:player.y-camera.y+touchAim.y*180,active:true};if(touchAim.active){firing=true;firingOwner='touch';}}}
function syncCamera(dt=0){
 if(!dt){camera.x=player.x-width/2;camera.y=player.y-height/2;return;}
 const ox=player.x-camera.x-width/2,oy=player.y-camera.y-height/2,blend=1-Math.exp(-6*dt);
 camera.x+=Math.sign(ox)*Math.max(0,Math.abs(ox)-Math.min(75,width*.08))*blend;
 camera.y+=Math.sign(oy)*Math.max(0,Math.abs(oy)-Math.min(50,height*.08))*blend;
}
function resize(){const r=canvas.getBoundingClientRect();width=r.width||1000;height=r.height||600;const pixelScale=.5;canvas.width=Math.max(1,Math.round(width*pixelScale));canvas.height=Math.max(1,Math.round(height*pixelScale));ctx.setTransform(pixelScale,0,0,pixelScale,0,0);ctx.imageSmoothingEnabled=false;if(player)syncCamera();}
window.addEventListener('resize',()=>{resize();syncTouchControls();});
function selectWeapon(id){if(state!=='garage'||!WEAPONS[id]||!gearOwned('weapons',id))return false;selectedWeapon=id;sanitizeAuxWeapons();el('garage-feedback').textContent='';renderLoadout();return true;}
if(globalThis.SpriteAnimation&&globalThis.ScrewProtAnimation){const manifest=globalThis.ScrewProtAnimation;globalThis.SpriteAnimation.load(manifest.image,manifest.clips,{scale:manifest.scale}).then(animation=>{protAnimation=animation;animation.play('idle','down');}).catch(()=>{});}
if(globalThis.SpriteAnimation&&globalThis.ScrewChassisAtlases)for(const [id,manifest] of Object.entries(globalThis.ScrewChassisAtlases)){const load=m=>globalThis.SpriteAnimation.load(m.image,m.clips,{scale:m.scale});load(manifest).catch(()=>load(manifest.fallback)).then(animation=>{animation.play('idle','down');chassisAnimations.set(id,animation);}).catch(()=>{});}
function selectRobot(id){if(state!=='garage'||!ROBOTS[id]||!gearOwned('robots',id))return false;selectedRobot=id;sanitizeAuxWeapons();el('garage-feedback').textContent='';renderLoadout();return true;}

function renderRobotOptions(){const box=document.querySelector('.robot-options');if(!box?.replaceChildren)return;box.replaceChildren();for(const [id,robot] of Object.entries(ROBOTS)){const button=document.createElement('button'),name=document.createElement('span'),status=document.createElement('small');button.type='button';button.id='robot-'+id;name.textContent=robot.name;status.id='robot-status-'+id;button.append(name,status);button.onclick=()=>activateGear('robots',id);box.append(button);}}
window.ScrewBuildGuide=Object.freeze({getCatalog:()=>({robots:ROBOTS,weapons:WEAPONS,evolutions:WEAPON_EVOLUTIONS}),gearOwned:(kind,id)=>gearOwned(kind,id),getPriceText:(kind,id)=>gearPriceText(kind,id),getProgress:()=>({state,robot:state==='garage'||state==='configuration'?selectedRobot:runRobot?.id||selectedRobot,weapon:state==='garage'||state==='configuration'?selectedWeapon:runWeapon?.id||selectedWeapon,acquired:[...(player?.acquired||[])],blessings:[...(player?.blessings||[])],experiments:[...(player?.experiments||[])],weapons:state==='garage'||state==='configuration'?selectedLoadout():weaponSlots.map(slot=>slot.weapon.id),weaponEvolutions:weaponSlots.map(slot=>slot.weaponEvolution?.id||null),weaponEvolution:player?.weaponEvolution?.id||null,specialization:player?.specialization||null,droneCount:player&&runRobot?droneCount():0,gambiarra:player?.gambiarra||null,offered:state==='gambiarra'?[...SPECIALIZATIONS[runRobot.id].map(s=>s.id),...weaponSlots.flatMap(slot=>WEAPON_EVOLUTIONS[slot.weapon.id].map(s=>s.id))]:state==='evolution'?offeredWeaponEvolutions.map(s=>s.id):state==='specialization'?offeredSpecializations.map(s=>s.id):state==='blessing'?offeredBlessings.map(s=>s.id):state==='experiment'?offeredExperiments.map(s=>s.id):['upgrade','reward'].includes(state)?offeredSkills.map(s=>s.id):[]}),selectBuild(id){if(state!=='garage')return {ok:false,error:'Volte à garagem para escolher uma configuração.'};const build=window.ScrewBuilds?.builds?.find(b=>b.id===id);if(!build||!ROBOTS[build.robot]||!WEAPONS[build.weapon])return {ok:false,error:'Guia inválido.'};if(!gearOwned('robots',build.robot)||!gearOwned('weapons',build.weapon))return {ok:false,error:'Desbloqueie o chassi e a arma antes de selecionar.'};selectedRobot=build.robot;selectedWeapon=build.weapon;selectedAuxWeapons=[];renderLoadout();return {ok:true};}});

function renderWeaponRefitManual(){
 const box=el('weapon-refit-options');box.replaceChildren();
 for(const item of WEAPON_EVOLUTIONS[selectedWeapon]){const card=document.createElement('article'),name=document.createElement('h3'),benefit=document.createElement('p'),cost=document.createElement('p');name.textContent=item.name;benefit.textContent='VANTAGEM: '+item.benefit;cost.textContent='CUSTO: '+item.cost;card.append(name,benefit,cost);box.append(card);}
}
function renderLoadout(){
 sanitizeAuxWeapons();renderProfileResources();renderWeaponRefitManual();renderAuxWeapons();
 for(const id of Object.keys(ROBOTS)){const button=el('robot-'+id),owned=gearOwned('robots',id);button.setAttribute('aria-pressed',String(id===selectedRobot));button.setAttribute('aria-label',ROBOTS[id].name+(owned?'':' · BLOQUEADO · '+gearPriceText('robots',id)));el('robot-status-'+id).textContent=owned?(id===selectedRobot?'SELECIONADO':'DESBLOQUEADO'):'DESBLOQUEAR · '+gearPriceText('robots',id);}
 el('chassis-name').textContent=ROBOTS[selectedRobot].name;el('chassis-description').textContent=ROBOTS[selectedRobot].description;
 el('garage-robot-preview').src=(ROBOTS[selectedRobot].portrait||'assets/robots/prot-0001-simple.png');el('garage-robot-preview').style.filter=ROBOTS[selectedRobot].filter||'none';
 for(const id of Object.keys(WEAPONS)){const button=el('weapon-'+id),owned=gearOwned('weapons',id);button.setAttribute('aria-pressed',String(id===selectedWeapon));button.setAttribute('aria-label',WEAPONS[id].name+(owned?'':' · BLOQUEADA · '+gearPriceText('weapons',id)));el('weapon-status-'+id).textContent=owned?(id===selectedWeapon?'SELECIONADA':'DESBLOQUEADA'):'DESBLOQUEAR · '+gearPriceText('weapons',id);}
 const remaining=GARAGE_PRICES.weapons.shotgun.bolts-profile.bolts;
 el('garage-goal').textContent=gearOwned('weapons','shotgun')
  ? 'Escolha o chassi e as armas abaixo. Para ajustar o áudio, use Configurar incursão.'
  : remaining<=0 ? 'Você já pode comprar a escopeta. Selecione a arma abaixo para desbloqueá-la.'
  : 'Comece com o PROT-0001 e a metralhadora. '+(remaining===1?'Falta 1 parafuso':'Faltam '+remaining+' parafusos')+' para comprar a escopeta.';
 el('loadout').textContent=ROBOTS[selectedRobot].name+' · '+selectedLoadout().map(id=>WEAPONS[id].name).join(' + ');
 if(typeof window.dispatchEvent==='function'&&typeof window.CustomEvent==='function')window.dispatchEvent(new window.CustomEvent('screw:garage-change'));el('weapon-description').textContent=WEAPONS[selectedWeapon].description+' Carregador: '+AMMO[selectedWeapon][0]+' · recarga: '+AMMO[selectedWeapon][1].toFixed(1)+' s.';
}
function screenTransition(){sound("transition");const curtain=el("screen-transition");curtain.style.animation="none";requestAnimationFrame(()=>{curtain.style.animation="screenFade .35s ease-out";});}
function openMenu(){
 screenTransition();
 el('run-config').hidden=true;clearInput();offerVersion++;state='title';el('title-screen').hidden=false;el('garage').hidden=true;el('combat').hidden=true;
 el('enter-garage').focus();
}
function openGarage(){
 clearGrowth();clearRecoveryDrives();clearReloadPistons();clearMaintenance();clearReloadBlades();clearRivetMatrix();screenTransition();
 el('run-config').hidden=true;clearInput();offerVersion++;state='garage';el('title-screen').hidden=true;el('garage').hidden=false;el('combat').hidden=true;
 el('overlay').hidden=true;el('garage-feedback').textContent='';renderLoadout();renderCompendium();focusViewHeading('garage-title');
}
function focusViewHeading(id){el(id).setAttribute('tabindex','-1');el(id).focus({preventScroll:true});window.scrollTo?.(0,0);}
function openRunConfig(){
 if(state!=='garage')return false;screenTransition();clearInput();offerVersion++;state='configuration';el('garage').hidden=true;el('combat').hidden=true;el('title-screen').hidden=true;el('run-config').hidden=false;el('config-robot').textContent=ROBOTS[selectedRobot].name;el('config-weapon').textContent=selectedLoadout().map(id=>WEAPONS[id].name).join(' + ')+' · '+loadoutCostText(selectedLoadout().length);el('config-portrait').src=ROBOTS[selectedRobot].portrait;el('config-portrait').style.filter=ROBOTS[selectedRobot].filter||'none';focusViewHeading('config-title');return true;
}
function reset(){
 runStartResources={bolts:profile.bolts,parts:{...profile.bossParts}};
 screenTransition();
 sanitizeAuxWeapons();configureRunBalance();clearInput();offerVersion++;if(protAnimation){protAnimation.play('idle','down');protAnimation.time=0;}for(const animation of chassisAnimations.values()){animation.play('idle','down');animation.time=0;}runRobot=Object.freeze({...ROBOTS[selectedRobot],id:selectedRobot});runWeapon=Object.freeze({...WEAPONS[selectedWeapon],id:selectedWeapon});
 el('run-config').hidden=true;el('title-screen').hidden=true;el('garage').hidden=true;el('combat').hidden=false;resize();
 player={rotorDamageMult:1,rotorPeriodMult:1,rotorRange:72,rotorPhase:0,rotorTime:0,rotorX:width/2,rotorY:height/2,rotorHits:[new WeakMap(),new WeakMap(),new WeakMap()],weaponKick:0,sensorDamageMult:1,sensorIntervalMult:1,sensorRange:170,sensorTimer:0,sensorTotal:3,corrosionDamageMult:1,corrosionDelayMult:1,weaponEvolution:null,gambiarra:null,specialization:null,specializationCooldown:0,electricHits:0,repairShotReady:false,repairArmorTime:0,droneTimer:0,droneDamageMult:1,droneRateMult:1,droneRange:320,reloadMissing:0,reloadCapacity:1,decoy:null,markedTarget:null,markTime:0,acquired:new Set(),blessings:new Set(),experiments:new Set(),magazineMult:1,reloadMult:1,projectileMult:1,projectileSpeed:1,projectileSize:1,projectileLife:1,spreadMult:1,shotCount:0,killCounter:0,stationary:0,hitCooldowns:{emergency:0,retaliation:0,overload:0},frenzy:0,ammo:AMMO[selectedWeapon][0],reloadTime:0,reloadTotal:0,x:width/2,y:height/2,hp:runRobot.hp,maxHp:runRobot.hp,speed:runRobot.speed,armor:runRobot.armor,baseDamage:runWeapon.damage,damage:runWeapon.damage*(['forge','volt'].includes(runRobot.id)?.9:1),damageStacks:0,rate:runWeapon.rate,rateStacks:0,magnet:PROGRESSION.baseMagnet,walkPhase:0,stride:0,facing:'down',inv:0,skills:{pierce:0,blast:0,shock:0,crit:0,burn:0,freeze:0,knock:0,salvage:0,armor:0,regen:0,range:0,extra:0,shield:0,xp:0,grace:0,bossHunter:0,finisher:0,ricochet:0,blastRadius:0,conductivity:0,stun:0,emergency:0,dash:0},regenTimer:0,shieldReady:false,shieldTimer:0,emergencyUsed:false,dashTime:0,dashCooldown:0,dashDx:1,dashDy:0};
 enemies=[];bullets=[];gems=[];scrap=[];sparks=[];sparkStream=null;feedback=[];feedbackMembers=null;effects=[];hostile=[];cooldownLayout='';cooldownNodes=[];el('cooldowns').replaceChildren();
 combatNotices=[];noticeLayout='';damageFeedbackTargets=new WeakMap();damageFeedbackSerial=0;el('combat-notices').replaceChildren();
 bindPrimaryWeaponState();
 for(const id of selectedLoadout().slice(1))weaponSlots.push(createWeaponState(id,weaponSlots.length));
 const loadoutCost=LOADOUT_COST[weaponSlots.length];for(const slot of weaponSlots)slot.damage*=loadoutCost.damage;player.speed*=loadoutCost.speed;weaponFireCursor=0;weaponHudNodes=[];
 boss=null;bossIndex=0;bossKills=0;policeUnlocked=false;commonWaveIndex=0;rerollsRemaining=1;specializationOffered=false;offeredSpecializations=[];gambiarraOffered=false;gambiarraDraft=null;weaponEvolutionOffered=false;offeredWeaponEvolutions=[];evolutionSlotIndex=0;evolutionPendingSlots=[];hazards=[];bossSpawned=false;bossDefeated=false;bossReward=false;offeredBlessings=[];offeredExperiments=[];clock=0;spawn=HORDE.initialDelay;shot=0;kills=0;level=1;xp=0;need=PROGRESSION.initialNeed;upgradeFlash=0;displayedHealth=null;
 hordeDirector={cooldown:HORDE.initialDelay,lastKills:0,x:player.x,y:player.y,lastReason:'initial'};
 bossChests=[];offeredRelics=[];player.relics=new Set();player.relicBurnMult=1;player.relicColdMult=1;player.relicShockMult=1;
 aim={x:width/2+100,y:height/2,active:false};syncCamera();state='playing';el('overlay').hidden=true;el('pause').textContent='Ⅱ';el('pause').setAttribute('aria-label','Pausar partida');updateHUD();
}
function show(title,description,label){
 el('run-result').hidden=state!=='won'&&state!=='over';
 renderCombatNotices();
 clearInput();el('overlay').setAttribute('data-mode',state);el('heading').textContent=title;el('description').textContent=description;
 el('eyebrow').textContent=state==='gambiarra'?'OFICINA DE CAMPO / GAMBIARRAS DO BIRUTA':state==='relic'?'OFICINA DE CAMPO / PEÇA RARA':state==='evolution'?'OFICINA DE CAMPO / REFORJA':state==='reward'?'RECUPERAÇÃO DE CAMPO':state==='experiment'?'LABORATÓRIO DO BIRUTA':state==='blessing'?'OFICINA DE CAMPO / GAMBIARRA':(runRobot?.name||'PROT-0001')+' / '+(state==='over'?'SINAL PERDIDO':'PROTOCOLO ATIVO');
 el('module-workbench').hidden=true;el('choices').replaceChildren();el('start').textContent=label;el('start').hidden=!label;el('overlay').hidden=false;
 el('return-garage').hidden=state!=='over'&&state!=='won'&&state!=='paused';
 if(label)el('start').focus();
}
function renderRunStats(){
 const panel=document.createElement('section'),heading=document.createElement('h3'),stats=document.createElement('dl');panel.className='run-stats';stats.className='run-attributes';panel.setAttribute('aria-label','Diagnóstico da tentativa');heading.textContent=runRobot.name+' / '+runWeapon.name;const calibration=droneMaturity();if(calibration)heading.textContent+=' · BAIA '+calibration.tier+'/3';
 const number=value=>Number(value.toFixed(2)).toLocaleString(window.ScrewEnglish?.language||'pt-BR');
 const rows=[['Integridade',number(player.hp)+' / '+number(player.maxHp)],['Dano direto por projétil',number(emittedShotDamage())],['Intervalo entre disparos',number(fireInterval())+' s'],['Carregador',player.ammo+' / '+magazineSize()],['Recarga completa',number(reloadDuration())+' s'],['Movimento',number(player.speed)+' px/s'],['Redução de dano',number(player.armor)],['Atração de itens',number(player.magnet)+' px']];
 if(player.reserveBank)rows.push(['Banco de reserva',number(player.reserveBank.value)+' / '+player.reserveBank.max+' · excesso de cura ×0,5; excedente de dano atinge HP']);
 if(player.skills.cleanCircuit)rows.push(['Circuito preservado',number(player.cleanCircuitElapsed)+' / 30 s · estágio '+Math.min(2,Math.floor(player.cleanCircuitElapsed/15))+'/2; impactos absorvidos também zeram']);
 if(player.skills.shieldDrive)rows.push(['Ponte de potência',player.skills.shield&&player.shieldReady?'ATIVA · cartuchos ×1,2':'INATIVA · exige Escudo Capacitivo pronto']);
 if(player.skills.pulseRecovery)rows.push(['Retorno de varredura','Abate direto: +4 banco, −8 s de escudo; até 3 créditos por pulso']);
 for(const slot of weaponSlots.slice(1))rows.push(['Arma '+(slot.index+1),slot.weapon.name+(slot.weaponEvolution?' / '+slot.weaponEvolution.name:'')],['Arma '+(slot.index+1)+' · dano',number(emittedShotDamage(slot))],['Arma '+(slot.index+1)+' · intervalo',number(fireInterval(slot))+' s'],['Arma '+(slot.index+1)+' · munição',slot.ammo+' / '+magazineSize(slot)],['Arma '+(slot.index+1)+' · recarga',number(reloadDuration(slot))+' s']);
 if(rotorCount())rows.push(['Rotores de sucata',String(rotorCount())],['Dano por contato de rotor',number(rotorDamage())],['Volta dos rotores',number(rotorPeriod())+' s'],['Raio dos rotores',number(rotorRange())+' px']);
 if(player.skills.sensor)rows.push(['Sensor · dano por alvo',number(Math.min(1e9,player.damage*.35*player.sensorDamageMult))],['Sensor · próximo intervalo',number(sensorInterval())+' s'],['Sensor · alcance',number(sensorRange())+' px']);
 if(player.skills.corrosion)rows.push(['Prazo de novas cargas corrosivas',number(Math.max(.25,Math.min(30,2*player.corrosionDelayMult)))+' s'],['Base da carga corrosiva',number(player.corrosionDamageMult*100)+'% do dano do projétil']);
 if(droneCount())rows.push(['Drones de apoio',String(droneCount())],['Dano por drone',number(droneShotDamage())],['Intervalo dos drones',number(Math.max(.35,.8*player.droneRateMult))+' s'],['Alcance dos drones',number(player.droneRange+(player.specialization==='droneRelay'?100:0))+' px']);
 for(const slot of weaponSlots){if(slot.compactPending||slot.compactActive)rows.push(['Alimentador · arma '+(slot.index+1),slot.compactPending?'PENDENTE · consuma até '+(compactMagazineSize(slot)-1)+'; próximo limite '+compactMagazineSize(slot):'ATIVO · '+magazineSize(slot)+' cartuchos · tempo por cartucho reposto −20%']);const stages=recoveryDriveStacks(slot);if(player.relics.has('recoveryDrive'))rows.push(['Dínamo · arma '+(slot.index+1),stages+'/5 · cadência ×'+number(1+.04*stages)+(stages?' · '+number(Math.max(0,slot.recoveryDrive.until-clock))+' s':'')]);}
 if(player.relics.has('vitalGrowth'))rows.push(['Memória de Reparo',number(player.vitalHealing)+' / 150 HP efetivos · '+vitalGrowthStages()+'/15 · tiros futuros ×'+number(1+.01*vitalGrowthStages())]);
 if(player.relics.has('reagentGrowth'))rows.push(['Memória Reagente',reagentGrowthStages()+'/15 · novas cargas ×'+number(1+.01*reagentGrowthStages())+' · respingo não avança']);
 if(player.relics.has('vitalLink'))rows.push(['Acoplamento Vital','HP atual '+number(player.hp)+' · extra por ataque '+number(vitalDroneBonus(player.damage*.25*player.droneDamageMult*(calibration?.damageFactor||1)))+' · limite próprio ×2; arco herda captura']);
 if(player.relics.has('integrityPulse'))rows.push(['Pulso de Integridade',number(integrityPulseDamage())+' por corpo · raio 90 · só último cartucho consumido; '+weaponSlots.length+' arma(s)']);
 if(calibration)rows.push(['Calibração da Baia',calibration.tier+'/3 · dano extra +'+calibration.tier*10+'% · '+(calibration.maxed?'MÁXIMO':'próximo em '+Math.ceil(calibration.nextIn)+' s de combate')+' · pausa e ofertas não contam']);
 if(player.collimator)rows.push(['Colimador de Campo',player.collimator.field?'ATIVO · '+Math.ceil(player.collimator.field.life)+' s · tiros que cruzam: dano +35%':'próximo em '+Math.ceil(player.collimator.cooldown)+' s · requer direção de mira']);
 if(player.relics.has('reloadPiston'))for(const slot of weaponSlots)rows.push(['Pistão · arma '+(slot.index+1),slot.reloadPiston?'ATIVO · dano '+number(slot.reloadPiston.damage)+' · '+number(slot.reloadPiston.life)+' s · '+slot.reloadPiston.remaining+' contatos restantes':slot.reloadPistonCharge!==undefined?'preparado nesta recarga · referência '+number(slot.reloadPistonCharge):'aguardando próxima recarga válida; exige direção de mira']);
 if(player.relics.has('reloadBlade'))for(const slot of weaponSlots)rows.push(['Lâmina · arma '+(slot.index+1),slot.reloadBlade?'base '+number(slot.reloadBlade.baseDamage)+' · '+(slot.reloadBlade.visible?'CORTE ATIVO':'segure o disparo com mira')+' · '+number(slot.reloadTime)+' s restantes':'aguardando próxima recarga']);
 if(player.relics.has('rivetMatrix'))rows.push(['Matriz de Rebites',rivetMatrixStatus()]);
 if(player.relics.has('ruptureChamber'))for(const slot of weaponSlots)rows.push(['Culatra · arma '+(slot.index+1),(slot.ruptureCharge??0)+' / 60 cargas · '+(slot.ammo===1?'último disparo ×'+number(globalThis.ScrewRuptureChamber.emit(slot.ruptureCharge??0,1).factor):'esvaziar libera; recarregar antes descarta')]);
 for(const [label,value] of rows){const term=document.createElement('dt'),detail=document.createElement('dd');term.textContent=label;detail.textContent=value;stats.append(term,detail);}
 const note=document.createElement('p');note.textContent='Valores atuais da build. Críticos, efeitos condicionais, rajadas e dano de área não estão somados ao dano direto.';
 const installed=document.createElement('p');installed.className='run-modules';const names=SKILLS.filter(s=>player.acquired.has(s.id)).map(s=>s.name).concat(GAMBARRAS.filter(s=>player.blessings.has(s.id)).map(s=>s.name),BOSS_EXPERIMENTS.filter(s=>player.experiments.has(s.id)).map(s=>s.name),BOSS_RELICS.filter(s=>player.relics?.has(s.id)).map(s=>s.name));installed.textContent='INSTALADOS: '+(names.join(' · ')||'Nenhum módulo temporário.');
 const synergies=document.createElement('p');synergies.textContent='SINERGIAS: '+(activeSynergies().join(' · ')||'Nenhuma ativa.');const specialization=document.createElement('p');specialization.textContent='GAMBIARRA / ROBÔ: '+(specializationInfo()?.name||'Nenhuma escolhida.')+(player.specializationCooldown>0?' · RECARGA '+Math.ceil(player.specializationCooldown)+' s':player.specialization&&['tailDecoy','nineLives'].includes(player.specialization)?' · PRONTO':'');const evolution=document.createElement('p');evolution.textContent='GAMBIARRA / ARMAS: '+(player.weaponEvolution?player.weaponEvolution.name+' · '+player.weaponEvolution.benefit+' Custo: '+player.weaponEvolution.cost:'Escolha conjunta no nível 20.');const scrollHint=document.createElement('p');scrollHint.className='run-scroll-hint';scrollHint.textContent='↓ DESLIZE OU ROLE PARA VER MAIS';scrollHint.hidden=true;panel.append(heading,scrollHint,stats,note,installed,synergies,specialization,evolution);el('choices').append(panel);scrollHint.hidden=!(panel.scrollHeight>panel.clientHeight);
}
function pause(){if(state==='playing'){sound('pause');state='paused';show('Sistema em espera.','A partida está pausada.','CONTINUAR');renderRunStats();el('pause').textContent='▶';el('pause').setAttribute('aria-label','Continuar partida (P ou Esc)');}else if(state==='paused'){sound('resume');state='playing';clearInput();el('overlay').hidden=true;el('pause').textContent='Ⅱ';el('pause').setAttribute('aria-label','Pausar partida (P ou Esc)');syncTouchControls();}}
function unlockAudio(){window.ScrewAudio?.unlock()?.then(ok=>{if(ok)el('enable-audio').hidden=true;});}
el('enable-audio').onclick=unlockAudio;document.addEventListener('pointerdown',unlockAudio);document.addEventListener('keydown',unlockAudio);
el('music-volume').addEventListener('input',e=>window.ScrewAudio?.setMusicVolume(Number(e.target.value)));
el('effects-volume').addEventListener('input',e=>window.ScrewAudio?.setEffectsVolume(Number(e.target.value)));
el('quick-deploy').onclick=()=>{if(state==='garage')reset();};
el('launch').onclick=openRunConfig;el('deploy-run').onclick=()=>{if(state==='configuration')reset();};el('config-back').onclick=()=>{if(state==='configuration')openGarage();};
el('enter-garage').onclick=openGarage;el('garage-back').onclick=openMenu;el('landscape-back').onclick=openGarage;
for(const id of Object.keys(WEAPONS))el('weapon-'+id).onclick=()=>activateGear('weapons',id);
renderRobotOptions();for(const id of Object.keys(ROBOTS))el('robot-'+id).onclick=()=>activateGear('robots',id);
el('matrix-action').onclick=deployRivetMatrix;
el('start').onclick=()=>state==='paused'?pause():reset();el('pause').onclick=pause;el('return-garage').onclick=openGarage;
window.addEventListener('keydown',e=>{if(e.target?.closest?.('#build-project-dialog'))return;if(state==='gambiarra'&&!e.repeat){if(e.key==='Enter'&&!e.target?.closest?.('button,input,select,textarea,a')){e.preventDefault();confirmGambiarra(offerVersion);return;}if(e.key.toLowerCase()==='r'){e.preventDefault();declineGambiarra(offerVersion);return;}}if(state==='garage'||state==='configuration')return;if(e.key===' '&&e.target?.closest?.('button,input,select,textarea,a'))return;if(['upgrade','reward'].includes(state)&&e.key==='Enter'&&!e.repeat){if(e.target?.closest?.('button,input,select,textarea,a'))return;e.preventDefault();chooseSkill(previewedSkill,offerVersion);return;}if(state==='upgrade'&&e.key.toLowerCase()==='q'&&!e.repeat){e.preventDefault();rerollUpgrade(offerVersion);return;}if(state==='evolution'&&e.key.toLowerCase()==='r'&&!e.repeat){e.preventDefault();declineWeaponEvolution(offerVersion);return;}if(state==='relic'&&e.key.toLowerCase()==='r'&&!e.repeat){e.preventDefault();declineRelic(offerVersion);return;}if(state==='experiment'&&e.key.toLowerCase()==='r'&&!e.repeat){e.preventDefault();declineExperiment(offerVersion);return;}if(['upgrade','reward','blessing','experiment','specialization','evolution','relic'].includes(state)&&!e.repeat&&['1','2','3'].includes(e.key)){e.preventDefault();const index=Number(e.key)-1;if(state==='relic'){const choice=offeredRelics[index];if(choice)chooseRelic(choice.id,offerVersion);}else if(state==='evolution'){const choice=offeredWeaponEvolutions[index];if(choice)chooseWeaponEvolution(choice.id,offerVersion);}else if(state==='specialization'){const choice=offeredSpecializations[index];if(choice)chooseSpecialization(choice.id,offerVersion);}else if(state==='blessing'){const choice=offeredBlessings[index];if(choice)chooseBlessing(choice.id,offerVersion);}else if(state==='experiment'){const choice=offeredExperiments[index];if(choice)chooseExperiment(choice.id,offerVersion);}else{const choice=offeredSkills[index];if(choice){previewSkill(choice.id,offerVersion);el('confirm-upgrade').focus();}}return;}if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(state==='playing')keys.add(e.key.toLowerCase());if(state==='playing'&&e.key===' '&&!e.repeat)activateDash();if(state==='playing'&&e.key.toLowerCase()==='r'&&!e.repeat)reloadAllWeapons();if(state==='playing'&&e.key.toLowerCase()==='e'&&!e.repeat&&!e.target?.closest?.('input,select,textarea,[contenteditable]')){e.preventDefault();deployRivetMatrix();}if((e.key.toLowerCase()==='p'||e.key==='Escape')&&!e.repeat)pause();});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{clearInput();if(state==='playing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){window.ScrewAudio?.setScene(null);clearInput();if(state==='playing')pause();}});
function updateAim(e){touchAim.active=false;touchAim.hasDirection=false;const r=canvas.getBoundingClientRect();aim={x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height,active:true};}
canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&!touchAim.active)updateAim(e);});
canvas.addEventListener('pointerdown',e=>{if(state!=='playing'||e.button!==0||e.pointerType==='touch')return;updateAim(e);firing=true;firingOwner='mouse';mouseFirePointer=e.pointerId;canvas.setPointerCapture(e.pointerId);});
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!touchMode){touchMode=true;syncTouchControls();}});
function releaseMouseFire(e){if(firingOwner!=='mouse'||(mouseFirePointer!=null&&e.pointerId!==mouseFirePointer))return;firing=false;firingOwner=null;mouseFirePointer=null;clearWeaponBursts();}
window.addEventListener('pointerup',e=>{if(e.button===0&&e.pointerType!=='touch')releaseMouseFire(e);});
for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,releaseMouseFire);
function effectiveMovement(){const x=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),y=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));return x||y?{x,y}:touchEnabled?touchMove:{x:0,y:0};}
function activateDash(){
 if(state!=='playing'||!player.skills.dash||player.dashCooldown>0)return false;
 let {x:dx,y:dy}=effectiveMovement();
 if(!dx&&!dy){if(aim.active){dx=aim.x+camera.x-player.x;dy=aim.y+camera.y-player.y;}else dx=1;}
 const d=Math.hypot(dx,dy)||1;player.dashDx=dx/d;player.dashDy=dy/d;player.dashTime=.15;player.dashCooldown=4;sound("dash");
 effects.push({x:player.x,y:player.y,r:38,life:.2,max:.2,color:'#b9efff'});toast('PROPULSOR');return true;
}
function activeSynergies(){const s=player.skills,has=trait=>weaponSlots.some(slot=>slot.weapon[trait]);return [player.relics?.has('droneRack')?'BAIA DE COMANDO: calibração '+(droneMaturity()?.tier||0)+'/3':null,s.rotors&&(s.freeze||has('freeze'))?'ANEL DE CONTENÇÃO: resfriar alvos ajuda a mantê-los na faixa dos rotores; discos não aplicam frio':null,s.sensor&&s.sensorRelay&&(s.burn||s.freeze||runWeapon.burn||runWeapon.freeze)?'VARREDURA ELEMENTAL: pulsos transmitem fogo e frio instalados':null,s.sensor&&s.sensorLock?'PONTO FRACO: tiros manuais aproveitam a exposição do sensor':null,s.corrosion&&s.corrosionCatalyst&&(s.burn||s.freeze||has('burn')||has('freeze'))?'REAGENTE TÉRMICO: corrosão amplificada em alvos com fogo ou gelo':null,s.crit&&player.acquired.has('extra')?'CRIVO BALÍSTICO: quinto impacto cria um pulso de área':null,s.freeze&&s.finisher?'FRATURA INDUSTRIAL: finalizações de alvos resfriados atingem vizinhos':null,s.knock&&player.acquired.has('speed')?'MOTOR CINÉTICO: velocidade amplia o impacto':null,s.pierce&&s.blast?'ESTILHAÇOS: explosão em cada alvo atravessado':null,s.pierce&&s.shock?'CONDUTOR: descarga atinge até 3 alvos':null,s.blast&&s.shock?'PLASMA: explosões eletrocutam sobreviventes':null,s.thermal&&(s.freeze||has('freeze'))?'CHOQUE TÉRMICO: queimadura ×3 em alvos resfriados':null,s.knock&&s.pierce?'LANÇA INDUSTRIAL: perfuração com empurrão':null,s.ricochet&&s.blast?'DEMOLIÇÃO: explosões em ricochetes':null,s.stun&&(s.shock||has('chain'))?'PANE: descargas interrompem movimento':null].filter(Boolean);}
function ruptureStatus(slot,fallback){
 if(!player.relics.has('ruptureChamber')||slot.reloadTime>0)return fallback;
 return slot.ammo===1?'ÚLTIMO ×'+Number(globalThis.ScrewRuptureChamber.emit(slot.ruptureCharge??0,1).factor.toFixed(2)).toLocaleString(window.ScrewEnglish?.language||'pt-BR')+' · [R] DESCARTA':'[R] · CARGAS '+(slot.ruptureCharge??0)+'/60';
}
function renderPistonHUD(slot,progress){
 const stage=slot.reloadPiston?'emitted':slot.reloadPistonCharge!==undefined&&slot.reloadTime>0?'charging':'';
 progress.setAttribute('data-piston',stage);progress.setAttribute('aria-label',stage==='emitted'?'Pistão emitido':stage==='charging'?'Recarga preparando Pistão de Retorno':'Progresso da recarga');
}
function renderIntegrityAmmo(slot,node){const ready=player.relics.has('integrityPulse')&&slot.ammo===1&&slot.reloadTime===0;node.setAttribute('data-integrity-ready',String(ready));node.setAttribute('title',ready?'Último cartucho: libera Pulso de Integridade':'');}
function cycleAmmoStatus(slot,fallback){const stages=recoveryDriveStacks(slot);return fallback+(slot.compactPending?' · COMPACTO: CONSUMA ATÉ '+(compactMagazineSize(slot)-1):'')+(stages?' · DÍNAMO '+stages+'/5 · '+Math.max(0,slot.recoveryDrive.until-clock).toFixed(1)+' s':'');}
function updateAuxWeaponHUD(){
 const box=el('aux-ammo');box.hidden=weaponSlots.length===1;
 if(weaponHudNodes.length!==weaponSlots.length-1){
  box.replaceChildren();weaponHudNodes=[];
  for(const slot of weaponSlots.slice(1)){
   const panel=document.createElement('div'),name=document.createElement('small'),ammo=document.createElement('b'),status=document.createElement('span'),track=document.createElement('div'),progress=document.createElement('i');panel.className='ammo-panel aux-ammo-panel';panel.setAttribute('data-weapon-slot',String(slot.index));track.className='reload-track';track.append(progress);panel.append(name,ammo,status,track);box.append(panel);weaponHudNodes.push({name,ammo,status,progress});
  }
 }
 for(const slot of weaponSlots.slice(1)){
  const node=weaponHudNodes[slot.index-1];node.name.textContent=(slot.index+1)+' · '+slot.weapon.name+(slot.weaponEvolution?' · '+slot.weaponEvolution.name:'');node.ammo.textContent=slot.ammo+' / '+magazineSize(slot);node.status.textContent=reloadBladeStatus(slot,ruptureStatus(slot,slot.reloadTime>0?'RECARGA '+slot.reloadTime.toFixed(1)+' s':slot.ammo===magazineSize(slot)?'CARREGADOR CHEIO':'[R] RECARREGAR'));node.ammo.setAttribute('data-rupture-ready',String(player.relics.has('ruptureChamber')&&slot.ammo===1&&slot.reloadTime===0));node.progress.style.width=(slot.reloadTime>0?(1-slot.reloadTime/slot.reloadTotal)*100:100)+'%';renderPistonHUD(slot,node.progress);renderIntegrityAmmo(slot,node.ammo);node.status.textContent=cycleAmmoStatus(slot,node.status.textContent);
 }
}
function updateHUD(){
 const bank=player.reserveBank;el('reserve-hud').hidden=!bank;
 if(bank){el('reserve-value').textContent=Number(bank.value.toFixed(1))+' / '+bank.max;el('reserve-track').setAttribute('aria-valuenow',String(bank.value));el('reserve-track').setAttribute('aria-valuemax',String(bank.max));el('reserve-fill').style.width=(bank.value/bank.max*100)+'%';el('maintenance-status').textContent=(player.skills.cleanCircuit?'CIRCUITO '+Math.min(2,Math.floor(player.cleanCircuitElapsed/15))+'/2':'')+(player.skills.shieldDrive?(player.skills.cleanCircuit?' · ':'')+(player.skills.shield&&player.shieldReady?'PONTE +20%':'PONTE INATIVA'):'');}
 const matrixOwned=!!player.relics?.has('rivetMatrix');el('matrix-hud').hidden=!matrixOwned;el('matrix-action').hidden=!matrixOwned;el('matrix-action').disabled=state!=='playing'||!!player.rivetMatrix;el('matrix-action').textContent=player.rivetMatrix?'MATRIZ INSTALADA':'[E] INSTALAR MATRIZ';el('matrix-status').textContent=matrixOwned?rivetMatrixStatus():'';touchController?.setMatrixAvailable?.(matrixOwned&&!player.rivetMatrix);
 syncTouchControls();
 renderCombatNotices();
 el('combat-controls').hidden=clock>=5||touchMode;el('salvage-hint').hidden=clock>=5;el('dash-hint').hidden=!player.skills.dash||touchMode;
 renderHealth(player.hp);el('time').textContent=formatRemainingTime();
 el('kills').textContent=kills;el('level').textContent=String(level).padStart(2,'0');el('xp').style.width=Math.min(100,xp/need*100)+'%';el('hud-robot-name').textContent=runRobot.name;el('hud-portrait').src=(runRobot.portrait||'assets/robots/prot-0001-simple.png');
 el('hud-portrait').style.filter=runRobot.filter||'none';drawMinimap();
 el('combat-loadout').textContent=runRobot.name+' · '+runWeapon.name+' · dano '+emittedShotDamage().toFixed(1)+(runWeapon.pellets*player.projectileMult>1?' × '+(runWeapon.pellets*player.projectileMult):'')+' · cadência '+(1/fireInterval()).toFixed(1)+'/s';
 if(weaponSlots.length>1)el('combat-loadout').textContent=runRobot.name+' · '+weaponSlots.length+' armas · movimento '+player.speed.toFixed(0)+' px/s';updateAuxWeaponHUD();
 const growth=[];if(player.relics.has('vitalGrowth'))growth.push('REPARO '+vitalGrowthStages()+'/15 · +'+vitalGrowthStages()+'%'+(vitalGrowthStages()<15?' · '+Math.max(0,(vitalGrowthStages()+1)*10-player.vitalHealing).toFixed(1)+' HP até próximo':''));if(player.relics.has('reagentGrowth'))growth.push('REAGENTE '+reagentGrowthStages()+'/15 · +'+reagentGrowthStages()+'%');el('combat-loadout').setAttribute('data-growth',String(growth.length>0));if(growth.length)el('combat-loadout').textContent=growth.join(' | ');
 const names=SKILLS.filter(s=>player.acquired.has(s.id)).map(s=>s.name).concat(GAMBARRAS.filter(item=>player.blessings.has(item.id)).map(item=>item.name),BOSS_EXPERIMENTS.filter(item=>player.experiments.has(item.id)).map(item=>item.name),BOSS_RELICS.filter(item=>player.relics.has(item.id)).map(item=>item.name));renderCooldowns();
 el('weapon-name').textContent=((weaponSlots.length>1?'1 · ':'')+runWeapon.name+(player.weaponEvolution?' · '+player.weaponEvolution.name:'')).toLocaleUpperCase('pt-BR');el('ammo-count').textContent=player.ammo+' / '+magazineSize();el('reload-status').textContent=player.reloadTime>0?'RECARREGANDO '+player.reloadTime.toFixed(1)+' s':player.ammo===magazineSize()?'CARREGADOR CHEIO':'[R] RECARREGAR · '+missingReloadDuration().toFixed(1)+' s';el('reload-progress').style.width=(player.reloadTime>0?(1-player.reloadTime/player.reloadTotal)*100:100)+'%';
 el('reload-status').textContent=reloadBladeStatus(primaryWeaponState(),ruptureStatus(primaryWeaponState(),el('reload-status').textContent));el('ammo-count').setAttribute('data-rupture-ready',String(player.relics.has('ruptureChamber')&&player.ammo===1&&player.reloadTime===0));
 renderPistonHUD(primaryWeaponState(),el('reload-progress'));
 renderIntegrityAmmo(primaryWeaponState(),el('ammo-count'));el('reload-status').textContent=cycleAmmoStatus(primaryWeaponState(),el('reload-status').textContent);
 el('build-summary').textContent=(names.join(' · ')||'Sem módulos especiais')+(activeSynergies().length?' | '+activeSynergies().join(' | '):'');
 const live=!!boss&&boss.hp>0;el('boss-hud').hidden=!live;
 if(live){el('boss-health').style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%';el('boss-action').textContent=bossMessage();const minions=BOSS_MINIONS[boss.id],activeMinions=enemies.filter(z=>z.minionOwner===boss.id).length;el('boss-support').textContent=(activeMinions?activeMinions+' '+minions.role:'SEM LACAIOS')+' · ONDAS COMUNS ATIVAS';}
}
function minimapPoint(x,y,w,h,padding=5){const dx=(x-player.x)/720*(w*.46),dy=(y-player.y)/720*(h*.46),factor=Math.max(1,Math.abs(dx)/(w/2-padding),Math.abs(dy)/(h/2-padding));return {x:Math.max(padding,Math.min(w-padding,w/2+dx/factor)),y:Math.max(padding,Math.min(h-padding,h/2+dy/factor))};}
function drawMinimap(){
 const map=el('minimap'),m=map.getContext('2d');if(!m||!player)return;const w=map.width,h=map.height,cx=w/2,cy=h/2,range=720;
 m.clearRect(0,0,w,h);m.fillStyle='#081522';m.fillRect(0,0,w,h);m.strokeStyle='#28465b';m.lineWidth=1;m.strokeRect(.5,.5,w-1,h-1);
 m.strokeStyle='#162d40';m.beginPath();m.moveTo(cx,8);m.lineTo(cx,h-8);m.moveTo(8,cy);m.lineTo(w-8,cy);m.stroke();
 for(const enemy of enemies){if(enemy.hp<=0)continue;const p=minimapPoint(enemy.x,enemy.y,w,h);m.fillStyle='#f05f55';m.fillRect(Math.round(p.x)-2,Math.round(p.y)-2,4,4);}
 if(boss&&boss.hp>0){const p=minimapPoint(boss.x,boss.y,w,h,7);m.fillStyle='#ffc84f';m.fillRect(Math.round(p.x)-4,Math.round(p.y)-4,8,8);m.strokeStyle='#fff1be';m.strokeRect(Math.round(p.x)-5,Math.round(p.y)-5,10,10);}
 for(const chest of bossChests){const p=minimapPoint(chest.x,chest.y,w,h,6);m.fillStyle='#ffd27c';m.fillRect(p.x-3,p.y-3,6,6);m.strokeStyle='#fff1be';m.strokeRect(p.x-4.5,p.y-4.5,9,9);}
 if(player.rivetMatrix){const p=minimapPoint(player.rivetMatrix.x,player.rivetMatrix.y,w,h,6);m.strokeStyle='#7de7f6';m.lineWidth=2;m.strokeRect(p.x-3,p.y-3,6,6);m.fillStyle='#e7fcff';m.fillRect(p.x-1,p.y-1,2,2);}
 m.fillStyle='#71e7ff';m.fillRect(cx-3,cy-3,6,6);m.strokeStyle='#b8f5ff';m.strokeRect(cx-4.5,cy-4.5,9,9);
}
function cooldownEntries(){
 const entries=[];
 if(player.skills.sensor)entries.push({id:'sensor',left:player.sensorTimer,total:player.sensorTotal});
 if(player.skills.shield)entries.push({id:'shield',left:player.shieldReady?0:player.shieldTimer,total:120});
 for(const id of ['emergency','retaliation','overload'])if(player.skills[id])entries.push({id,left:player.hitCooldowns[id],total:120,active:id==='overload'&&player.frenzy>0});
 if(player.skills.dash)entries.push({id:'dash',left:player.dashCooldown,total:4,active:player.dashTime>0});
 return entries;
}
function renderCooldowns(){
 const entries=cooldownEntries(),layout=entries.map(e=>e.id).join(',');
 if(layout!==cooldownLayout){
  cooldownLayout=layout;cooldownNodes=[];el('cooldowns').replaceChildren();
  for(const entry of entries){
   const item=document.createElement('div'),icon=document.createElement('img'),name=document.createElement('span'),status=document.createElement('b'),track=document.createElement('div'),fill=document.createElement('i');
   item.className='cooldown-item';item.setAttribute('data-cooldown',entry.id);icon.src='assets/skills/'+entry.id+'.svg';icon.alt='';icon.width=32;icon.height=32;const fullName=SKILLS.find(s=>s.id===entry.id).name;name.textContent=({sensor:'SENSOR',shield:'ESCUDO',emergency:'RESERVA',retaliation:'RETAL.',overload:'SOBREC.',dash:'AVANÇO'})[entry.id]||fullName;item.setAttribute('aria-label',fullName);name.className='cooldown-name';status.className='cooldown-status';track.className='cooldown-track';track.setAttribute('role','progressbar');track.setAttribute('aria-label','Recarga de '+fullName);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.append(fill);item.append(icon,name,status,track);el('cooldowns').append(item);cooldownNodes.push({item,status,track,fill});
  }
 }
 entries.forEach((entry,i)=>{const node=cooldownNodes[i],ready=entry.left<=0,progress=Math.max(0,Math.min(100,(1-entry.left/entry.total)*100));node.item.setAttribute('data-state',entry.active?'active':ready?'ready':'waiting');node.status.textContent=entry.active?'ATIVO':ready?'PRONTO':Math.ceil(entry.left)+' s';node.fill.style.width=progress+'%';node.track.setAttribute('aria-valuenow',String(Math.round(progress)));node.track.setAttribute('aria-valuetext',ready?'Pronto':Math.ceil(entry.left)+' segundos restantes');});
}
function toast(text,color='#89ddff'){
 feedback.push({x:player.x,y:player.y-46,text,life:1.4,color,kind:'notice'});
 combatNotices=combatNotices.filter(n=>n.text!==text);combatNotices.push({text,color,life:2.4});combatNotices=combatNotices.slice(-4);
 renderCombatNotices();
}
function renderCombatNotices(){
 const panel=el('combat-notices'),visible=combatNotices.slice(-2),layout=JSON.stringify(visible.map(n=>[n.text,n.color]));
 panel.hidden=state!=='playing'||!visible.length;
 if(layout===noticeLayout)return;noticeLayout=layout;panel.replaceChildren();
 for(const notice of visible){const row=document.createElement('div');row.className='combat-notice';row.textContent=notice.text;row.style.borderLeftColor=notice.color;panel.append(row);}
}
function damageFeedbackText(f){return (f.shield?'ESCUDO -':'')+f.amount.toFixed(f.shield?0:1);}
function finishFeedbackPhase(){if(!feedbackMembers)return;feedbackMembers=null;for(const f of feedback)if(f.text===DEFERRED_DAMAGE_TEXT)f.text=damageFeedbackText(f);}
function damageFeedback(z,amount,source='direct',critical=false,shield=false){
 let target=damageFeedbackTargets.get(z);if(!target){target={id:++damageFeedbackSerial,last:new Map()};damageFeedbackTargets.set(z,target);}
 const key=(shield?'shield':source)+(critical?'-crit':''),previous=target.last.get(key);
 const color=shield?'#88d9ff':critical?'#ffe09a':(DAMAGE_FEEDBACK_COLORS[source]||'#f1f8ff');
 if(previous&&previous.life>0&&clock-previous.started<.16&&(feedbackMembers?feedbackMembers.has(previous):feedback.includes(previous))){previous.amount+=amount;previous.life=.6;previous.x=z.x;previous.y=z.y-(shield?38:z.r+8);previous.text=feedbackMembers?DEFERRED_DAMAGE_TEXT:damageFeedbackText(previous);return;}
 const item={x:z.x,y:z.y-(shield?38:z.r+8),text:feedbackMembers?DEFERRED_DAMAGE_TEXT:(shield?'ESCUDO -':'')+amount.toFixed(shield?0:1),life:.6,color,kind:'damage',targetId:target.id,amount,critical,shield,started:clock};target.last.set(key,item);feedback.push(item);feedbackMembers?.add(item);
}
function drawCombatFeedback(){
 const rows=new Map();
 for(const f of feedback.slice().reverse()){
  if(f.kind==='notice')continue;let row=0;if(f.targetId){row=rows.get(f.targetId)||0;if(row>=3)continue;rows.set(f.targetId,row+1);}
  const value=f.amount>=1000?(f.amount/1000).toFixed(1)+'k':f.amount>=10?Math.round(f.amount).toString():f.amount?.toFixed(1);
  const text=localizedText(f.kind==='damage'?(f.shield?'ESCUDO -':f.critical?'CRIT ':'')+value:f.text),x=f.x+(row%2?7:-3),y=f.y-row*18;
  ctx.globalAlpha=Math.min(1,f.life*3);ctx.font=f.critical?'bold 16px monospace':'bold 13px monospace';ctx.textAlign='center';ctx.fillStyle='#08121c';ctx.fillText(text,x-1,y+1);ctx.fillText(text,x+1,y+1);ctx.fillStyle=f.color;ctx.fillText(text,x,y);
 }
 ctx.globalAlpha=1;
}
function boostDamage(){player.damageStacks++;player.damage*=2;toast('DANO ×2');}
function recoveryDriveStacks(slot){if(!weaponSlots.includes(slot))return 0;const drive=slot.recoveryDrive;return player.relics.has('recoveryDrive')&&drive&&Number.isFinite(drive.until)&&clock<drive.until&&Number.isFinite(drive.stacks)?Math.max(0,Math.min(5,drive.stacks)):0;}
function clearRecoveryDrives(){for(const slot of weaponSlots)if(slot.recoveryDrive)delete slot.recoveryDrive;}
function fireInterval(slot=primaryWeaponState()){return slot.rate/(player.frenzy>0?3:1)/(1+.04*recoveryDriveStacks(slot));}
function maintenanceFactor(){return (player.skills.shieldDrive&&player.skills.shield&&player.shieldReady?1.2:1)*(1+(player.skills.cleanCircuit?Math.min(2,Math.floor(player.cleanCircuitElapsed/15))*.1:0));}
function addReserve(amount){
 const bank=player.reserveBank;if(!bank||player.hp<=0||!Number.isFinite(amount)||amount<=0)return 0;
 const gain=Math.min(bank.max-bank.value,amount);bank.value+=gain;return gain;
}
function clearMaintenance(){if(!player)return;if(player.reserveBank)delete player.reserveBank;if(player.skills.cleanCircuit)player.cleanCircuitElapsed=0;}
function restoreSensorProtection(count){
 if(!player.skills.pulseRecovery||!player.reserveBank||state!=='playing'||player.hp<=0)return;
 const credit=Math.min(3,count);if(!(credit>0))return;
 const gain=addReserve(4*credit);let restored=false;
 if(player.skills.shield&&!player.shieldReady){player.shieldTimer=Math.max(0,player.shieldTimer-8*credit);if(!player.shieldTimer){player.shieldReady=true;restored=true;}}
 if(gain>0||restored)sound('reserveGain');
}
function shotDamage(slot=primaryWeaponState()){return (slot.damage+(player.acquired.has('titan')&&player.acquired.has('armor')?Math.min(slot.damage*.75,player.maxHp*.03):0))*maintenanceFactor();}
function vitalGrowthStages(){return player.relics.has('vitalGrowth')&&Number.isFinite(player.vitalHealing)?Math.min(15,Math.max(0,Math.floor((player.vitalHealing+1e-9)/10))):0;}
function reagentGrowthStages(){return player.relics.has('reagentGrowth')&&Number.isFinite(player.reagentStages)?Math.min(15,Math.max(0,Math.floor(player.reagentStages))):0;}
function emittedShotDamage(slot=primaryWeaponState()){return shotDamage(slot)*(1+.01*vitalGrowthStages());}
function recordVitalHealing(actual){if(state==='playing'&&player.hp>0&&player.relics.has('vitalGrowth')&&Number.isFinite(actual)&&actual>0)player.vitalHealing=Math.min(150,Math.max(0,Number.isFinite(player.vitalHealing)?player.vitalHealing:0)+actual);}
function clearGrowth(){if(!player)return;if(player.vitalHealing!==undefined)player.vitalHealing=0;if(player.reagentStages!==undefined)player.reagentStages=0;}
function bossRepairAmount(){return player.skills.bossHunter?40:20;}
function normalMagazineSize(slot){return Math.max(1,Math.floor(AMMO[slot.weapon.id][0]*slot.magazineMult));}
function compactMagazineSize(slot){return Math.max(1,Math.floor(normalMagazineSize(slot)*.75));}
function magazineSize(slot=primaryWeaponState()){return slot.compactActive?compactMagazineSize(slot):normalMagazineSize(slot);}
function reloadDuration(slot=primaryWeaponState()){return AMMO[slot.weapon.id][1]*slot.reloadMult*(slot.compactActive?.8*compactMagazineSize(slot)/normalMagazineSize(slot):1);}
function missingReloadDuration(slot=primaryWeaponState()){return (magazineSize(slot)-slot.ammo)/magazineSize(slot)*reloadDuration(slot);}
function startReload(slot=primaryWeaponState()){
 if(state!=='playing'||slot.reloadTime>0||slot.ammo>=magazineSize(slot))return false;
 if(slot.compactPending){if(slot.ammo>=compactMagazineSize(slot))return false;slot.compactPending=false;slot.compactActive=true;}
 if(player.relics.has('ruptureChamber'))slot.ruptureCharge=0;
 sound("reload");slot.reloadMissing=magazineSize(slot)-slot.ammo;slot.reloadCapacity=magazineSize(slot);slot.reloadTotal=missingReloadDuration(slot);slot.reloadTime=slot.reloadTotal;slot.bursts=[];if(player.relics.has('reloadBlade')){const count=Math.min(400,Math.max(1,Math.floor(slot.weapon.pellets*slot.projectileMult)));slot.reloadBlade={baseDamage:Math.max(0,Math.min(1e9,shotDamage(slot)*count)),visible:false,geometry:null,lastCue:clock-.12};sound('reloadBladeOn');}if(player.relics.has('reloadPiston')){const count=Math.min(400,Math.max(1,Math.floor(slot.weapon.pellets*slot.projectileMult)));slot.reloadPistonCharge=Math.max(0,Math.min(1e9,shotDamage(slot)*count));}return true;
}
function tickWeaponReload(slot,dt){
 if(slot.reloadTime<=0){tickReloadPiston(slot,dt);return;}
 const slice=Math.max(0,Math.min(dt,slot.reloadTime));tickReloadPiston(slot,slice);
 tickReloadBlade(slot,dt);slot.reloadTime=Math.max(0,slot.reloadTime-dt);if(slot.reloadTime!==0)return;
 if(slot.reloadBlade)delete slot.reloadBlade;
 sound('reloadReady');const capacity=magazineSize(slot),replaced=Math.max(0,capacity-slot.ammo),fraction=Math.max(0,Math.min(1,Math.min(slot.reloadMissing,replaced)/slot.reloadCapacity));slot.ammo=capacity;
 healPlayer(((player.skills.repair?5:0)+(runRobot.id==='nano'?3:0))*fraction/weaponSlots.length);
 if(player.specialization==='coolantLoop'&&fraction>=.5){for(const z of targets())if(z.hp>0&&Math.hypot(z.x-player.x,z.y-player.y)<=80)z.slowTime=Math.max(z.slowTime||0,2);effects.push({x:player.x,y:player.y,r:80,life:.4,max:.4,color:'#9df2ef'});}
 if(player.skills.coldReload){for(const z of targets())if(z.hp>0&&Math.hypot(z.x-player.x,z.y-player.y)<=140)z.slowTime=Math.max(z.slowTime||0,4);effects.push({x:player.x,y:player.y,r:140,life:.4,max:.4,color:'#9df2ef'});}
 finishReloadPiston(slot,fraction);tickReloadPiston(slot,Math.max(0,dt-slice));
}
function finishReloadPiston(slot,fraction){
 const base=slot.reloadPistonCharge;if(base===undefined)return;delete slot.reloadPistonCharge;
 if(state!=='playing'||!player.relics.has('reloadPiston')||!Number.isFinite(base)||base<=0||!(fraction>0)||!aim.active)return;
 const dx=aim.x+camera.x-player.x,dy=aim.y+camera.y-player.y,d=Math.hypot(dx,dy);if(!Number.isFinite(d)||d<=0)return;
 const angle=Math.atan2(dy,dx),origin=weaponOrigin(slot,angle),ux=dx/d,uy=dy/d;
 slot.reloadPiston={x:origin.x+ux*24,y:origin.y+uy*24,ux,uy,angle,life:.6,damage:.9*base*Math.min(1,fraction),remaining:3,hit:new Set()};sound('pistonLaunch');
}
function tickReloadPiston(slot,dt){
 const p=slot.reloadPiston;if(!p||state!=='playing'||!Number.isFinite(dt)||dt<=0)return;
 const active=Math.min(dt,p.life),ax=p.x,ay=p.y,bx=ax+p.ux*360*active,by=ay+p.uy*360*active,expires=active>=p.life;
 const contacts=targets().map((z,rank)=>({z,rank,t:z.hp>0&&!p.hit.has(z)?globalThis.ScrewSegmentCircle.entry(ax,ay,bx,by,z.x,z.y,z.r+10):null})).filter(v=>v.t!==null&&(!expires||v.t<1-8*Number.EPSILON)).sort((a,b)=>a.t-b.t||a.rank-b.rank);
 let hit=false;for(const {z,t} of contacts){
  if(z.hp<=0||p.remaining<=0)continue;p.hit.add(z);p.remaining--;
  const hp=z.hp,shield=z.shieldHp||0;damageEnemy(z,p.damage,'reloadPiston',{slot:slot.index,directDamage:p.damage});if(z.hp<hp||(z.shieldHp||0)<shield)hit=true;
  if(p.remaining===0){p.x=ax+(bx-ax)*t;p.y=ay+(by-ay)*t;break;}
 }
 if(hit)sound('pistonHit');p.life=Math.max(0,p.life-active);
 if(p.life<=0||p.remaining<=0)delete slot.reloadPiston;else{p.x=bx;p.y=by;}
}
function clearReloadPistons(){if(player?.relics?.has('reloadPiston'))for(const slot of weaponSlots){delete slot.reloadPiston;delete slot.reloadPistonCharge;}}
function drawReloadPistons(){
 for(const slot of weaponSlots){const p=slot.reloadPiston;if(!p)continue;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
  const extension=3*Math.max(0,Math.min(1,(.6-p.life)/.09));ctx.fillStyle='#101923';ctx.fillRect(-23,-12,50,24);ctx.fillStyle='#6a8793';ctx.fillRect(-20,-9,30,18);ctx.fillStyle='#e8ddc9';ctx.fillRect(-14,-3,34,6);ctx.fillStyle='#c95f43';ctx.fillRect(-20,-9,6,18);ctx.fillStyle='#3cc7f4';ctx.fillRect(-9,-7,11,3);ctx.fillStyle=p.life>.51?'#f0b85b':'#e7fcff';ctx.fillRect(15+extension,-10,8,20);ctx.strokeStyle='#9fb7be';ctx.lineWidth=2;ctx.strokeRect(-20,-9,30,18);ctx.restore();
 }
}
function reloadBladeDamage(base,remaining,total,dt){
 if(![base,remaining,total,dt].every(Number.isFinite)||base<=0||remaining<=0||total<=0||dt<=0)return 0;
 const active=Math.min(dt,remaining),u0=Math.max(0,Math.min(1,1-remaining/total)),u1=Math.max(0,Math.min(1,u0+active/total));
 return base*active*(.6+.3*(u0+u1));
}
function reloadBladeStatus(slot,fallback){return slot.reloadTime>0&&slot.reloadBlade?.visible?fallback+' · LÂMINA':fallback;}
function clearReloadBlades(){if(player?.relics?.has('reloadBlade'))for(const slot of weaponSlots)if(slot.reloadBlade)delete slot.reloadBlade;}
function tickReloadBlade(slot,dt){
 const blade=slot.reloadBlade;if(!blade||state!=='playing')return;
 blade.visible=false;
 const damage=reloadBladeDamage(blade.baseDamage,slot.reloadTime,slot.reloadTotal,dt);if(!damage||!firing||!aim.active)return;
 const dx=aim.x+camera.x-player.x,dy=aim.y+camera.y-player.y,d=Math.hypot(dx,dy);if(!Number.isFinite(d)||d<=0)return;
 const angle=Math.atan2(dy,dx),origin=weaponOrigin(slot,angle),ux=dx/d,uy=dy/d;
 blade.geometry={ax:origin.x+ux*36,ay:origin.y+uy*36,bx:origin.x+ux*110,by:origin.y+uy*110,r:12,angle};blade.visible=true;
 let contact=false;
 for(const z of targets())if(z.hp>0&&segmentDistance(z.x,z.y,blade.geometry.ax,blade.geometry.ay,blade.geometry.bx,blade.geometry.by)<=z.r+12){
  const before=z.hp,shield=z.shieldHp||0;damageEnemy(z,damage,'reloadBlade',{slot:slot.index,directDamage:blade.baseDamage});if(z.hp<before||(z.shieldHp||0)<shield)contact=true;
 }
 if(contact&&clock-blade.lastCue>=.12){blade.lastCue=clock;sound('reloadBladeHit');}
}
function drawReloadBlades(){
 for(const slot of weaponSlots){const blade=slot.reloadBlade,g=blade?.geometry;if(!blade?.visible||slot.reloadTime<=0||!g)continue;
  ctx.save();ctx.translate(g.ax,g.ay);ctx.rotate(g.angle);const length=Math.hypot(g.bx-g.ax,g.by-g.ay),u=Math.max(0,Math.min(1,1-slot.reloadTime/slot.reloadTotal));
  ctx.fillStyle='#101923';ctx.fillRect(-7,-14,length+13,28);ctx.fillStyle='#4f6b7a';ctx.fillRect(-4,-10,length+7,20);ctx.strokeStyle='#e8ddc9';ctx.lineWidth=2;ctx.strokeRect(-4,-10,length+7,20);
  ctx.fillStyle='#c95f43';for(let x=2;x<length;x+=10){ctx.fillRect(x,-12,5,4);ctx.fillRect(x,8,5,4);}ctx.fillStyle=u<.5?'#3cc7f4':'#a8f1ff';ctx.fillRect(0,-3,length,6);ctx.fillStyle='#e7fcff';ctx.fillRect(length-5,-6,7,12);ctx.restore();
 }
}
function tickWeaponFire(slot,dt){
 if(firing&&slot.reloadTime===0){for(const queued of [...slot.bursts]){queued.delay-=dt;if(queued.delay<=0&&aim.active&&slot.reloadTime===0)emitProjectiles(Math.atan2(aim.y+camera.y-player.y,aim.x+camera.x-player.x),slot);}slot.bursts=slot.bursts.filter(q=>q.delay>0);}else slot.bursts=[];
 slot.cooldown=Math.max(0,slot.cooldown-dt);if(firing&&aim.active&&slot.cooldown<=0&&bullets.length<400)fireWeapon(slot);
}
function availableSkills(){return SKILLS.filter(s=>s.available());}
function renderCompendium(){
 const container=el('module-compendium');container.replaceChildren();
 const group=(title,items,kind)=>{
  const section=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('div');section.className='manual-group';summary.textContent=title+' · '+items.length;list.className='manual-list';
  for(const item of items){
   const card=document.createElement('article'),name=document.createElement('h3'),benefit=document.createElement('p'),cost=document.createElement('p'),requirement=document.createElement('p');card.setAttribute('data-module',item.id);name.textContent=item.name;benefit.textContent='VANTAGEM: '+item.benefit;cost.textContent='CUSTO: '+(item.cost||'Sem penalidade.');cost.className='manual-cost';
   requirement.textContent=kind==='skill'?(item.parent?'REQUISITO: '+(SKILLS.find(s=>s.id===item.parent)?.name||item.parent):'RAIZ · Disponível sem outro módulo.'):(kind==='relic'?'OFERTA: baú de chefe coletado na arena; só nesta partida.':kind==='blessing'?'OFERTA: níveis 3, 6 e 9; três opções aleatórias.':kind==='specialization'?'OFERTA: nível 20; combinada com as modificações das armas, numa única gambiarra.':'OFERTA: após derrotar um chefe; pode recusar.');
   const requirements=item.requirements;if(kind==='skill'&&requirements?.length>1)requirement.textContent='REQUISITOS: '+requirements.map(id=>SKILLS.find(s=>s.id===id)?.name||id).join(' + ');if(item.id==='ricochet')requirement.textContent+=' Não altera projéteis de retorno; exige ao menos uma arma sem retorno.';card.append(name,benefit,cost,requirement);list.append(card);
  }
  section.append(summary,list);container.append(section);
 };
 for(const [id,tree] of Object.entries(TREE_INFO))group(tree.category+' / '+tree.name,SKILLS.filter(s=>s.id===id||s.parent===id),'skill');
 const custom=SKILLS.filter(s=>!BASE_NORMAL.some(b=>b.id===s.id));if(custom.length)group('Módulos personalizados',custom,'skill');group('Peças raras de baú · só nesta partida',BOSS_RELICS,'relic');for(const [robot,items] of Object.entries(SPECIALIZATIONS))group('Gambiarras do Biruta / '+ROBOTS[robot].name,items,'specialization');
}
function moduleSkill(id,name,parent,benefit,cost,apply){
 return {id,name,parent,benefit,cost,describe:()=>benefit+(cost?' Custo: '+cost:''),available:()=>normalSkillAvailable(id,parent),apply:()=>{if(player.acquired.has(id))return false;player.acquired.add(id);applyRunBalance(id,apply);if(id==='sensor')player.sensorTimer=player.sensorTotal=sensorInterval();if(id==='rotors'){player.rotorPhase=0;player.rotorTime=0;player.rotorX=player.x;player.rotorY=player.y;player.rotorHits=[new WeakMap(),new WeakMap(),new WeakMap()];}player.ammo=Math.min(player.ammo,magazineSize());toast((SKILLS.find(s=>s.id===id)?.name||name)+' INSTALADO');return true;}};
}
// Independent effects still award loot and kills, but cannot trigger kill rewards.
const excludedKillSources=new Map([
 ['matrix','Matriz de Rebites'],['reloadBlade','Lâmina de Recarga'],
 ['reloadPiston','Pistão de Retorno'],['integrityPulse','Pulso de Integridade']
]);
const killRewardNote=' Não contam abates por '+[...excludedKillSources.values()].join(', ')+'.';
// Roots open related upgrades. Advanced modules require a combination of installed upgrades.
function advancedModule(id,name,requirements,benefit,cost,apply){
 const skill=moduleSkill(id,name,requirements[0],benefit,cost,apply);
 return {...skill,advanced:true,requirements,icon:requirements[0],available:()=>normalSkillAvailable(id,skill.parent,requirements)};
}
const SKILLS=[
 moduleSkill('reserveBank','BANCO DE RESERVA',null,'Proteção consumível separada: começa em 20, máximo 40. Converte 50% do excesso de cura. Dano que excede a reserva atinge a integridade.','Recarga das armas ×1,10.',()=>{player.reserveBank={value:20,max:40};player.reloadMult*=1.1;}),
 moduleSkill('shieldDrive','PONTE DE POTÊNCIA','reserveBank','Dano dos cartuchos ×1,20 enquanto o Escudo Capacitivo estiver pronto.','Exige Banco e Escudo Capacitivo. Reserva sozinha não mantém o bônus.',()=>{player.skills.shieldDrive=1;}),
 moduleSkill('cleanCircuit','CIRCUITO PRESERVADO','reserveBank','Dano dos cartuchos +10% após 15 s sem impactos; +20% após 30 s, máximo.','Qualquer impacto aceito, inclusive absorvido, zera a sequência.',()=>{player.skills.cleanCircuit=1;player.cleanCircuitElapsed=0;}),
 moduleSkill('pulseRecovery','RETORNO DE VARREDURA','reserveBank','Abate direto do sensor repõe 4 de reserva e antecipa em 8 s o Escudo Capacitivo descarregado.','Exige Banco e Sensor. Até 3 abates beneficiados por pulso; estados transmitidos não contam.',()=>{player.skills.pulseRecovery=1;}),
 moduleSkill('rotors','ROTORES DE SUCATA',null,'Dois discos orbitam o robô e causam 55% do dano direto por contato. Cada disco acerta o mesmo alvo no máximo uma vez por volta.','Dano direto ×0,9. Suporte não ativa efeitos de bala.',()=>{player.skills.rotors=1;player.damage*=.9;}),
 moduleSkill('rotorThird','TERCEIRO ROTOR','rotors','Acrescenta um disco orbital; máximo três.','Dano dos rotores ÷1,25.',()=>{player.skills.rotorThird=1;player.rotorDamageMult/=1.25;}),
 moduleSkill('rotorReach','BRAÇOS MAGNÉTICOS','rotors','Raio da órbita ×1,5. A faixa de contato se afasta do robô.','Duração de cada volta ×1,25.',()=>{player.rotorRange*=1.5;player.rotorPeriodMult*=1.25;}),
 moduleSkill('rotorDrive','TRANSMISSÃO ACELERADA','rotors','Duração de cada volta ×0,65.','Dano dos rotores ×0,8.',()=>{player.rotorPeriodMult*=.65;player.rotorDamageMult*=.8;}),
 moduleSkill('sensor','SENSOR DE VARREDURA',null,'Pulso a cada 3 s atinge inimigos em raio 170; dano de 35% da base da arma. Sem munição ou mira automática da arma.','Tempo de recarga da arma ×1,15.',()=>{player.skills.sensor=1;player.reloadMult*=1.15;}),
 moduleSkill('sensorRange','LENTE DE VARREDURA','sensor','Alcance do sensor ×1,5.','Intervalo do sensor ×1,2. Não reinicia a carga em andamento.',()=>{player.sensorRange*=1.5;player.sensorIntervalMult*=1.2;}),
 moduleSkill('sensorRelay','RELÉ DE ESTADOS','sensor','O pulso transmite queimadura e resfriamento adquiridos ou intrínsecos da arma.','Dano do sensor ÷1,25. Não transmite corrosão, descarga, explosão, crítico ou empurrão.',()=>{player.skills.sensorRelay=1;player.sensorDamageMult/=1.25;}),
 moduleSkill('sensorLock','LEITURA DE PONTO FRACO','sensor','Sobreviventes do pulso ficam expostos por 2 s: tiros manuais causam +25% de dano.','Dano do sensor ×0,75. Escudos bloqueiam a exposição; não acumula.',()=>{player.skills.sensorLock=1;player.sensorDamageMult*=.75;}),
 moduleSkill('corrosion','REVESTIMENTO CORROSIVO',null,'Impactos marcam sobreviventes: após 2 s, causam novamente o dano da bala. Uma carga por alvo; sem renovar ou acumular.','Dano direto ×0,85. Escudos bloqueiam a aplicação.',()=>{player.skills.corrosion=1;player.damage*=.85;}),
 moduleSkill('corrosionFuse','INICIADOR RÁPIDO','corrosion','Prazo das novas cargas ×0,5.','Dano das novas cargas ×0,75.',()=>{player.corrosionDelayMult*=.5;player.corrosionDamageMult*=.75;}),
 moduleSkill('corrosionBloom','RESPINGO REAGENTE','corrosion','Morte de um alvo com carga primária transfere metade da carga a até dois vizinhos próximos.','Recarga ×1,15. Cargas transferidas não se propagam; escudos bloqueiam o respingo.',()=>{player.skills.corrosionBloom=1;player.reloadMult*=1.15;}),
 moduleSkill('corrosionCatalyst','CATALISADOR TÉRMICO','corrosion','Detonação corrosiva causa +50% de dano se o alvo ainda estiver queimando ou resfriado.','Dano direto ÷1,15. Fogo e gelo não acumulam este bônus.',()=>{player.skills.corrosionCatalyst=1;player.damage/=1.15;}),
 moduleSkill('damage','ALTO IMPACTO',null,'Dano ×2.','',boostDamage),
 moduleSkill('bossHunter','CAÇA-TITÃS','damage','Dano contra chefe ×3. Derrotar um chefe recupera mais20 de integridade.','Alcance dos projéteis ÷1,5.',()=>{player.skills.bossHunter=1;player.projectileLife/=1.5;}),
 moduleSkill('finisher','FINALIZADOR','damage','Dano ×3 contra alvos com até um terço da vida.','Velocidade das balas ÷1,5.',()=>{player.skills.finisher=1;player.projectileSpeed/=1.5;}),
 moduleSkill('crit','QUINTO IMPACTO','damage','Cada quinto disparo causa dano ×3.','Capacidade do carregador ÷1,25 (mínimo 1).',()=>{player.skills.crit=1;player.magazineMult/=1.25;player.ammo=Math.min(player.ammo,magazineSize());}),
 moduleSkill('rate','OVERDRIVE',null,'Cadência ×3.','',()=>{player.rateStacks++;player.rate/=3;}),
 moduleSkill('extra','CÂMARA DUPLA','rate','Projéteis por disparo ×2.','Dispersão ×1,5 e alcance ÷1,5.',()=>{player.projectileMult*=2;player.spreadMult*=1.5;player.projectileLife/=1.5;}),
 moduleSkill('ricochet','MUNIÇÃO RICOCHETE','rate','Cada bala busca um alvo adicional após esgotar perfuração.','Não combina com disco.',()=>{player.skills.ricochet=1;}),
 moduleSkill('range','PROPULSÃO BALÍSTICA','rate','Alcance dos projéteis ×3.','Tamanho das balas ÷1,25.',()=>{player.projectileLife*=3;player.projectileSize/=1.25;}),
 moduleSkill('armor','BLINDAGEM REFORÇADA',null,'Reduz 2 de dano por golpe; mínimo recebido 1.','Velocidade de movimento dividida por 1,25.',()=>{player.skills.armor=1;player.armor+=2;player.speed/=1.25;}),
 moduleSkill('titan','CHASSI TITÂNICO','armor','Vida máxima e atual ×3. Com Blindagem Reforçada, converte3% da vida máxima em dano por projétil, limitado a75% do dano direto.','Velocidade ÷1,5 e tempo de recarga ×1,5.',()=>{player.maxHp*=3;player.hp*=3;player.speed/=1.5;player.reloadMult*=1.5;}),
 moduleSkill('salvage','BATERIA DE SUCATA','armor','A cada 20 zumbis mortos, recupera uma bateria (20 de vida).'+killRewardNote,'Alcance de coleta ÷1,25. Não ultrapassa a vida máxima.',()=>{player.skills.salvage=1;player.killCounter=0;player.magnet/=1.25;}),
 moduleSkill('regen','OFICINA ESTACIONÁRIA','armor','Após 3 s parado, recupera 2 de vida por segundo.','Dano das balas ÷1,25. Mover interrompe o reparo.',()=>{player.skills.regen=1;player.damage/=1.25;}),
 moduleSkill('magnet','CAMPO MAGNÉTICO',null,'Alcance de coleta ×3.','',()=>{player.magnet*=3;}),
 moduleSkill('xp','PROCESSADOR DE EXPERIÊNCIA','magnet','Experiência por núcleo ×2.','',()=>{player.skills.xp=1;}),
 moduleSkill('repair','MANUTENÇÃO NA RECARGA','magnet','Recargas recuperam até5 de vida proporcionalmente à munição reposta.','Tempo de recarga ×1,25. Só funciona após gastar munição.',()=>{player.skills.repair=1;player.reloadMult*=1.25;}),
 moduleSkill('killAmmo','DEPÓSITO AMPLIADO','magnet','Capacidade do carregador ×3; a cada 10 mortes, devolve uma munição. Não repõe munição ao instalar.'+killRewardNote,'',()=>{player.skills.killAmmo=1;player.magazineMult*=3;player.ammoKills=0;}),
 moduleSkill('burn','MUNIÇÃO INCENDIÁRIA',null,'Impactos queimam por 3 s: metade do dano da bala por segundo. Em armas incendiárias, a queimadura ganha mais25%.','Alcance dos projéteis ÷1,25.',()=>{player.skills.burn=1;player.projectileLife/=1.25;}),
 moduleSkill('thermal','CHOQUE TÉRMICO','burn','Queimadura causa dano ×3 enquanto o alvo está resfriado.','Dano direto das balas ÷1,5. Exige resfriar o alvo.',()=>{player.skills.thermal=1;player.damage/=1.5;}),
 moduleSkill('ignition','FORNALHA','burn','Duração da queimadura ×3.','',()=>{player.skills.ignition=1;}),
 moduleSkill('afterburn','COMBUSTÃO CONCENTRADA','burn','Dano da queimadura ×3.','',()=>{player.skills.afterburn=1;}),
 moduleSkill('freeze','NÚCLEO CRIOGÊNICO',null,'Impactos deixam o movimento inimigo ÷2 por 2 s; em armas criogênicas, dura3 s.','Velocidade dos projéteis ÷1,25.',()=>{player.skills.freeze=1;player.projectileSpeed/=1.25;}),
 moduleSkill('pierce','PERFURAÇÃO','freeze','Projéteis atravessam dois alvos adicionais.','',()=>{player.skills.pierce=1;}),
 moduleSkill('knock','IMPACTO CINÉTICO','freeze','Empurra uma distância curta; chefes recebem um quarto do empurrão.','',()=>{player.skills.knock=1;}),
 moduleSkill('coldReload','RECARGA GLACIAL','freeze','Ao terminar uma recarga, resfria alvos em uma área média por 4 s.','Tempo de recarga ×1,5.',()=>{player.skills.coldReload=1;player.reloadMult*=1.5;}),
 moduleSkill('shock','DESCARGA',null,'Impactos atingem outro alvo com metade do dano; perfuração amplia para três. Em armas elétricas, soma os alvos e aumenta o dano elétrico em25%.','Dano direto das balas ÷1,5.',()=>{player.skills.shock=1;player.damage/=1.5;}),
 moduleSkill('conductivity','CONDUTIVIDADE','shock','Alcance elétrico ×3.','Alcance dos projéteis ÷1,5.',()=>{player.skills.conductivity=1;player.projectileLife/=1.5;}),
 moduleSkill('stun','CURTO-CIRCUITO','shock','Descargas param movimento por 1 s; chefe por um quarto de segundo.','Não cancela ataques.',()=>{player.skills.stun=1;}),
 moduleSkill('shield','ESCUDO CAPACITIVO','shock','Absorve um impacto e recarrega em 120 s de combate.','Velocidade de movimento ÷1,5.',()=>{player.skills.shield=1;player.shieldReady=true;player.speed/=1.5;}),
 moduleSkill('dash','PROPULSOR AUXILIAR',null,'ESPAÇO: avanço de 0,15 s com velocidade ×3. Recarga 4 s.','Não concede invulnerabilidade.',()=>{player.skills.dash=1;}),
 moduleSkill('speed','PERNAS HIDRÁULICAS','dash','Velocidade de movimento ×2.','Vida máxima e atual ÷1,5; mínimo 1.',()=>{player.speed*=2;player.maxHp=Math.max(1,player.maxHp/1.5);player.hp=Math.max(1,player.hp/1.5);}),
 moduleSkill('grace','ISOLAMENTO DE IMPACTO','dash','Proteção normal após sofrer dano ×2.','Capacidade do carregador ÷1,25 (mínimo 1).',()=>{player.skills.grace=1;player.magazineMult/=1.25;player.ammo=Math.min(player.ammo,magazineSize());}),
 moduleSkill('emergency','RESERVA DE EMERGÊNCIA','dash','Ao sobreviver a dano, ganha 3 s de proteção. Recarga 120 s de combate.','Alcance de coleta ÷1,25. Não ressuscita.',()=>{player.skills.emergency=1;player.magnet/=1.25;}),
 moduleSkill('blast','CARGA EXPLOSIVA',null,'Cada impacto cria uma explosão pequena, causando metade do dano a outros alvos. Em armas explosivas, aumenta o dano da explosão em25%.','Tempo de recarga ×1,5.',()=>{player.skills.blast=1;player.reloadMult*=1.5;}),
 moduleSkill('blastRadius','ONDA EXPANDIDA','blast','Raio das explosões ×2.','Dano direto das balas ÷1,5.',()=>{player.skills.blastRadius=1;player.damage/=1.5;}),
 moduleSkill('retaliation','PULSO DE RETALIAÇÃO','blast','Ao sobreviver a dano, cria uma explosão média com dano ×3. Recarga 120 s.','Vida máxima e atual ÷1,5; mínimo 1.',()=>{player.skills.retaliation=1;player.maxHp=Math.max(1,player.maxHp/1.5);player.hp=Math.max(1,player.hp/1.5);}),
 moduleSkill('overload','SOBRECARGA REATIVA','blast','Ao sobreviver a dano, ganha cadência ×3 por 6 s. Recarga 120 s de combate.','Tempo de recarga da arma ×1,5.',()=>{player.skills.overload=1;player.reloadMult*=1.5;})
,
 moduleSkill('drones','DRONE DE APOIO',null,'Acrescenta um drone; máximo3. Cada drone causa25% do dano direto a cada0,8s, no alcance320px.','',()=>{player.skills.drones=1;}),
 moduleSkill('dronePair','DUPLA DE APOIO','drones','Acrescenta um drone; máximo3 incluindo o drone do ENXA.','Dano direto ÷1,15.',()=>{player.skills.dronePair=1;player.damage/=1.15;}),
 moduleSkill('droneOverclock','ROTORES ACELERADOS','drones','Intervalo de ataque dos drones ×0,7; mínimo0,35s.','Alcance dos drones ÷1,15.',()=>{player.droneRateMult*=.7;player.droneRange/=1.15;}),
 moduleSkill('droneArc','ARCO DE APOIO','drones','Ataque do drone atinge um segundo alvo a até160px por metade do dano.','Dano dos drones ÷1,2.',()=>{player.skills.droneArc=1;player.droneDamageMult/=1.2;}),
 advancedModule("emberSpread","FRENTE DE BRASAS",["burn","ignition","afterburn"],"Quando um inimigo em chamas morre, até dois alvos próximos recebem metade da queimadura por 2 s. O fogo transferido não se espalha.","",()=>{player.skills.emberSpread=1;}),
 advancedModule("siegeMount","FIXAÇÃO DE CERCO",["armor","regen","extra"],"Após 0,6 s parado, cada cartucho lança um projétil extra. Movimento ou impulso desarma o bônus.","Velocidade de movimento −20%.",()=>{player.skills.siegeMount=1;player.speed*=.8;}),
 advancedModule("fieldScavenge","COLETA EM MARCHA",["magnet","xp","speed"],"Coletar XP em movimento devolve 1 cartucho a uma arma fora de recarga com espaço no carregador. Intervalo global de 1,25 s.","",()=>{player.skills.fieldScavenge=1;player.fieldScavengeReady=0;}),
 advancedModule("rapidCycle","MECANISMO DE CICLO CURTO",["magnet","repair","killAmmo"],"Tempo de recarga ×0,68. Favorece efeitos que ativam ao recarregar ou gastar o último cartucho.","Capacidade do carregador ×0,65.",()=>{player.reloadMult*=.68;player.magazineMult*=.65;}),
 advancedModule("targetRelay","TELEMETRIA DE APOIO",["drones","droneArc","sensorLock"],"Drones causam +35% de dano. O sensor destaca alvos para o tiro manual.","",()=>{player.droneDamageMult*=1.35;}),
 advancedModule("reinforcedReserve","RESERVA BLINDADA",["reserveBank","cleanCircuit","armor"],"Integridade atual e máxima ×1,18. Armadura +1.","",()=>{player.maxHp*=1.18;player.hp*=1.18;player.armor+=1;}),
 advancedModule("heavyBore","CALIBRE DE RUPTURA",["damage","bossHunter","finisher"],"Dano ×1,25 e velocidade de projétil ×1,5.","",()=>{player.damage*=1.25;player.projectileSpeed*=1.5;}),
 advancedModule("cryoBurst","ESTILHAÇO GLACIAL",["freeze","pierce","coldReload"],"Tiros que eliminam um alvo resfriado causam uma explosão que resfria inimigos próximos por 1,5 s.","",()=>{player.skills.cryoBurst=1;}),
 advancedModule("rotorCoil","BOBINA ORBITAL",["rotors","rotorReach","rotorDrive"],"Dano dos rotores ×1,35 e duração de cada volta ×0,85.","",()=>{player.rotorDamageMult*=1.35;player.rotorPeriodMult*=.85;}),
 advancedModule("blastCascade","CÂMARA DE FRAGMENTAÇÃO",["blast","blastRadius","retaliation"],"Tamanho dos projéteis ×1,35. Dano direto ×1,2.","",()=>{player.projectileSize*=1.35;player.damage*=1.2;}),
 advancedModule("conductiveFeed","ALIMENTAÇÃO CONDUTIVA",["shock","stun","conductivity"],"Descargas causam +25% de dano.","",()=>{player.skills.conductiveFeed=1;}),
 advancedModule("reagentPressure","PRESSÃO DE REAGENTE",["corrosion","corrosionFuse","corrosionCatalyst"],"Dano das cargas corrosivas ×1,35.","",()=>{player.corrosionDamageMult*=1.35;}),
 advancedModule("scanFocus","FOCO DE VARREDURA",["sensor","sensorRange","sensorLock"],"Intervalo do sensor ×0,8 e dano do sensor ×1,3.","",()=>{player.sensorIntervalMult*=.8;player.sensorDamageMult*=1.3;}),
 advancedModule("lightFrame","ESTRUTURA ALIVIADA",["dash","speed","grace"],"Velocidade de movimento ×1,15 e alcance de coleta ×1,25.","",()=>{player.speed*=1.15;player.magnet*=1.25;}),
 advancedModule("sustainedFire","CICLO DE ALIMENTAÇÃO",["rate","range","extra"],"Capacidade do carregador ×1,25 e tempo de recarga ×0,85.","",()=>{player.magazineMult*=1.25;player.reloadMult*=.85;})
];

const BASE_NORMAL=SKILLS.map(s=>({...s})),BASE_BLESSINGS=GAMBARRAS,BASE_EXPERIMENTS=BOSS_EXPERIMENTS,BASE_SPECIALIZATIONS=SPECIALIZATIONS;
let runBalance=null;
function applyRunBalance(id,callback){
 const before=Object.fromEntries(WEAPON_STAT_FIELDS.map(key=>[key,player[key]]));
 const result=window.ScrewBalance&&runBalance?window.ScrewBalance.apply(id,player,callback):callback();
 if(result!==false)for(const slot of weaponSlots.slice(1)){
  if(window.ScrewBalance&&runBalance)window.ScrewBalance.applyWeapon(id,slot);
  else for(const key of WEAPON_STAT_FIELDS)if(before[key]!==0)slot[key]*=player[key]/before[key];
 }
 for(const slot of weaponSlots)slot.ammo=Math.min(slot.ammo,magazineSize(slot));return result;
}
function normalSkillAvailable(id,parent,requirements=null){const config=runBalance?.find(s=>s.id===id),fallback=id==='shieldDrive'?['reserveBank','shield']:id==='pulseRecovery'?['reserveBank','sensor']:(parent?[parent]:[]);return !player.acquired.has(id)&&(!runBalance||!!config&&config.enabled!==false&&level>=config.unlockLevel)&&(config?.prerequisites||requirements||fallback).every(p=>player.acquired.has(p))&&(id!=='ricochet'||weaponSlots.some(slot=>!slot.weapon.returning));}
function configureRunBalance(){
 if(!window.ScrewBalance)return;runBalance=window.ScrewBalance.snapshot();const current=new Map(runBalance.filter(s=>s.enabled!==false).map(s=>[s.id,s]));
 const decorate=(base)=>{const item=current.get(base.id);if(!item)return null;const text=window.ScrewBalance.describe(item,base);return {...base,...text,name:item.name,parent:base.requirements?.[0]||item.prerequisites[0]||null,requirements:item.prerequisites,describe:()=>text.benefit+' '+text.cost};};
 const normals=BASE_NORMAL.map(decorate).filter(Boolean);for(const item of current.values())if(item.type==='Normal'&&!BASE_NORMAL.some(s=>s.id===item.id)){const text=window.ScrewBalance.describe(item,null);normals.push({...moduleSkill(item.id,item.name,item.prerequisites[0]||null,text.benefit,text.cost,()=>{}),icon:'magnet'});}
 SKILLS.splice(0,SKILLS.length,...normals);GAMBARRAS=BASE_BLESSINGS.map(decorate).filter(Boolean);BOSS_EXPERIMENTS=BASE_EXPERIMENTS.map(decorate).filter(Boolean);SPECIALIZATIONS=Object.fromEntries(Object.entries(BASE_SPECIALIZATIONS).map(([robot,items])=>[robot,items.map(decorate).filter(Boolean)]));
}
function skillTreeInfo(skill){const root=skill.parent?SKILLS.find(s=>s.id===skill.parent):skill;return TREE_INFO[root?.id]||{name:runBalance?.find(s=>s.id===skill.id)?.tree||'Módulos personalizados',category:'Personalizado'};}

function chooseSkill(id,version){
 if(!['upgrade','reward'].includes(state)||version!==offerVersion)return false;
 const skill=offeredSkills.find(s=>s.id===id);if(!skill)return false;
 if(!skill.available())return false;const before=new Set(activeSynergies());skill.apply();sound("upgrade");upgradeFlash=1;
 for(const text of activeSynergies())if(!before.has(text))toast('SINERGIA: '+text,'#ffd27c');
 offerVersion++;state='playing';el('overlay').hidden=true;clearInput();updateHUD();applyUpgradeBreather();return true;
}
function chooseBlessing(id,version){return false;}
function chooseExperiment(id,version){return false;}
function declineExperiment(version){return false;}
function chooseRelic(id,version){
 if(state!=='relic'||version!==offerVersion||player.relics.has(id))return false;
 const item=offeredRelics.find(r=>r.id===id);if(!item||!item.eligible())return false;
 item.apply();player.relics.add(id);sound('upgrade');upgradeFlash=1;offerVersion++;clearInput();state='playing';el('overlay').hidden=true;toast(item.name+' INSTALADA','#ffd27c');updateHUD();el('pause').focus();applyUpgradeBreather();return true;
}
function declineRelic(version){
 if(state!=='relic'||version!==offerVersion)return false;
 offerVersion++;clearInput();state='playing';el('overlay').hidden=true;updateHUD();el('pause').focus();return true;
}
function offerBossRelic(chest){
 const candidates=BOSS_RELICS.filter(r=>!player.relics.has(r.id)&&r.eligible());
 if(!candidates.length){upgrade('boss');return;}
 // Prefer hardware that fits the equipped weapon/support; retain a universal alternative.
 const specific=candidates.filter(r=>!['feedServo','reactorHeart','overclockCore','fieldCollimator','ruptureChamber','rivetMatrix','reloadBlade','reloadPiston','integrityPulse','compactFeed','vitalGrowth'].includes(r.id)),general=candidates.filter(r=>['feedServo','reactorHeart','overclockCore','fieldCollimator','ruptureChamber','rivetMatrix','reloadBlade','reloadPiston','integrityPulse','compactFeed','vitalGrowth'].includes(r.id));
 for(const pool of [specific,general])for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 offeredRelics=[...specific.slice(0,2),...general,...specific.slice(2)].slice(0,3);
 state='relic';offerSource='boss-chest';show('PEÇA RARA / '+chest.bossName,'Escolha uma peça exclusiva do baú. Favorece sua build e dura até o fim desta partida. Consulte o ganho e o custo de cada peça; não é salva na garagem.','');const version=++offerVersion;
 for(const [i,item] of offeredRelics.entries()){
  const card=document.createElement('button'),icon=document.createElement('img'),category=document.createElement('span'),title=document.createElement('strong'),benefit=document.createElement('span'),duration=document.createElement('span'),action=document.createElement('span');
  card.className='upgrade-card boss-experiment-card';card.setAttribute('data-relic',item.id);icon.src='assets/skills/'+item.icon+'.svg';icon.alt='';icon.width=80;icon.height=80;icon.className='skill-icon';category.className='skill-category';category.textContent='PEÇA RARA DE CHEFE';title.textContent=item.name;benefit.className='skill-benefit';benefit.textContent=item.benefit;duration.className='skill-cost';duration.textContent=(item.cost?'CUSTO: '+item.cost:'SEM PENALIDADE')+' · SÓ NESTA PARTIDA';action.className='skill-action';action.textContent='['+(i+1)+'] INSTALAR PEÇA →';card.append(category,icon,title,benefit,duration,action);card.onclick=()=>chooseRelic(item.id,version);el('choices').append(card);
 }
 const skip=document.createElement('button');skip.className='skip-upgrade';skip.textContent='CONTINUAR SEM PEÇA [R]';skip.onclick=()=>declineRelic(version);el('choices').append(skip);el('choices').children[0]?.focus();
}
function offerExperiment(){upgrade('boss');return true;}
function offerBlessing(){return false;}
let offeredSkills=[],rerollsRemaining=1;
function canRerollUpgrade(){return state==='upgrade'&&rerollsRemaining>0&&offeredSkills.length>0&&availableSkills().filter(s=>!offeredSkills.some(old=>old.id===s.id)).length>=offeredSkills.length;}
function rerollUpgrade(version){
 if(version!==offerVersion||!canRerollUpgrade())return false;
 const excluded=offeredSkills.map(s=>s.id);rerollsRemaining--;upgrade('level',excluded);return true;
}
let previewedSkill=null;
function previewSkill(id,version){
 if(!['upgrade','reward'].includes(state)||version!==offerVersion)return false;const skill=offeredSkills.find(s=>s.id===id);if(!skill)return false;previewedSkill=id;
 for(const button of el('module-options').children)button.setAttribute('aria-pressed',String(button['skillId']===id));
 const panel=el('module-detail');panel.replaceChildren();const copy=document.createElement('div'),title=document.createElement('h3'),benefit=document.createElement('p'),cost=document.createElement('p');copy.className='module-copy';title.textContent=skill.name;benefit.className='module-benefit';benefit.textContent=skill.benefit;cost.className='module-cost';cost.textContent='CUSTO: '+(skill.cost||'Sem penalidade.');copy.append(title,benefit,cost);
 const root=SKILLS.find(s=>s.id===skill.parent)||skill,evolutions=document.createElement('div'),heading=document.createElement('h4');evolutions.className='module-evolutions';heading.textContent='ÁRVORE / '+skillTreeInfo(skill).name;evolutions.append(heading);
 for(const node of [root,...SKILLS.filter(s=>s.parent===root.id)]){const branch=document.createElement('div'),icon=document.createElement('img'),name=document.createElement('strong'),note=document.createElement('span');branch.className='module-branch';icon.src='assets/skills/'+(node.icon||node.id)+'.svg';icon.alt='';icon.width=36;icon.height=36;name.textContent=node.name;note.textContent=(player.acquired.has(node.id)?'INSTALADO':node.id===skill.id?'EM ANÁLISE':node.parent?((node.advanced?'MÓDULO AVANÇADO · REQUER ':'EVOLUÇÃO · REQUER ')+(node.requirements||[node.parent]).map(id=>SKILLS.find(s=>s.id===id)?.name||id).join(' + ')):'RAIZ')+' · '+node.benefit+(node.cost?' Custo: '+node.cost:'');branch.append(icon,name,note);evolutions.append(branch);}
 panel.append(copy,evolutions);el('confirm-upgrade').textContent='INSTALAR '+skill.name+' [ENTER]';el('confirm-upgrade').onclick=()=>chooseSkill(id,version);return true;
}
function upgrade(source='level',excluded=[]){
 if(source==='level'&&!excluded.length)rerollsRemaining=1;
 offerSource=source;state=source==='boss'?'reward':'upgrade';clearInput();show(source==='boss'?'ESPÓLIO DE '+(boss?.name||'CHEFE'):'OFICINA DE CAMPO',source==='boss'?'Analise o módulo de recompensa antes de instalar.':'Selecione para analisar. Veja vantagem, custo e evoluções. Confirme para instalar. 1–3 seleciona · ENTER instala.','');
 const candidates=availableSkills().filter(s=>!excluded.includes(s.id));for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
 // Keep a completed route visible among the three choices.
 const advanced=candidates.findIndex(skill=>skill.advanced);
 if(advanced>2)candidates.splice(2,0,candidates.splice(advanced,1)[0]);
 offeredSkills=candidates.slice(0,3);const version=++offerVersion;el('module-workbench').hidden=!offeredSkills.length;el('module-options').replaceChildren();previewedSkill=null;
 for(const [index,skill] of offeredSkills.entries()){const button=document.createElement('button'),icon=document.createElement('img'),name=document.createElement('strong'),key=document.createElement('small');button.className='module-option';button.skillId=skill.id;button.setAttribute('data-skill',skill.id);button.setAttribute('aria-pressed','false');icon.src='assets/skills/'+(skill.icon||skill.id)+'.svg';icon.alt='';icon.width=56;icon.height=56;name.textContent=skill.name;key.textContent='['+(index+1)+'] ANALISAR';button.append(icon,name,key);button.onclick=()=>previewSkill(skill.id,version);el('module-options').append(button);}
 if(offeredSkills.length)previewSkill(offeredSkills[0].id,version);
 if(source==='level'){const reroll=document.createElement('button');reroll.className='reroll-upgrade';reroll.setAttribute('aria-keyshortcuts','Q');reroll.disabled=!canRerollUpgrade();reroll.textContent=rerollsRemaining>0?(reroll.disabled?'SEM OUTRAS OPÇÕES SUFICIENTES':'RENOVAR OPÇÕES [Q] · 1 CARGA NESTE NÍVEL'):'RENOVAÇÃO USADA · 0 CARGAS';reroll.onclick=()=>rerollUpgrade(version);el('choices').append(reroll);}
 const skip=document.createElement('button');skip.className='skip-upgrade';skip.textContent='CONTINUAR SEM MELHORIA';skip.onclick=()=>{if(version!==offerVersion||!['upgrade','reward'].includes(state))return;offerVersion++;clearInput();state='playing';el('overlay').hidden=true;updateHUD();};el('choices').append(skip);if(offeredSkills.length)el('module-options').children[0]?.focus();else skip.focus();
}
function createEnemy(x,y,type='chaser'){
 const scale=1+clock/300,baseHp=Math.round(24*scale),baseSpeed=random(HORDE.minSpeed,HORDE.maxSpeed)+Math.min(24,clock/90),variant=Math.floor(terrainNoise(Math.round(x),Math.round(y),1703)*ZOMBIE_VARIANTS.length);
 if(type==='shieldPolice')return {x,y,hp:baseHp,maxHp:baseHp,speed:baseSpeed*.9,r:15,variant,hit:0,enemyType:type,shieldHp:100,policePhase:'shielded',minionBadge:'ESCUDO 100',minionColor:'#88d9ff'};
 if(type==='expolice')return {x,y,hp:Math.round(baseHp*.8),maxHp:Math.round(baseHp*.8),speed:baseSpeed*.9,r:13,variant,hit:0,enemyType:type,minionBadge:'EX-POLICIAL',minionColor:'#e7bc72',shotCooldown:random(.8,1.5)};
 if(type==='heavy')return {x,y,hp:baseHp*3,maxHp:baseHp*3,speed:baseSpeed*.68,r:23,variant:2,hit:0,enemyType:type,heavy:true,minionBadge:'PERSEGUIDOR',minionColor:'#d49b54'};
 return {x,y,hp:baseHp,maxHp:baseHp,speed:baseSpeed,r:random(11,16),variant,hit:0,enemyType:'chaser'};
}
function spawnBossMinions(owner){
 const spec=BOSS_MINIONS[owner.id];if(!spec)return 0;
 const count=spec.count,start=Object.keys(BOSS_MINIONS).indexOf(owner.id)*Math.PI/6+(owner.cycle%6)*Math.PI/12;
 for(let i=0;i<count;i++){
  const angle=start+i*Math.PI*2/count,minion=createEnemy(owner.x+Math.cos(angle)*82,owner.y+Math.sin(angle)*82),scale=1+(owner.cycle||0)*.35;
  Object.assign(minion,{hp:Math.round(spec.hp*scale),maxHp:Math.round(spec.hp*scale),speed:spec.speed*(1+(owner.cycle||0)*.05),r:spec.r,variant:spec.variant,minionType:spec.type,minionOwner:owner.id,minionName:spec.title,minionBadge:spec.badge,minionColor:spec.color,shotCooldown:random(.5,1.5)});
  enemies.push(minion);
 }
 return count;
}
function fireBossMinion(minion,fan=0){
 if(hostile.length>=200)return;
 const dx=player.x-minion.x,dy=player.y-minion.y,angle=Math.atan2(dy,dx),count=fan?3:1;
 for(let i=0;i<count&&hostile.length<200;i++){
  const offset=fan?(i-1)*.2:0,a=angle+offset,speed=minion.minionType==='conductor'?190:240;
  hostile.push({x:minion.x,y:minion.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:2.4,r:5,damage:minion.minionType==='conductor'?6:8,color:minion.minionColor,source:'boss-minion'});
 }
}
function fireCommonShooter(shooter){
 if(hostile.length>=200)return;
 const angle=Math.atan2(player.y-shooter.y,player.x-shooter.x),speed=210;
 hostile.push({x:shooter.x,y:shooter.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:2.6,r:5,damage:8,color:shooter.minionColor,source:'common-ranged'});
}
function waveRadius(){return Math.max(...[camera.x,camera.x+width].flatMap(x=>[camera.y,camera.y+height].map(y=>Math.hypot(x-player.x,y-player.y))))+96;}
function isPolice(z){return z.enemyType==='expolice'||z.enemyType==='shieldPolice';}
function preparePoliceCharge(z){const dx=player.x-z.x,dy=player.y-z.y,d=Math.hypot(dx,dy);z.policePhase='aim';z.chargeTimer=.7;z.chargeDx=d?dx/d:1;z.chargeDy=d?dy/d:0;z.chargeRemaining=Math.min(240,d);z.minionBadge='INVESTIDA';z.minionColor='#ffb66c';}
function checkEnemyContact(z,oldX,oldY){
 if(segmentDistance(player.x,player.y,oldX,oldY,z.x,z.y)<z.r+14)hurtPlayer(12,z.x,z.y);
}
function tickPoliceCharge(z,dt){
 const factor=z.stunTime>0?0:z.slowTime>0?.5:1;
 if(z.policePhase==='aim'){z.chargeTimer-=dt*factor;if(z.chargeTimer<=0)z.policePhase='charge';return;}
 const travel=Math.min(z.chargeRemaining,340*dt*factor);z.x+=z.chargeDx*travel;z.y+=z.chargeDy*travel;z.chargeRemaining=Math.max(0,z.chargeRemaining-travel);
 if(z.chargeRemaining<=0)preparePoliceCharge(z);
}
function spawnCircularWave(capacity){
 const count=Math.min(HORDE.waveSize,capacity),radius=waveRadius(),start=random(0,Math.PI*2),wave=commonWaveIndex,types=Array(count).fill('chaser');
 if(count===HORDE.waveSize)commonWaveIndex++;
 if(policeUnlocked)for(let i=0;i<Math.floor(count/3);i++)types[i]=(wave+i)%2?'shieldPolice':'expolice';
 if(count===HORDE.waveSize&&clock>=900&&wave%3===2)types[count-1]='heavy';
 for(let i=0;i<count;i++){const angle=start+i*Math.PI*2/count,z=createEnemy(player.x+Math.cos(angle)*radius,player.y+Math.sin(angle)*radius,types[i]);enemies.push(z);}
}
function hordePopulationLimit(){return Math.min(HORDE_DIRECTOR.maxCap,HORDE_DIRECTOR.initialCap+Math.floor(clock/60)*HORDE_DIRECTOR.capPerMinute);}
function tickHordeDirector(dt){
 spawn-=dt;hordeDirector.cooldown=Math.max(0,hordeDirector.cooldown-dt);
 if(hordeDirector.cooldown>0&&spawn>0)return;
 const common=enemies.filter(z=>z.hp>0&&!z.minionOwner&&!z.minionType),limit=hordePopulationLimit(),radius=waveRadius();
 const nearby=common.filter(z=>Math.hypot(z.x-player.x,z.y-player.y)<radius*1.35).length;
 const moved=Math.hypot(player.x-hordeDirector.x,player.y-hordeDirector.y)>=HORDE_DIRECTOR.moveTrigger;
 const cleared=kills-hordeDirector.lastKills>=HORDE_DIRECTOR.killTrigger;
 const reason=cleared?'kills':moved&&nearby<Math.min(limit,30+Math.floor(clock/60)*3)?'travel':spawn<=0?'timer':null;
 if(!reason)return;
 const capacity=Math.min(HORDE.waveSize,Math.max(0,limit-common.length));
 if(capacity>0)spawnCircularWave(capacity);
 // Move existing distant pursuers to the new region: preserve HP, shields and rewards.
 // Both endpoints are outside view; never erase a living enemy or award a free kill.
 let relocated=0;
 if(reason==='travel'){
  const far=common.filter(z=>Math.hypot(z.x-player.x,z.y-player.y)>radius*HORDE_DIRECTOR.farMultiplier&&
   (z.x+60<camera.x||z.x-60>camera.x+width||z.y+60<camera.y||z.y-60>camera.y+height));
  const start=random(0,Math.PI*2);
  for(const z of far.slice(0,Math.max(0,HORDE.waveSize-capacity))){const angle=start+relocated*Math.PI*2/HORDE.waveSize;z.x=player.x+Math.cos(angle)*radius;z.y=player.y+Math.sin(angle)*radius;relocated++;}
 }
 spawn=Math.max(3.5,HORDE.interval-clock*HORDE.ramp);hordeDirector.cooldown=HORDE_DIRECTOR.minCooldown;
 hordeDirector.lastKills=kills;hordeDirector.x=player.x;hordeDirector.y=player.y;hordeDirector.lastReason=reason;
}
function bossTime(index){return index<BOSS_SCHEDULE.length?BOSS_SCHEDULE[index].at:BOSS_SCHEDULE.at(-1).at+180*(index-BOSS_SCHEDULE.length+1);}
function spawnBoss(){
 if(boss&&boss.hp>0)return false;
 sound('boss');const cycle=Math.floor(bossIndex/BOSS_SCHEDULE.length),spec=BOSS_SCHEDULE[bossIndex++%BOSS_SCHEDULE.length],hp=Math.round(spec.hp*(1+cycle*.7));bossSpawned=true;
 boss={...spec,spawnTime:clock,hp,maxHp:hp,cycle,speed:spec.speed*(1+cycle*.08),x:player.x,y:player.y-Math.min(height*.4,260),phase:'approach',timer:2,turn:0,hit:0,dx:0,dy:1};
 spawnBossMinions(boss);const minions=BOSS_MINIONS[spec.id];toast('ALERTA: '+boss.name+' · '+minions.title+' ('+minions.role+')',spec.id==='scrapper'?'#b6d38d':spec.id==='coil'?'#c3b6ed':'#ffb66c');return true;
}
function bossMessage(){
 const labels={tellDash:'INVESTIDA — saia da faixa laranja',tellVolley:'DISPAROS — afaste-se dos pontos',tellMortar:'SUCATA EXPLOSIVA — saia dos círculos verdes',tellPulse:'ONDA ELÉTRICA — afaste-se do anel roxo',tellFan:'RAJADA — saia do cone roxo',tellLaser:'LASERS — procure os espaços entre as faixas',laser:'LASERS ATIVOS — fique nos corredores',recover:'PRISMA REFRIGERANDO',dash:'INVESTIDA'};
 return labels[boss.phase]||(pursuingBoss(boss)?'PERSEGUIÇÃO · ':'')+boss.name+' / '+Math.ceil(boss.hp)+' PV';
}
function remainingRunTime(){return Math.max(0,RUN_DURATION-clock);}
function formatRemainingTime(){const seconds=Math.ceil(remainingRunTime());return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
const RUN_RECORD_KEY='screwvivors.records.v1';
let runRecords={seconds:0,kills:0,bosses:0},runStartResources;
function saveRunRecords(current){
 // Keep records separate from purchases and inventory. Re-read other tabs' bests.
 let stored=null,available=true;
 try{stored=localStorage.getItem(RUN_RECORD_KEY);}catch{available=false;}
 try{stored=JSON.parse(stored);}catch{stored=null;}
 const improved=[];
 for(const [key,label] of [['seconds','tempo'],['kills','eliminações'],['bosses','chefes']]){
  const value=stored?.[key],limit=key==='seconds'?RUN_DURATION:999999999;
  if(Number.isSafeInteger(value)&&value>=0&&value<=limit)runRecords[key]=Math.max(runRecords[key],value);
  if(current[key]>runRecords[key]){improved.push(label);runRecords[key]=current[key];}
 }
 if(available)try{localStorage.setItem(RUN_RECORD_KEY,JSON.stringify(runRecords));}catch{available=false;}
 return {available,improved};
}
function showRunResult(){
 const won=state==='won',seconds=Math.min(RUN_DURATION,profileCount(clock));
 const {available,improved}=saveRunRecords({seconds,kills:profileCount(kills),bosses:profileCount(bossKills)});
 const time=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
 const num=n=>n.toLocaleString(window.ScrewEnglish?.language||'pt-BR');
 const panel=el('run-result');panel.replaceChildren();
 const add=(parent,tag,cls,text)=>{
  const node=document.createElement(tag);node.className=cls;node.textContent=text;parent.append(node);return node;
 };
 const stats=add(panel,'dl','result-stats','');
 for(const [label,value] of [['Tempo',time(seconds)],['Eliminações',num(kills)],['Chefes',num(bossKills)],['Nível',num(level)]]){
  const cell=add(stats,'div','result-cell','');add(cell,'dt','',label);add(cell,'dd','',value);
 }
 const loot=add(panel,'div','result-loot','');
 add(loot,'strong','','PARAFUSOS  +'+num(Math.max(0,profile.bolts-runStartResources.bolts)));
 const parts=[];
 for(const [id,name] of Object.entries(BOSS_PART_NAMES)){
  const count=profile.bossParts[id]-runStartResources.parts[id];
  if(count>0)parts.push(name+' ×'+num(count));
 }
 add(loot,'span','',parts.length?'PEÇAS  ·  '+parts.join('  /  '):'NENHUMA PEÇA DE CHEFE');
 add(panel,'div','result-best','Recordes pessoais  ·  '+time(runRecords.seconds)+'  /  '+num(runRecords.kills)+' eliminações  /  '+num(runRecords.bosses)+' chefes');
 if(improved.length)add(panel,'div','result-new','Novo recorde de '+improved.join(', '));
 if(!available||!profileStorageAvailable)add(panel,'div','result-warning','Salvamento local indisponível. Alguns dados podem se perder ao sair.');
 show(won?'INCURSÃO CONCLUÍDA':'FIM DA TRANSMISSÃO',weaponSlots.map(slot=>slot.weapon.name).join('  /  '),'REPETIR CONFIGURAÇÃO');
 el('eyebrow').textContent=runRobot.name+'  /  '+(won?'VITÓRIA':'DERROTA');
 el('overlay').scrollTop=0;
}
function finishTimedRun(){
 if(state!=='playing'||player.hp<=0)return false;
 clock=RUN_DURATION;clearInput();offerVersion++;hazards=[];hostile=[];state='won';
 sound('upgrade');showRunResult();return true;
}
function applyUpgradeBreather(){
 if(player.hp<=0||clock>=RUN_DURATION)return 0;
 let pushed=0;for(const [index,z] of enemies.entries()){
  if(z.hp<=0)continue;let dx=z.x-player.x,dy=z.y-player.y;const d=Math.hypot(dx,dy);if(d>UPGRADE_BREATHER.radius)continue;
  if(d<1e-8){const a=index*2.399963229728653;dx=Math.cos(a);dy=Math.sin(a);}else{dx/=d;dy/=d;}
  z.x+=dx*UPGRADE_BREATHER.distance;z.y+=dy*UPGRADE_BREATHER.distance;z.stunTime=Math.max(z.stunTime||0,UPGRADE_BREATHER.stun);pushed++;
 }
 if(pushed)effects.push({x:player.x,y:player.y,r:UPGRADE_BREATHER.radius,life:.35,max:.35,color:'#8fe5f5'});
 return pushed;
}
function packEligible(z){return z.hp>0&&z.minionType!=='runner'&&z.enemyType!=='runner'&&!(z.enemyType==='shieldPolice'&&z.shieldHp===0);}
function buildPackGrid(){
 const cells=new Map();for(const [rank,z] of enemies.entries())if(packEligible(z)){const item={z,x:z.x,y:z.y,rank},key=Math.floor(z.x/240)+','+Math.floor(z.y/240);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(item);}return cells;
}
function packDirection(z,x,y,playerDistance,grid){
 if(!packEligible(z))return {x,y};
 const cx=Math.floor(z.x/240),cy=Math.floor(z.y/240),near=[];
 // Keep only the closest eight in distance/rank order, even in dense packs.
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
  const cell=grid.get((cx+a)+','+(cy+b));
  if(!cell)continue;
  for(const item of cell){
   if(item.z===z)continue;
   const dx=item.x-z.x,dy=item.y-z.y;
   if(Math.abs(dx)>220||Math.abs(dy)>220)continue;
   const distance=Math.hypot(dx,dy);
   if(!(distance<=220))continue;
   let i=near.length;
   while(i&&(near[i-1].distance>distance||(near[i-1].distance===distance&&near[i-1].rank>item.rank)))i--;
   if(i===8)continue;
   for(let j=Math.min(near.length,7);j>i;j--)near[j]=near[j-1];
   near[i]={z:item.z,x:item.x,y:item.y,rank:item.rank,distance};
  }
 }
 if(!near.length)return {x,y};
 let sx=0,sy=0,mx=0,my=0;for(const item of near){mx+=item.x;my+=item.y;const gap=(z.r||14)+(item.z.r||14)+8;if(item.distance<gap){if(item.distance>1e-8){const weight=1-item.distance/gap;sx+=(z.x-item.x)/item.distance*weight;sy+=(z.y-item.y)/item.distance*weight;}else sx+=enemies.indexOf(z)<item.rank?-1:1;}}
 const dx=mx/near.length-z.x,dy=my/near.length-z.y,d=Math.hypot(dx,dy),cohesion=playerDistance>180&&d>12?.8:0;
 const vx=x+(d?dx/d*cohesion:0)+sx/near.length*.5,vy=y+(d?dy/d*cohesion:0)+sy/near.length*.5,length=Math.hypot(vx,vy);
 return length>1e-8?{x:vx/length,y:vy/length}:{x,y};
}
function tickPrismBoss(dt){
 if(state!=='playing'||!Number.isFinite(dt)||dt<=0)return;
 const b=boss;b.hit=Math.max(0,b.hit-dt);let left=dt,elapsed=0,transitions=0;
 while(left>1e-10&&transitions++<4096){
  const slice=Math.min(left,Math.max(0,b.timer));
  regroupBoss(b,slice);
  if(b.phase==='approach'){const dx=player.x-b.x,dy=player.y-b.y,d=Math.hypot(dx,dy)||1,status=b.stunTime>0?0:b.slowTime>0?.5:1,move=d>260?1:d<160?-.5:0;b.x+=dx/d*b.speed*move*status*slice;b.y+=dy/d*b.speed*move*status*slice;}
  b.timer=Math.max(0,b.timer-slice);left-=slice;elapsed+=slice;if(b.timer>1e-9)break;
  if(b.phase==='approach'){b.phase='tellLaser';sound('laserCharge');b.laserTellDuration=bossTellDuration(b,1.8);b.timer=b.laserTellDuration;const axis=b.turn++%2?'horizontal':'vertical',center=axis==='vertical'?player.x:player.y;for(const offset of [-240,-120,0,120,240])hazards.push({type:'laser',axis,coordinate:center+offset,width:14,delay:elapsed+b.timer,tellDuration:b.timer,life:.8,owner:b});}
  else if(b.phase==='tellLaser'){b.phase='laser';b.timer=.8;sound('laserFire');}
  else if(b.phase==='laser'){b.phase='recover';b.timer=2;}
  else{b.phase='approach';b.timer=2.5;}
 }
 if(Math.hypot(player.x-b.x,player.y-b.y)<b.r+14)hurtPlayer(20,b.x,b.y,'boss-contact');
}

function hurtPlayer(amount,sourceX,sourceY,source='contact'){
 if(player.inv>0||player.hp<=0||state!=='playing')return;
 if(!Number.isFinite(amount)||amount<=0)return;
 if(player.skills.cleanCircuit)player.cleanCircuitElapsed=0;
 if(player.skills.shield&&player.shieldReady){player.shieldReady=false;player.shieldTimer=120;player.inv=.25;sound('shield');toast('ESCUDO ABSORVEU O IMPACTO');return;}
 const beforeHp=player.hp,originX=player.x,originY=player.y;
 if(player.specialization==='grounding'&&source==='boss-hazard')amount*=.7;
 const incoming=Math.max(1,amount-player.armor-(player.repairArmorTime>0?2:0)),absorbed=player.reserveBank?Math.min(player.reserveBank.value,incoming):0;
 if(incoming>absorbed)sound('hit');effects.push({x:player.x,y:player.y,r:42,life:.3,max:.3,color:incoming>absorbed?'#ff9573':'#f0b85b'});
 let awayX=player.x-(sourceX??player.x),awayY=player.y-(sourceY??player.y),distance=Math.hypot(awayX,awayY);
 if(distance<1e-6){const movement=effectiveMovement();awayX=-movement.x;awayY=-movement.y;distance=Math.hypot(awayX,awayY)||1;if(awayX===0&&awayY===0)awayX=1;}
 player.x+=awayX/distance*PLAYER_KNOCKBACK;player.y+=awayY/distance*PLAYER_KNOCKBACK;
 if(absorbed>0){player.reserveBank.value-=absorbed;sound('reserveHit');}
 player.hp=Math.max(0,player.hp-(incoming-absorbed));player.inv=.65*(player.skills.grace?2:1);
 if(player.hp>0&&player.hp<beforeHp){
  if(player.specialization==='tailDecoy'&&player.specializationCooldown<=0){player.decoy={x:originX,y:originY,life:1.5};player.specializationCooldown=24;toast('ISCA DE CAUDA');}
  if(player.specialization==='nineLives'&&player.specializationCooldown<=0&&beforeHp>=player.maxHp*.2&&player.hp<player.maxHp*.2){player.specializationCooldown=30;for(const z of enemies)if(z.hp>0&&!z.minionType&&!z.minionOwner){const dx=z.x-player.x,dy=z.y-player.y,d=Math.hypot(dx,dy);if(d<=100){z.x+=(d?dx/d:1)*90;z.y+=(d?dy/d:0)*90;z.stunTime=Math.max(z.stunTime||0,.5);}}effects.push({x:player.x,y:player.y,r:100,life:.4,max:.4,color:'#a8f1ff'});toast('ALERTA DE NOVE VIDAS');}
  if(player.skills.emergency&&player.hitCooldowns.emergency<=0){player.inv=3;player.hitCooldowns.emergency=120;toast('RESERVA: PROTEÇÃO 3 s');}
  if(player.skills.retaliation&&player.hitCooldowns.retaliation<=0){player.hitCooldowns.retaliation=120;explodeAt(player.x,player.y,player.damage*3,140);toast('RETALIAÇÃO');}
  if(player.skills.overload&&player.hitCooldowns.overload<=0){player.hitCooldowns.overload=120;player.frenzy=6;toast('SOBRECARGA: CADÊNCIA ×3');}
 }

 if(!player.hp){clearGrowth();clearRecoveryDrives();clearReloadPistons();clearMaintenance();clearReloadBlades();clearRivetMatrix();sound('death');state='over';showRunResult();}
}
function targets(){return boss&&boss.hp>0?[...enemies,boss]:enemies;}
let collisionGrid=null;
function indexTarget(z){if(!collisionGrid)return;collisionGrid.motionVersion++;const key=Math.floor(z.x/128)+','+Math.floor(z.y/128);if(!collisionGrid.cells.has(key))collisionGrid.cells.set(key,new Set());collisionGrid.cells.get(key).add(z);collisionGrid.radius=Math.max(collisionGrid.radius,z.r||0);}
function buildCollisionGrid(){const list=targets();collisionGrid={cells:new Map(),radius:0,list,motionVersion:0,nearestCache:new WeakMap(),rank:new Map(list.map((z,i)=>[z,i]))};for(const z of list)if(z.hp>0)indexTarget(z);}
// Valid only during the projectile phase. Movement invalidates and clears this index.
function radiusTargets(x,y,radius,body=false,exclude=null){
 let pool;
 if(!collisionGrid)pool=targets();
 else{const pad=radius+(body?collisionGrid.radius:0),left=Math.floor((x-pad)/128),right=Math.floor((x+pad)/128),top=Math.floor((y-pad)/128),bottom=Math.floor((y+pad)/128);
  if((right-left+1)*(bottom-top+1)>Math.max(16,collisionGrid.list.length*4))pool=collisionGrid.list;
  else{const found=new Set();for(let cx=left;cx<=right;cx++)for(let cy=top;cy<=bottom;cy++)for(const z of collisionGrid.cells.get(cx+','+cy)||[])found.add(z);pool=found.size>collisionGrid.list.length*.4?collisionGrid.list:[...found].sort((a,b)=>collisionGrid.rank.get(a)-collisionGrid.rank.get(b));}
 }
 return pool.filter(z=>z!==exclude&&z.hp>0&&Math.hypot(z.x-x,z.y-y)<=radius+(body?z.r:0));
}
function bulletCandidates(ax,ay,bx,by,r){const result=new Set(),pad=r+collisionGrid.radius;for(let x=Math.floor((Math.min(ax,bx)-pad)/128);x<=Math.floor((Math.max(ax,bx)+pad)/128);x++)for(let y=Math.floor((Math.min(ay,by)-pad)/128);y<=Math.floor((Math.max(ay,by)+pad)/128);y++)for(const z of collisionGrid.cells.get(x+','+y)||[])result.add(z);return [...result];}
// Cache geometry only, within one projectile phase. Liveness is checked on every use.
function nearestTargets(x,y,radius,count,exclude=null){
 const grid=collisionGrid,n=Math.floor(count);
 if(!grid||!exclude||typeof exclude!=='object'||!(n>0)||n>32||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius<0)return uncachedNearestTargets(x,y,radius,count,exclude);
 let entry=grid.nearestCache.get(exclude);
 if(!entry||entry.x!==x||entry.y!==y||entry.radius!==radius||entry.version!==grid.motionVersion){
  grid.nearestCache.set(exclude,{x,y,radius,version:grid.motionVersion,list:null});
  return uncachedNearestTargets(x,y,radius,count,exclude);
 }
 if(!entry.list)entry.list=grid.list.map((t,rank)=>({t,rank,d:Math.hypot(t.x-x,t.y-y)})).filter(e=>e.t!==exclude&&e.d<=radius).sort((a,b)=>a.d-b.d||a.rank-b.rank).map(e=>e.t);
 const result=[];for(const t of entry.list)if(t.hp>0){result.push(t);if(result.length>=n)break;}return result;
}
function uncachedNearestTargets(x,y,radius,count,exclude=null){
 count=Math.floor(count);if(!(count>0))return [];
 const grid=collisionGrid,left=Math.floor((x-radius)/128),right=Math.floor((x+radius)/128),top=Math.floor((y-radius)/128),bottom=Math.floor((y+radius)/128);
 const linear=()=>targets().filter(t=>t!==exclude&&t.hp>0&&Math.hypot(t.x-x,t.y-y)<=radius).map((t,rank)=>({t,rank,d:Math.hypot(t.x-x,t.y-y)})).sort((a,b)=>a.d-b.d||a.rank-b.rank).slice(0,count).map(entry=>entry.t);
 if(!grid||grid.list.length<128||count>32||![left,right,top,bottom].every(Number.isSafeInteger)||(right-left+1)*(bottom-top+1)>Math.max(64,grid.list.length*4))return linear();
 const cells=[],closest=[],seen=new Set(),epsilon=Number.EPSILON*(Math.abs(x)+Math.abs(y)+Math.abs(radius)+1)*8;
 for(let cx=left;cx<=right;cx++)for(let cy=top;cy<=bottom;cy++){
  const members=grid.cells.get(cx+','+cy);if(!members?.size)continue;
  const distance=Math.hypot(Math.max(cx*128-x,0,x-(cx+1)*128),Math.max(cy*128-y,0,y-(cy+1)*128));
  if(distance<=radius+epsilon)cells.push({members,distance});
 }
 cells.sort((a,b)=>a.distance-b.distance);
 for(const cell of cells){
  if(closest.length>=count&&cell.distance>closest[closest.length-1].d+epsilon)break;
  for(const t of cell.members){
   if(seen.has(t))continue;seen.add(t);if(t===exclude||!(t.hp>0))continue;
   const d=Math.hypot(t.x-x,t.y-y);if(!(d<=radius))continue;const rank=grid.rank.get(t);let i=0;
   while(i<closest.length&&(closest[i].d<d||closest[i].d===d&&closest[i].rank<=rank))i++;
   if(i<count){closest.splice(i,0,{t,d,rank});if(closest.length>count)closest.pop();}
  }
 }
 return closest.map(entry=>entry.t);
}
function healPlayer(amount){
 const before=player.hp;if(before<=0||!Number.isFinite(amount)||amount<=0)return 0;player.hp=Math.min(player.maxHp,before+amount);const actual=player.hp-before;if(actual>0){recordVitalHealing(actual);sound('repair');if(player.specialization==='repairCharge')player.repairShotReady=true;if(player.specialization==='repairPlating')player.repairArmorTime=2;}if(addReserve(Math.max(0,amount-actual)*.5)>0)sound('reserveGain');return actual;
}
function droneMaturity(at=clock){if(!player?.relics?.has('droneRack')||!Number.isFinite(player.droneGrowthStart)||!Number.isFinite(at))return null;return globalThis.ScrewDroneMaturity.get(at-player.droneGrowthStart);}
function droneCount(){return Math.min(3,(runRobot.id==='swarm'?1:0)+(player.skills.drones?1:0)+(player.skills.dronePair?1:0));}
function vitalDroneBonus(base){
 if(!player.relics.has('vitalLink')||!Number.isFinite(base)||base<=0||!Number.isFinite(player.hp)||player.hp<=0)return 0;
 return Math.min(base,Math.min(1e9,player.hp)*.025);
}
function droneShotDamage(target=null){
 const base=player.damage*.25*player.droneDamageMult*(droneMaturity()?.damageFactor||1);
 return (base+vitalDroneBonus(base))*(target&&target===boss&&player.specialization==='droneBossFocus'?1.25:1);
}
function integrityPulseDamage(){return Number.isFinite(player.maxHp)?Math.max(0,Math.min(1e9,player.maxHp))*.2/weaponSlots.length:0;}
function emitIntegrityPulse(slot){
 if(!player.relics.has('integrityPulse')||state!=='playing'||player.hp<=0)return;
 const damage=integrityPulseDamage();if(!(damage>0))return;
 const x=player.x,y=player.y;sound('integrityPulse');effects.push({x,y,r:90,life:.25,max:.25,color:'#e8ddc9',kind:'integrityPulse'});
 for(const z of radiusTargets(x,y,90,true))if(z.hp>0)damageEnemy(z,damage,'integrityPulse',{slot:slot.index,directDamage:damage});
}
function tickDrones(dt){
 if(state!=='playing'||player.hp<=0)return;
 const count=droneCount();if(!count)return;player.droneTimer=Math.max(0,player.droneTimer-dt);if(player.droneTimer>0)return;player.droneTimer=Math.max(.35,.8*player.droneRateMult);const range=player.droneRange+(player.specialization==='droneRelay'?100:0),pool=targets().filter(z=>z.hp>0&&Math.hypot(z.x-player.x,z.y-player.y)<=range);
 for(let i=0;i<count;i++){let target=null,best=Infinity;if(player.specialization==='droneBossFocus'&&boss?.hp>0&&pool.includes(boss))target=boss;else for(const z of pool)if(z.hp>0){const d=Math.hypot(z.x-player.x,z.y-player.y);if(d<best){best=d;target=z;}}if(!target||target.hp<=0)continue;sound('drone');const a=clock*1.8+i*Math.PI*2/count,origin={x:player.x+Math.cos(a)*42,y:player.y+Math.sin(a)*30},damage=droneShotDamage(target);effects.push({x:origin.x,y:origin.y,x2:target.x,y2:target.y,life:.12,max:.12,color:'#ffe6a0'});damageEnemy(target,damage,'drone');if(player.skills.droneArc){let next=null,distance=Infinity;for(const z of pool)if(z!==target&&z.hp>0){const d=Math.hypot(z.x-target.x,z.y-target.y);if(d<=160&&d<distance){distance=d;next=z;}}if(next){effects.push({x:target.x,y:target.y,x2:next.x,y2:next.y,life:.12,max:.12,color:'#ffe6a0'});damageEnemy(next,damage*.5,'drone');}}}
}
function drawDrones(){const count=droneCount(),maturity=droneMaturity(),tier=maturity?.tier||0;for(let i=0;i<count;i++){const a=clock*1.8+i*Math.PI*2/count,x=Math.round(player.x+Math.cos(a)*42),y=Math.round(player.y+Math.sin(a)*30);if(tier>0&&clock-player.droneGrowthStart-tier*30<.35){ctx.fillStyle='#81e4f755';ctx.fillRect(x-9,y-6,18,12);}ctx.fillStyle='#07121b';ctx.fillRect(x-8,y-5,16,10);ctx.fillStyle='#b6a668';ctx.fillRect(x-6,y-3,12,6);ctx.fillStyle='#ffe6a0';ctx.fillRect(x-3,y-2,6,3);ctx.fillStyle='#617b88';ctx.fillRect(x-11,y-2,4,3);ctx.fillRect(x+7,y-2,4,3);if(player.relics.has('vitalLink')){const health=Math.max(0,Math.min(1,player.hp/player.maxHp));ctx.strokeStyle='#e8ddc9';ctx.lineWidth=1;ctx.strokeRect(x-8,y-5,16,10);ctx.fillStyle='#f0b85b';for(let bar=0;bar<3;bar++)if(health>bar/3)ctx.fillRect(x-5+bar*4,y-7,2,2);}if(maturity)for(let led=0;led<3;led++){ctx.fillStyle=led<tier?'#7de7f6':'#26414c';ctx.fillRect(x-5+led*4,y+4,2,2);}}}
// Stream only particles that can remain visible at the end of this tick.
// The same two RNG calls are made for every generated particle, including discarded ones.
function beginSparkStream(dt){
 if(!Number.isFinite(dt)||dt<0||new Set(sparks).size!==sparks.length)return null;
 const items=sparks.filter(p=>p.life>dt).slice(-600);
 return {items,owned:[],cursor:items.length%600,count:items.length,keepNew:.25>dt};
}
function emitHitSparks(z){
 for(let i=0;i<5;i++){
  const x=z.x,y=z.y,vx=random(-90,90),vy=random(-90,90);
  if(!sparkStream){sparks.push({x,y,vx,vy,life:.25});continue;}
  if(!sparkStream.keepNew)continue;
  const at=sparkStream.cursor;
  if(!sparkStream.owned[at]){sparkStream.items[at]={x,y,vx,vy,life:.25};sparkStream.owned[at]=true;}
  else{const p=sparkStream.items[at];p.x=x;p.y=y;p.vx=vx;p.vy=vy;p.life=.25;}
  sparkStream.cursor=(at+1)%600;sparkStream.count=Math.min(600,sparkStream.count+1);
 }
}
function finishSparkStream(){
 const stream=sparkStream;if(!stream)return;sparkStream=null;
 sparks=stream.count===600?stream.items.slice(stream.cursor).concat(stream.items.slice(0,stream.cursor)):stream.items.slice(0,stream.count);
}
function damageEnemy(z,damage,source='direct',origin=null){
 if(z.hp<=0)return;
 if(player.specialization==='predatorMark'){if(player.markedTarget===z&&player.markTime>0)damage*=1.25;else{player.markedTarget=z;player.markTime=2.5;}}
 if(source==='bullet'&&z.scanLock>0)damage*=1.25;
 if(z===boss&&player.skills.bossHunter)damage*=3;
 if(player.skills.finisher&&z.hp<=(z.maxHp||30)/3)damage*=3;
 if(z.enemyType==='shieldPolice'&&z.shieldHp>0){const absorbed=Math.min(z.shieldHp,damage);z.shieldHp=Math.max(0,z.shieldHp-damage);z.hit=.12;damageFeedback(z,absorbed,source,false,true);z.minionBadge='ESCUDO '+Math.ceil(z.shieldHp);if(z.shieldHp===0){preparePoliceCharge(z);effects.push({x:z.x,y:z.y,r:34,life:.4,max:.4,color:'#88d9ff'});sound('shieldBreak');}return;}
 z.hp=Math.max(0,z.hp-damage);z.hit=.12;damageFeedback(z,damage,source,source==='bullet'&&!!origin?.crit);
 emitHitSparks(z);
 if(z.hp===0){
  if(z!==boss)releaseCorrosion(z);effects.push({x:z.x,y:z.y,r:z.r+16,life:.3,max:.3,color:'#78978b'});
  if(z===boss){sound('bossDefeat');bossDefeated=true;bossKills++;if(z.id==='scrapper')policeUnlocked=true;bossReward=true;bossChests.push({id:bossKills,bossId:z.id,bossName:z.name,x:z.x,y:z.y});awardBossPart(z.id==='prism'?'coil':z.id);for(const minion of enemies)if(minion.minionOwner===z.id)minion.hp=0;enemies=enemies.filter(minion=>minion.minionOwner!==z.id);hostile=[];hazards=[];effects.push({x:z.x,y:z.y,r:100,life:.6,max:.6,color:'#ffd27c'});releaseCorrosion(z);}
  else{
   if(player.skills.emberSpread&&z.burnDps>0&&(z.burnTime>0||source==='burn')&&!z.transferredBurn){
    for(const target of nearestTargets(z.x,z.y,105,2,z)){
     if(target.shieldHp>0||target.burnDps>=z.burnDps*.5)continue;
     target.burnDps=z.burnDps*.5;target.burnTime=2;target.burnOrigin=z.burnOrigin;
     target.transferredBurn=true;
    }
   }
   if(source==='bullet'&&player.skills.cryoBurst&&z.slowTime>0){
    for(const target of nearestTargets(z.x,z.y,85,5,z))if(!(target.shieldHp>0))target.slowTime=Math.max(target.slowTime||0,1.5);
    effects.push({x:z.x,y:z.y,r:85,life:.25,max:.25,color:'#92dcff'});
   }
   if(source==='burn'&&player.specialization==='heatRecovery'&&player.specializationCooldown<=0){healPlayer(1);player.specializationCooldown=2;}if(source==='drone'&&player.specialization==='droneSalvage'&&player.specializationCooldown<=0){healPlayer(1);player.specializationCooldown=1.5;}sound("kill");kills++;gems.push({x:z.x,y:z.y});scrap.push({x:z.x,y:z.y,value:1,life:60});if(kills%REPAIR_CELL.everyKills===0)scrap.push({x:z.x,y:z.y,value:0,repair:REPAIR_CELL.healing,life:60});if(scrap.length>250)scrap=scrap.slice(-250);
   if(state==='playing'&&!excludedKillSources.has(source)){if(player.skills.salvage&&++player.killCounter>=20){player.killCounter=0;healPlayer(20);toast('SUCATA: +1 BATERIA');}if(player.skills.killAmmo&&++player.ammoKills>=10){player.ammoKills=0;recoverWeaponAmmo(sourceWeapon(origin),1,'killAmmo');}}
   if(source==='bullet'&&z.slowTime>0&&player.skills.freeze&&player.skills.finisher)explodeAt(z.x,z.y,(origin?.directDamage??player.damage)*.5,70,z,origin);
  }
 }
}
function shockAt(z,damage,intrinsic=0,origin=null){
 const count=intrinsic+(player.skills.shock?(player.skills.pierce?3:1):0)+(player.specialization==='extraFork'?1:0);
 if(count<=0)return;
 const near=nearestTargets(z.x,z.y,135*(player.skills.conductivity?3:1),count,z);
 for(const t of near){const before=t.hp,shielded=t.enemyType==='shieldPolice'&&t.shieldHp>0;effects.push({x:z.x,y:z.y,x2:t.x,y2:t.y,life:.16,max:.16,color:'#8ceeff'});damageEnemy(t,damage*.5*(runRobot.id==='volt'?1.35:1)*(intrinsic&&player.skills.shock?1.25:1)*(player.relicShockMult||1)*(player.skills.conductiveFeed?1.25:1),'electric',origin);if(t.hp<before&&player.specialization==='chargeRecovery'){player.electricHits++;if(player.electricHits>=6&&player.specializationCooldown<=0){player.electricHits=0;recoverWeaponAmmo(sourceWeapon(origin),1,'chargeRecovery');player.specializationCooldown=.25;}}const stun=(player.skills.stun?(t===boss?.25:1):0)+(player.specialization==='groundPulse'?(t===boss?.1:.35):0);if(!shielded&&stun&&t.hp>0)t.stunTime=Math.max(t.stunTime||0,stun);}
}
function applyElementalStatus(z,b){
 if(z.hp<=0)return;const w=b.weapon||runWeapon,traits=b.weapon?(b.evolutionTraits||{}):(player.weaponEvolution?.traits||{});
 if(player.skills.burn||w.burn){z.burnTime=(player.skills.ignition?9:3)*(player.specialization==='furnaceDuration'?1.5:1);const dps=b.damage*.5*(traits.burnMult||1)*(player.skills.afterburn?3:1)*(runRobot.id==='forge'?1.35:1)*(player.skills.burn&&w.burn?1.25:1)*(player.relicBurnMult||1);if(dps>=(z.burnDps||0))z.transferredBurn=false;if(weaponSlots.length>1&&dps>=(z.burnDps||0))z.burnOrigin=weaponSource(b);z.burnDps=Math.max(z.burnDps||0,dps);z.burnAccum=z.burnAccum||0;}
 if(player.skills.freeze||w.freeze)z.slowTime=Math.max(z.slowTime||0,((player.skills.freeze&&w.freeze?3:2)+(traits.coldBonus||0))*(player.relicColdMult||1));
}
function applyStatus(z,b){
 applyElementalStatus(z,b);if(z.hp<=0)return;const w=b.weapon||runWeapon;
 const knock=(w.knock||0)+(player.skills.knock?60:0);
 if(knock){const d=Math.hypot(b.vx,b.vy)||1,amount=knock*(z===boss ? .25 : 1);z.x+=b.vx/d*amount;z.y+=b.vy/d*amount;indexTarget(z);}
}
function sensorInterval(){return Math.max(.5,Math.min(30,3*player.sensorIntervalMult));}
function sensorRange(){return Math.max(40,Math.min(480,player.sensorRange));}
function rotorCount(){return player.skills.rotors?(player.skills.rotorThird?3:2):0;}
function rotorRange(){return Math.max(40,Math.min(200,player.rotorRange));}
function rotorPeriod(){return Math.max(.75,Math.min(12,ROTORS.period*player.rotorPeriodMult));}
function rotorDamage(){return Math.max(0,Math.min(1e9,player.damage*ROTORS.damage*player.rotorDamageMult));}
function tickRotors(dt){
 const count=rotorCount();if(!count||state!=='playing'||!Number.isFinite(dt)||dt<=0)return;
 const range=rotorRange(),period=rotorPeriod(),turn=Math.PI*2,travel=turn*Math.min(dt,period)/period;
 const oldX=player.rotorX,oldY=player.rotorY,oldPhase=player.rotorPhase;
 player.rotorTime+=Math.min(dt,12);player.rotorPhase=(oldPhase+turn*(dt%period)/period)%turn;player.rotorX=player.x;player.rotorY=player.y;
 // A long delayed tick sweeps at most one complete turn, with no backlog of hits.
 const sweep=Math.min(turn,travel),start=dt>=period?player.rotorPhase-turn:oldPhase,steps=Math.max(1,Math.ceil(sweep/ROTORS.maxStep)),pad=range*(1-Math.cos(sweep/steps/2));
 const pool=targets().filter(z=>z.hp>0&&segmentDistance(z.x,z.y,oldX,oldY,player.x,player.y)<=range+z.r+ROTORS.radius+.5);
 if(!pool.length)return;
 const damage=rotorDamage();
 for(let i=0;i<count;i++){
  const points=[];for(let step=0;step<=steps;step++){const fraction=step/steps,angle=start+sweep*fraction+i*turn/count;points.push({x:oldX+(player.x-oldX)*fraction+Math.cos(angle)*range,y:oldY+(player.y-oldY)*fraction+Math.sin(angle)*range});}
  const hits=player.rotorHits[i];
  for(const z of pool){
   if(z.hp<=0||player.rotorTime-(hits.get(z)??-Infinity)<period-1e-9)continue;
   let contact=false;for(let step=1;step<points.length;step++){const a=points[step-1],b=points[step];if(segmentDistance(z.x,z.y,a.x,a.y,b.x,b.y)<=z.r+ROTORS.radius+pad){contact=true;break;}}
   if(!contact)continue;hits.set(z,player.rotorTime);damageEnemy(z,damage,'rotor');sound('rotor');
  }
 }
}
function drawRotors(){
 const count=rotorCount();if(!count)return;const range=rotorRange();
 for(let i=0;i<count;i++){
  const angle=player.rotorPhase+i*Math.PI*2/count,x=player.x+Math.cos(angle)*range,y=player.y+Math.sin(angle)*range;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle*2);ctx.fillStyle='#122d3d';ctx.fillRect(-11,-5,22,10);ctx.fillRect(-5,-11,10,22);ctx.fillStyle='#9fb7be';ctx.fillRect(-10,-3,20,6);ctx.fillRect(-3,-10,6,20);ctx.fillStyle='#dbedf1';ctx.fillRect(-9,-3,5,2);ctx.fillRect(5,1,5,2);ctx.fillStyle='#365768';ctx.fillRect(-5,-5,10,10);ctx.fillStyle='#89e5ee';ctx.fillRect(-2,-2,4,4);ctx.restore();
 }
}
function tickSensor(dt){
 if(!player.skills.sensor||state!=='playing'||!Number.isFinite(dt)||dt<=0)return;
 player.sensorTimer=Math.max(0,player.sensorTimer-dt);if(player.sensorTimer>0)return;
 player.sensorTimer=player.sensorTotal=sensorInterval();sound('sensor');
 const radius=sensorRange(),damage=Math.min(1e9,player.damage*.35*player.sensorDamageMult),pool=targets().filter(z=>z.hp>0&&Math.hypot(z.x-player.x,z.y-player.y)<=radius+z.r);
 effects.push({x:player.x,y:player.y,r:radius,life:.35,max:.35,color:'#83c9ff'});
 let directKills=0;for(const z of pool){
  if(z.hp<=0)continue;const shielded=z.shieldHp>0;
  damageEnemy(z,damage,'sensor');
  if(!shielded&&z.hp===0)directKills++;
  if(z.hp<=0||shielded)continue;
  if(player.skills.sensorRelay)applyElementalStatus(z,{damage,weapon:runWeapon,evolutionTraits:player.weaponEvolution?.traits||null});
  if(player.skills.sensorLock)z.scanLock=Math.max(z.scanLock||0,2);
 }
 restoreSensorProtection(directKills);
}
function applyCorrosion(z,b){
 if(!player.skills.corrosion||z.hp<=0||z.shieldHp>0||z.corrosion||!Number.isFinite(b.damage)||b.damage<=0)return false;
 z.corrosion={...(weaponSlots.length>1?{origin:weaponSource(b)}:{}),remaining:Math.max(.25,Math.min(30,2*player.corrosionDelayMult)),damage:Math.max(0,Math.min(1e9,b.damage*player.corrosionDamageMult*(1+.01*reagentGrowthStages()))),spread:true};return true;
}
function releaseCorrosion(z){
 const charge=z.corrosion;z.corrosion=null;
 if(!charge?.spread||!player.skills.corrosionBloom)return;
 const near=targets().filter(t=>t!==z&&t.hp>0&&!(t.shieldHp>0)&&!t.corrosion&&Math.hypot(t.x-z.x,t.y-z.y)<=100).sort((a,b)=>Math.hypot(a.x-z.x,a.y-z.y)-Math.hypot(b.x-z.x,b.y-z.y)).slice(0,2);
 for(const t of near){t.corrosion={...(charge.origin?{origin:charge.origin}:{}),remaining:Math.max(.25,Math.min(30,2*player.corrosionDelayMult)),damage:charge.damage*.5,spread:false};effects.push({x:z.x,y:z.y,x2:t.x,y2:t.y,life:.2,max:.2,color:'#a6e87d'});}
}
function tickCorrosion(dt){
 if(!player.skills.corrosion||state!=='playing'||!Number.isFinite(dt)||dt<=0)return;
 // Snapshot references prevent charges born during this pass from aging or spreading in the same tick.
 const pending=targets().filter(z=>z.hp>0&&z.corrosion).map(z=>({z,charge:z.corrosion}));
 for(const {z,charge} of pending){
  if(z.hp<=0||z.corrosion!==charge)continue;
  const before=charge.remaining;charge.remaining=Math.max(0,before-dt);
  if(charge.remaining>0)continue;
  const catalyzed=player.skills.corrosionCatalyst&&(z.burnTime>0&&z.burnTime>=before||z.slowTime>0&&z.slowTime>=before);
  effects.push({x:z.x,y:z.y,r:z.r+10,life:.25,max:.25,color:'#a6e87d'});
  const hpBefore=z.hp;sound('corrosion');damageEnemy(z,charge.damage*(catalyzed?1.5:1),'corrosion',charge.origin);
  if(charge.spread===true&&z.hp<hpBefore&&state==='playing'&&player.hp>0&&player.relics.has('reagentGrowth'))player.reagentStages=Math.min(15,reagentGrowthStages()+1);
  if(z.corrosion===charge)z.corrosion=null;
 }
}
function explodeAt(x,y,damage,radius,exclude=null,origin=null){
 radius*=player.skills.blastRadius?2:1;
 effects.push({x,y,r:radius,life:.25,max:.25,color:'#ffbf73'});
 for(const t of radiusTargets(x,y,radius,true,exclude)){
  damageEnemy(t,damage,'explosion',origin);if(player.skills.shock&&t.hp>0)shockAt(t,damage,0,origin);
 }
}
function impact(z,b){
 const w=b.weapon||runWeapon;const shielded=z.enemyType==='shieldPolice'&&z.shieldHp>0;
 damageEnemy(z,b.damage,'bullet',b);if(!shielded){applyCorrosion(z,b);applyStatus(z,b);}
 if(!shielded&&z.hp>0&&player.skills.knock&&player.acquired.has('speed'))damageEnemy(z,Math.min((b.directDamage??player.damage)*.5,player.speed*.1),'kinetic',b);
 if(b.crit&&player.acquired.has('extra')&&!b.criticalPulseDone){b.criticalPulseDone=true;explodeAt(z.x,z.y,b.damage*.35,48,z,b);}
 if(player.skills.shock||w.chain)shockAt(z,b.damage,w.chain||0,b);
 const radius=Math.max(w.explosion||0,player.skills.blast?64:0);
 if(radius)explodeAt(z.x,z.y,b.damage*(w.splash||.5)*(w.explosion&&player.skills.blast?1.25:1),radius,z,b);
}
// A deployed matrix is a separate, manually fed entity. Its reference is held only
// by this run; cartridge feed budgets are shared by surviving pellets, never a Map.
function rivetMatrixStatus(){
 const m=player.rivetMatrix;if(!m)return touchMode?'MIRE NO DIRECIONAL DIREITO · TOQUE EM MATRIZ':'MIRE A 48–180 PX · [E] INSTALAR';
 return (m.burst?'SALVA '+m.salvos+'/3':'CARGA '+Math.round(m.energy/(2*m.p)*100)+'%')+' · '+Math.ceil(m.life)+' s · '+(3-m.salvos)+' salvas restantes';
}
function deployRivetMatrix(){
 if(state!=='playing'||!player.relics?.has('rivetMatrix')||player.rivetMatrix)return false;
 const x=aim.x+camera.x,y=aim.y+camera.y,d=Math.hypot(x-player.x,y-player.y);
 if(!aim.active||!Number.isFinite(d)||d<48-1e-7||d>180+1e-7){toast('MATRIZ: MIRE ENTRE 48 E 180 PX');return false;}
 const slot=primaryWeaponState(),count=Math.min(400,Math.max(1,Math.floor(slot.weapon.pellets*slot.projectileMult))),p=Math.min(1e9,Math.max(.001,shotDamage(slot)*count));
 player.rivetMatrix={x,y,p,r:14,energy:0,life:18,expiresAt:clock+18,windowLife:18,feedBlockedUntil:clock,salvos:0,burst:null,angle:Math.atan2(y-player.y,x-player.x)};
 sound('matrixDeploy');toast('MATRIZ INSTALADA · ALIMENTE COM SEUS TIROS');updateHUD();syncTouchControls();return true;
}
function clearRivetMatrix(){
 if(!player?.relics?.has('rivetMatrix'))return;
 player.rivetMatrix=null;bullets=bullets.filter(b=>!b.entityShot);
}
function emitRivetProjectile(m,index,angle,damage,bornAt=clock){
 if(bullets.length>=400)return false;
 const a=angle+(index-1)*.08;
 bullets.push({entityShot:true,weapon:{id:'matrix-rivet',radius:4},x:m.x,y:m.y,vx:Math.cos(a)*520,vy:Math.sin(a)*520,damage,radius:4,life:.5,maxLife:.5,bornAt,lastAdvancedAt:bornAt});
 m.lastShotAt=bornAt;sound('matrixShot');return true;
}
function pumpRivetBurst(m,until){
 const burst=m.burst;if(!burst)return;
 while(burst.index<3&&burst.nextAt<=until+1e-9){
  // The device's expiration wins ties; a full cap cancels all remaining shots.
  if(burst.nextAt>=m.expiresAt-1e-9||!emitRivetProjectile(m,burst.index,burst.angle,burst.damage,burst.nextAt)){m.feedBlockedUntil=Math.min(m.feedBlockedUntil,burst.nextAt);m.burst=null;return;}
  burst.index++;burst.nextAt+=.6;
 }
 if(burst.index>=3)m.burst=null;
}
function startRivetBurst(m,eventAt=clock){
 if(m.burst||m.salvos>=3||eventAt>=m.expiresAt-1e-9||m.energy+1e-9<2*m.p||bullets.length>=400)return false;
 m.energy=Math.max(0,m.energy-2*m.p);m.salvos++;m.feedBlockedUntil=eventAt+1.2;m.burst={angle:m.angle,damage:2.2*m.p/3,nextAt:eventAt,index:0};
 pumpRivetBurst(m,clock);return true;
}
function tickRivetMatrix(dt){
 const m=player.rivetMatrix;if(!m)return;
 m.windowLife=m.life;m.life=Math.max(0,m.expiresAt-clock);
 if(m.burst)pumpRivetBurst(m,clock);
 else if(m.life>0)startRivetBurst(m,clock-dt);
}
function finishRivetMatrixTick(){const m=player.rivetMatrix;if(m&&(m.life<=0||m.salvos>=3&&!m.burst)){player.rivetMatrix=null;sound('matrixExpire');}}
function orderRivetFeedContacts(dt){
 const m=player.rivetMatrix;if(!m)return;
 const contacts=[];
 for(let index=0;index<bullets.length;index++){
  const b=bullets[index];if(b.entityShot||!b.matrixFeed||b.life<=0)continue;
  let vx=b.vx,vy=b.vy;
  if((b.weapon||runWeapon).returning&&b.life<=b.maxLife/2){const d=Math.hypot(player.x-b.x,player.y-b.y);if(d<16)continue;const speed=b.returnSpeed??(runWeapon.speed||360)*player.projectileSpeed;vx=(player.x-b.x)/d*speed;vy=(player.y-b.y)/d*speed;}
  const entry=globalThis.ScrewSegmentCircle.entry(b.x,b.y,b.x+vx*dt,b.y+vy*dt,m.x,m.y,m.r+b.radius);
  if(entry!==null&&entry*dt<Math.min(b.life,m.windowLife)-8*Number.EPSILON)contacts.push({b,index,entry});
 }
 // Reorder only the candidate slots. Other projectiles retain their relative
 // order; no work or bookkeeping is added when there is no deployed device.
 const chronological=contacts.slice().sort((a,b)=>a.entry-b.entry||a.index-b.index);
 for(let i=0;i<contacts.length;i++)bullets[contacts[i].index]=chronological[i].b;
}
function absorbRivetProjectile(b,ax,ay,dt,lifeBefore,fieldEntry,baseDamage){
 const m=player.rivetMatrix,unit=b.matrixFeed;if(!m||!unit||lifeBefore<=0)return false;
 const entry=globalThis.ScrewSegmentCircle.entry(ax,ay,b.x,b.y,m.x,m.y,m.r+b.radius);
 if(entry===null||entry*dt>=Math.min(lifeBefore,m.windowLife)-8*Number.EPSILON)return false;
 const eventAt=clock-dt+entry*dt;if(eventAt<m.feedBlockedUntil-1e-9)return false;if(m.salvos>=3&&!m.burst&&eventAt>=m.feedBlockedUntil-1e-9)return false;
 const hit=bulletCandidates(ax,ay,b.x,b.y,b.radius).filter(z=>z.hp>0&&!b.hit.has(z)).map(z=>({z,contact:globalThis.ScrewSegmentCircle.entry(ax,ay,b.x,b.y,z.x,z.y,z.r+b.radius)})).filter(v=>v.contact!==null&&v.contact<=entry+8*Number.EPSILON).sort((a,z)=>Math.hypot(a.z.x-ax,a.z.y-ay)-Math.hypot(z.z.x-ax,z.z.y-ay));
 // Preserve the legacy order among earlier bodies. A surviving piercing shot
 // reaches the intake; terminal hits and ricochets end this original segment.
 for(const {z,contact} of hit){
  if(z.hp<=0)continue;b.hit.add(z);
  if(fieldEntry!==null){b.damage=baseDamage*(contact+8*Number.EPSILON>=fieldEntry?1.35:1);try{impact(z,b);}finally{b.damage=baseDamage;}}else impact(z,b);
  b.remaining--;
  if(b.remaining<=0){const bounced=bounceProjectile(b,z);if(!bounced)b.life=0;if(fieldEntry!==null&&fieldEntry<=contact+8*Number.EPSILON)collimateProjectile(b,baseDamage);return true;}
 }
 if(fieldEntry!==null&&fieldEntry<=entry+8*Number.EPSILON)collimateProjectile(b,baseDamage);
 const damage=Math.max(0,Math.min(b.damage,unit.budget-unit.delivered));unit.delivered+=damage;
 const before=m.energy;m.energy=Math.min(4*m.p,m.energy+damage);if(m.energy>before){m.lastFeedAt=eventAt;sound('matrixFeed');}m.angle=Math.atan2(b.vy,b.vx);b.life=0;
 b.x=ax+(b.x-ax)*entry;b.y=ay+(b.y-ay)*entry;
 startRivetBurst(m,eventAt);return true;
}
function tickRivetProjectile(b,dt){
 if(b.life<=0)return;
 const elapsed=Math.max(0,Math.min(dt,clock-b.lastAdvancedAt));if(elapsed<=0)return;b.lastAdvancedAt=clock;
 const ax=b.x,ay=b.y,life=b.life,travel=Math.min(elapsed,life);b.x+=b.vx*travel;b.y+=b.vy*travel;b.life=Math.max(0,life-elapsed);
 const hit=bulletCandidates(ax,ay,b.x,b.y,b.radius).filter(z=>z.hp>0).map(z=>({z,t:globalThis.ScrewSegmentCircle.entry(ax,ay,b.x,b.y,z.x,z.y,z.r+b.radius)})).filter(v=>v.t!==null&&(life>elapsed||v.t<1-8*Number.EPSILON)).sort((a,b)=>a.t-b.t)[0];
 if(hit){damageEnemy(hit.z,b.damage,'matrix');b.life=0;}
}
function drawRivetMatrix(){
 const m=player.rivetMatrix;
 if(!m){if(player.relics?.has('rivetMatrix')&&aim.active&&state==='playing'){const x=aim.x+camera.x,y=aim.y+camera.y,d=Math.hypot(x-player.x,y-player.y);if(d>=48&&d<=180){ctx.save();ctx.strokeStyle='#7de7f6';ctx.lineWidth=1;ctx.strokeRect(x-14,y-14,28,28);ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(x,y);ctx.stroke();ctx.restore();}}return;}
 ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.angle);const kick=clock-(m.lastShotAt??-Infinity)<.08?2:0,feeding=clock-(m.lastFeedAt??-Infinity)<.1;ctx.translate(-kick,0);ctx.fillStyle='#101923';ctx.fillRect(-24,-18,48,36);ctx.fillStyle='#c95f43';for(const side of [-1,1]){ctx.fillRect(-19,side*15-2,9,4);ctx.fillRect(9,side*15-2,9,4);}ctx.fillStyle='#07121b';ctx.fillRect(-20,-16,40,32);ctx.fillStyle='#365768';ctx.fillRect(-17,-13,34,26);ctx.fillStyle='#193747';ctx.fillRect(-13,-10,26,20);ctx.strokeStyle='#e8ddc9';ctx.lineWidth=2;ctx.strokeRect(-15,-11,30,22);ctx.strokeStyle='#c95f43';ctx.lineWidth=2;ctx.strokeRect(-7,-9,13,18);
 ctx.fillStyle=feeding?'#ffffff':'#7de7f6';ctx.fillRect(-16,-7,5,14);ctx.fillRect(10,-4,12,8);ctx.strokeStyle='#07121b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(13,-4);ctx.lineTo(18,0);ctx.lineTo(13,4);ctx.stroke();
 const lit=Math.min(8,Math.floor(m.energy/(m.p*.5)));for(let i=0;i<8;i++){ctx.fillStyle=i<lit?(i<4?'#3cc7f4':'#f0b85b'):'#071c2b';ctx.fillRect(-10+i*3,-5,2,10);}ctx.restore();
 ctx.save();ctx.fillStyle='#e7fcff';ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.fillText(m.burst?localizedText('REBITE ')+m.burst.index+'/3':Math.round(m.energy/(2*m.p)*100)+'%',m.x,m.y-22);ctx.restore();
}
function tickCollimator(dt){
 const device=player.collimator;if(!device)return;
 device.cooldown=Math.max(0,device.cooldown-dt);
 if(device.field){device.field.life-=dt;if(device.field.life<=0)device.field=null;}
 if(device.cooldown>0||!aim.active)return;
 const dx=aim.x+camera.x-player.x,dy=aim.y+camera.y-player.y,d=Math.hypot(dx,dy);if(!d)return;
 device.field={x:player.x+dx/d*96,y:player.y+dy/d*96,r:36,life:4,angle:Math.atan2(dy,dx)};device.cooldown=6;sound('sensor');
}
function collimateProjectile(b,damage){b.damage=damage*1.35;b.collimated=true;}
function drawCollimator(){
 const field=player.collimator?.field;if(!field)return;
 ctx.save();ctx.translate(field.x,field.y);ctx.rotate(field.angle||0);ctx.globalAlpha=Math.min(1,field.life/.3);ctx.strokeStyle='#7de7f6';ctx.lineWidth=2;
 for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.beginPath();ctx.arc(0,0,field.r,a+.08,a+Math.PI/3-.08);ctx.strokeStyle='#07121b';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#7de7f6';ctx.lineWidth=2;ctx.stroke();}
 for(const side of [-1,1]){ctx.fillStyle='#294b5e';ctx.fillRect(-10,side*(field.r+4)-4,20,8);ctx.fillStyle='#d4fcff';ctx.fillRect(-6,side*(field.r+4)-2,12,4);}
 ctx.restore();if(field.life>3.4){ctx.save();ctx.fillStyle='#d4fcff';ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillText(localizedText('TIRO +35%'),field.x,field.y-field.r-11);ctx.restore();}
}
function emitProjectiles(angle,slot=primaryWeaponState()){
 if(bullets.length>=400)return false;
 if(slot.reloadTime>0||slot.ammo<=0){if(slot.ammo<=0)startReload(slot);return false;}
 const rupture=player.relics.has('ruptureChamber')?globalThis.ScrewRuptureChamber.emit(slot.ruptureCharge??0,slot.ammo):null;if(rupture)slot.ruptureCharge=rupture.stored;
 const lastSpent=player.relics.has('integrityPulse')&&slot.ammo===1;const origin=weaponOrigin(slot,angle);const repairBoost=player.repairShotReady?1.5:1;player.repairShotReady=false;slot.ammo--;slot.shotCount++;const w=slot.weapon,count=Math.min(400,Math.max(1,Math.floor(w.pellets*slot.projectileMult)+(player.skills.siegeMount&&player.stationary>=.6?1:0))),spread=Math.max(w.spread,count>1?.16:0)*slot.spreadMult;
 const matrixFeed=player.relics.has('rivetMatrix')?{budget:emittedShotDamage(slot)*(player.skills.crit&&slot.shotCount%5===0?3:1)*repairBoost*(rupture?.factor||1)*Math.min(count,400-bullets.length)*1.35,delivered:0}:null;
 for(let i=0;i<count&&bullets.length<400;i++){
  const a=angle+(count===1?0:(i/(count-1)-.5)*spread),crit=!!player.skills.crit&&slot.shotCount%5===0,speed=(w.speed||570)*slot.projectileSpeed,life=w.life*slot.projectileLife;
  bullets.push({...(matrixFeed?{matrixFeed}:{}),weapon:w,evolutionTraits:slot.weaponEvolution?.traits||null,...(rupture?.last?{ruptureFactor:rupture.factor}:{}),...(weaponSlots.length>1?{slot:slot.index,directDamage:slot.damage}:{}),x:origin.x,y:origin.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life,maxLife:life,returnSpeed:speed,damage:emittedShotDamage(slot)*(crit?3:1)*repairBoost*(rupture?.factor||1),radius:(w.radius||6)*slot.projectileSize,crit,remaining:w.returning?999:1+(w.pierce||0)+(player.skills.pierce?2:0)+(repairBoost>1?2:0),hit:new Set(),returning:false,bounces:slot.weapon.returning?0:player.skills.ricochet});
 }
 slot.weaponKick=1;sound('shot-'+w.id);if(lastSpent)emitIntegrityPulse(slot);if(slot.ammo===0)startReload(slot);return true;
}
function fireWeapon(slot=primaryWeaponState()){
 if(slot.reloadTime>0)return false;
 const angle=Math.atan2(aim.y+camera.y-player.y,aim.x+camera.x-player.x);if(!emitProjectiles(angle,slot))return false;
 if(slot.weapon.burst&&slot.reloadTime===0)for(let i=1;i<slot.weapon.burst;i++)slot.bursts.push({delay:i*.075});
 const origin=weaponOrigin(slot,angle);effects.push({x:origin.x+Math.cos(angle)*24,y:origin.y+Math.sin(angle)*24,r:14,life:.09,max:.09,color:slot.weapon.burn?'#ffbf73':'#b6f3ff'});
 slot.cooldown=fireInterval(slot);if(slot.ammo===0)startReload(slot);return true;
}
function bounceProjectile(b,from){
 if(!(b.bounces>0))return false;
 const candidates=targets().filter(z=>z.hp>0&&!b.hit.has(z)&&Math.hypot(z.x-from.x,z.y-from.y)<=220);
 if(!candidates.length)return false;
 candidates.sort((a,z)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(z.x-from.x,z.y-from.y));
 const target=candidates[0],d=Math.hypot(target.x-from.x,target.y-from.y)||1,speed=Math.hypot(b.vx,b.vy);
 b.x=from.x;b.y=from.y;b.vx=(target.x-from.x)/d*speed;b.vy=(target.y-from.y)/d*speed;b.bounces--;b.remaining=1;
 effects.push({x:from.x,y:from.y,x2:target.x,y2:target.y,life:.1,max:.1,color:'#c6baff'});return true;
}
function tickStatuses(dt){
 if(player.skills.cleanCircuit&&state==='playing'&&Number.isFinite(dt)&&dt>0)player.cleanCircuitElapsed+=Math.min(30-player.cleanCircuitElapsed,dt);
 tickCorrosion(dt);
 player.specializationCooldown=Math.max(0,player.specializationCooldown-dt);player.repairArmorTime=Math.max(0,player.repairArmorTime-dt);player.markTime=Math.max(0,player.markTime-dt);if(!player.markTime||player.markedTarget?.hp<=0)player.markedTarget=null;
 if(player.decoy){player.decoy.life-=dt;if(player.decoy.life<=0)player.decoy=null;}
 for(const id of Object.keys(player.hitCooldowns))player.hitCooldowns[id]=Math.max(0,player.hitCooldowns[id]-dt);player.frenzy=Math.max(0,player.frenzy-dt);
 for(const slot of weaponSlots)tickWeaponReload(slot,dt);
 player.dashCooldown=Math.max(0,player.dashCooldown-dt);
 for(const z of targets()){
  if(z.hp<=0)continue;
  if(z.burnTime>0){const elapsed=Math.min(dt,z.burnTime);z.burnAccum=(z.burnAccum||0)+z.burnDps*elapsed*(player.skills.thermal&&z.slowTime>0?3:1)*(player.specialization==='thermalAmplifier'&&z.slowTime>0?1.25:1);z.burnTick=(z.burnTick||0)+elapsed;z.burnTime=Math.max(0,z.burnTime-dt);if(z.burnTick>=.5||z.burnTime===0){damageEnemy(z,z.burnAccum,'burn',z.burnOrigin);z.burnAccum=0;z.burnTick=0;}if(z.burnTime===0)z.burnDps=0;}
  z.scanLock=Math.max(0,(z.scanLock||0)-dt);z.slowTime=Math.max(0,(z.slowTime||0)-dt);z.stunTime=Math.max(0,(z.stunTime||0)-dt);
 }

 if(player.skills.shield&&!player.shieldReady){player.shieldTimer=Math.max(0,player.shieldTimer-dt);if(!player.shieldTimer)player.shieldReady=true;}
}
function segmentDistance(x,y,ax,ay,bx,by){
 const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)):0;
 return Math.hypot(x-ax-t*dx,y-ay-t*dy);
}
function bossTellDuration(b,base){return base*(player.specialization==='threatReader'&&Math.hypot(b.x-player.x,b.y-player.y)<=180?1.2:1);}
function tickBoss(dt){const b=boss,x=b?.x,y=b?.y,phase=b?.phase;tickBossMotion(dt);if(b&&b===boss&&b.hp>0){globalThis.ScrewEnemyAnimation?.advance(b,x,y);globalThis.ScrewBossVisuals?.advance(b,phase,dt);}}
// Short encounters keep normal visible movement. After 15 seconds a boss
// can close the gap in view, but only during approach and never into contact.
function pursuingBoss(b){return clock-b.spawnTime>=15;}
function regroupBoss(b,dt){
 if(b.phase!=='approach'||b.stunTime>0||!(dt>0))return;
 const dx=player.x-b.x,dy=player.y-b.y,d=Math.hypot(dx,dy);
 const ox=Math.max(camera.x-b.x-b.r,b.x-camera.x-width-b.r,0);
 const oy=Math.max(camera.y-b.y-b.r,b.y-camera.y-height-b.r,0);
 if(pursuingBoss(b)&&!ox&&!oy){
  if(d<=135)return;
  const speed=Math.min(560,player.speed*2.4);
  const step=Math.min(d-135,speed*(b.slowTime>0?.5:1)*dt);
  b.x+=dx/d*step;b.y+=dy/d*step;
  return;
 }
 if(!(ox||oy)||d<=260)return;
 const edge=d*Math.max(ox/Math.abs(dx||1),oy/Math.abs(dy||1));
 // Prisma spends only 2.5 of every 7.1 seconds approaching.
 const pace=(b.id==='prism'?3.2:b.id==='brute'?2:1.6)*player.speed;
 const step=Math.min(edge,d-260,pace*(b.slowTime>0?.5:1)*dt);
 b.x+=dx/d*step;b.y+=dy/d*step;
}
function tickBossMotion(dt){
 if(boss&&boss.hp>0&&boss.id!=='prism')regroupBoss(boss,dt);
 if(!boss||boss.hp<=0)return;if(boss.id==='prism'){tickPrismBoss(dt);return;}if(boss.id==='scrapper'||boss.id==='coil'){tickSpecialBoss(dt);return;}const b=boss;b.hit=Math.max(0,b.hit-dt);b.timer-=dt;
 if(b.phase==='approach'){
  const dx=player.x-b.x,dy=player.y-b.y,d=Math.hypot(dx,dy)||1;
  b.x+=dx/d*b.speed*(b.stunTime>0 ? 0 : b.slowTime>0 ? .5 : 1)*dt;b.y+=dy/d*b.speed*(b.stunTime>0 ? 0 : b.slowTime>0 ? .5 : 1)*dt;
  if(b.timer<=0){b.dx=dx/d;b.dy=dy/d;b.phase=b.turn++%2===0?'tellDash':'tellVolley';b.timer=bossTellDuration(b,.95);}
 }else if(b.phase==='tellDash'&&b.timer<=0){sound('bossAttack');b.phase='dash';b.timer=.65;}
 else if(b.phase==='dash'){
  const x=b.x,y=b.y;b.x+=b.dx*360*(b.stunTime>0 ? 0 : b.slowTime>0 ? .5 : 1)*dt;b.y+=b.dy*360*(b.stunTime>0 ? 0 : b.slowTime>0 ? .5 : 1)*dt;
  if(segmentDistance(player.x,player.y,x,y,b.x,b.y)<b.r+14)hurtPlayer(20,b.x,b.y,'boss-contact');
  if(b.timer<=0){b.phase='approach';b.timer=2;}
 }else if(b.phase==='tellVolley'&&b.timer<=0){sound('bossAttack');
  const a=Math.atan2(b.dy,b.dx);
  for(let i=0;i<12;i++){const angle=a+i*Math.PI*2/12;hostile.push({x:b.x,y:b.y,vx:Math.cos(angle)*145,vy:Math.sin(angle)*145,life:4,r:7});}
  b.phase='approach';b.timer=2.5;
 }
 if(Math.hypot(player.x-b.x,player.y-b.y)<b.r+14)hurtPlayer(20,b.x,b.y,'boss-contact');
}
function tickSpecialBoss(dt){
 const b=boss;b.hit=Math.max(0,b.hit-dt);b.timer-=dt;
 if(b.id==='scrapper'){const dx=player.x-b.x,dy=player.y-b.y,d=Math.hypot(dx,dy)||1,factor=b.stunTime>0?0:b.slowTime>0?.5:1,move=d>240?1:d<180?-.6:0;b.x+=dx/d*b.speed*factor*move*dt;b.y+=dy/d*b.speed*factor*move*dt;}
 if(b.phase==='approach'){
  const dx=player.x-b.x,dy=player.y-b.y,d=Math.hypot(dx,dy)||1,factor=b.stunTime>0?0:b.slowTime>0?.5:1;
  // Both specialists approach slowly; their danger comes from area control.
  if(b.id!=='scrapper'&&d>140){b.x+=dx/d*b.speed*factor*dt;b.y+=dy/d*b.speed*factor*dt;}
  if(b.timer<=0){b.dx=dx/d;b.dy=dy/d;
   if(b.id==='scrapper'){
    b.phase='tellMortar';b.timer=bossTellDuration(b,1.4);
    for(let i=-1;i<=1;i++)hazards.push({type:'pool',x:player.x+i*95,y:player.y+(i===0?0:55),r:44,delay:b.timer+dt,tellDuration:b.timer,life:5,owner:b});
   }else{b.phase=b.turn++%2===0?'tellPulse':'tellFan';b.timer=bossTellDuration(b,1.1);}
  }
 }else if(b.phase==='tellMortar'&&b.timer<=0){sound('bossAttack');b.phase='approach';b.timer=4;}
 else if(b.phase==='tellPulse'&&b.timer<=0){sound('bossAttack');hazards.push({type:'ring',x:b.x,y:b.y,r:28,previous:28,speed:100,life:2.8,delay:0,owner:b});b.phase='approach';b.timer=3;}
 else if(b.phase==='tellFan'&&b.timer<=0){sound('bossAttack');
  const angle=Math.atan2(b.dy,b.dx);
  for(let i=-2;i<=2;i++){const a=angle+i*.22;hostile.push({x:b.x,y:b.y,vx:Math.cos(a)*190,vy:Math.sin(a)*190,life:4,r:7,color:'#c3b6ed'});}
  b.phase='approach';b.timer=3;
 }
 if(Math.hypot(player.x-b.x,player.y-b.y)<b.r+14)hurtPlayer(20,b.x,b.y,'boss-contact');
}
function tickHazards(dt){
 for(const h of hazards){
  if(h.owner.hp<=0){h.life=0;continue;}
  const active=Math.min(h.life,Math.max(0,dt-Math.max(0,h.delay)));h.delay=Math.max(0,h.delay-dt);if(active===0)continue;
  h.life-=active;
  if(h.type==='laser'){const perpendicular=h.axis==='vertical'?player.x:player.y;if(Math.abs(perpendicular-h.coordinate)<=h.width/2+14)hurtPlayer(20,h.owner.x,h.owner.y,'boss-hazard');continue;}
  const distance=Math.hypot(player.x-h.x,player.y-h.y);
  if(h.type==='ring'){h.previous=h.r;h.r+=h.speed*active;if(distance>=h.previous-20&&distance<=h.r+20)hurtPlayer(14,h.x,h.y,'boss-hazard');}
  else if(distance<h.r+14)hurtPlayer(12,h.x,h.y,'boss-hazard');
 }
 hazards=hazards.filter(h=>h.life>0).slice(-60);
}
function drawHazards(){
 for(const h of hazards){
  if(h.type==='laser'){
   ctx.save();ctx.strokeStyle=h.delay>0?'#ff9670':'#fff0c7';ctx.lineWidth=h.delay>0?2:h.width;ctx.setLineDash?.(h.delay>0?[12,10]:[]);ctx.beginPath();
   if(h.axis==='vertical'){ctx.moveTo(h.coordinate,camera.y);ctx.lineTo(h.coordinate,camera.y+height);}else{ctx.moveTo(camera.x,h.coordinate);ctx.lineTo(camera.x+width,h.coordinate);}ctx.stroke();
   if(h.delay<=0){ctx.strokeStyle='#ff765b';ctx.lineWidth=4;ctx.stroke();}ctx.restore();continue;
  }
  ctx.strokeStyle=h.type==='ring'?'#c3b6ed':'#b6d38d';ctx.lineWidth=h.type==='ring'?7:2;
  if(h.type==='pool'){ctx.fillStyle=h.delay>0?'rgba(182,211,141,.10)':'rgba(129,163,88,.32)';ctx.beginPath();ctx.arc(h.x,h.y,h.r,0,Math.PI*2);ctx.fill();}
  ctx.beginPath();ctx.arc(h.x,h.y,h.r,0,Math.PI*2);ctx.stroke();
  if(h.delay>0){ctx.lineWidth=3;ctx.beginPath();ctx.arc(h.x,h.y,h.r+5,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-h.delay/(h.tellDuration||1.4)));ctx.stroke();ctx.fillStyle='#d1e2aa';ctx.fillRect(h.x-7,h.y-1,14,2);ctx.fillRect(h.x-1,h.y-7,2,14);}
 }
}
function tick(dt){
 if(state!=='playing'||!Number.isFinite(dt)||dt<=0)return;
 if(clock>=RUN_DURATION){finishTimedRun();return;}
 dt=Math.min(dt,RUN_DURATION-clock);
 sparkStream=beginSparkStream(dt);feedbackMembers=new Set(feedback);
 try{
 const previousDroneTier=droneMaturity()?.tier||0;clock+=dt;const currentDroneTier=droneMaturity()?.tier||0;if(currentDroneTier>previousDroneTier){sound('upgrade');toast(currentDroneTier===3?'DRONES CALIBRADOS · 3/3':'CALIBRAÇÃO DOS DRONES · '+currentDroneTier+'/3','#7de7f6');}
 player.inv=Math.max(0,player.inv-dt);for(const slot of weaponSlots)slot.weaponKick=Math.max(0,slot.weaponKick-dt*12);tickStatuses(dt);
 const {x:dx,y:dy}=effectiveMovement(),length=Math.hypot(dx,dy)||1;
 const dashDt=Math.min(dt,player.dashTime),normalDt=dt-dashDt;
 player.x+=dx/length*player.speed*normalDt+player.dashDx*player.speed*3*dashDt;player.y+=dy/length*player.speed*normalDt+player.dashDy*player.speed*3*dashDt;
 player.dashTime=Math.max(0,player.dashTime-dt);
 const moving=dx!==0||dy!==0||dashDt>0;const priorStationary=player.stationary;player.stationary=moving?0:player.stationary+dt;if(player.skills.regen&&!moving)healPlayer(Math.max(0,player.stationary-Math.max(3,priorStationary))*2);player.stride+=(Number(moving)-player.stride)*(1-Math.exp(-14*dt));if(moving)player.walkPhase+=player.speed*dt*.055;
 {const mx=dashDt>0?player.dashDx:dx,my=dashDt>0?player.dashDy:dy;if(moving)player.facing=Math.abs(mx)>Math.abs(my)?(mx>0?'right':'left'):(my>0?'down':'up');const animation=runRobot.id==='prot'?protAnimation:chassisAnimations.get(runRobot.id);if(animation){animation.play(moving?'walk':'idle',player.facing||'down');animation.update(dt);}}
 syncCamera(dt);syncTouchAim();
 tickCollimator(dt);tickRivetMatrix(dt);
 enemies=enemies.filter(z=>z.hp>0);
 const bossAlive=!!boss&&boss.hp>0,bossDue=clock>=bossTime(bossIndex)&&!bossAlive&&!bossReward;
 tickHordeDirector(dt);
 if(bossDue)spawnBoss();
 if(weaponSlots.length===1)tickWeaponFire(weaponSlots[0],dt);else{for(let i=0;i<weaponSlots.length;i++)tickWeaponFire(weaponSlots[(weaponFireCursor+i)%weaponSlots.length],dt);if(firing&&aim.active)weaponFireCursor=(weaponFireCursor+1)%weaponSlots.length;}
 orderRivetFeedContacts(dt);
 if(bullets.length)buildCollisionGrid();
 for(const b of bullets){
  if(b.entityShot){tickRivetProjectile(b,dt);continue;}
  const ax=b.x,ay=b.y;
  if((b.weapon||runWeapon).returning&&b.life<=b.maxLife/2){if(!b.returning){b.returning=true;b.hit.clear();}const d=Math.hypot(player.x-b.x,player.y-b.y)||1;b.vx=(player.x-b.x)/d*(b.returnSpeed??(runWeapon.speed||360)*player.projectileSpeed);b.vy=(player.y-b.y)/d*(b.returnSpeed??(runWeapon.speed||360)*player.projectileSpeed);if(d<16)b.life=0;}
  const lifeBefore=b.life;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;
  const field=player.collimator?.field,crossing=!b.collimated&&field&&lifeBefore>0?globalThis.ScrewSegmentCircle.entry(ax,ay,b.x,b.y,field.x,field.y,field.r):null;
  // Preserve the legacy detonation position, while refusing a crossing after the fuse ended.
  const entry=crossing!==null&&(b.life>0||crossing<lifeBefore/dt-8*Number.EPSILON)?crossing:null,baseDamage=b.damage;let travelled=1;
  if(absorbRivetProjectile(b,ax,ay,dt,lifeBefore,entry,baseDamage))continue;
  if(b.life<=0){if(entry!==null)collimateProjectile(b,baseDamage);const w=b.weapon||runWeapon;if(w.detonate&&!b.detonated){b.detonated=true;explodeAt(b.x,b.y,b.damage,w.explosion,null,b);}continue;}
  const hit=bulletCandidates(ax,ay,b.x,b.y,b.radius).filter(z=>z.hp>0&&!b.hit.has(z)&&segmentDistance(z.x,z.y,ax,ay,b.x,b.y)<z.r+b.radius).sort((a,z)=>Math.hypot(a.x-ax,a.y-ay)-Math.hypot(z.x-ax,z.y-ay));
  for(const z of hit){if(b.remaining<=0)break;if(z.hp<=0)continue;
   // Preserve legacy hit ordering, but sample the field at each body's swept contact.
   const contact=entry===null?null:globalThis.ScrewSegmentCircle.entry(ax,ay,b.x,b.y,z.x,z.y,z.r+b.radius);
   b.hit.add(z);
   if(entry!==null){b.damage=baseDamage*(contact!==null&&contact+8*Number.EPSILON>=entry?1.35:1);try{impact(z,b);}finally{b.damage=baseDamage;}}else impact(z,b);
   b.remaining--;if(!b.remaining){travelled=contact??0;if(bounceProjectile(b,z))break;b.life=0;}
  }
  if(entry!==null&&entry<=travelled+8*Number.EPSILON)collimateProjectile(b,baseDamage);
 }
 collisionGrid=null;bullets=bullets.filter(b=>b.life>0);finishRivetMatrixTick();
 const packGrid=buildPackGrid();
 for(const z of enemies){
  if(z.hp<=0)continue;z.hit=Math.max(0,z.hit-dt);const playerDistance=Math.hypot(player.x-z.x,player.y-z.y),chase=player.decoy&&commonPursuer(z)?player.decoy:player,dx=chase.x-z.x,dy=chase.y-z.y,d=Math.hypot(dx,dy)||1;
  if(z.enemyType==='shieldPolice'&&z.shieldHp===0){const oldX=z.x,oldY=z.y;tickPoliceCharge(z,dt);globalThis.ScrewEnemyAnimation?.advance(z,oldX,oldY);checkEnemyContact(z,oldX,oldY);continue;}
  let move=1;
  if(z.enemyType==='expolice'){
   const ideal=245,retreat=170;move=d>ideal?1:d<retreat?-.65:0;z.shotCooldown-=dt;
   if(d<560&&z.shotCooldown<=0){fireCommonShooter(z);z.shotCooldown=2.8;}
  }else if(z.minionType==='gunner'||z.minionType==='conductor'){
   const ideal=z.minionType==='gunner'?220:180,retreat=z.minionType==='gunner'?145:115;
   move=d>ideal?1:d<retreat?-.7:0;z.shotCooldown-=dt;
   if(d<560&&z.shotCooldown<=0){fireBossMinion(z,z.minionType==='conductor');z.shotCooldown=z.minionType==='gunner'?2.2:2.8;}
  }
  const status=z.stunTime>0?0:z.slowTime>0?.5:1,speed=z.speed,oldX=z.x,oldY=z.y;const direction=packDirection(z,dx/d,dy/d,playerDistance,packGrid);z.x+=direction.x*speed*move*status*dt;z.y+=direction.y*speed*move*status*dt;globalThis.ScrewEnemyAnimation?.advance(z,oldX,oldY);
  checkEnemyContact(z,oldX,oldY);
 }
 tickBoss(dt);tickHazards(dt);tickDrones(dt);tickSensor(dt);tickRotors(dt);
 if(state==='playing')globalThis.ScrewEnemyCollision.separate(enemies);
 for(const b of hostile){const ax=b.x,ay=b.y,brake=player.specialization==='magneticBrake'&&Math.hypot(b.x-player.x,b.y-player.y)<=90?.75:1;b.x+=b.vx*dt*brake;b.y+=b.vy*dt*brake;b.life-=dt;if(segmentDistance(player.x,player.y,ax,ay,b.x,b.y)<b.r+14){hurtPlayer(b.damage||12,b.x,b.y,b.source||'projectile');b.life=0;}}
 hostile=hostile.filter(b=>b.life>0);
 if(state==='playing'){
 for(const g of gems){const d=Math.hypot(g.x-player.x,g.y-player.y);if(d<player.magnet){g.x+=(player.x-g.x)*Math.min(1,dt*9);g.y+=(player.y-g.y)*Math.min(1,dt*9);}if(d<18){g.collected=true;sound("pickup");effects.push({x:player.x,y:player.y,r:24,life:.18,max:.18,color:'#3cc7f4'});xp+=player.skills.xp?2:1;
  if(moving&&player.skills.fieldScavenge&&clock>=player.fieldScavengeReady){
   const slot=weaponSlots.find(slot=>slot.reloadTime===0&&slot.ammo<magazineSize(slot));
   if(slot&&recoverWeaponAmmo(slot,1,'fieldScavenge'))player.fieldScavengeReady=clock+1.25;
  }
 }}
 gems=gems.filter(g=>!g.collected);
 let recoveredBolts=0;
 for(const piece of scrap){piece.life-=dt;const d=Math.hypot(piece.x-player.x,piece.y-player.y);if(d<player.magnet){piece.x+=(player.x-piece.x)*Math.min(1,dt*9);piece.y+=(player.y-piece.y)*Math.min(1,dt*9);}if(d<18){piece.collected=true;if(piece.repair)healPlayer(piece.repair);else recoveredBolts+=piece.value;effects.push({x:player.x,y:player.y,r:20,life:.2,max:.2,color:piece.repair?'#8ff0ab':'#ffd27c'});}}
 scrap=scrap.filter(piece=>!piece.collected&&piece.life>0);
 if(recoveredBolts){profile.bolts=profileCount(profile.bolts+recoveredBolts);saveProfile();toast('PARAFUSOS RECUPERADOS · +'+recoveredBolts,'#ffd27c');}
 }
 finishSparkStream();
 for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}sparks=sparks.filter(p=>p.life>0).slice(-600);
 for(const notice of combatNotices)notice.life-=dt;combatNotices=combatNotices.filter(n=>n.life>0);
 for(const f of feedback){f.y-=28*dt;f.life-=dt;}feedback=feedback.filter(f=>f.life>0).slice(-100);finishFeedbackPhase();
 for(const e of effects)e.life-=dt;effects=effects.filter(e=>e.life>0).slice(-150);upgradeFlash=Math.max(0,upgradeFlash-dt);
 if(state==='playing'&&clock>=RUN_DURATION-1e-8)finishTimedRun();
 if(state==='playing'){
  if(bossReward){bossReward=false;healPlayer(bossRepairAmount());}
  if(state==='playing'&&bossChests.some(c=>Math.hypot(c.x-player.x,c.y-player.y)<40)){const index=bossChests.findIndex(c=>Math.hypot(c.x-player.x,c.y-player.y)<40),chest=bossChests.splice(index,1)[0];sound('pickup');offerBossRelic(chest);}
  else if(state==='playing'&&xp>=need){xp-=need;level++;need=Math.ceil(need*PROGRESSION.growth);if(level===GAMBIARRA_LEVEL)offerGambiarra();else upgrade();}
 }
 if(feedback.length>100)feedback.splice(0,feedback.length-100);if(effects.length>150)effects.splice(0,effects.length-150);
 updateHUD();
 }finally{sparkStream=null;finishFeedbackPhase();}
}
function drawRobot(){
 const animation=chassisAnimations.get(runRobot?.id);if(animation){ctx.save();ctx.strokeStyle='rgba(60,199,244,.85)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(player.x,player.y+25,30,9,0,0,Math.PI*2);ctx.stroke();if(player.inv>0)ctx.globalAlpha=.6;animation.draw(ctx,player.x,player.y+28);ctx.restore();return;}
 if(runRobot?.id==='prot'&&protSprite&&protSprite.complete&&protSprite.naturalWidth>0){
  ctx.save();ctx.translate(player.x,player.y);ctx.fillStyle='rgba(4,12,20,.8)';ctx.beginPath();ctx.ellipse(0,25,29,8,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(60,199,244,.85)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,22,32,10,0,0,Math.PI*2);ctx.stroke();if(player.inv>0)ctx.globalAlpha=.6;ctx.imageSmoothingEnabled=false;if(protAnimation)protAnimation.draw(ctx,0,globalThis.ScrewProtAnimation.groundOffset);else ctx.drawImage(protSprite,-29,-36,58,72);ctx.restore();return;
 }
 if(runRobot?.id==='bastion'||runRobot?.sprite==='bastion'){
  ctx.save();ctx.translate(player.x,player.y);ctx.scale(.8,.8);if(runRobot.fallbackFilter||runRobot.filter)ctx.filter=runRobot.fallbackFilter||runRobot.filter;if(player.inv>0)ctx.globalAlpha=.6;
  if(robotSprite&&robotSprite.complete&&robotSprite.naturalWidth>0){const frame=player.stride>.1?Math.floor(player.walkPhase*1.4)%4:0;ctx.imageSmoothingEnabled=false;ctx.drawImage(robotSprite,frame*64,0,64,80,-32,-44,64,80);}
  else{ctx.fillStyle='#4f6b7a';ctx.fillRect(-26,-20,52,40);ctx.fillStyle='#e8ddc9';ctx.fillRect(-31,-18,14,18);ctx.fillRect(17,-18,14,18);ctx.fillRect(-20,22,15,12);ctx.fillRect(5,22,15,12);ctx.fillStyle='#3cc7f4';ctx.fillRect(-10,-10,20,5);ctx.fillRect(-6,5,12,8);}
  ctx.restore();return;
 }
 ctx.save();ctx.translate(player.x,player.y);ctx.scale(.85,.85);if(player.inv>0)ctx.globalAlpha=.5+Math.sin(player.inv*40)*.3;
 // Heavy humanoid with opposing arms and articulated legs.
const stride=player.stride||0,phase=player.walkPhase||0;
const step=Math.sin(phase)*stride,bob=Math.abs(Math.cos(phase))*stride*1.8;
ctx.fillStyle='#040b15';ctx.beginPath();ctx.ellipse(0,23,21,6,0,0,Math.PI*2);ctx.fill();
ctx.save();ctx.translate(0,-bob);
for(const side of [-1,1]){
 ctx.save();ctx.translate(side*8,10);ctx.rotate(step*side*.26);
 ctx.fillStyle='#162c44';ctx.fillRect(-5,-3,10,10);
 ctx.fillStyle='#abc3db';ctx.fillRect(-5,3,10,10);
 ctx.fillStyle='#3d7fba';ctx.fillRect(-5,10,10,6);
 ctx.fillStyle='#253e58';ctx.fillRect(-4,16,8,6);
 ctx.fillStyle='#c2d8eb';ctx.fillRect(-6,21,12,6);
 ctx.fillStyle='#0b1b2d';ctx.fillRect(-6,26,12,3);ctx.restore();
}
ctx.fillStyle='#152e4b';ctx.fillRect(-11,3,22,8);
ctx.fillStyle='#bdd3e6';ctx.beginPath();ctx.moveTo(-16,-16);ctx.lineTo(16,-16);ctx.lineTo(12,3);ctx.lineTo(-12,3);ctx.closePath();ctx.fill();
ctx.fillStyle='#2c6ea7';ctx.fillRect(-12,-13,24,7);
ctx.fillStyle='#102945';ctx.fillRect(-6,-8,12,11);
ctx.fillStyle='#71e7ff';ctx.beginPath();ctx.arc(0,-3,4,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#e6f6ff';ctx.fillRect(-2,-5,3,3);
for(const side of [-1,1]){
 ctx.save();ctx.translate(side*18,-11);ctx.rotate(-step*side*.28);
 ctx.fillStyle='#416c94';ctx.fillRect(-6,-7,12,12);
 ctx.fillStyle='#d1e3f3';ctx.fillRect(-6,-7,12,5);
 ctx.fillStyle='#192d42';ctx.fillRect(-3,5,6,6);
 ctx.fillStyle='#8daac4';ctx.fillRect(-5,9,10,10);
 ctx.fillStyle='#274969';ctx.fillRect(-5,16,10,6);ctx.restore();
}
ctx.fillStyle='#162c44';ctx.fillRect(-4,-21,8,6);
ctx.fillStyle='#d3e5f2';ctx.fillRect(-8,-31,16,12);
ctx.fillStyle='#3f7199';ctx.fillRect(-10,-28,3,8);ctx.fillRect(7,-28,3,8);
ctx.fillStyle='#0a223c';ctx.fillRect(-6,-27,12,5);
ctx.fillStyle='#77eaff';ctx.fillRect(-5,-26,10,2);
ctx.fillStyle='#386a94';ctx.fillRect(-4,-20,8,3);
ctx.restore();

 ctx.restore();
}
// Zombie art is cosmetic; a procedural fallback remains available while the atlas loads.
function drawEnemyBadge(z,top){
 if(!z.minionType&&!z.minionBadge)return;
 const label=localizedText(z.minionBadge||z.minionType.toUpperCase()),badgeWidth=label.length*6+10;ctx.fillStyle='#07121b';ctx.fillRect(-badgeWidth/2,top-16,badgeWidth,14);ctx.fillStyle=z.minionColor||'#ffd27c';ctx.fillRect(-badgeWidth/2+1,top-15,badgeWidth-2,12);ctx.fillStyle='#07121b';ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillText(label,0,top-6);
}
function drawZombie(z,heavy=false){
 heavy=heavy||!!z.heavy;
 const variantIndex=heavy?2:(z.variant||0),sprite=zombieSprites[variantIndex];
 const animated=globalThis.ScrewZombieRenderer?.draw(ctx,z,variantIndex,heavy?95:58*Math.max(.88,Math.min(1.12,z.r/13)));
 if(animated){
  if(z.slowTime>0||z.burnTime>0||z.stunTime>0||z.minionType||z.minionBadge){
   const {height,width}=animated,dx=-width/2,dy=-height*.55;ctx.save();ctx.translate(Math.round(z.x),Math.round(z.y));
   if(z.slowTime>0){ctx.strokeStyle='#9cecff';ctx.lineWidth=1.5;ctx.strokeRect(dx-2,dy-2,width+4,height+4);}
   if(z.burnTime>0){ctx.fillStyle='#ff934d';ctx.fillRect(-width*.43,height*.08,3,6);ctx.fillRect(width*.3,-height*.06,3,6);}
   if(z.stunTime>0){ctx.strokeStyle='#c5f6ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,dy-3);ctx.lineTo(-2,dy-7);ctx.lineTo(2,dy-2);ctx.lineTo(8,dy-6);ctx.stroke();}
   window.drawEnemyWeapon?.(ctx,z,player);drawEnemyBadge(z,dy);ctx.restore();
  }
  return;
 }

 if(sprite?.complete&&sprite.naturalWidth){
  const phase=clock*(heavy?3:5)+z.x*.013+z.y*.009;
  const height=heavy?95:58*Math.max(.88,Math.min(1.12,z.r/13)),width=height*sprite.naturalWidth/sprite.naturalHeight;
  const bob=z.stunTime>0?0:Math.abs(Math.sin(phase))*(heavy?1.6:1.2);
  ctx.save();ctx.translate(Math.round(z.x),Math.round(z.y));
  ctx.fillStyle='rgba(0,0,0,.42)';ctx.beginPath();ctx.ellipse(0,height*.39,width*.44,height*.1,0,0,Math.PI*2);ctx.fill();
  ctx.rotate(z.stunTime>0?0:Math.sin(phase)*.035);ctx.translate(0,-bob);ctx.imageSmoothingEnabled=false;
  const dx=-width/2,dy=-height*.55;ctx.drawImage(sprite,dx,dy,width,height);
  if(z.hit>0){ctx.globalCompositeOperation='source-atop';ctx.fillStyle='rgba(255,255,255,.72)';ctx.fillRect(dx,dy,width,height);ctx.globalCompositeOperation='source-over';}
  if(z.slowTime>0){ctx.strokeStyle='#9cecff';ctx.lineWidth=1.5;ctx.strokeRect(dx-2,dy-2,width+4,height+4);}
  if(z.burnTime>0){ctx.fillStyle='#ff934d';ctx.fillRect(-width*.43,height*.08,3,6);ctx.fillRect(width*.3,-height*.06,3,6);}
  if(z.stunTime>0){ctx.strokeStyle='#c5f6ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,dy-3);ctx.lineTo(-2,dy-7);ctx.lineTo(2,dy-2);ctx.lineTo(8,dy-6);ctx.stroke();}
  window.drawEnemyWeapon?.(ctx,z,player);drawEnemyBadge(z,dy);
  ctx.restore();return;
 }
 const scale=heavy?2.35:z.r/11,phase=clock*(heavy?3:5)+z.x*.013+z.y*.009;
 const step=z.stunTime>0?0:Math.sin(phase)*2,bob=z.stunTime>0?0:Math.abs(Math.sin(phase))*1.2;
 ctx.save();ctx.translate(Math.round(z.x),Math.round(z.y));
 ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(0,scale*13,scale*15,scale*4,0,0,Math.PI*2);ctx.fill();
 ctx.scale(scale,scale);ctx.translate(0,-bob);
 const outline='#111722',cloth=z.hit>0?'#fff0d7':heavy?'#b27d48':'#78894e',skin=z.hit>0?'#ffffff':'#c5d18a';
 // Boots and trouser legs alternate without changing position or hitboxes.
 for(const side of [-1,1]){const gait=side*step;ctx.fillStyle=outline;ctx.fillRect(side*5-4,5+gait,8,11);ctx.fillStyle='#293e3d';ctx.fillRect(side*5-3,6+gait,6,6);ctx.fillStyle='#14282d';ctx.fillRect(side*5-4,12+gait,9,4);}
 ctx.fillStyle=outline;ctx.fillRect(-11,-10,22,20);ctx.fillStyle=cloth;ctx.fillRect(-9,-9,18,17);
 ctx.fillStyle=heavy?'#aa8b59':'#617267';ctx.fillRect(-9,-9,6,5);ctx.fillRect(4,-9,5,4);
 ctx.fillStyle='#162d33';ctx.fillRect(-2,-8,3,16);ctx.fillStyle='#c79758';ctx.fillRect(-6,2,4,3);ctx.fillRect(4,-5,3,4);
 for(const side of [-1,1]){ctx.fillStyle=outline;ctx.fillRect(side*12-3,-7-side*step,7,16);ctx.fillStyle=cloth;ctx.fillRect(side*12-2,-6-side*step,5,10);ctx.fillStyle=skin;ctx.fillRect(side*12-2,4-side*step,5,5);}
 ctx.fillStyle=outline;ctx.fillRect(-7,-22,14,15);ctx.fillStyle=skin;ctx.fillRect(-5,-20,10,11);
 ctx.fillStyle='#354f49';ctx.fillRect(-6,-22,11,4);ctx.fillRect(-7,-19,3,4);
 ctx.fillStyle='#182c31';ctx.fillRect(-5,-16,4,3);ctx.fillRect(2,-16,4,3);
 ctx.fillStyle=heavy?'#ffd078':'#ffd078';ctx.fillRect(-4,-16,2,2);ctx.fillRect(3,-16,2,2);
 ctx.fillStyle='#263e3c';ctx.fillRect(-2,-11,5,2);
 if(heavy){ctx.fillStyle='#172a31';ctx.fillRect(-17,-12,8,9);ctx.fillRect(9,-12,8,9);ctx.fillStyle='#b78d50';ctx.fillRect(-16,-11,6,3);ctx.fillRect(10,-11,6,3);}
 if(z.slowTime>0){ctx.strokeStyle='#9cecff';ctx.lineWidth=1;ctx.strokeRect(-18,-25,36,43);}
 if(z.burnTime>0){ctx.fillStyle='#ff934d';ctx.fillRect(-13,4,3,6);ctx.fillRect(10,-4,3,5);}
 if(z.stunTime>0){ctx.strokeStyle='#c5f6ff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-7,-27);ctx.lineTo(-2,-30);ctx.lineTo(2,-26);ctx.lineTo(8,-29);ctx.stroke();}
 window.drawEnemyWeapon?.(ctx,z,player);drawEnemyBadge(z,-25);
 ctx.restore();
}
function drawSpecialBoss(b){
 if(globalThis.ScrewBossVisuals?.draw(ctx,b,player,clock))return;
 ctx.save();ctx.translate(b.x,b.y);
 ctx.fillStyle='rgba(0,0,0,.4)';ctx.beginPath();ctx.ellipse(0,30,38,10,0,0,Math.PI*2);ctx.fill();
 const color=b.hit>0?'#ffffff':b.id==='scrapper'?'#8c9f67':'#8d83b4';
 ctx.fillStyle='#13242d';ctx.fillRect(-24,-28,48,57);ctx.fillStyle=color;ctx.fillRect(-20,-24,40,48);
 ctx.fillStyle='#233843';ctx.fillRect(-15,17,12,20);ctx.fillRect(3,17,12,20);ctx.fillStyle='#0a1823';ctx.fillRect(-17,31,16,7);ctx.fillRect(1,31,16,7);
 ctx.fillStyle='#12232e';ctx.fillRect(-13,-37,26,22);ctx.fillStyle=color;ctx.fillRect(-11,-35,22,5);ctx.fillStyle=b.id==='scrapper'?'#e0d49a':'#dfd1ff';ctx.fillRect(-8,-27,16,4);
 if(b.id==='scrapper'){
  ctx.fillStyle='#263e38';ctx.fillRect(-35,-21,14,42);ctx.fillRect(21,-21,14,42);ctx.fillStyle='#d5ba7f';ctx.fillRect(-33,-19,10,8);ctx.fillRect(23,-19,10,8);ctx.fillStyle='#172b2c';ctx.fillRect(-12,-9,24,20);ctx.fillStyle='#b6d38d';ctx.fillRect(-8,-5,16,5);
 }else{
  for(const side of [-1,1]){ctx.fillStyle='#2b2945';ctx.fillRect(side*30-8,-24,16,43);ctx.strokeStyle='#c3b6ed';ctx.lineWidth=3;for(let i=0;i<4;i++)ctx.strokeRect(side*30-10,-22+i*10,20,5);}
  ctx.strokeStyle='#d7c6ff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,1,10,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#efe5ff';ctx.fillRect(-3,-2,6,6);
 }
 ctx.restore();
}
function drawBossChests(){
 for(const chest of bossChests){
  if(chest.x<camera.x-80||chest.x>camera.x+width+80||chest.y<camera.y-100||chest.y>camera.y+height+100)continue;
  const pulse=.65+Math.sin(clock*3+chest.id)*.2;ctx.save();ctx.translate(Math.round(chest.x),Math.round(chest.y));
  ctx.fillStyle='rgba(255,194,85,.12)';ctx.beginPath();ctx.ellipse(0,12,30,13,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(255,210,124,'+pulse+')';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,12,27,12,0,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#091522';ctx.fillRect(-20,-14,40,31);ctx.fillStyle='#655134';ctx.fillRect(-17,-11,34,25);ctx.fillStyle='#be9454';ctx.fillRect(-15,-9,30,8);ctx.fillStyle='#ffd27c';ctx.fillRect(-17,-1,34,3);ctx.fillRect(-12,-12,3,25);ctx.fillRect(9,-12,3,25);ctx.fillStyle='#fff1be';ctx.fillRect(-3,-3,6,9);ctx.fillStyle='#201f26';ctx.fillRect(-1,0,2,3);
  ctx.fillStyle='#fff1be';ctx.font='bold 11px monospace';ctx.textAlign='center';ctx.fillText(localizedText('PEÇA RARA'),0,-23);ctx.restore();
 }
}
function drawProjectile(b){
 if(b.entityShot){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));ctx.fillStyle='#294b5e';ctx.fillRect(-9,-4,16,8);ctx.fillStyle='#b9f7ff';ctx.fillRect(-5,-2,13,4);ctx.fillStyle='#ffffff';ctx.fillRect(6,-3,3,6);ctx.restore();return;}
 const w=b.weapon||runWeapon,id=w.id,color=w.burn?'#ffb363':w.freeze?'#9df2ef':id==='tesla'?'#c5b4ff':w.explosion?'#ffc17a':'#89ddff';
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));const visualScale=(b.radius||(w.radius||6))/(w.radius||6);ctx.scale(visualScale,visualScale);
 ctx.strokeStyle=color;ctx.lineWidth=id==='laser'?4:2;ctx.globalAlpha=.45;
 ctx.beginPath();ctx.moveTo(-Math.min(32,Math.hypot(b.vx,b.vy)*.025),0);ctx.lineTo(0,0);ctx.stroke();ctx.globalAlpha=1;
 if(b.collimated){ctx.strokeStyle='#7de7f6';ctx.lineWidth=1;ctx.strokeRect(-7,-7,14,14);}
 if(b.ruptureFactor){ctx.strokeStyle='#f1f8ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-12,-6);ctx.lineTo(-6,0);ctx.lineTo(-12,6);ctx.moveTo(-18,-6);ctx.lineTo(-12,0);ctx.lineTo(-18,6);ctx.stroke();}
 if(b.crit){ctx.strokeStyle='#ffe09a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-7,-7);ctx.lineTo(-1,-10);ctx.lineTo(7,-7);ctx.moveTo(-7,7);ctx.lineTo(-1,10);ctx.lineTo(7,7);ctx.stroke();}
 if(w.burn){ctx.fillStyle='#d96535';ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(-3,-6);ctx.lineTo(7,-3);ctx.lineTo(10,0);ctx.lineTo(7,3);ctx.lineTo(-3,6);ctx.closePath();ctx.fill();ctx.fillStyle='#ffe2a0';ctx.fillRect(-3,-2,10,4);}
 else if(w.freeze){ctx.fillStyle='#397f9a';ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(0,-7);ctx.lineTo(10,0);ctx.lineTo(0,7);ctx.closePath();ctx.fill();ctx.strokeStyle='#c6ffff';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#f2ffff';ctx.fillRect(-2,-2,5,4);}
 else if(id==='tesla'){ctx.strokeStyle='#9b82dd';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(-6,-4);ctx.lineTo(0,3);ctx.lineTo(7,-3);ctx.lineTo(13,0);ctx.stroke();ctx.strokeStyle='#eee4ff';ctx.lineWidth=2;ctx.stroke();}
 else if(id==='laser'){ctx.fillStyle='#519dbc';ctx.fillRect(-15,-3,27,6);ctx.fillStyle='#e4ffff';ctx.fillRect(-12,-1,27,2);}
 else if(w.returning){ctx.rotate(clock*12);ctx.fillStyle='#152f43';ctx.fillRect(-9,-3,18,6);ctx.fillRect(-3,-9,6,18);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();}
 else if(id==='harpoon'){ctx.fillStyle='#c3d3d7';ctx.fillRect(-13,-2,23,4);ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(4,-6);ctx.lineTo(4,6);ctx.closePath();ctx.fill();}
 else if(w.explosion){ctx.fillStyle='#294253';ctx.fillRect(-9,-5,16,10);ctx.fillStyle=color;ctx.fillRect(4,-4,6,8);ctx.fillStyle='#e8ddc9';ctx.fillRect(-5,-2,8,4);}
 else{ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,w.radius||6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f2fcff';ctx.fillRect(-2,-2,5,3);}
 ctx.restore();
}
// Deterministic world decoration: rendering never consumes combat randomness.
function terrainNoise(x,y,salt=0){let n=Math.imul(x,374761393)^Math.imul(y,668265263)^salt;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function drawArena(){
 if(!arenaPattern&&arenaTile?.complete&&arenaTile.naturalWidth)arenaPattern=ctx.createPattern(arenaTile,'repeat');
 if(arenaPattern){ctx.fillStyle=arenaPattern;ctx.fillRect(camera.x,camera.y,width,height);ctx.fillStyle='rgba(8,21,35,.82)';ctx.fillRect(camera.x,camera.y,width,height);}
 else{ctx.fillStyle='#223345';ctx.fillRect(camera.x,camera.y,width,height);}
 const size=512,left=Math.floor(camera.x/size),top=Math.floor(camera.y/size);
 for(let iy=top;iy<=Math.floor((camera.y+height)/size);iy++)for(let ix=left;ix<=Math.floor((camera.x+width)/size);ix++){
  const x=ix*size,y=iy*size,n=terrainNoise(ix,iy,701);
  if(n>.9){const px=x+100+terrainNoise(ix,iy,702)*280,py=y+90+terrainNoise(ix,iy,703)*300;ctx.fillStyle='#0b1722';ctx.fillRect(px-4,py+14,90,40);ctx.fillStyle='#26394b';ctx.fillRect(px,py+4,82,31);ctx.fillStyle='#566b7d';ctx.fillRect(px+9,py,66,8);ctx.fillStyle='#101e2c';ctx.fillRect(px+17,py+10,50,15);ctx.fillStyle='#263f55';ctx.fillRect(px+20,py+12,43,10);ctx.fillStyle='#0a141f';ctx.fillRect(px+7,py+26,12,12);ctx.fillRect(px+62,py+26,12,12);ctx.fillStyle='#bd784c';ctx.fillRect(px+3,py+13,4,5);ctx.fillRect(px+75,py+13,4,5);}
  if(n>.65&&n<.75){const bx=x+350+terrainNoise(ix,iy,704)*100,by=y+350+terrainNoise(ix,iy,705)*90;ctx.fillStyle='#101a27';ctx.fillRect(bx,by+16,17,4);ctx.fillStyle='#995f46';ctx.fillRect(bx+2,by,13,17);ctx.fillStyle='#c58a67';ctx.fillRect(bx+4,by+2,9,2);ctx.fillStyle='#3c5063';ctx.fillRect(bx+2,by+9,13,2);}
 }
 // Cool light follows the player without changing the infinite floor texture.
 if(typeof ctx.createRadialGradient==='function'){
  const light=ctx.createRadialGradient(player.x,player.y,16,player.x,player.y,320);
  if(light&&light.addColorStop){light.addColorStop(0,'rgba(60,199,244,.18)');light.addColorStop(.22,'rgba(60,199,244,.08)');light.addColorStop(1,'rgba(60,199,244,0)');ctx.fillStyle=light;ctx.fillRect(player.x-320,player.y-320,640,640);}
 }
}
function draw(){
 ctx.fillStyle='#0b1728';ctx.fillRect(0,0,width,height);if(!player)return;
 ctx.save();ctx.translate(-camera.x,-camera.y);drawArena();drawHazards();drawBossChests();if(player.decoy){ctx.strokeStyle='#a8f1ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(player.decoy.x,player.decoy.y,22,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#a8f1ff';ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.fillText(localizedText('ECO'),player.decoy.x,player.decoy.y-28);}if(player.markedTarget&&player.markTime>0){const marked=player.markedTarget;ctx.strokeStyle='#ffd27c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(marked.x,marked.y,marked.r+7,0,Math.PI*2);ctx.stroke();}
 for(const piece of scrap){const pulse=.8+Math.sin(clock*5+piece.x*.02)*.2;ctx.save();ctx.translate(Math.round(piece.x),Math.round(piece.y));ctx.globalAlpha=.65+pulse*.35;if(piece.repair){ctx.fillStyle='#153e29';ctx.fillRect(-9,-9,18,18);ctx.fillStyle='#9ff0b8';ctx.fillRect(-6,-2,12,4);ctx.fillRect(-2,-6,4,12);}else{ctx.fillStyle='#3a2d1c';ctx.fillRect(-7,-6,14,12);ctx.fillStyle='#b7833d';ctx.fillRect(-5,-5,10,9);ctx.fillStyle='#ffe09a';ctx.fillRect(-2,-7,4,3);ctx.fillRect(-2,3,4,3);ctx.fillStyle='#f6c45f';ctx.fillRect(-3,-3,6,6);ctx.fillStyle='#4c3920';ctx.fillRect(-1,-2,2,4);}ctx.restore();}
 for(const g of gems){
  ctx.fillStyle='rgba(60,199,244,.22)';ctx.beginPath();ctx.arc(g.x,g.y,14,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a8f1ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(g.x,g.y,8,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#071a27';ctx.beginPath();ctx.moveTo(g.x,g.y-7);ctx.lineTo(g.x+7,g.y);ctx.lineTo(g.x,g.y+7);ctx.lineTo(g.x-7,g.y);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3cc7f4';ctx.beginPath();ctx.moveTo(g.x,g.y-5);ctx.lineTo(g.x+5,g.y);ctx.lineTo(g.x,g.y+5);ctx.lineTo(g.x-5,g.y);ctx.closePath();ctx.fill();ctx.fillStyle='#e7fcff';ctx.fillRect(g.x-2,g.y-4,3,4);
 }
 for(const z of enemies)if(z.hp>0&&z.enemyType==='shieldPolice'&&z.policePhase==='aim'){ctx.strokeStyle='rgba(255,182,108,.65)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(z.x,z.y);ctx.lineTo(z.x+z.chargeDx*z.chargeRemaining,z.y+z.chargeDy*z.chargeRemaining);ctx.stroke();}
 for(const z of enemies.filter(z=>z.hp>0&&z.x>camera.x-100&&z.x<camera.x+width+100&&z.y>camera.y-120&&z.y<camera.y+height+120).sort((a,b)=>a.y-b.y))drawZombie(z);
 if(boss&&boss.hp>0){
  const b=boss;
  if(b.phase==='tellDash'){
   ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.dy,b.dx));ctx.fillStyle='rgba(255,150,60,.27)';ctx.fillRect(0,-46,360*.65,92);ctx.strokeStyle='#ffb66c';ctx.strokeRect(0,-46,360*.65,92);ctx.restore();
  }else if(b.phase==='tellVolley'||b.phase==='tellPulse'){
   ctx.strokeStyle=b.id==='coil'?'#c3b6ed':'#ffb66c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(b.x,b.y,65,0,Math.PI*2);ctx.stroke();
   for(let i=0;b.id!=='coil'&&i<12;i++){const a=Math.atan2(b.dy,b.dx)+i*Math.PI*2/12;ctx.fillStyle='#ffb66c';ctx.beginPath();ctx.arc(b.x+Math.cos(a)*65,b.y+Math.sin(a)*65,4,0,Math.PI*2);ctx.fill();}
  }
  if(b.phase==='tellFan'){ctx.strokeStyle='#c3b6ed';ctx.lineWidth=2;for(const side of [-1,1]){const a=Math.atan2(b.dy,b.dx)+side*.44;ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+Math.cos(a)*260,b.y+Math.sin(a)*260);ctx.stroke();}}
  if(b.id==='brute')drawZombie(b,true);else drawSpecialBoss(b);
 }
 if(player.skills.corrosion)for(const z of targets())if(z.hp>0&&z.corrosion&&z.x>camera.x-60&&z.x<camera.x+width+60&&z.y>camera.y-80&&z.y<camera.y+height+80){ctx.strokeStyle='#a6e87d';ctx.lineWidth=2;ctx.strokeRect(z.x-z.r-4,z.y-z.r-4,z.r*2+8,z.r*2+8);ctx.fillStyle='#c6f1a8';ctx.font='bold 10px monospace';ctx.textAlign='center';ctx.fillText('COR '+Math.ceil(z.corrosion.remaining*10)/10+'s',z.x,z.y+z.r+16);}
 if(player.skills.sensorLock)for(const z of targets())if(z.hp>0&&z.scanLock>0&&z.x>camera.x-60&&z.x<camera.x+width+60&&z.y>camera.y-80&&z.y<camera.y+height+80){ctx.strokeStyle='#83c9ff';ctx.lineWidth=2;ctx.strokeRect(z.x-7,z.y-7,14,14);}
 drawCollimator();drawRivetMatrix();drawReloadBlades();drawReloadPistons();for(const b of bullets)drawProjectile(b);
 for(const b of hostile){ctx.fillStyle=b.color||'#ff9b6c';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();}
 for(const e of effects){ctx.globalAlpha=e.life/e.max;ctx.strokeStyle=e.color;ctx.lineWidth=3;ctx.beginPath();if(e.kind==='integrityPulse'){const r=e.r*(1-e.life/e.max);for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.moveTo(e.x+Math.cos(a)*Math.max(0,r-10),e.y+Math.sin(a)*Math.max(0,r-10));ctx.lineTo(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r);}}else if(e.x2!==undefined){ctx.moveTo(e.x,e.y);ctx.lineTo(e.x2,e.y2);}else ctx.arc(e.x,e.y,e.r*(1-e.life/e.max),0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;
 for(const p of sparks){ctx.globalAlpha=Math.max(0,p.life/.25);ctx.strokeStyle='#b7eaff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke();}ctx.globalAlpha=1;
 drawRotors();drawRobot();for(const slot of weaponSlots){const angle=aim.active?Math.atan2(aim.y+camera.y-player.y,aim.x+camera.x-player.x):0,origin=weaponOrigin(slot,angle);window.drawPlayerWeapon?.(ctx,{x:origin.x,y:origin.y,id:slot.weapon.id,angle,recoil:slot.weaponKick,reload:slot.reloadTotal>0?slot.reloadTime/slot.reloadTotal:0,hurt:player.inv>0});}drawDrones();if(player.shieldReady){ctx.strokeStyle='#80e3ff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(player.x,player.y,38,0,Math.PI*2);ctx.stroke();}
 drawCombatFeedback();ctx.restore();
 if(typeof ctx.createRadialGradient==='function'){const shade=ctx.createRadialGradient(width/2,height/2,Math.min(width,height)*.24,width/2,height/2,Math.max(width,height)*.68);if(shade&&shade.addColorStop){shade.addColorStop(0,'rgba(3,9,17,0)');shade.addColorStop(1,'rgba(3,9,17,.32)');ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);}}
 if(upgradeFlash>0){ctx.fillStyle='rgba(93,187,255,'+upgradeFlash*.035+')';ctx.fillRect(0,0,width,height);}
 if(aim.active&&state==='playing'){ctx.strokeStyle='#89ddff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(aim.x,aim.y,7,0,Math.PI*2);ctx.moveTo(aim.x-12,aim.y);ctx.lineTo(aim.x+12,aim.y);ctx.moveTo(aim.x,aim.y-12);ctx.lineTo(aim.x,aim.y+12);ctx.stroke();}
}
function frame(now){window.ScrewAudio?.setScene(document.hidden?null:state==='title'?'menu':(state==='garage'||state==='configuration')?'garage':state==='playing'?'combat':null);window.ScrewAudio?.update();const dt=Math.min((now-last)/1000,.04);last=now;if(state==='playing')tick(dt);if(!['garage','title','configuration'].includes(state))draw();requestAnimationFrame(frame);}
renderLoadout();requestAnimationFrame(frame);

function localizedText(text){return window.ScrewEnglish?.translate(text)??text;}
