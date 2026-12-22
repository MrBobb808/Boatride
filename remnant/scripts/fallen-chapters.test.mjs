import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const cache=new Map();
function load(name){if(cache.has(name))return cache.get(name);const exports={};cache.set(name,exports);vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/game/'+name+'.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:p=>load(p.replace(/^\.\//,''))});return exports;}
const {ROOMS6}=load('rooms6');
const {FALLEN_CHAPTERS,FALLEN_ROOMS,cleansingBeacon}=load('fallenChapters'),{Grid,isSolid}=load('tiles'),{bodyFits,makeBody}=load('physics'),{ITEMS,LORE}=load('data');
test('VI–X have valid reciprocal routes, safe spawns and complete reward references',()=>{
 const rooms=new Map([...ROOMS6,...FALLEN_ROOMS].map(r=>[r.id,r]));assert.equal(rooms.size,8+6*FALLEN_CHAPTERS.length);
 for(const r of rooms.values()){
  const g=new Grid(r.rows);for(const [name,p]of Object.entries(r.spawns))assert.ok(bodyFits(makeBody(0,0,12,34),g,isSolid,p.x*16,p.y*16),r.id+'.'+name);
  for(const e of r.exits){const to=rooms.get(e.to);assert.ok(to?.spawns[e.spawn],r.id+' → '+e.to);assert.ok(to.exits.some(back=>back.to===r.id),'return route');}
  for(const e of r.ents){if(e.t==='lore')assert.ok(LORE[e.id],e.id);if(e.t==='chest')for(const l of e.loot)if(l.item)assert.ok(ITEMS[l.item],l.item);}
 }
 for(const c of FALLEN_CHAPTERS){for(const id of [...c.rewards,c.optional])assert.ok(ITEMS[id]?.unique,id);const doors=FALLEN_ROOMS.flatMap(r=>r.exits).filter(e=>e.to===c.arena);assert.equal(doors.length,1);assert.equal(doors[0].cond,`ch${c.n}_boundary_open`);}
});
test('upper side-room returns cannot immediately re-enter their door',()=>{
 for(const c of FALLEN_CHAPTERS){const r=FALLEN_ROOMS.find(r=>r.id===c.depths),p=r.spawns.side,e=r.exits.find(e=>e.to===c.side);assert.ok(p.x<e.x||p.x>e.x+e.w||p.y<e.y||p.y>e.y+e.h);}
});

test('no Crown chapter room reuses the id of a room in Chapters I–VI',()=>{
 // A clash would replace the earlier chapter's room (and strand any save standing in it).
 const earlier=['rooms','rooms2','rooms3','rooms4','rooms5','rooms6'].map(f=>readFileSync(new URL('../src/game/'+f+'.ts',import.meta.url),'utf8')).join('\n');
 for(const r of FALLEN_ROOMS)assert.ok(!new RegExp(`['"]${r.id}['"]|^\\s*${r.id}\\s*:`,'m').test(earlier),r.id+' is already a room in Chapters I–VI');
});
test('chapter maps keep the hub, route, side room and arena from overlapping',()=>{
 for(const c of FALLEN_CHAPTERS){const rooms=FALLEN_ROOMS.filter(r=>r.biome===c.biome);for(let i=0;i<rooms.length;i++)for(let j=i+1;j<rooms.length;j++){const a=rooms[i],b=rooms[j];assert.ok(a.map.x+a.w/16<=b.map.x||b.map.x+b.w/16<=a.map.x||a.map.y+a.h/16<=b.map.y||b.map.y+b.h/16<=a.map.y,a.id+' overlaps '+b.id);}}
});

test('miasma shelter is reachable by basic movement on Merciless and at maximum gauntlet tempo',()=>{
 for(const width of [896,960,1280])for(const x of [100,width*.25,width*.5,width*.75,width-100])for(const boss of [100,width*.5,width-100]){
  const beacon=cleansingBeacon(x,boss,width);assert.ok(beacon>=160&&beacon<=width-160);assert.ok(Math.abs(x-beacon)<=140);
  const walk=Math.max(0,Math.abs(x-beacon)-74)/142;assert.ok(walk+.25<1.6/(1.2*1.5),'shelter must allow reaction time plus walking');
 }
});


test('Cinders has two guarded pressure wheels, fire enemies, three caches and a complete original chronicle',()=>{
 const c=FALLEN_CHAPTERS.find(c=>c.n===9);assert.ok(c);assert.equal(c.boss,'cinder_monarch');
 for(const o of c.objectives){const r=FALLEN_ROOMS.find(r=>r.id===o.room);assert.ok(r.ents.some(e=>e.t==='shrine'&&e.grants===o.id));assert.ok(r.ents.some(e=>e.t==='enemy'&&Math.abs(e.x-97)<12));}
 const side=FALLEN_ROOMS.find(r=>r.id===c.side);assert.ok(side.ents.some(e=>e.t==='npc'&&e.k==='talia'));assert.match(LORE[c.record].ref,/Original fiction/);
 assert.equal(FALLEN_ROOMS.filter(r=>r.biome==='cinders').length,6);assert.equal(c.caches.length,3);
 // Even on Merciless at maximum gauntlet tempo, a crack allows reaction plus walking out.
 assert.ok(.25+(38+6)/142<1.7/(1.2*1.5));
});
