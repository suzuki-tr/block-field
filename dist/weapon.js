import {GEAR,swordDamage,validGear} from './inventory.js';

export function weaponInfo(gear){
 if(!validGear(gear))return {name:'素手',material:null,damage:1};
 const id=gear.equipped.sword;return {name:id?GEAR[id].name:'素手',material:id?GEAR[id].material:null,damage:swordDamage(gear)};
}
export function createWeaponUI(){
 const status=document.createElement('div');status.className='weapon-status';status.setAttribute('aria-live','polite');document.body.append(status);
 const view=document.createElement('div');view.className='weapon-view';view.setAttribute('aria-hidden','true');view.innerHTML=`<svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg"><g class="sword-art"><path class="sword-outline" d="M54 5h18v12h-4v13h-5v13h-5v13h-5v13h-5v8h16v11H47v14h-5v12h-8v12H22v-9h5v-10h5V91H16V80h16v-9h5V59h5V47h5V35h4V17h3z"/><path class="sword-blade" d="M58 10h9v15h-5v13h-5v13h-5v13h-5v12H37V65h5V53h5V41h5V28h6z"/><path class="sword-shine" d="M62 12h4v12h-4v12h-4v12h-4v12h-4v10h-4V58h4V46h4V34h4V22h4z"/><path fill="#d8b269" d="M20 83h40v5H20z"/><path fill="#775239" d="M36 88h7v19h-5v11h-8v-9h5z"/><path fill="#d8b269" d="M27 113h8v8h-8z"/></g></svg>`;document.body.append(view);
 return {update(gear){const info=weaponInfo(gear);const text=`ぶき：${info.name}　攻撃力 ${info.damage}`;if(status.textContent!==text)status.textContent=text;view.dataset.material=info.material||'';view.classList.toggle('has-weapon',!!info.material)},swing(){view.classList.remove('swing');void view.offsetWidth;view.classList.add('swing')}};
}
