import assert from 'node:assert/strict';
import {initialGear,initialStock,equipGear,validSnapshot} from '../dist/inventory.js';
import {craftResult} from '../dist/crafting.js';
import {weaponInfo,createWeaponUI} from '../dist/weapon.js';
let gear=initialGear(),stock=initialStock();assert.deepEqual(weaponInfo(gear),{name:'素手',material:null,damage:1});const made=craftResult(stock,'wood_sword',gear);assert.equal(made.ok,true);stock=made.stock;gear=made.gear;assert.deepEqual(weaponInfo(gear),{name:'木の剣',material:'wood',damage:2});
const bare=equipGear(gear,'none_sword');assert.equal(weaponInfo(bare).damage,1);assert.ok(bare.owned.includes('wood_sword'));assert.equal(weaponInfo(equipGear(bare,'wood_sword')).name,'木の剣');assert.equal(equipGear(bare,'iron_sword'),null);
const snapshot=JSON.parse(JSON.stringify({blocks:[],stock,gear:bare,mined:[]}));assert.ok(validSnapshot(snapshot));assert.equal(snapshot.gear.equipped.sword,null);assert.ok(snapshot.gear.owned.includes('wood_sword'));
const elements=[];globalThis.document={createElement(){return {className:'',dataset:{},textContent:'',setAttribute(){},classList:{toggle(){},remove(){},add(){}},get offsetWidth(){return 1}}},body:{append(el){elements.push(el)}}};const ui=createWeaponUI();ui.update(gear);assert.match(elements[0].textContent,/木の剣/);assert.equal(elements[1].dataset.material,'wood');ui.update(bare);assert.match(elements[0].textContent,/素手/);assert.equal(elements[1].dataset.material,'');ui.swing();console.log('weapon crafting, equip/unequip, persistence and display: OK');
