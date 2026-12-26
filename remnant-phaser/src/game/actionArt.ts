// Bake one illustrated rig for movement AND combat. Frames are tightly packed;
// Phaser's trim metadata preserves the same foot/grip origin in every pose.
import Phaser from 'phaser';
import { Animator, solve, blendPose, BASE_POSE, type Clip, type Pose } from '../../../remnant/src/render/skeleton';
import { clipsFor, fistClips, MOVESETS, FISTS, type AttackDef, type Moveset } from '../../../remnant/src/game/weapons';
import type { WeaponFamily } from '../../../remnant/src/game/data';
import type { RigHero } from './style';
import { FighterRig, FIGHTER_DIMS } from './fighterRig';
import { easeOutCubic, easeInQuad } from '../../../remnant/src/core/math';
import { releaseCanvas } from '../../../remnant/src/render/draw';
import BLADE_GRIPS from '../assets/cc0/blades.json';
import { CHAIN_CLIPS, CHAIN_CLIP_NAMES } from './chains';
export const ACTION_CELL=192,ACTION_FOOT=120,ACTION_STEPS=16;
/** Clips baked as loops (sampled at i/STEPS); the rest are one-shots sampled at i/(STEPS-1). */
const LOOPS=new Set<string>();
const COMMON=['idle','run','jump','fall','land','roll','airdash','hurt','death','parry','block','heal','cast','invoke','charge','executeLeap','executeStrike','swim','skid'];
/** Link frames join two clips: `a>b:i` stands in for `b:i` over b's first samples when b was entered out of a, so a
 *  combo flows from one cut's follow-through into the next wind-up, and a stride settles into the stance, without
 *  passing through a snap to the ready pose. Baked once with the rest; the game loop still only picks a frame. */
export const LINK_STEPS=5,LINK_T=.3,SETTLE_STEPS=4,SETTLE_T=.11,RUN_PHASES=4;
/** A link is only true to a swing left before it has recovered: past this it is back at the stance already. */
export const LINK_FROM_U=.9;
/** The joins a moveset can make in play (by clip): the chain, its branches, the air chain and the charged cut. */
type Link=[from:string,to:string,steps:number];
function linkPairs(ms:Moveset){
  // A link never reaches into the blow itself: it ends before b's active window opens.
  const out=new Map<string,number>(),steps=(b:AttackDef)=>Math.max(2,Math.min(LINK_STEPS,Math.ceil(b.hit[0]*(ACTION_STEPS-1)))),add=(a:AttackDef|undefined,b:AttackDef|undefined)=>{if(a&&b&&a.clip!==b.clip)out.set(a.clip+'>'+b.clip,Math.min(steps(b),out.get(a.clip+'>'+b.clip)??LINK_STEPS));};
  ms.combo.forEach((m,i)=>{add(m,ms.combo[(i+1)%ms.combo.length]);add(m,ms.flurry);add(m,ms.extra);add(m,ms.launch);add(m,ms.heavy);});
  add(ms.combo[ms.combo.length-1],ms.storm);add(ms.flurry,ms.flurryEnd);add(ms.dash,ms.comet);
  ms.air.forEach((m,i)=>{add(m,ms.air[(i+1)%ms.air.length]);add(m,ms.rend);});
  out.set('charge>'+ms.heavy.clip,steps(ms.heavy));out.set('idle>run',LINK_STEPS);
  return [...out].map(([s,n])=>[...s.split('>'),n] as Link);
}

