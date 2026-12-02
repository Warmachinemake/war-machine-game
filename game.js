import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const root = document.getElementById('game-root');
const loading = document.getElementById('loading');
const menu = document.getElementById('menu');
const pausePanel = document.getElementById('pause');
const endScreen = document.getElementById('end-screen');
const hud = document.getElementById('hud');
const startButton = document.getElementById('start-button');
const resumeButton = document.getElementById('resume-button');
const restartButton = document.getElementById('restart-button');
const againButton = document.getElementById('again-button');
const toast = document.getElementById('toast');

let scene, camera, renderer, clock, raycaster;
let started = false, paused = false, gameOver = false;
let health = 100, ammo = 30, reserve = 120, kills = 0;
let enemies = [], keys = {}, canShoot = true, reloading = false;
let lastDamage = 0, toastTimer = 0, hitTimer = 0;
const player = { speed: 8.5, yaw: 0, pitch: 0 };
const arenaLimit = 23;

function makeMat(color, roughness=0.8, metalness=0.1) {
  return new THREE.MeshStandardMaterial({color, roughness, metalness});
}
function box(w,h,d,mat,x,y,z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
}
function buildArena() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8797a2);
  scene.fog = new THREE.Fog(0x8797a2, 28, 75);
  camera = new THREE.PerspectiveCamera(76, innerWidth/innerHeight, 0.1, 120);
  camera.position.set(0,1.72,10);
  renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  root.insertBefore(renderer.domElement, root.firstChild);
  clock = new THREE.Clock();
  raycaster = new THREE.Raycaster();

  scene.add(new THREE.HemisphereLight(0xdcecff,0x29313b,2.1));
  const sun = new THREE.DirectionalLight(0xffe2bd,2.6);
  sun.position.set(-12,22,9); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-35; sun.shadow.camera.right=35; sun.shadow.camera.top=35; sun.shadow.camera.bottom=-35;
  scene.add(sun);

  const floorMat = makeMat(0x4b555d,0.95);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70,70),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.y=-0.08; floor.receiveShadow=true; scene.add(floor);
  const grid = new THREE.GridHelper(70,70,0x66727c,0x59646d);
  grid.position.y=-0.055; grid.material.transparent=true; grid.material.opacity=.22; scene.add(grid);

  const wallMat=makeMat(0x303b45), trim=makeMat(0x171e26), crateMat=makeMat(0x7c6044), metal=makeMat(0x77838c,.4,.7);
  // perimeter barriers and industrial structures
  box(52,5,1,wallMat,0,2.5,-27); box(52,5,1,wallMat,0,2.5,27);
  box(1,5,54,wallMat,-27,2.5,0); box(1,5,54,wallMat,27,2.5,0);
  box(16,7,5,trim,-17,3.5,-20); box(12,6,5,wallMat,17,3,-20);
  box(9,5,6,trim,-20,2.5,17); box(13,7,5,trim,18,3.5,18);
  for(let i=0;i<12;i++){
    const x=(i%4)*8-12, z=Math.floor(i/4)*9-9;
    const c=box(2.6,2.2,2.6,crateMat,x,1.1,z);
    c.rotation.y=(i%3)*.3;
    box(2.8,.16,2.8,metal,x,2.22,z);
  }
  // safety barriers and yellow hazard markings
  for(let x=-22;x<=22;x+=4){
    box(3,.18,.3,makeMat(0xe1a63d),x,.05,-12);
  }
  for(let i=-2;i<=2;i++){
    box(.18,1.1,.18,metal,i*5,.55,-5);
    box(.18,1.1,.18,metal,i*5,.55,5);
  }
  // overhead beams
  for(let x=-20;x<=20;x+=20){
    box(.35,8,.35,metal,x,4,-3);
    box(40,.3,.35,trim,0,7.8,-3);
  }
  // a few luminous industrial lamps
  const lampMat=new THREE.MeshStandardMaterial({color:0xffd28a,emissive:0xff9b32,emissiveIntensity:1.5});
  for(const x of [-19,19]){
    const lamp= new THREE.Mesh(new THREE.BoxGeometry(.7,.25,.7),lampMat);
    lamp.position.set(x,7.55,-3); scene.add(lamp);
    const pl=new THREE.PointLight(0xffb66b,18,16); pl.position.set(x,7,-3); scene.add(pl);
  }
  // first-person weapon model attached to camera
  const weapon = new THREE.Group();
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(.22,.19,.72),makeMat(0x202932,.35,.7));
  gunBody.position.set(.35,-.28,-.58); weapon.add(gunBody);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.48,10),makeMat(0x0d1116,.25,.8));
  barrel.rotation.x=Math.PI/2; barrel.position.set(.35,-.24,-1.12); weapon.add(barrel);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(.13,.28,.16),makeMat(0x151b21));
  grip.position.set(.35,-.48,-.42); grip.rotation.x=-.2; weapon.add(grip);
  camera.add(weapon); scene.add(camera);
  createEnemies();
}
function createEnemies(){
  enemies.forEach(e=>scene.remove(e.group)); enemies=[];
  const positions=[[-14,0,-13],[13,0,-13],[-15,0,12],[15,0,11],[0,0,-21]];
  positions.forEach((p,i)=>{
    const group=new THREE.Group(); group.position.set(p[0],0,p[2]); scene.add(group);
    const armor=makeMat(i%2?0x263c4a:0x49343a,.55,.35);
    const dark=makeMat(0x151c24,.55,.4);
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.72,5,8),armor); body.position.y=1.05; body.castShadow=true; group.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,10),dark); head.position.y=1.78; head.castShadow=true; group.add(head);
    const visor=new THREE.Mesh(new THREE.BoxGeometry(.34,.08,.06),makeMat(0xff574d,.3,.2)); visor.position.set(0,1.8,.245); group.add(visor);
    const pack=new THREE.Mesh(new THREE.BoxGeometry(.58,.58,.2),dark); pack.position.set(0,1.15,-.36); group.add(pack);
    const barBack=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.09),makeMat(0x252a30)); barBack.position.y=2.25; group.add(barBack);
    const bar=new THREE.Mesh(new THREE.PlaneGeometry(1,.06),makeMat(0xff5148)); bar.position.set(0,2.25,.01); group.add(bar);
    enemies.push({group,hp:3,bar,barBack,alive:true,attack:1+Math.random(),speed:1.25+Math.random()*.55,phase:Math.random()*6});
  });
}
function resetGame(){
  health=100; ammo=30; reserve=120; kills=0; gameOver=false; paused=false;
  createEnemies(); updateHud(); endScreen.classList.add('hidden'); pausePanel.classList.add('hidden');
  camera.position.set(0,1.72,10); player.yaw=0; player.pitch=0;
  camera.rotation.set(0,0,0);
}
function updateHud(){
  document.getElementById('health-value').textContent=health;
  document.getElementById('health-fill').style.width=health+'%';
  document.getElementById('kills-value').textContent=String(kills).padStart(2,'0');
  document.getElementById('ammo-value').textContent=String(ammo).padStart(2,'0');
  document.getElementById('reserve-value').textContent=reserve;
  document.getElementById('remaining-value').textContent=String(enemies.filter(e=>e.alive).length).padStart(2,'0');
  document.getElementById('health-fill').style.background=health<35?'#ff5148':'#68d99a';
}
function showToast(message){
  toast.textContent=message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove('show'),1300);
}
function startGame(){
  if(gameOver) resetGame();
  started=true; paused=false; menu.classList.add('hidden'); pausePanel.classList.add('hidden'); endScreen.classList.add('hidden'); hud.classList.remove('hidden');
  renderer.domElement.requestPointerLock?.();
  showToast('DEPLOYED // ELIMINATE ALL HOSTILES');
}
function pauseGame(){
  if(!started||gameOver)return;
  paused=true; document.exitPointerLock?.(); pausePanel.classList.remove('hidden');
}
function resumeGame(){
  paused=false; pausePanel.classList.add('hidden'); renderer.domElement.requestPointerLock?.();
}
function finishGame(won){
  gameOver=true; paused=true; document.exitPointerLock?.();
  document.getElementById('end-eyebrow').textContent=won?'MISSION COMPLETE':'MISSION FAILED';
  document.getElementById('end-title').textContent=won?'ARENA CLEARED':'YOU WERE DOWNED';
  document.getElementById('end-description').textContent=won?'All hostiles eliminated. Excellent work.':'Your training run has ended. Reset and try again.';
  document.getElementById('final-kills').textContent=String(kills).padStart(2,'0');
  endScreen.classList.remove('hidden');
}
function reload(){
  if(reloading||ammo===30||reserve<=0||!started||paused)return;
  reloading=true; showToast('RELOADING');
  setTimeout(()=>{
    const amount=Math.min(30-ammo,reserve); ammo+=amount; reserve-=amount; reloading=false; updateHud();
  },1050);
}
function shoot(){
  if(!started||paused||gameOver||!document.pointerLockElement||!canShoot||reloading)return;
  if(ammo<=0){showToast('PRESS R TO RELOAD');return;}
  ammo--; updateHud(); canShoot=false; setTimeout(()=>canShoot=true,125);
  raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
  const targets=[];
  enemies.filter(e=>e.alive).forEach(e=>e.group.traverse(o=>{if(o.isMesh && o.geometry.type==='CapsuleGeometry')targets.push({mesh:o,enemy:e});}));
  const hits=raycaster.intersectObjects(targets.map(t=>t.mesh),false);
  if(hits.length){
    const enemy=targets.find(t=>t.mesh===hits[0].object)?.enemy;
    if(enemy){
      enemy.hp--; enemy.bar.scale.x=Math.max(0,enemy.hp/3); enemy.bar.position.x=-(1-enemy.hp/3)*.5;
      const marker=document.getElementById('hit-marker'); marker.classList.add('show'); clearTimeout(hitTimer); hitTimer=setTimeout(()=>marker.classList.remove('show'),150);
      if(enemy.hp<=0){enemy.alive=false; enemy.group.visible=false; kills++; updateHud(); showToast('HOSTILE ELIMINATED'); if(kills===5)finishGame(true);}
    }
  }
}
function damagePlayer(amount){
  if(Date.now()-lastDamage<450||gameOver)return;
  lastDamage=Date.now(); health=Math.max(0,health-amount); updateHud();
  const flash=document.getElementById('damage-flash'); flash.classList.add('active'); setTimeout(()=>flash.classList.remove('active'),160);
  if(health<=0)finishGame(false);
}
function update(dt){
  if(!started||paused||gameOver)return;
  const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
  const right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
  const move=new THREE.Vector3();
  if(keys.KeyW||keys.ArrowUp)move.add(forward);
  if(keys.KeyS||keys.ArrowDown)move.sub(forward);
  if(keys.KeyD||keys.ArrowRight)move.add(right);
  if(keys.KeyA||keys.ArrowLeft)move.sub(right);
  if(move.lengthSq()>0){move.normalize().multiplyScalar(player.speed*dt);camera.position.add(move);}
  camera.position.x=THREE.MathUtils.clamp(camera.position.x,-arenaLimit,arenaLimit);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z,-arenaLimit,arenaLimit);
  camera.position.y=1.72;
  enemies.forEach(e=>{
    if(!e.alive)return;
    const dx=camera.position.x-e.group.position.x, dz=camera.position.z-e.group.position.z;
    const dist=Math.hypot(dx,dz);
    if(dist>3.2){
      e.group.position.x+=(dx/dist)*e.speed*dt;
      e.group.position.z+=(dz/dist)*e.speed*dt;
    } else {
      e.attack-=dt;
      if(e.attack<=0){damagePlayer(7);e.attack=1.35+Math.random()*.5;}
    }
    e.group.lookAt(camera.position.x,0,camera.position.z);
    e.group.position.y=Math.sin(clock.elapsedTime*3+e.phase)*.035;
  });
  updateHud();
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);
  update(dt);
  renderer.render(scene,camera);
}
function onResize(){
  if(!camera||!renderer)return;
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight);
}

