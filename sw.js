// Versión privada: los archivos del juego están cifrados en d/. Aquí se descifran al vuelo con la clave que quedó guardada en este teléfono.
// Nadie puede meter el juego dentro de otra web, y la página solo pide lo que usa: micrófono y pantalla despierta
const CASCO={'content-security-policy':"frame-ancestors 'none'",'x-frame-options':'DENY','x-content-type-options':'nosniff','referrer-policy':'no-referrer','permissions-policy':'camera=(),geolocation=(),payment=(),usb=()'};
const C='boss-privado',RAIZ=new URL('./',self.location).href;let llave=null,indice=null,motivo='',alm=null;const memo=new Map();
const plazo=(p,ms,t)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error(t)),ms))]);
// Si el teléfono está sin espacio o no contesta, se juega igual, bajando cada cosa cuando toca.
const nada={match:async()=>undefined,put:async()=>{},keys:async()=>[],delete:async()=>{}};
const almacen=()=>alm??=plazo(caches.open(C),4000,'').then(c=>({match:u=>c.match(u).catch(()=>undefined),put:(u,r)=>c.put(u,r).catch(()=>{}),keys:()=>c.keys().catch(()=>[]),delete:u=>c.delete(u).catch(()=>{})})).catch(()=>nada);
const caja=()=>new Promise((si,no)=>{const q=indexedDB.open('boss-puerta',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>si(q.result);q.onerror=()=>no(q.error)});
const lee1=async()=>{const b=await caja();return new Promise((si,no)=>{const q=b.transaction('k').objectStore('k').get('llave');q.onsuccess=()=>si(q.result||null);q.onerror=()=>no(q.error)})};
const lee=async()=>{for(let i=0;i<2;i++)try{return await plazo(lee1(),2500,'')}catch{}motivo='base';return null};
const abre=async b=>crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(b,0,12)},llave,new Uint8Array(b,12));
async function lista(fresca){
  llave??=await lee();if(!llave){motivo||='llave';return null}if(indice&&!fresca)return indice;
  // Solo al abrir se pregunta por la versión nueva. A mitad de juego (Android apaga y despierta a este guardián a menudo) se sigue con la que se abrió: nunca se mezclan dos.
  const c=await almacen(),u=RAIZ+'d/indice2.bin',ya=!fresca&&await c.match(u);let b;if(ya)b=await ya.arrayBuffer();else try{const g=await c.match(u),r=await Promise.race([fetch(u+(fresca>1?'?'+Date.now():''),{cache:'no-store'}),new Promise((_,no)=>setTimeout(no,g&&fresca<2?5000:25000))]);if(!r.ok)throw 0;await c.put(u,r.clone());b=await r.arrayBuffer()}catch{const g=await c.match(u);if(!g){if(!indice)motivo='red';return indice}b=await g.arrayBuffer()}
  try{indice=JSON.parse(new TextDecoder().decode(await abre(b)))}catch{llave=indice=null;motivo='clave';return null} // la clave cambió: vuelve a la puerta
  if(ya)return indice;const vale=new Set([u,...Object.values(indice).map(f=>RAIZ+'d/'+f.id)]);for(const q of await c.keys())if(!vale.has(q.url))await c.delete(q);return indice;
}
const bajando=new Map(),oyen=new Set();
/** Baja un archivo una sola vez aunque lo pidan varios, contando los bytes, y con tres intentos. */
const guarda=f=>{let q=bajando.get(f.id);if(!q){q={n:0};q.p=(async()=>{const c=await almacen(),u=RAIZ+'d/'+f.id;for(let i=0;;i++)try{q.n=0;const r=await fetch(u);if(!r.ok)throw Error(r.status);const p=[],l=r.body.getReader();for(;;){const{done,value}=await l.read();if(done)break;p.push(value);q.n+=value.length;oyen.forEach(o=>o())}const b=await new Blob(p).arrayBuffer();if(f.n&&b.byteLength!==f.n)throw Error('incompleto');await c.put(u,new Response(b));return b}catch(x){if(i>1)throw x;await new Promise(s=>setTimeout(s,700*(i+1)))}})().finally(()=>bajando.delete(f.id));bajando.set(f.id,q)}return q};
const esta=async f=>!!await(await almacen()).match(RAIZ+'d/'+f.id);
async function trae(f){if(memo.has(f.id))return memo.get(f.id);const r=await(await almacen()).match(RAIZ+'d/'+f.id),b0=r?await r.arrayBuffer():await guarda(f).p;
  let b=await abre(b0);if(f.z)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(f.t.startsWith('audio')){memo.set(f.id,b);if(memo.size>2)memo.delete(memo.keys().next().value)}return b}