/** The Unshorn fights bare-handed: 'fists' is a form's moveset, not a weapon family. */
export type ArtFamily=WeaponFamily|'fists';
function fighterClips(family:ArtFamily,hero:RigHero){
  const clips=family==='fists'?fistClips():clipsFor(family),base=clips.idle.base!;
  clips.swim={dur:1.1,loop:true,base,fn:u=>{
    const a=u*Math.PI*2;
    return{lean:.25,head:-.1,fUA:2.4+Math.sin(a)*.55,fFA:.3,bUA:2.4+Math.sin(a+Math.PI)*.55,bFA:.3,fTh:.25+Math.sin(a)*.35,bTh:.25-Math.sin(a)*.35,fSh:-.65,bSh:-.65,y:Math.sin(a)*.4};
  }};
  // Reversing at speed: he plants the lead foot and drives off the back leg, already facing the new way.
  clips.skid={dur:.2,base,keys:[
    {t:0,p:{lean:.5,head:-.18,fTh:.75,fSh:-1.3,bTh:-.95,bSh:-.12,bUA:-1.1,bFA:.5,sq:.95}},
    {t:1,p:{lean:.36,head:-.14,fTh:.6,fSh:-1.0,bTh:-.7,bSh:-.2,bUA:-.8,bFA:.55,sq:.98},ease:easeOutCubic}]};
  // The Sundered Chains (game/chains.ts): Elior's, on any weapon's stance, baked with his hands free of the sword.
  if(hero==='elior'&&family!=='fists')for(const n of CHAIN_CLIP_NAMES)clips[n]={...CHAIN_CLIPS[n],base};
  if(hero==='tirzah'){
    const bowBase={...base,lean:.03,head:0,fTh:.35,fSh:-.35,bTh:-.35,bSh:-.2};
    clips.bowDraw={dur:.55,base:bowBase,keys:[{t:0,p:{lean:.12}},{t:1,p:{lean:-.08,head:.04}}]};
    clips.bowRelease={dur:.28,base:bowBase,fn:u=>({x:-Math.sin(u*Math.PI)*1.4,lean:-.08*(1-u)})};
    // Up close: two quick dagger cuts and a kick that sends the foe back into bow range.
    const k=(t:number,p:Record<string,number>,ease?:(x:number)=>number)=>({t,p,ease});
    clips.dagger1={dur:.26,base,keys:[
      k(0,{fUA:2.6,fFA:1.1,lean:-.04,fTh:.35,fSh:-.35,bTh:-.3,bSh:-.2,bUA:-.5,bFA:.7}),
      k(.3,{fUA:2.8,fFA:1.2,lean:-.08,sq:.97},easeOutCubic),
      k(.45,{fUA:.7,fFA:.1,lean:.32,fTh:.7,fSh:-.55,bTh:-.55,bSh:-.2,bUA:-1.1,x:2},easeInQuad),
      k(.75,{fUA:.45,fFA:.35,lean:.26,fTh:.65,fSh:-.5,bTh:-.5,x:2}),
      k(1,{},easeOutCubic)]};
    clips.dagger2={dur:.26,base,keys:[
      k(0,{fUA:-.2,fFA:.6,lean:.2,fTh:.5,fSh:-.6,bTh:-.4,bSh:-.3,bUA:.6}),
      k(.3,{fUA:-.45,fFA:.7,lean:.24,sq:.96},easeOutCubic),
      k(.45,{fUA:2.3,fFA:.1,lean:.1,fTh:.45,bTh:-.45,bUA:-1.2,x:2,sq:1.03},easeInQuad),
      k(.75,{fUA:2.1,fFA:.5,lean:.08,x:2}),
      k(1,{},easeOutCubic)]};
    clips.dagger3={dur:.34,base,keys:[
      k(0,{lean:.12,fTh:.3,fSh:-.45,bTh:-.3,bSh:-.3,sq:.95,fUA:.9,fFA:.9}),
      k(.3,{lean:-.15,fTh:1.35,fSh:-1.7,bTh:-.2,bSh:-.25,fUA:1.2,fFA:1,bUA:-.9},easeOutCubic),
      k(.45,{lean:-.38,fTh:1.55,fSh:-.05,bTh:-.12,bSh:-.1,fUA:.6,fFA:.6,bUA:-1.4,sq:1.03},easeInQuad),
      k(.75,{lean:-.3,fTh:1.4,fSh:-.25,bTh:-.12,bSh:-.1,fUA:.6,bUA:-1.3}),
      k(1,{},easeOutCubic)]};
  }
  return clips;
}
/** One sword of the CC0 sheet (32x64 cells, src/assets/cc0/blades.png) cut out with its grip (blades.json). */
function bladeSprite(sc:Phaser.Scene,i:number){
  if(!sc.textures.exists('watch-blades'))return null;
  const src=sc.textures.get('watch-blades').getSourceImage() as HTMLImageElement,g=BLADE_GRIPS[i];
  if(!g)return null;
  const img=document.createElement('canvas');img.width=32;img.height=64;img.getContext('2d')!.drawImage(src,i*32,0,32,64,0,0,32,64);
  return {img,gx:g.x,gy:g.y,h:g.h};
}
/** Uri and his shaman (C08–C10) fight with fire, not a weapon family: the blade's stance, its cuts read as casts. */
const FIRE_CLIPS=['b1','b2','b3','heavy','launch'];
/** `cape` is a Valor cape key (game/valor.ts CAPES); each worn colour bakes its own atlas once. */
/** `blade`: the index of a sprite sword in the 'watch-blades' sheet (the Watch's armoury), drawn in his hand. */
export const actionAtlas=(sc:Phaser.Scene,hero:RigHero,family:ArtFamily,mantle=false,armed=true,cape:string|null=null,blade=-1)=>
  // The form's own mantle covers a Valor cape: worn or not, it is the one sheet.
  safely(sc,hero,`${hero}/${family}/${mantle}/${armed}/${cape}/${blade}`,()=>drawAtlas(sc,hero,family,mantle,armed,mantle?null:cape,blade));