try{
  buildArena();
  loading.classList.add('hidden');
  animate();
}catch(err){
  loading.innerHTML='COULD NOT LOAD THE 3D ENGINE<br><small>Check your internet connection and refresh.</small>';
  console.error(err);
}
startButton.addEventListener('click',startGame);
resumeButton.addEventListener('click',resumeGame);
restartButton.addEventListener('click',()=>{resetGame();resumeGame();});
againButton.addEventListener('click',()=>{resetGame();startGame();});
window.addEventListener('resize',onResize);
window.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyR')reload();
  if(e.code==='Escape'&&started&&!paused&&!gameOver)pauseGame();
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('mousedown',e=>{if(e.button===0)shoot();});
window.addEventListener('mousemove',e=>{
  if(!document.pointerLockElement||paused||gameOver)return;
  player.yaw-=e.movementX*.0022;
  player.pitch-=e.movementY*.002;
  player.pitch=THREE.MathUtils.clamp(player.pitch,-1.25,1.25);
  camera.rotation.order='YXZ'; camera.rotation.y=player.yaw; camera.rotation.x=player.pitch;
});
document.addEventListener('pointerlockchange',()=>{
  if(!document.pointerLockElement&&started&&!paused&&!gameOver){
    paused=true; pausePanel.classList.remove('hidden');
  }
});
