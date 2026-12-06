import {CONFIG as C,OBJECTS,OBJECT_BY_ID} from './config.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function difficulty(time){
  const p=clamp((time-C.tutorialSeconds)/(C.duration-C.tutorialSeconds),0,1);
  return {speed:C.fallSpeedStart+(C.fallSpeedMax-C.fallSpeedStart)*p,
    interval:C.intervalStart-(C.intervalStart-C.intervalMin)*p,
    hazardChance:time<C.tutorialSeconds?0:.12+.08*p};
}
export class ForestWorld {
  constructor(random=Math.random){this.random=random;this.reset();}
  reset(){
    this.elapsed=0;this.score=0;this.goodCollected=0;this.hazardsCaught=0;this.lost=0;
    this.x=C.width/2;this.direction=0;this.objects=[];this.effects=[];this.bag=[];
    this.serial=0;this.nextSpawn=.2;this.active=false;this.finished=false;
    this.lastGood=null;this.feedback=null;this.spawns=0;
  }
  start(){this.reset();this.active=true;}
  pause(){this.active=false;this.direction=0;}
  resume(){if(!this.finished)this.active=true;}
  get remaining(){return Math.max(0,C.duration-this.elapsed);}
  nextGood(){
    if(!this.bag.length){
      this.bag=OBJECTS.filter(o=>o.kind==='good').map(o=>o.id);
      for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]];}
      if(this.bag.at(-1)===this.lastGood)[this.bag[0],this.bag[this.bag.length-1]]=[this.bag.at(-1),this.bag[0]];
    }
    this.lastGood=this.bag.pop();return this.lastGood;
  }
  spawn(){
    if(this.objects.length>=C.maxObjects)return false;
    const d=difficulty(this.elapsed),hazards=this.objects.filter(o=>o.kind==='hazard');
    const hazard=d.hazardChance>0&&hazards.length<C.maxHazards&&this.random()<d.hazardChance;
    const id=hazard?(this.random()<.5?'rock':'branch'):this.nextGood();
    const size=id==='branch'?46:C.objectSize,margin=Math.max(C.spawnMargin,size/2+6);
    let x=margin+this.random()*(C.width-2*margin),valid=false;
    for(let tries=0;tries<10;tries++){
      valid=!this.objects.some(o=>Math.hypot(o.x-x,o.y+size)<92)
        &&(!hazard||!hazards.some(o=>o.y<120&&Math.abs(o.x-x)<100));
      if(valid)break;x=margin+this.random()*(C.width-2*margin);
    }
    if(!valid)return false;
    this.objects.push({uid:++this.serial,...OBJECT_BY_ID[id],x,y:-size,size,
      speed:Math.min(C.fallSpeedMax,d.speed*(.96+this.random()*.06)),resolved:false});
    this.spawns++;return true;
  }
  resolve(object){
    if(object.resolved||this.finished||!this.active)return;
    object.resolved=true;let delta;
    if(object.kind==='good'){this.score++;this.goodCollected++;delta=1;}
    else {const previous=this.score;this.score=Math.max(0,this.score-1);delta=this.score-previous;this.hazardsCaught++;}
    this.effects.push({x:object.x,y:C.catchY,age:0,delta,kind:object.kind,id:object.id});
    this.feedback={text:object.kind==='good'?'+1 punto':delta<0?'−1 punto · Esquiva piedras y ramas':'Esquiva piedras y ramas',kind:object.kind,until:this.elapsed+1.15};
  }
  advance(delta,direction=0){
    if(!this.active||this.finished||!Number.isFinite(delta)||delta<=0)return;
    let pending=Math.min(delta,this.remaining);this.direction=clamp(direction,-1,1);
    while(pending>1e-9&&!this.finished){
      const dt=Math.min(C.maxStep,pending,this.remaining),before=this.elapsed;
      const oldX=this.x;this.x=clamp(this.x+this.direction*C.playerSpeed*dt,C.playerMinX,C.playerMaxX);
      // A swept downward crossing of the opening, interpolating player X at
      // contact time, prevents tunnelling without collecting via the body.
      for(const o of this.objects){
        const oldY=o.y;o.y+=o.speed*dt;const radius=o.size*.36;
        const bottomBefore=oldY+radius,bottomAfter=o.y+radius;
        if(!o.resolved&&bottomBefore<C.catchY&&bottomAfter>=C.catchY){
          const contact=(C.catchY-bottomBefore)/(bottomAfter-bottomBefore),at=before+dt*contact;
          const playerAtContact=oldX+(this.x-oldX)*contact;
          const tolerance=C.openingHalf+Math.min(6,radius*.32);
          if(at<C.duration-1e-8&&Math.abs(o.x-playerAtContact)<=tolerance)this.resolve(o);
        }
        if(!o.resolved&&o.y-o.size/2>C.height){o.resolved=true;this.lost++;}
      }
      this.objects=this.objects.filter(o=>!o.resolved);
      for(const e of this.effects)e.age+=dt;this.effects=this.effects.filter(e=>e.age<.7);
      this.elapsed=Math.min(C.duration,before+dt);pending-=dt;
      if(this.feedback&&this.elapsed>this.feedback.until)this.feedback=null;
      if(this.elapsed>=C.duration-1e-8){this.elapsed=C.duration;this.finished=true;this.active=false;this.direction=0;break;}
      if(this.elapsed>=this.nextSpawn){this.spawn();this.nextSpawn=this.elapsed+difficulty(this.elapsed).interval;}
    }
  }
}