/** A sheet that cannot be drawn (a phone out of canvas memory) is told once and stood in for by one that was, the hero's own
 *  before any other: tried again every frame it would throw every frame, and the game would never move again. */
const stoodIn=new Map<string,string>();
function safely(sc:Phaser.Scene,hero:RigHero|'barak',id:string,draw:()=>string){
  const other=stoodIn.get(id);if(other)return other;
  try{return draw();}catch(e){
    const spare=[`action-${hero}`,`action-${hero}-bow`,...(hero==='barak'?['action-elior-fists-unarmed']:[]),'action-elior-blade'].find(k=>sc.textures.exists(k));if(!spare)throw e;
    stoodIn.set(id,spare);setTimeout(()=>{throw e;},0);return spare;
  }
}
/** Draw a sheet a few frames of it at a time, ahead of its first use: true once it is whole. */
export function warmAtlas(sc:Phaser.Scene,until:number,draw:()=>string){
  slice=until;
  try{return sc.textures.exists(draw())&&performance.now()<until;}finally{slice=Infinity;}
}
/** Let go of a sheet no longer worn, and the dyed parts it was drawn from. Nothing may still be showing it. */
export function freeAtlas(sc:Phaser.Scene,key:string,cape:string){
  if(sc.textures.exists(key))sc.textures.remove(key);
  jobs.delete(key);
  const parts='fighter-parts-elior-cape-'+cape;
  (sc.registry.get(parts) as HTMLCanvasElement[]|undefined)?.forEach(releaseCanvas);sc.registry.remove(parts);
}
let slice=Infinity;
const jobs=new Map<string,Generator<void,void>>();
/** Goes on with a sheet until it is whole, or the slice is spent. */
function run(key:string){
  const job=jobs.get(key)!;
  try{while(!job.next().done)if(performance.now()>=slice)return key;}catch(e){jobs.delete(key);throw e;}
  jobs.delete(key);return key;
}
function drawAtlas(sc:Phaser.Scene,hero:RigHero,family:ArtFamily,mantle:boolean,armed:boolean,cape:string|null,blade:number){
  if(hero==='uri'||hero==='shaman')return fireAtlas(sc,hero,mantle);
  const fists=family==='fists';
  const sprite=blade>=0&&!fists&&hero==='elior'?bladeSprite(sc,blade):null;
  const key=`action-${hero}-${hero==='tirzah'?'bow':family}${mantle&&!fists?'-mantle':''}${armed&&!fists?'':'-unarmed'}${cape&&!fists?'-cape-'+cape:''}${sprite?'-blade'+blade:''}`;
  if(sc.textures.exists(key))return key;
  if(jobs.has(key))return run(key);
  const clips=fighterClips(hero==='tirzah'?'blade':family,hero),rig=new FighterRig(sc,hero,fists?'blade':family,mantle&&!fists,fists?null:cape,fists,sprite);
  const moves=Object.values(fists?FISTS:MOVESETS[family]).flatMap(v=>Array.isArray(v)?v:typeof v==='object'?[v as AttackDef]:[]);
  const attacks=new Set(moves.map(m=>m.clip));
  const names=hero==='tirzah'?[...COMMON,...BOW_CLIPS]:[...new Set([...COMMON,...attacks,'b1','b2','b4','heavy','dash','launch','storm','plunge',...(fists?[]:CHAIN_CLIP_NAMES)])];
  return bake(sc,key,clips,rig,names,attacks,armed&&!fists,hero==='tirzah'?[['idle','run',LINK_STEPS]]:linkPairs(fists?FISTS:MOVESETS[family]));
}
/** Uri (`crown`: the Crown of Flame, C09) or his orc shaman, baked from their own parts. */
function fireAtlas(sc:Phaser.Scene,hero:'uri'|'shaman',crown:boolean){
  const key=`action-${hero}${crown&&hero==='uri'?'-crown':''}`;
  if(sc.textures.exists(key))return key;
  if(jobs.has(key))return run(key);
  const clips=fighterClips('blade',hero),rig=new FighterRig(sc,hero,'blade',crown&&hero==='uri');
  return bake(sc,key,clips,rig,[...COMMON,...FIRE_CLIPS],new Set(FIRE_CLIPS),true,[['idle','run',LINK_STEPS]]);
}
/** The third transformations of Tirzah, Uri and Barak (fighterRig.ts RISEN). Barak, drawn from whole-figure sheets until
 *  then, fights on the bare-fist clips: RISEN_CLIP turns his move's clip into the skeleton's. */
