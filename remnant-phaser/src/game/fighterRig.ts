// Image-generated, separate parts bound to the existing 2D combat skeleton.
// All compositing happens while baking atlases, never in the game loop.
import type Phaser from 'phaser';
import type { Joints, Pose } from '../../../remnant/src/render/skeleton';
import { drawWeapon, type HumanStyle } from '../../../remnant/src/render/actors';
import type { WeaponFamily } from '../../../remnant/src/game/data';
import type { RigHero } from './style';
import { CAPES, type CapeLook } from '../../../remnant/src/game/valor';
import { WATCH_CAPES } from './watch/capes';

// Source rectangle; proximal/distal joint in source pixels; transverse width.
type Part = readonly [number,number,number,number,number,number,number,number,number];
const PARTS: readonly Part[] = [
  [65,80,160,185,145,242,145,104,137],
  [350,10,195,209,459,44,458,190,164],
  [595,55,280,225,737,93,737,266,245],
  [960,45,120,215,1028,90,1014,223,94],
  [1180,85,180,180,1229,129,1320,224,84],
  [85,300,155,220,133,336,181,491,115],
  [360,300,175,252,413,335,443,542,105],
  [560,310,332,242,853,344,728,513,290],
  [948,352,175,137,1038,388,1044,462,160],
  [1240,278,110,287,1295,506,1295,294,80],
  [70,603,180,190,174,769,169,631,162],
  [355,565,200,265,466,603,459,775,170],
  [585,590,285,247,740,628,735,823,254],
  [958,598,120,190,1029,650,1010,763,88],
  [1200,620,170,180,1250,667,1320,767,85],
  [75,835,180,215,128,877,207,1024,124],
  [360,830,175,265,415,872,448,1084,108],
  [550,855,324,244,839,895,725,1072,285],
  [905,835,250,270,1094,886,946,1066,115],
  // The string is drawn from the pulling hand; crop only the bow's limbs.
  [1278,801,77,298,1301,952,1301,815,70],
];
// C11 (art/manifest.json): the Unshorn's own parts, in Elior's order; 8 is the sash knot, 9 a still tail with its cuff
// (the animated C12 tail is drawn instead). They keep their own colours.
const UNSHORN_PARTS: readonly Part[] = [
  [68,52,144,175,140,206,140,75,124],
  [314,33,212,214,433,63,431,217,178],
  [592,47,216,185,702,75,702,221,190],
  [923,37,113,206,982,62,980,218,90],
  [1216,38,87,204,1260,54,1260,211,54],
  [77,312,126,216,134,338,146,502,93],
  [356,310,127,220,394,332,416,521,76],
  [584,325,232,190,788,344,688,492,202],
  [894,382,171,76,904,420,1055,420,72],
  [1142,323,236,194,1354,339,1166,478,130],
];
// C12: four frames of the mane (root at the crown, locks streaming back), then four of the tail (root at the sash).
const LOCKS: readonly Part[] = [
  [33,37,213,206,216,58,71,214,166],
  [311,36,218,208,498,57,350,215,170],
  [591,37,218,205,778,58,630,213,170],
  [871,27,218,225,1058,50,910,220,170],
  [31,362,217,115,239,433,44,408,113],
  [312,361,216,118,519,434,325,408,112],
  [591,362,218,116,800,434,604,408,113],
  [870,362,219,115,1080,433,883,408,114],
];
// C08–C10 (art/manifest.json), packed by art/tools/parts.py --scale 1: Uri, Uri as the Crown of Flame, and his orc
// shaman, in Elior's order; 7 is a short mantle (the shaman's hood-cape), 8 a scarf, 9 the hand-flame or the staff.
const URI_PARTS: readonly Part[] = [
  [70,57,140,166,140,203,140,79,120],[365,50,110,180,427,75,426,205,92],[601,46,198,188,702,74,702,223,174],
  [929,52,102,175,982,73,980,206,82],[1222,42,76,196,1260,58,1260,209,47],[86,329,107,181,134,351,145,488,79],
  [357,325,125,189,394,344,416,506,75],[602,344,196,152,774,359,690,478,171],[890,340,180,159,1043,356,926,480,99],
  [1206,333,108,173,1260,470,1260,343,79],
];
// The crowned head's crown of fire stands above the hair, so its crown joint is the top of the hair, not of the fire.
const CROWN_PARTS: readonly Part[] = [
  [71,42,137,195,140,214,140,110,118],[369,50,102,180,426,75,425,205,86],[604,45,192,189,702,73,702,223,169],
  [922,43,116,193,982,66,980,213,93],[1218,43,83,194,1260,59,1260,208,51],[80,322,119,195,134,345,145,494,88],
  [354,322,131,195,393,342,416,509,79],[601,338,198,163,775,354,690,481,172],[895,339,170,161,1040,355,929,481,94],
  [1231,312,58,216,1260,483,1260,325,42],
];
const SHAMAN_PARTS: readonly Part[] = [
  [55,54,169,172,140,205,140,76,145],[336,42,168,196,430,69,428,211,141],[592,38,215,204,702,69,702,230,189],
  [909,35,141,210,982,60,980,220,113],[1209,37,102,205,1260,53,1260,211,63],[74,320,132,200,133,344,147,496,98],
  [348,318,143,203,391,338,415,513,86],[595,312,209,216,779,334,689,502,182],[900,331,160,177,1036,349,932,487,88],
  [1225,312,70,215,1260,482,1260,325,51],
];
// The third transformations of the other three (POLISH_PLAN §26; art/tools/ultimates drawings.py PARTS, packed by parts.py
// --scale 0.7), in Elior's order: 7 is what streams from the shoulders, 8 the long hair (Uri: a scarf of flame), 9 the
// bow's upper limb, the hand's flame, the bolt in the fist.
const RISEN = {
  tirzah: { sheet: 'fighter-parts-tirzah-sun', eye: '#fff3b0', parts: [
    [62,42,155,195,134,214,146,62,133],[347,33,146,214,424,63,424,217,123],[588,27,223,226,702,61,702,239,196],
    [920,31,120,218,982,57,980,223,96],[1221,32,78,216,1260,49,1260,216,48],[84,313,111,214,134,339,145,501,82],
    [357,310,125,219,394,332,416,520,75],[563,320,243,200,790,340,676,496,226],[846,329,267,182,1092,352,884,482,147],
    [1217,297,85,246,1259,512,1242,303,62]] },
  uri: { sheet: 'fighter-parts-uri-flame', eye: '#fff6dc', parts: [
    [51,28,178,223,150,217,166,95,103],[348,26,144,227,424,58,422,221,121],[581,26,237,227,702,56,702,239,209],
    [925,39,109,202,982,63,980,217,87],[1208,42,104,195,1260,58,1260,196,64],[82,314,115,211,134,339,145,500,85],
    [308,317,145,206,352,338,376,513,84],[577,320,245,200,800,340,680,490,213],[868,329,223,181,1070,346,890,470,123],
    [1194,301,131,237,1260,520,1260,315,96]] },
  barak: { sheet: 'fighter-parts-barak-risen', eye: '#ffffff', parts: [
    [49,39,182,202,146,214,162,84,108],[350,37,139,206,424,66,424,214,117],[598,49,204,181,702,76,702,219,180],
    [912,35,135,210,982,60,980,220,108],[1221,35,77,210,1260,52,1260,204,48],[84,315,111,210,134,340,145,500,82],
    [316,312,132,216,356,334,380,519,80],[565,307,269,226,808,334,680,506,234],[847,326,266,188,1092,358,876,470,146],
    [1226,313,68,214,1246,514,1262,326,50]] },
} as const satisfies Record<string,{sheet:string;eye:string;parts:readonly Part[]}>;
export const FIGHTER_DIMS = {torso:14.5,head:5.8,neck:1.4,upperArm:8,foreArm:7.2,thigh:10,shin:10,shoulderSpread:1.5,hipSpread:1.4};
const WEAPON = {weaponColor:'#e3dfdb',outline:'#09080d',weaponGlow:null,weaponGlowAmt:0} as HumanStyle;

