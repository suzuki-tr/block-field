import * as THREE from './three.module.js';

// One cycle: crouch, jump, landing squash, then a short recovery.
export function hopShape(phase){
  if(phase<.16)return {height:0,squash:1-.25*(phase/.16)};
  if(phase<.76){const t=(phase-.16)/.6;return {height:.85*Math.sin(Math.PI*t),squash:1.1-.1*Math.sin(Math.PI*t)}}
  if(phase<.9){const t=(phase-.76)/.14;return {height:0,squash:.65+.35*t}}
  return {height:0,squash:1};
}

export const MOB_TYPES=Object.freeze({
  slime:{name:'スライム',maxHp:3,speed:2.1,damage:1},
  zombie:{name:'ゾンビ',maxHp:5,speed:1.05,damage:1},
  skeleton:{name:'ガイコツ',maxHp:3,speed:.8,damage:1},
  bear:{name:'クマ',maxHp:7,speed:1.35,damage:1.5}
});
export function createMobSystem({scene,groundAt,player,notice,respawn,onDamage=()=>{},protection=()=>0,solid=()=>false}) {
  const group=new THREE.Group(),bodyMaterial=new THREE.MeshLambertMaterial({color:0x76bf78}),dark=new THREE.MeshBasicMaterial({color:0x20382c});
  const body=new THREE.Mesh(new THREE.BoxGeometry(.85,.75,.85),bodyMaterial);group.add(body);
  for(const x of [-.19,.19]){const eye=new THREE.Mesh(new THREE.BoxGeometry(.1,.12,.03),dark);eye.position.set(x,.08,.43);group.add(eye)}
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.22,.05,.03),dark);mouth.position.set(0,-.13,.43);group.add(mouth);
  const slimeParts=[body,...group.children.slice(1)],skins={},colorMaterials=[{material:bodyMaterial,color:0x76bf78}];
  function material(color){const m=new THREE.MeshLambertMaterial({color});colorMaterials.push({material:m,color});return m}
  function part(root,size,pos,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);m.position.set(...pos);root.add(m);return m}
  const green=material(0x83a56d),shirt=material(0x5a8f91),pants=material(0x666588),bone=material(0xe3ddc7),brown=material(0x866040),fur=material(0x8a633f),muzzle=material(0xb9966b);
  const zombie=new THREE.Group();part(zombie,[.64,.7,.35],[0,.25,0],shirt);part(zombie,[.55,.55,.48],[0,.85,0],green);const zl=part(zombie,[.25,.55,.28],[-.17,-.27,0],pants),zr=part(zombie,[.25,.55,.28],[.17,-.27,0],pants);part(zombie,[.18,.6,.22],[-.43,.28,.13],green);part(zombie,[.18,.6,.22],[.43,.28,.13],green);for(const x of [-.14,.14])part(zombie,[.07,.08,.03],[x,.91,.25],dark);skins.zombie={group:zombie,legs:[zl,zr]};group.add(zombie);
  const skeleton=new THREE.Group();part(skeleton,[.42,.65,.22],[0,.25,0],bone);part(skeleton,[.5,.5,.42],[0,.85,0],bone);const sl=part(skeleton,[.13,.58,.13],[-.15,-.28,0],bone),sr=part(skeleton,[.13,.58,.13],[.15,-.28,0],bone);part(skeleton,[.12,.62,.12],[-.34,.25,0],bone);part(skeleton,[.12,.62,.12],[.34,.25,0],bone);part(skeleton,[.1,.9,.1],[.48,.25,.12],brown);for(const x of [-.13,.13])part(skeleton,[.1,.1,.03],[x,.88,.22],dark);skins.skeleton={group:skeleton,legs:[sl,sr]};group.add(skeleton);
  const bear=new THREE.Group();part(bear,[1.05,.68,1.1],[0,.05,0],fur);part(bear,[.72,.65,.7],[0,.35,.7],fur);part(bear,[.46,.27,.25],[0,.22,1.09],muzzle);part(bear,[.18,.12,.08],[0,.27,1.24],dark);for(const x of [-.28,.28]){part(bear,[.2,.2,.2],[x,.73,.65],fur);part(bear,[.07,.07,.03],[x*.6,.43,1.06],dark)}const legs=[];for(const x of [-.36,.36])for(const z of [-.35,.35])legs.push(part(bear,[.27,.43,.27],[x,-.3,z],fur));skins.bear={group:bear,legs};group.add(bear);
  const arrowMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.09,.09,.42),new THREE.MeshLambertMaterial({color:0x866040}),8),arrowDummy=new THREE.Object3D();arrowMesh.count=0;arrowMesh.frustumCulled=false;scene.add(arrowMesh);
  group.visible=false;scene.add(group);
  let enabled=false,alive=false,hp=3,health=5,hitCooldown=0,contactCooldown=0,respawnTimer=0,flashTimer=0,deathTimer=0;
  let phase=0,hopping=false,baseY=0,remoteHasTarget=false,type='slime',shots=[],shotSerial=0,shotCooldown=1,seenShots=new Set();const remotePosition=new THREE.Vector3();
  function selectVisual(next){type=next;for(const p of slimeParts)p.visible=type==='slime';for(const [id,skin] of Object.entries(skins))skin.group.visible=id===type}
  selectVisual(type);
  const hud=document.createElement('div');hud.className='mob-hud hidden';hud.setAttribute('aria-live','polite');document.body.append(hud);
  function showHealth(){hud.textContent='たいりょく '+ '♥'.repeat(Math.ceil(health))+'♡'.repeat(5-Math.ceil(health));hud.classList.toggle('hidden',!enabled)}
  function spawn(){const p=player();for(const [dx,dz] of [[0,-5],[5,0],[-5,0],[0,5],[3,3]]){const x=p.x+dx,z=p.z+dz,g=groundAt(x,z,p.y-1.6,8);if(g!==null){baseY=g+.9;phase=0;hopping=false;group.position.set(x,baseY,z);hp=MOB_TYPES[type].maxHp;alive=true;group.visible=true;shotCooldown=1;shots=[];arrowMesh.count=0;seenShots.clear();respawnTimer=0;flashTimer=deathTimer=0;group.scale.set(1,1,1);group.rotation.z=0;return true}}alive=false;group.visible=false;respawnTimer=3;return false}
  function enable(on,kind='slime'){if(on&&!Object.hasOwn(MOB_TYPES,kind))return;enabled=!!on;if(on)selectVisual(kind);health=5;contactCooldown=hitCooldown=0;flashTimer=deathTimer=0;phase=0;hopping=false;shots=[];arrowMesh.count=0;seenShots.clear();group.scale.set(1,1,1);group.rotation.z=0;for(const c of colorMaterials)c.material.color.setHex(c.color);if(enabled)spawn();else{alive=false;group.visible=false}showHealth()}
  function hit(damage=1){if(!enabled||!alive||hitCooldown>0)return false;hitCooldown=.4;hp=Math.max(0,hp-Math.max(1,Math.min(4,Math.floor(damage))));flashTimer=.22;if(hp<=0){alive=false;deathTimer=.5;respawnTimer=10;shots=[];arrowMesh.count=0;notice(MOB_TYPES[type].name+'をたおした！')}return true}
  function animateAppearance(dt){
    flashTimer=Math.max(0,flashTimer-dt);for(const c of colorMaterials)c.material.color.setHex(flashTimer>0?0xffc4b3:c.color);
    if(deathTimer>0){deathTimer=Math.max(0,deathTimer-dt);const t=1-deathTimer/.5;group.scale.setScalar(Math.max(.02,1-t));group.rotation.z=t*1.1;if(deathTimer===0&&!alive)group.visible=false}
    else if(alive){const shape=type==='slime'&&hopping?hopShape(phase):{squash:1};const t=flashTimer/.22;group.scale.set((1+t*.18)/Math.sqrt(shape.squash),shape.squash*(1-t*.2),(1+t*.18)/Math.sqrt(shape.squash));group.rotation.z=0}
  }
  function advanceHop(dt,other){
    // Break long frames into small steps so the landing cannot skip collision checks.
    let remaining=dt;while(remaining>0){const step=Math.min(remaining,.05);remaining-=step;
      const p=player(),targets=other?[p,other]:[p],target=targets.reduce((a,b)=>Math.hypot(group.position.x-a.x,group.position.z-a.z)<Math.hypot(group.position.x-b.x,group.position.z-b.z)?a:b);
      const dx=target.x-group.position.x,dz=target.z-group.position.z,d=Math.hypot(dx,dz);
      if(d>.8&&d<16){hopping=true;phase=(phase+step)%1;group.rotation.y=Math.atan2(dx,dz);
        if(phase>=.16&&phase<.76){const travel=Math.min(d-.8,2.1*step),nx=group.position.x+dx/d*travel,nz=group.position.z+dz/d*travel,g=groundAt(nx,nz,baseY-.9,1);if(g!==null&&Math.abs(g+.9-baseY)<=1.05){group.position.x=nx;group.position.z=nz;baseY=g+.9}}
      }else if(hopping){phase=(phase+step)%1;if(phase<step){phase=0;hopping=false}}
      const shape=hopping?hopShape(phase):{height:0,squash:1};group.position.y=baseY+shape.height+.375*(shape.squash-1);
    }
  }
  function nearestTarget(other){const p=player();return other&&Math.hypot(other.x-group.position.x,other.z-group.position.z)<Math.hypot(p.x-group.position.x,p.z-group.position.z)?other:p}
  function advanceWalk(dt,other){let remaining=dt;while(remaining>0){const step=Math.min(remaining,.05);remaining-=step;const target=nearestTarget(other),dx=target.x-group.position.x,dz=target.z-group.position.z,d=Math.hypot(dx,dz),stop=type==='skeleton'?4:.8;
    if(d>stop&&d<16){const travel=Math.min(d-stop,MOB_TYPES[type].speed*step),nx=group.position.x+dx/d*travel,nz=group.position.z+dz/d*travel,g=groundAt(nx,nz,baseY-.9,1);if(g!==null&&Math.abs(g+.9-baseY)<=1.05){group.position.x=nx;group.position.z=nz;baseY=g+.9;phase=(phase+step*2.5)%1;group.rotation.y=Math.atan2(dx,dz)}}group.position.y=baseY;
  }const skin=skins[type];if(skin)skin.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(phase*Math.PI*2)*(i%2===0?.45:-.45)})}
  function hurt(amount){if(contactCooldown>0)return;health=Math.max(0,health-Math.max(.25,amount-protection()));contactCooldown=1.5;onDamage();showHealth();if(health<=0){health=5;respawn();showHealth();notice('スタート地点にもどったよ')}}
  function fire(target){const x=group.position.x,y=group.position.y+.4,z=group.position.z,dx=target.x-x,dy=target.y-.6-y,dz=target.z-z,d=Math.hypot(dx,dy,dz);if(d<.01||shots.length>=8)return;shots.push({id:++shotSerial,x,y,z,vx:dx/d*4.5,vy:dy/d*4.5,vz:dz/d*4.5,angle:Math.atan2(dx,dz),ttl:3.5})}
  function updateShots(dt,active,authoritative,other){if(!active)return;if(authoritative){shotCooldown-=dt;const target=nearestTarget(other),dist=Math.hypot(target.x-group.position.x,target.z-group.position.z);if(type==='skeleton'&&alive&&shotCooldown<=0&&dist<12&&dist>1&&Math.abs(target.y-group.position.y)<4){fire(target);shotCooldown=2.2}for(let i=shots.length-1;i>=0;i--){const shot=shots[i];let left=dt;while(left>0&&shot.ttl>0){const step=Math.min(left,.05);left-=step;shot.x+=shot.vx*step;shot.y+=shot.vy*step;shot.z+=shot.vz*step;shot.ttl-=step;if(solid(shot.x,shot.y,shot.z)){shot.ttl=0;break}}if(shot.ttl<=0)shots.splice(i,1)}}
    const p=player();for(const shot of shots){if(!seenShots.has(shot.id)&&Math.hypot(shot.x-p.x,shot.y-(p.y-.7),shot.z-p.z)<.8){seenShots.add(shot.id);if(seenShots.size>256)seenShots.delete(seenShots.values().next().value);hurt(1)}}
    arrowMesh.count=shots.length;shots.forEach((shot,i)=>{arrowDummy.position.set(shot.x,shot.y,shot.z);arrowDummy.rotation.set(0,shot.angle,0);arrowDummy.updateMatrix();arrowMesh.setMatrixAt(i,arrowDummy.matrix)});if(shots.length)arrowMesh.instanceMatrix.needsUpdate=true;
  }
  function update(dt,active,authoritative,other){if(!enabled)return;
    if(active)contactCooldown=Math.max(0,contactCooldown-dt);
    if(authoritative&&active){hitCooldown=Math.max(0,hitCooldown-dt);if(!alive){respawnTimer-=dt;if(respawnTimer<=0)spawn()}else if(type==='slime')advanceHop(dt,other);else advanceWalk(dt,other)}
    else if(!authoritative&&active&&alive){if(type==='slime'&&hopping)phase=(phase+dt)%1;else if(type!=='slime'){phase=(phase+dt*2.5)%1;skins[type].legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(phase*Math.PI*2)*(i%2===0?.45:-.45)})}if(remoteHasTarget)group.position.lerp(remotePosition,1-Math.exp(-12*dt))}
    animateAppearance(dt);updateShots(dt,active,authoritative,other);
    if(active&&alive&&contactCooldown<=0){const p=player();if(Math.hypot(group.position.x-p.x,group.position.z-p.z)<.85&&Math.abs(group.position.y-(p.y-1.15))<1.3){hurt(MOB_TYPES[type].damage)}}}
  function state(){return {enabled,alive,type,x:group.position.x,y:group.position.y,z:group.position.z,hp,phase,hopping,angle:group.rotation.y,shots:shots.map(({id,x,y,z,angle})=>({id,x,y,z,angle}))}}
  function apply(s){if(!s||typeof s.enabled!=='boolean'||typeof s.alive!=='boolean'||!['x','y','z'].every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<1000)||!Number.isInteger(s.hp)||s.hp<0||s.hp>7||!Object.hasOwn(MOB_TYPES,s.type||'slime')||s.hp>MOB_TYPES[s.type||'slime'].maxHp||!(s.shots===undefined||Array.isArray(s.shots)&&s.shots.length<=8&&s.shots.every(p=>p&&Number.isSafeInteger(p.id)&&p.id>0&&['x','y','z','angle'].every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<1000))))return;const newType=s.type||'slime',typeChanged=type!==newType;if(typeChanged){selectVisual(newType);seenShots.clear();}shots=(s.shots||[]).map(p=>({...p}));if(!shots.length)arrowMesh.count=0;const changed=enabled!==s.enabled,wasAlive=alive&&!typeChanged,oldHp=hp;enabled=s.enabled;alive=s.alive&&enabled;hp=s.hp;if(enabled&&wasAlive&&(!alive||hp<oldHp)){flashTimer=.22;if(!alive)deathTimer=.5}if(alive&&!wasAlive){deathTimer=flashTimer=0;group.scale.set(1,1,1);group.rotation.z=0}if(!enabled){deathTimer=flashTimer=0;phase=0;hopping=false;group.scale.set(1,1,1);group.rotation.z=0}group.visible=alive||(enabled&&deathTimer>0);remotePosition.set(s.x,s.y,s.z);if(!wasAlive||!alive)group.position.copy(remotePosition);remoteHasTarget=true;if(Number.isFinite(s.phase)&&s.phase>=0&&s.phase<1&&typeof s.hopping==='boolean'){phase=s.phase;hopping=s.hopping}if(Number.isFinite(s.angle)&&Math.abs(s.angle)<=Math.PI)group.rotation.y=s.angle;if(changed){health=5;showHealth()}}
  return {enable,hit,update,state,apply,object:group,isEnabled:()=>enabled,isAlive:()=>alive,getType:()=>type};
}
