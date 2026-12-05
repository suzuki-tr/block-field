import * as THREE from './three.module.js';

// One cycle: crouch, jump, landing squash, then a short recovery.
export function hopShape(phase){
  if(phase<.16)return {height:0,squash:1-.25*(phase/.16)};
  if(phase<.76){const t=(phase-.16)/.6;return {height:.85*Math.sin(Math.PI*t),squash:1.1-.1*Math.sin(Math.PI*t)}}
  if(phase<.9){const t=(phase-.76)/.14;return {height:0,squash:.65+.35*t}}
  return {height:0,squash:1};
}

export function createMobSystem({scene,groundAt,player,notice,respawn,onDamage=()=>{},protection=()=>0}) {
  const group=new THREE.Group(),bodyMaterial=new THREE.MeshLambertMaterial({color:0x76bf78}),dark=new THREE.MeshBasicMaterial({color:0x20382c});
  const body=new THREE.Mesh(new THREE.BoxGeometry(.85,.75,.85),bodyMaterial);group.add(body);
  for(const x of [-.19,.19]){const eye=new THREE.Mesh(new THREE.BoxGeometry(.1,.12,.03),dark);eye.position.set(x,.08,.43);group.add(eye)}
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.22,.05,.03),dark);mouth.position.set(0,-.13,.43);group.add(mouth);group.visible=false;scene.add(group);
  let enabled=false,alive=false,hp=3,health=5,hitCooldown=0,contactCooldown=0,respawnTimer=0,flashTimer=0,deathTimer=0;
  let phase=0,hopping=false,baseY=0,remoteHasTarget=false;const remotePosition=new THREE.Vector3();
  const hud=document.createElement('div');hud.className='mob-hud hidden';hud.setAttribute('aria-live','polite');document.body.append(hud);
  function showHealth(){hud.textContent='たいりょく '+ '♥'.repeat(Math.ceil(health))+'♡'.repeat(5-Math.ceil(health));hud.classList.toggle('hidden',!enabled)}
  function spawn(){const p=player();for(const [dx,dz] of [[0,-5],[5,0],[-5,0],[0,5],[3,3]]){const x=p.x+dx,z=p.z+dz,g=groundAt(x,z,p.y-1.6,8);if(g!==null){baseY=g+.9;phase=0;hopping=false;group.position.set(x,baseY,z);hp=3;alive=true;group.visible=true;respawnTimer=0;flashTimer=deathTimer=0;group.scale.set(1,1,1);group.rotation.z=0;return true}}alive=false;group.visible=false;respawnTimer=3;return false}
  function enable(on){enabled=!!on;health=5;contactCooldown=hitCooldown=0;flashTimer=deathTimer=0;phase=0;hopping=false;group.scale.set(1,1,1);group.rotation.z=0;bodyMaterial.color.setHex(0x76bf78);if(enabled)spawn();else{alive=false;group.visible=false}showHealth()}
  function hit(damage=1){if(!enabled||!alive||hitCooldown>0)return false;hitCooldown=.4;hp=Math.max(0,hp-Math.max(1,Math.min(4,Math.floor(damage))));flashTimer=.22;if(hp<=0){alive=false;deathTimer=.5;respawnTimer=10;notice('スライムをたおした！')}return true}
  function animateAppearance(dt){
    flashTimer=Math.max(0,flashTimer-dt);bodyMaterial.color.setHex(flashTimer>0?0xffc4b3:0x76bf78);
    if(deathTimer>0){deathTimer=Math.max(0,deathTimer-dt);const t=1-deathTimer/.5;group.scale.setScalar(Math.max(.02,1-t));group.rotation.z=t*1.1;if(deathTimer===0&&!alive)group.visible=false}
    else if(alive){const shape=hopping?hopShape(phase):{squash:1};const t=flashTimer/.22;group.scale.set((1+t*.18)/Math.sqrt(shape.squash),shape.squash*(1-t*.2),(1+t*.18)/Math.sqrt(shape.squash));group.rotation.z=0}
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
  function update(dt,active,authoritative,other){if(!enabled)return;
    if(active)contactCooldown=Math.max(0,contactCooldown-dt);
    if(authoritative&&active){hitCooldown=Math.max(0,hitCooldown-dt);if(!alive){respawnTimer-=dt;if(respawnTimer<=0)spawn()}else advanceHop(dt,other)}
    else if(!authoritative&&active&&alive){if(hopping)phase=(phase+dt)%1;if(remoteHasTarget)group.position.lerp(remotePosition,1-Math.exp(-12*dt))}
    animateAppearance(dt);
    if(active&&alive&&contactCooldown<=0){const p=player();if(Math.hypot(group.position.x-p.x,group.position.z-p.z)<.85&&Math.abs(group.position.y-(p.y-1.15))<1.3){health=Math.max(0,health-Math.max(.25,1-protection()));contactCooldown=1.5;onDamage();showHealth();if(health<=0){health=5;respawn();showHealth();notice('スタート地点にもどったよ')}}}}
  function state(){return {enabled,alive,x:group.position.x,y:group.position.y,z:group.position.z,hp,phase,hopping,angle:group.rotation.y}}
  function apply(s){if(!s||typeof s.enabled!=='boolean'||typeof s.alive!=='boolean'||!['x','y','z'].every(k=>Number.isFinite(s[k])&&Math.abs(s[k])<1000)||!Number.isInteger(s.hp)||s.hp<0||s.hp>3)return;const changed=enabled!==s.enabled,wasAlive=alive,oldHp=hp;enabled=s.enabled;alive=s.alive&&enabled;hp=s.hp;if(enabled&&wasAlive&&(!alive||hp<oldHp)){flashTimer=.22;if(!alive)deathTimer=.5}if(alive&&!wasAlive){deathTimer=flashTimer=0;group.scale.set(1,1,1);group.rotation.z=0}if(!enabled){deathTimer=flashTimer=0;phase=0;hopping=false;group.scale.set(1,1,1);group.rotation.z=0}group.visible=alive||(enabled&&deathTimer>0);remotePosition.set(s.x,s.y,s.z);if(!wasAlive||!alive)group.position.copy(remotePosition);remoteHasTarget=true;if(Number.isFinite(s.phase)&&s.phase>=0&&s.phase<1&&typeof s.hopping==='boolean'){phase=s.phase;hopping=s.hopping}if(Number.isFinite(s.angle)&&Math.abs(s.angle)<=Math.PI)group.rotation.y=s.angle;if(changed){health=5;showHealth()}}
  return {enable,hit,update,state,apply,object:group,isEnabled:()=>enabled,isAlive:()=>alive};
}
