import {CONFIG as C} from './config.js';
const STAR_CELEBRATION=.56;
const cover=(ctx,image,x,y,w,h)=>{const scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale;ctx.drawImage(image,(image.width-sw)/2,(image.height-sh)/2,sw,sh,x,y,w,h);};
export class ForestRenderer {
 constructor(canvas,assets){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.assets=assets;this.reduced=matchMedia('(prefers-reduced-motion:reduce)');this.panorama=matchMedia('(min-width:901px) and (min-height:560px)');this.resize();}
 resize(){const dpr=Math.min(2,Math.max(1,devicePixelRatio||1));this.canvas.width=C.width*dpr;this.canvas.height=C.height*dpr;this.dpr=dpr;}
 draw(world,state,debug=false){
  const ctx=this.ctx,a=this.assets;ctx.setTransform(this.dpr,0,0,this.dpr,0,0);ctx.clearRect(0,0,C.width,C.height);
  if(!this.panorama.matches){
   cover(ctx,a.forest,0,0,C.width,C.height);ctx.drawImage(a.ground,0,C.height-87,C.width,87);
   // Subtle corner foliage stays below the basket and behind the mascot.
   ctx.globalAlpha=.62;ctx.drawImage(a.foliage,-15,C.height-53,80,62);ctx.save();ctx.translate(C.width,0);ctx.scale(-1,1);ctx.drawImage(a.foliage,-15,C.height-53,80,62);ctx.restore();ctx.globalAlpha=1;
  }
  if(state!=='playing'&&state!=='paused')return;
  ctx.fillStyle='#30472028';ctx.beginPath();ctx.ellipse(world.x,628,60,9,0,0,Math.PI*2);ctx.fill();
  // All poses face forward. Never flip a mascot or its institutional emblem.
  const reduced=this.reduced.matches;
  const celebration=world.effects.findLast(effect=>effect.id==='star'&&effect.age<STAR_CELEBRATION);
  const pose=celebration?'bear-celebrate':world.direction?'bear-walk':'bear-hold';
  const size=248;
  const lift=celebration&&!reduced?16*Math.sin(Math.PI*celebration.age/STAR_CELEBRATION):0;
  const poseOffset=celebration?7:0;
  ctx.drawImage(a[pose],world.x-size/2-poseOffset,C.catchY-size*.60-5-lift,size,size);
  for(const o of world.objects){
   const image=a[o.id],h=o.size*1.28,w=h*(image.width/image.height);ctx.save();
   ctx.translate(o.x,o.y);ctx.shadowColor=o.kind==='good'?'#ffffef':'#e6ecdb';ctx.shadowBlur=o.kind==='good'?6:2;
   ctx.drawImage(image,-w/2,-h/2,w,h);ctx.restore();
  }
  for(const e of world.effects){
   const t=e.age/.7;ctx.save();ctx.globalAlpha=1-t;
   if(e.kind==='good'&&e.age<.17){const s=28*(1-e.age/.17);ctx.drawImage(a[e.id],e.x-s/2,C.catchY-s/2,s,s);}
   if(e.delta){ctx.font='900 24px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#fffce9';ctx.fillStyle=e.delta>0?'#315c32':'#7e4b27';const y=C.catchY-29-(reduced?0:t*24);ctx.strokeText(e.delta>0?'+1':'−1',e.x,y);ctx.fillText(e.delta>0?'+1':'−1',e.x,y);}
   if(!reduced&&e.kind==='good')for(let i=0;i<4;i++){const angle=(i/4)*Math.PI*2;ctx.fillStyle=i%2?'#fff2a4':'#f8c642';ctx.beginPath();ctx.arc(e.x+Math.cos(angle)*(9+t*19),C.catchY-16+Math.sin(angle)*(9+t*19)-t*10,2*(1-t),0,Math.PI*2);ctx.fill();}
   ctx.restore();
  }
  if(debug){ctx.strokeStyle='#c51942';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(world.x-C.openingHalf,C.catchY);ctx.lineTo(world.x+C.openingHalf,C.catchY);ctx.stroke();ctx.font='10px system-ui';ctx.fillStyle='#8b1232';ctx.fillText('Abertura (solo revisión)',world.x-C.openingHalf,C.catchY-5);}
 }
}
