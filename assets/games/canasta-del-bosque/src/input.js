const LEFT=new Set(['ArrowLeft','KeyA']),RIGHT=new Set(['ArrowRight','KeyD']);
export class GameInput {
  constructor(left,right){
    this.enabled=false;this.keys=new Set();this.pointers=new Map();this.buttons={left,right};
    this.abort=new AbortController();const options={signal:this.abort.signal};
    window.addEventListener('keydown',e=>{if(!this.enabled||e.ctrlKey||e.metaKey||e.altKey)return;if(LEFT.has(e.code)||RIGHT.has(e.code)){e.preventDefault();this.keys.add(e.code);this.sync();}},options);
    window.addEventListener('keyup',e=>{this.keys.delete(e.code);this.sync();},options);
    window.addEventListener('blur',()=>this.clear(),options);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear();},options);
    for(const [side,button]of Object.entries(this.buttons)){
      button.addEventListener('pointerdown',e=>{if(!this.enabled||e.button>0)return;e.preventDefault();this.pointers.set(e.pointerId,side);try{button.setPointerCapture(e.pointerId);}catch{}this.sync();},{...options,passive:false});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>{this.pointers.delete(e.pointerId);this.sync();},options);
    }
    window.addEventListener('pointerup',e=>{this.pointers.delete(e.pointerId);this.sync();},options);
    window.addEventListener('pointercancel',e=>{this.pointers.delete(e.pointerId);this.sync();},options);
  }
  get direction(){
    if(!this.enabled)return 0;
    const left=[...this.keys].some(k=>LEFT.has(k))||[...this.pointers.values()].includes('left');
    const right=[...this.keys].some(k=>RIGHT.has(k))||[...this.pointers.values()].includes('right');
    return Number(right)-Number(left); // Simultaneous opposites cancel.
  }
  sync(){for(const[side,button]of Object.entries(this.buttons)){const active=this.enabled&&([...this.pointers.values()].includes(side)||[...this.keys].some(k=>(side==='left'?LEFT:RIGHT).has(k)));button.setAttribute('aria-pressed',String(active));}}
  clear(){this.keys.clear();this.pointers.clear();this.sync();}
  enable(value){this.enabled=value;this.clear();for(const b of Object.values(this.buttons))b.disabled=!value;}
  destroy(){this.clear();this.abort.abort();}
}