/** Lo imprescindible, seis a la vez, avisando a la barra de cuánto va. */
async function baja(rutas,di){const L=await lista(),fs=rutas.map(x=>L?.[x]).filter(Boolean),hecho=new Map(),total=fs.reduce((n,f)=>n+f.n,0);let ult=0;
  const cuenta=ya=>{if(!ya&&Date.now()-ult<120)return;ult=Date.now();let n=0;for(const f of fs)n+=hecho.get(f.id)??Math.min(f.n*.999,bajando.get(f.id)?.n||0);di({hecho:n,total})},o=()=>cuenta();oyen.add(o);
  try{await Promise.all(fs.map(async f=>{if(await esta(f))hecho.set(f.id,f.n)}));cuenta(true);const cola=fs.filter(f=>!hecho.has(f.id)).sort((a,b)=>b.n-a.n);await Promise.all(Array.from({length:6},async()=>{for(let f;f=cola.shift();){await guarda(f).p;hecho.set(f.id,f.n);cuenta(true)}}))}finally{oyen.delete(o)}}
let sigue=null;const luego=rutas=>sigue??=(async()=>{const L=await lista();for(const x of rutas){const f=L?.[x];if(f&&!await esta(f))await guarda(f).p}})().catch(()=>{}).finally(()=>{sigue=null});
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{const d=e.data;if(d==='quien')return e.ports[0]?.postMessage(3);if(d?.baja)return e.waitUntil(baja(d.baja,m=>e.ports[0].postMessage(m)).catch(()=>{}));if(d?.luego)return e.waitUntil(luego(d.luego));if(d?.entra)return e.waitUntil((async()=>{let si=false;try{llave=d.entra;indice=null;motivo='';const L=await lista(d.vez>1?2:1);if(L){await trae(L['index.html']);si=true}}catch{motivo='archivo'}e.ports[0]?.postMessage({si,motivo})})());if(d==='abre')e.waitUntil((async()=>{llave=indice=null;e.ports[0]?.postMessage(!!await lista(true))})())});
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||!q.url.startsWith(RAIZ))return;let ruta;try{ruta=decodeURIComponent(q.url.slice(RAIZ.length).split(/[?#]/)[0])||'index.html'}catch{return}if(ruta.startsWith('d/')||ruta==='sw.js'||ruta==='llave.json')return;
  // Abrir la página: si algo falla se vuelve a la puerta, que lo arregla o dice qué pasa. Nunca una página en blanco.
  if(q.mode==='navigate')return e.respondWith((async()=>{for(const v of[1,2])try{const f=(await lista(v))?.[ruta];if(!f)break;return new Response(await trae(f),{headers:{'content-type':f.t,'cache-control':'no-store',...CASCO}})}catch{motivo='archivo';indice=null}return fetch(q)})());
  e.respondWith((async()=>{const L=await lista().catch(()=>null),f=L&&Object.hasOwn(L,ruta)?L[ruta]:null;if(!f)return fetch(q);
    const b=await trae(f),h={'content-type':f.t,'cache-control':'no-store','accept-ranges':'bytes'},m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.get('range')||'');
    if(!m)return new Response(b,{headers:h});const n=b.byteLength,a=m[1]?+m[1]:Math.max(0,n-m[2]),z=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;if(a>=n)return new Response(null,{status:416,headers:{'content-range':`bytes */${n}`}});
    return new Response(b.slice(a,z+1),{status:206,headers:{...h,'content-range':`bytes ${a}-${z}/${n}`}})})())});
// Tocar la notificación de «quieren entrar en tu sala» trae el juego al frente
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l[0]?l[0].focus():self.clients.openWindow('./')))});