/** A Valor cape colour: the cloth takes the dye by its shading; the gold fittings take the trim. */
function dyeCape(g:CanvasRenderingContext2D,w:number,h:number,look:CapeLook){
  const hex=(c:string)=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),cloth=hex(look.c),trim=hex(look.trim);
  const image=g.getImageData(0,0,w,h),d=image.data;
  // Shade around the cloth's own average, so the cape reads as the swatch's colour.
  let sum=0,count=0;
  for(let n=0;n<d.length;n+=4)if(d[n+3]){sum+=d[n]*.3+d[n+1]*.59+d[n+2]*.11;count++;}
  const mean=Math.max(1,sum/Math.max(1,count));
  for(let n=0;n<d.length;n+=4)if(d[n+3]){
    const r=d[n],gr=d[n+1],b=d[n+2],l=Math.min(1.6,Math.max(.35,(r*.3+gr*.59+b*.11)/mean));
    const to=r>gr*1.12&&gr>b*1.25&&gr>65?trim:cloth;
    d[n]=Math.min(255,to[0]*l);d[n+1]=Math.min(255,to[1]*l);d[n+2]=Math.min(255,to[2]*l);
  }
  g.putImageData(image,0,0);
}

export class FighterRig {
  private parts: HTMLCanvasElement[];
  private table: readonly Part[];
  private locks: HTMLCanvasElement[] = [];
  private offset: number;
  private weapon: HumanStyle;
  /** `unshorn`: the third transformation's look (crimson and gold, a long mane, a tail of fire, bare fists). */
  /** `risen`: the other three's third transformation, drawn from its own sheet (RISEN). */
  /** `blade`: a sword sprite (upright, pommel down) drawn in his hand in place of the drawn blade, with its grip point and height. */
  constructor(sc: Phaser.Scene, readonly hero: RigHero | 'barak', family: WeaponFamily, readonly mantle: boolean, cape: string | null = null, readonly unshorn = false, private blade: { img: HTMLCanvasElement; gx: number; gy: number; h: number } | null = null, readonly risen = false) {
    this.offset = hero === 'tirzah' ? 10 : 0;
    this.weapon = {...WEAPON,weapon:family,weaponColor:mantle?'#d5a1ff':'#e3dfdb',weaponGlow:mantle?'#b45cff':null,weaponGlowAmt:mantle?0.65:0};
    const look=cape&&!mantle?CAPES[cape]??WATCH_CAPES[cape]??null:null;
    const fire=hero==='uri'||hero==='shaman';
    const third=risen&&hero!=='elior'&&hero!=='shaman'?RISEN[hero]:null;
    const key=third?'risen-'+hero:`fighter-parts-${hero}${unshorn?'-unshorn':mantle?'-mantle':''}${look?'-cape-'+cape:''}`;
    this.table=third?third.parts:unshorn?UNSHORN_PARTS:hero==='uri'?(mantle?CROWN_PARTS:URI_PARTS):hero==='shaman'?SHAMAN_PARTS:PARTS.slice(this.offset,this.offset+10);
    const crop=(source:HTMLImageElement,[x,y,w,h]:Part)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d')!.drawImage(source,x,y,w,h,0,0,w,h);return c;};
    if(unshorn){
      const locks=sc.registry.get('unshorn-locks') as HTMLCanvasElement[] | undefined;
      this.locks=locks??LOCKS.map((part)=>crop(sc.textures.get('unshorn-mane').getSourceImage() as HTMLImageElement,part));
      if(!locks)sc.registry.set('unshorn-locks',this.locks);
    }
    // The source crops are small and shared across every weapon/clip bake.
    const cached=sc.registry.get(key) as HTMLCanvasElement[] | undefined;
    if(cached){this.parts=cached;return;}
    // Uri's crowned form is its own painted sheet (C09), not a recolour.
    const sheet=third?third.sheet:unshorn?'fighter-parts-unshorn':hero==='uri'?(mantle?'fighter-parts-uri-crown':'fighter-parts-uri'):hero==='shaman'?'fighter-parts-shaman':'fighter-parts';
    const source=sc.textures.get(sheet).getSourceImage() as HTMLImageElement;
    this.parts=this.table.map((part,i)=>{
      const c=crop(source,part),g=c.getContext('2d')!,w=c.width,h=c.height;
      if(!third&&!unshorn&&!fire&&mantle&&i!==0&&i!==4&&i!==9){
        const image=g.getImageData(0,0,w,h),d=image.data;
        for(let n=0;n<d.length;n+=4)if(d[n+3]){
          const r=d[n],gr=d[n+1],b=d[n+2];
          // Preserve gold fittings; cloth, leather and cape become violet (the Mantle) or dawn ivory (Tirzah's Wings).
          if(r>gr*1.12&&gr>b*1.25&&gr>65)continue;
          const l=r*.22+gr*.58+b*.2;
          if(hero==='tirzah'){d[n]=Math.min(255,l*1.3+70);d[n+1]=Math.min(255,l*1.2+58);d[n+2]=Math.min(255,l*.95+40);}
          else{d[n]=Math.min(255,l*1.35+12);d[n+1]=l*.45;d[n+2]=Math.min(255,l*1.8+20);}
        }
        g.putImageData(image,0,0);
      }
      if(look&&i===7)dyeCape(g,w,h,look);
      return c;
    });sc.registry.set(key,this.parts);
  }
  private bone(c:CanvasRenderingContext2D,n:number,ax:number,ay:number,bx:number,by:number,width:number,alpha=1){
    this.put(c,this.parts[n],this.table[n],ax,ay,bx,by,width,alpha);
  }
  /** Lay a part's proximal joint on (ax,ay) and its distal joint on (bx,by), `width` across. */
  private put(c:CanvasRenderingContext2D,img:HTMLCanvasElement,p:Part,ax:number,ay:number,bx:number,by:number,width:number,alpha=1){
    const sx=p[6]-p[4],sy=p[7]-p[5];
    c.save();c.globalAlpha*=alpha;c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
    c.scale(Math.hypot(bx-ax,by-ay)/Math.hypot(sx,sy),width/p[8]);c.rotate(-Math.atan2(sy,sx));
    c.drawImage(img,p[0]-p[4],p[1]-p[5]);c.restore();
  }
  /** A third form's long hair: from the crown of the head, streaming back and lifting in a run. */
  private stream(c:CanvasRenderingContext2D,j:Joints,time:number,clip:string){
    const run=clip==='run'||clip==='airdash'||clip==='roll'?1:0,x=j.headX-3,y=j.headY-2.5;
    this.bone(c,8,x,y,x-15-run*4,y+12-run*7+Math.sin(time*6)*1.6,13);
  }
  draw(c:CanvasRenderingContext2D,j:Joints,p:Pose,time:number,clip:string,u:number,armed=true){
    const archer=this.hero==='tirzah',drawing=clip==='bowDraw',release=clip==='bowRelease';
    const bowAction=archer&&(drawing||release),pull=drawing?u:release?Math.max(0,1-u*5):0;
    if(bowAction){
      // The bow grip is fixed; only the drawing arm and string travel back.
      j.haFX=j.shFX+13.5;j.haFY=j.shFY+1.8;
      this.armIK(j,true);j.haBX=j.haFX-2-pull*11;j.haBY=j.haFY;
      this.armIK(j,false);
    }
    c.save();
    if(p.rot){c.translate(j.hipX,j.hipY-4);c.rotate(p.rot);c.translate(-j.hipX,-j.hipY+4);}
    const running=clip==='run'||clip==='swim',flow=running?3:0;
    const flutter=Math.sin(time*7)*.7;
    // Cloth lags the torso and gait, rather than rotating rigidly with a limb.
    // The Unshorn wears no cape (the owner's call): the tail of fire is what streams behind him.
    const fire=this.hero==='uri'||this.hero==='shaman',risen=this.risen;
    if(risen){const run=flow?1:0;this.bone(c,7,j.neckX-1,j.neckY+1,j.neckX-17-run*5,j.neckY+(this.hero==='barak'?17:20)-run*8+Math.sin(time*5)*1.4,this.hero==='barak'?25:22);}
    else if(this.unshorn)this.tail(c,j,time,running);
    // Uri's short mantle hangs to the waist; the shaman's hood-cape falls further.
    else if(fire)this.bone(c,7,j.neckX-1,j.neckY,j.neckX-9-flow,j.neckY+(this.hero==='shaman'?17:13)-flow+flutter,this.hero==='shaman'?22:19);
    else this.bone(c,7,j.neckX-2,j.neckY+1,j.neckX-12-flow,j.neckY+18-flow+flutter,archer?23:25);
    if(risen&&!fire)this.stream(c,j,time,clip);
    else if(archer)this.bone(c,8,j.headX-3,j.headY-3,j.headX-8-flow,j.headY+12-flow+flutter,4.4);
    this.limb(c,j,false,.84);
    this.bone(c,3,j.shBX,j.shBY,j.elBX,j.elBY,5.3,.84);
    this.bone(c,4,j.elBX,j.elBY,j.haBX,j.haBY,4.3,.84);
    this.limb(c,j,true,1);
    this.bone(c,2,j.hipX,j.hipY-1,j.hipX+Math.sin(p.lean)*3,j.hipY+11,archer?17:18);
    this.bone(c,1,j.neckX,j.neckY,j.hipX,j.hipY,12.8);
    // His scarf (the shaman's hanging charm) streams back from the neck.
    if(fire)this.bone(c,8,j.neckX+1,j.neckY,j.neckX-9-flow,j.neckY+7-flow+flutter,6);
    else if(!archer&&!this.unshorn&&!risen)this.bone(c,8,j.neckX,j.neckY,j.neckX-1,j.neckY+4,11);
    // The sash's knot sits at the back of his waist; the mane falls over his back, under the head.
    if(this.unshorn){this.bone(c,8,j.hipX-6,j.hipY-3,j.hipX+1,j.hipY-3,3.2);this.mane(c,j,time,clip);}
    this.bone(c,0,j.neckX,j.neckY,j.neckX+Math.sin(j.headA)*12.8,j.neckY-Math.cos(j.headA)*12.8,archer?11:10.8);
    if(this.mantle){c.fillStyle=archer?'#fff6dc':'#edc7ff';c.fillRect(j.headX+2.8,j.headY-1.8,1.6,.65);}
    if(this.unshorn){c.fillStyle='#ffe08a';c.fillRect(j.headX+2.8,j.headY-1.8,1.6,.65);}
    if(risen){c.fillStyle=RISEN[this.hero as keyof typeof RISEN].eye;c.fillRect(j.headX+2.8,j.headY-1.8,1.6,.65);}
    const dagger=archer&&clip.startsWith('dagger');
    if(armed&&dagger){
      // The bow rides slung across her back while the dagger works.
      if(!risen)this.bone(c,9,j.neckX-6,j.neckY+14,j.neckX+3,j.neckY-4,6.5);
      // The dagger runs on from the forearm: a short bright blade over a dark grip and guard.
      const ex=j.elFX,ey=j.elFY,hx=j.haFX,hy=j.haFY,d=Math.max(.1,Math.hypot(hx-ex,hy-ey)),ux=(hx-ex)/d,uy=(hy-ey)/d;
      c.lineCap='round';
      c.strokeStyle='#09080d';c.lineWidth=2.6;c.beginPath();c.moveTo(hx-ux*1.5,hy-uy*1.5);c.lineTo(hx+ux*10.5,hy+uy*10.5);c.stroke();
      c.strokeStyle=this.mantle||risen?'#fff1c4':'#dfe3ea';c.lineWidth=1.4;c.beginPath();c.moveTo(hx+ux*1.5,hy+uy*1.5);c.lineTo(hx+ux*10,hy+uy*10);c.stroke();
      c.strokeStyle='#b08a4a';c.lineWidth=1.2;c.beginPath();c.moveTo(hx+ux*1.2-uy*2,hy+uy*1.2+ux*2);c.lineTo(hx+ux*1.2+uy*2,hy+uy*1.2-ux*2);c.stroke();
      c.lineCap='butt';
    }else if(armed&&fire){
      // The hand-flame burns above the open front hand; the crowned Uri and the shaman hold a burning staff upright.
      const x=j.haFX,y=j.haFY;
      if(risen)this.bone(c,9,x+1,y-1,x+1+Math.sin(time*9)*.8,y-13,8);
      else if(this.hero==='uri'&&!this.mantle)this.bone(c,9,x+1,y-1,x+1+Math.sin(time*9)*.6,y-11,6.5);
      else this.bone(c,9,x,y+12,x,y-22,3.6);
    }else if(armed&&this.hero==='barak'){
      // A bolt caught in the fist, never the same way up twice.
      const a=Math.floor(time*14)*2.4;this.bone(c,9,j.haFX-Math.cos(a)*6,j.haFY-Math.sin(a)*6,j.haFX+Math.cos(a)*8,j.haFY+Math.sin(a)*8,3.4,.9);
    }else if(armed){
      if(archer){
        const x=j.haFX,y=j.haFY,top=y-17,bottom=y+17;
        this.bone(c,9,x,y,x,top,risen?6.5:8.5);
        // The sun-bow's sheet has one limb: the lower is its mirror.
        if(risen){c.save();c.translate(0,y*2);c.scale(1,-1);this.bone(c,9,x,y,x,top,6.5);c.restore();}
        c.strokeStyle=this.mantle||risen?'#fff1c4':'#e8d4a1';c.lineWidth=.65;c.beginPath();c.moveTo(x-2,top);c.lineTo(x-2-pull*11,y);c.lineTo(x-2,bottom);c.stroke();
        if(drawing){c.strokeStyle='#ead9ae';c.lineWidth=.9;c.beginPath();c.moveTo(x-2-pull*11,y);c.lineTo(x+14-pull*3,y);c.stroke();c.fillStyle='#f6e7c8';c.fillRect(x+12-pull*3,y-.8,3,1.6);}
      }else if(this.blade)this.drawBlade(c,j);
      else drawWeapon(c,j,this.weapon,time);
    }
    this.bone(c,3,j.shFX,j.shFY,j.elFX,j.elFY,5.7);
    this.bone(c,4,j.elFX,j.elFY,j.haFX,j.haFY,4.6);
    // Drawing hand belongs in front of the string, including at full charge.
    if(bowAction){this.bone(c,3,j.shBX,j.shBY,j.elBX,j.elBY,5.3);this.bone(c,4,j.elBX,j.elBY,j.haBX,j.haBY,4.3);}
    c.restore();
  }
  /** A sprite blade on the weapon's line: the sprite points up, the line runs (sin a, cos a), so it turns by π − a; it is
   * sized to the drawn sword's reach (about 27 units from the hand). */
  private drawBlade(c:CanvasRenderingContext2D,j:Joints){
    const b=this.blade!,s=31/b.h;
    c.save();c.translate(j.haFX,j.haFY);c.rotate(Math.PI-j.wpnA);c.scale(s,s);
    const smooth=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;c.drawImage(b.img,-b.gx,-b.gy);c.imageSmoothingEnabled=smooth;
    c.restore();
  }
  /** The Unshorn's mane (C12): long locks from the crown of the head, streaming back past the shoulders, lifting in a run. */
  private mane(c:CanvasRenderingContext2D,j:Joints,time:number,clip:string){
    const run=clip==='run'||clip==='airdash'||clip==='roll'?1:0,f=Math.floor(time*8)%4;
    const hx=j.headX-1.5,hy=j.headY-4,sway=Math.sin(time*5)*1.2;
    this.put(c,this.locks[f],LOCKS[f],hx,hy,hx-14-run*4,hy+15-run*6+sway,15);
  }
  /** A tail of living fire from the sash (C12): the power showing, not a beast's limb. */
  private tail(c:CanvasRenderingContext2D,j:Joints,time:number,running:boolean){
    const f=4+Math.floor(time*8)%4,x0=j.hipX-3,y0=j.hipY-1,lag=running?4:0,sway=Math.sin(time*3.2)*3;
    this.put(c,this.locks[f],LOCKS[f],x0,y0,x0-26-lag,y0-1+sway,13);
  }
  private limb(c:CanvasRenderingContext2D,j:Joints,front:boolean,alpha:number){
    const [hx,hy,kx,ky,fx,fy]=front?[j.hpFX,j.hpFY,j.knFX,j.knFY,j.ftFX,j.ftFY]:[j.hpBX,j.hpBY,j.knBX,j.knBY,j.ftBX,j.ftBY];
    this.bone(c,5,hx,hy,kx,ky,7,alpha);this.bone(c,6,kx,ky,fx,fy,6.5,alpha);
  }
  private armIK(j:Joints,front:boolean){
    const sx=front?j.shFX:j.shBX,sy=front?j.shFY:j.shBY,hx=front?j.haFX:j.haBX,hy=front?j.haFY:j.haBY;
    const dx=hx-sx,dy=hy-sy,d=Math.max(.1,Math.hypot(dx,dy)),a=8,b=7.2;
    const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
    const ex=sx+dx/d*along-dy/d*height,ey=sy+dy/d*along+dx/d*height;
    if(front){j.elFX=ex;j.elFY=ey;}else{j.elBX=ex;j.elBY=ey;}
  }
}
