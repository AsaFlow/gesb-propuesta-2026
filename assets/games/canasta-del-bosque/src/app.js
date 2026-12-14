import {ForestWorld} from './world.js';import {GameInput} from './input.js';import {loadAssets} from './assets.js';import {ForestRenderer} from './render.js';import {CONFIG,OBJECT_BY_ID} from './config.js';
const $=id=>document.getElementById(id),shell=$('game'),canvas=$('scene'),screens=[...document.querySelectorAll('[data-screen]')];
const world=new ForestWorld(),input=new GameInput($('left'),$('right'));
let state='loading',assets=null,renderer=null,raf=null,lastTime=0,loadEpoch=0,frames=0;
let announcedStar=null;
const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const options=new URLSearchParams(location.search);
const qa=local&&options.has('qa'),debug=local&&options.has('debug');
const defaultNote='Flechas o A/D · Mantén pulsado para moverte';
function stop(){if(raf!==null)cancelAnimationFrame(raf);raf=null;lastTime=0;input.enable(false);}
function announce(text){$('announcer').textContent=text;}
function setScreen(next,focusId=null){
 state=next;shell.dataset.state=next;for(const panel of screens)panel.hidden=panel.dataset.screen!==next;
 $('pause').disabled=next!=='playing';canvas.tabIndex=next==='playing'?0:-1;canvas.setAttribute('aria-hidden',String(next!=='playing'));if(focusId)$(focusId).focus({preventScroll:true});
}
function draw(){renderer?.draw(world,state,debug);}
function updateHUD(){
 const points=String(world.score),seconds=Math.ceil(world.remaining);
 const time=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
 const latest=world.effects.at(-1);
 const starCaught=latest?.id==='star';
 const note=starCaught?'¡Estrella atrapada! +1 punto':world.feedback?.text||defaultNote;
 for(const [id,value] of [['points',points],['time',time],['controls-note',note]]){
  const element=$(id);
  if(element.textContent!==value)element.textContent=value;
 }
 if(starCaught&&announcedStar!==latest){announcedStar=latest;announce(note);}
}
function frame(now){
 raf=null;if(state!=='playing')return;const delta=Math.max(0,(now-lastTime)/1000);lastTime=now;frames++;
 world.advance(delta,input.direction);updateHUD();draw();
 if(world.finished){stop();$('final-score').textContent=String(world.score);setScreen('results','results-title');draw();announce(`¡Buen trabajo! ${world.score} puntos.`);return;}
 raf=requestAnimationFrame(frame);
}
function start(){
 if(!assets||state==='playing'||state==='loading')return;stop();world.start();updateHUD();setScreen('playing');input.enable(true);canvas.focus({preventScroll:true});draw();lastTime=performance.now();raf=requestAnimationFrame(frame);announce('Partida iniciada. Tienes sesenta segundos.');
}
function pause(){if(state!=='playing')return;stop();world.pause();setScreen('paused','resume');draw();announce('Pausa. El tiempo está detenido.');}
function resume(){if(state!=='paused')return;world.resume();setScreen('playing');input.enable(true);canvas.focus({preventScroll:true});lastTime=performance.now();raf=requestAnimationFrame(frame);announce('La partida continúa.');}
function home(focus=true){stop();world.reset();updateHUD();setScreen('start',focus?'play':null);draw();announce('Inicio de Canasta del Bosque.');}
async function prepare(){
 const epoch=++loadEpoch;stop();setScreen('loading');$('play').disabled=true;$('load-progress').value=0;$('load-message').textContent='Preparando el bosque…';
 try{
  const loaded=await loadAssets((done,total)=>{if(epoch!==loadEpoch)return;$('load-progress').max=total;$('load-progress').value=done;$('load-message').textContent=`Preparando el bosque… ${done} de ${total}`;});
  if(epoch!==loadEpoch)return;assets=loaded;renderer=new ForestRenderer(canvas,assets);$('play').disabled=false;home(epoch>1);
 }catch(error){if(epoch!==loadEpoch)return;assets=null;$('error-message').textContent=error.message;setScreen('error','retry');announce('No se pudieron cargar todas las imágenes. Puedes reintentar.');}
}
$('play').addEventListener('click',start);$('lets-go').addEventListener('click',start);$('again').addEventListener('click',start);
$('how').addEventListener('click',()=>{if(state!=='start')return;setScreen('instructions','lets-go');});
for(const id of ['pause-home','results-home','instructions-home'])$(id).addEventListener('click',home);
$('pause').addEventListener('click',pause);$('resume').addEventListener('click',resume);$('retry').addEventListener('click',prepare);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);
window.addEventListener('resize',()=>{renderer?.resize();draw();});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){if(state==='playing')pause();else if(state==='instructions')home();return;}
 if(event.key!=='Tab'||!['paused','instructions','error','results','start'].includes(state))return;
 const active=screens.find(s=>s.dataset.screen===state),focusables=active?[...active.querySelectorAll('button:not(:disabled),a[href]')]:[];if(state!=='paused'){const back=document.querySelector('.game-back');if(back)focusables.unshift(back);}if(!focusables.length)return;
 // Explicit cycling also works with Safari's default setting that skips
 // buttons in sequential Tab navigation. Only the active menu participates.
 event.preventDefault();const index=focusables.indexOf(document.activeElement);
 const next=index<0?(event.shiftKey?focusables.length-1:0):(index+(event.shiftKey?-1:1)+focusables.length)%focusables.length;
 focusables[next].focus({preventScroll:true});
});
window.addEventListener('pagehide',()=>{stop();world.pause();});
// Explicit opt-in diagnostic harness, in memory only. Normal play exposes no
// harness, storage or network API. Tests never change the 60-second mode.
if(qa)Object.defineProperty(window,'__FOREST_QA__',{value:{
 get state(){return state;},get frames(){return frames;},get snapshot(){return{state,score:world.score,remaining:world.remaining,elapsed:world.elapsed,x:world.x,objects:world.objects.map(o=>({...o})),effects:world.effects.map(o=>({...o})),goodCollected:world.goodCollected,finished:world.finished,direction:input.direction,active:world.active,rafScheduled:raf!==null};},
 inject(id,{x=world.x,y=CONFIG.catchY-30,speed=200}={}){if(state!=='playing'||!OBJECT_BY_ID[id])return;world.objects.push({uid:++world.serial,...OBJECT_BY_ID[id],x,y,speed,size:40,resolved:false});},
 setTime(elapsed){if(state==='playing'&&elapsed>=0&&elapsed<60){world.elapsed=elapsed;world.nextSpawn=elapsed+1;}},
 clearObjects(){world.objects=[];},pause,home
},configurable:false});
prepare();
