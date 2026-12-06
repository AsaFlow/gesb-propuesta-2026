export const ASSET_KEYS=['forest','ground','foliage','bear-hold','bear-present','bear-walk','bear-celebrate','apple','pear','acorn','honey','star','rock','branch'];
export async function loadAssets(progress){
 let completed=0;const pending=[];
 try{
  const rows=await Promise.all(ASSET_KEYS.map(key=>new Promise((resolve,reject)=>{
   const image=new Image();let settled=false;
   const fail=()=>{if(settled)return;settled=true;clearTimeout(timer);reject(new Error(`No se pudo cargar la imagen «${key}». Pulsa Reintentar carga.`));};
   const timer=setTimeout(fail,12000);pending.push(()=>{clearTimeout(timer);image.onload=null;image.onerror=null;});
   image.onload=async()=>{try{await image.decode();if(settled)return;settled=true;clearTimeout(timer);progress(++completed,ASSET_KEYS.length);resolve([key,image]);}catch{fail();}};
   image.onerror=fail;image.src=new URL(`../assets/web/${key}.webp`,import.meta.url).href;
  })));
  return Object.fromEntries(rows);
 }finally{for(const clean of pending)clean();}
}