export const risenAtlas=(sc:Phaser.Scene,hero:'tirzah'|'uri'|'barak')=>safely(sc,hero,'risen/'+hero,()=>drawRisen(sc,hero));
function drawRisen(sc:Phaser.Scene,hero:'tirzah'|'uri'|'barak'){
  const key='action-risen-'+hero;
  if(sc.textures.exists(key))return key;
  if(jobs.has(key))return run(key);
  const rig=new FighterRig(sc,hero,'blade',false,null,false,null,true);
  if(hero==='barak'){
    const moves=['u1','u2','u3','u4','uheavy','urise','uplunge','uair3'];
    return bake(sc,key,fighterClips('fists','elior'),rig,[...COMMON,...moves],new Set(moves),true,linkPairs(FISTS));
  }
  return bake(sc,key,fighterClips('blade',hero),rig,[...COMMON,...(hero==='uri'?FIRE_CLIPS:BOW_CLIPS)],new Set(hero==='uri'?FIRE_CLIPS:[]),true,[['idle','run',LINK_STEPS]]);
}
const BOW_CLIPS=['bowDraw','bowRelease','dagger1','dagger2','dagger3'];
const RISEN_CLIP:Record<string,string>={jab:'u1',b1:'u1',b2:'u2',b3:'u3',arc:'cast',bowRelease:'cast',guard:'parry',dash:'airdash',rush:'u3',clap:'invoke',spear:'uheavy',sky:'urise',storm:'invoke',shift:'invoke',plunge:'uplunge'};
export const risenClip=(clip:string)=>RISEN_CLIP[clip]??clip;
function bake(sc:Phaser.Scene,key:string,clips:Record<string,Clip>,rig:FighterRig,names:string[],attacks:Set<string>,armed:boolean,pairs:Link[]=[]){
  jobs.set(key,baking(sc.textures,key,clips,rig,names,attacks,armed,pairs));return run(key);
}
function* baking(...a:[Phaser.Textures.TextureManager,string,Record<string,Clip>,FighterRig,string[],Set<string>,boolean,Link[]]):Generator<void,void>{
  const made:HTMLCanvasElement[]=[];
  try{yield* frames(made,...a);}finally{made.forEach(releaseCanvas);}
}
/** How tall a page of the sheet is while it is being drawn. */
const PAGE=1024;
function* frames(made:HTMLCanvasElement[],textures:Phaser.Textures.TextureManager,key:string,clips:Record<string,Clip>,rig:FighterRig,names:string[],attacks:Set<string>,armed:boolean,pairs:Link[]):Generator<void,void>{
  const anim=new Animator(clips);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=ACTION_CELL;made.push(canvas);const c=canvas.getContext('2d',{willReadFrequently:true})!;
  const packed:{name:string;w:number;h:number;left:number;top:number;x:number;y:number;ground:boolean;clip:string;phase:number}[]=[];
  // Drawn straight onto a few pages, not each into a canvas of its own: eight hundred of those were more than a phone likes.
  const pages:{c:HTMLCanvasElement;g:CanvasRenderingContext2D;y:number}[]=[];
  let px=2,py=2,row=0;
  const airborne=(name:string)=>/air|jump|fall|flip|comet|rend|executeLeap|swim|chfly/i.test(name);
  const pose=(name:string,u:number)=>{const clip=clips[name];anim.play(name,0,true);anim.time=clip.dur*u;return {p:anim.sample(),t:anim.time};};
  const shot=(frameName:string,name:string,p:Pose,time:number,u:number)=>{
    const ground=!airborne(name),j=solve(p,FIGHTER_DIMS,ground);
    c.clearRect(0,0,ACTION_CELL,ACTION_CELL);c.save();c.translate(ACTION_CELL/2,ACTION_FOOT);
    // Head down in a roll, he is carried over the floor, not through it, with the blade tucked in.
    const under=name==='roll'&&u>.2&&u<.5;if(under)c.translate(0,-7*Math.sin(Math.PI*(u-.2)/.3));
    c.imageSmoothingEnabled=true;rig.draw(c,j,p,time,name,u,armed&&!under&&!(name in CHAIN_CLIPS));c.restore();
    // The drawing's box, walked in from each edge: hundreds of frames are baked at launch, so none is read in full.
    const N=ACTION_CELL,d=new Uint32Array(c.getImageData(0,0,N,N).data.buffer);let left=0,top=0,right=N-1,bottom=N-1;
    const row0=(y:number)=>{for(let i=y*N,e=i+N;i<e;i++)if(d[i])return false;return true;};
    const col0=(x:number)=>{for(let y=top;y<=bottom;y++)if(d[y*N+x])return false;return true;};
    while(top<N-1&&row0(top))top++;while(bottom>top&&row0(bottom))bottom--;while(left<N-1&&col0(left))left++;while(right>left&&col0(right))right--;
    if(left===0||top===0||right===ACTION_CELL-1||bottom===ACTION_CELL-1)throw Error(`Clipped fighter frame: ${key}/${frameName}`);
    // A clear gutter prevents adjacent frames bleeding under camera zoom.
    left--;top--;right++;bottom++;const w=right-left+1,h=bottom-top+1;
    if(px+w+2>1024){px=2;py+=row+2;row=0;}
    let page=pages[pages.length-1];
    if(!page||py+h>page.y+PAGE){const e=document.createElement('canvas');e.width=1024;e.height=PAGE;made.push(e);pages.push(page={c:e,g:e.getContext('2d')!,y:py});}
    page.g.drawImage(canvas,left,top,w,h,px,py-page.y,w,h);
    packed.push({name:frameName,w,h,left,top,x:px,y:py,ground,clip:name,phase:u});px+=w+2;row=Math.max(row,h);
  };
  for(const name of names){
    const clip:Clip=clips[name];if(!clip)continue;
    if(clip.loop)LOOPS.add(name);
    for(let i=0;i<ACTION_STEPS;i++){
      const u=i/(clip.loop?ACTION_STEPS:ACTION_STEPS-1),{p,t}=pose(name,u);
      // Enter wind-ups from the same ready pose without skipping anticipation.
      if((attacks.has(name)||name in CHAIN_CLIPS&&name!=='chfly'&&name!=='chhaul')&&u<.18)blendPose(clip.base!,p,Math.min(1,u/.18),p);
      shot(`${name}:${i}`,name,p,t,u);yield;
    }
  }
  // Links (see LINK_STEPS): out of a's follow-through (or the stance, for the first stride) into b's own first samples.
  const from={...BASE_POSE},smooth=(x:number)=>x*x*(3-2*x);
  for(const [a,b,n] of pairs){
    const ca=clips[a],cb=clips[b];if(!ca||!cb||airborne(a)!==airborne(b))continue;
    Object.assign(from,pose(a,a==='idle'?0:a==='charge'?.5:.72).p);
    for(let i=0;i<n;i++){
      const u=i/(cb.loop?ACTION_STEPS:ACTION_STEPS-1),{p,t}=pose(b,u);
      blendPose(from,p,smooth((i+1)/(n+1)),p);shot(`${a}>${b}:${i}`,b,p,t,u);yield;
    }
  }
  // Settling: a stride left at any of four phases eases into the stance instead of snapping to it.
  if(clips.run&&clips.idle)for(let q=0;q<RUN_PHASES;q++){
    Object.assign(from,pose('run',(q+.5)/RUN_PHASES).p);
    for(let i=0;i<SETTLE_STEPS;i++){const {p,t}=pose('idle',0);blendPose(from,p,smooth((i+1)/(SETTLE_STEPS+1)),p);shot(`run${q}>idle:${i}`,'idle',p,t,0);yield;}
  }
  // An even height: its normals are kept at half size, row for row.
  // Put together first and handed to the GPU once, whole, in a frame of its own: made empty and filled, a sheet went up
  // three times over, and that was the hitch as a form's sheets were ready.
  const pool=Phaser.Display.Canvas.CanvasPool,sheet=pool.create(textures,1024,(py+row+3)&~1) as HTMLCanvasElement;
  let tex:Phaser.Textures.CanvasTexture;
  try{
    const out=sheet.getContext('2d',{willReadFrequently:true})!;
    for(const p of pages){out.drawImage(p.c,0,p.y);releaseCanvas(p.c);}
    yield;
    tex=textures.addCanvas(key,sheet)!;
  }catch(e){pool.remove(sheet);throw e;}
  for(const f of packed){
    const {w,h}=f;
    const frame=tex.add(f.name,0,f.x,f.y,w,h)!.setTrim(ACTION_CELL,ACTION_CELL,f.left,f.top,w,h);
    frame.customData={clip:f.clip,phase:f.phase,grounded:f.ground};
  }
}
/** `from`: the clip this one was entered out of, while its link still applies (the player clears it after LINK_T). */
export function actionFrame(sc:Phaser.Scene,key:string,clip:string,u:number,from=''){
  // Pick the frame baked nearest this moment: loops wrap, one-shots end on their last pose.
  const i=LOOPS.has(clip)?Math.floor(u*ACTION_STEPS)%ACTION_STEPS:Math.round(Math.min(1,Math.max(0,u))*(ACTION_STEPS-1));
  const tex=sc.textures.get(key);
  if(from&&i<LINK_STEPS){const link=`${from}>${clip}:${i}`;if(tex.has(link))return link;}
  const frame=`${clip}:${i}`;
  return tex.has(frame)?frame:'idle:0';
}
/** The frame of a stride settling into the stance: `q` is the stride's phase when it stopped, `t` seconds since. */
export function settleFrame(sc:Phaser.Scene,key:string,q:number,t:number){
  const frame=`run${q}>idle:${Math.min(SETTLE_STEPS-1,Math.floor(t/SETTLE_T*SETTLE_STEPS))}`;
  return t<SETTLE_T&&sc.textures.get(key).has(frame)?frame:null;
}
