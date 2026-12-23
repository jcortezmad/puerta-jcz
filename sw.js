// Versión privada: los archivos del juego están cifrados en d/. Aquí se descifran al vuelo con la clave que quedó guardada en este teléfono.
const C='boss-privado',RAIZ=new URL('./',self.location).href;let llave=null,indice=null,cuando=0;const memo=new Map();
const caja=()=>new Promise((si,no)=>{const q=indexedDB.open('boss-puerta',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>si(q.result);q.onerror=()=>no(q.error)});
const lee=async()=>{const b=await caja();return new Promise((si,no)=>{const q=b.transaction('k').objectStore('k').get('llave');q.onsuccess=()=>si(q.result||null);q.onerror=()=>no(q.error)})};
const abre=async b=>crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(b,0,12)},llave,new Uint8Array(b,12));
async function lista(fresca){
  llave??=await lee();if(!llave)return null;if(indice&&!fresca)return indice;
  const c=await caches.open(C),u=RAIZ+'d/indice.bin';let b;try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw 0;await c.put(u,r.clone());b=await r.arrayBuffer()}catch{const g=await c.match(u);if(!g)return indice;b=await g.arrayBuffer()}
  try{indice=JSON.parse(new TextDecoder().decode(await abre(b)))}catch{llave=indice=null;return null} // la clave cambió: vuelve a la puerta
  const vale=new Set([u,...Object.values(indice).map(f=>RAIZ+'d/'+f.id)]);for(const q of await c.keys())if(!vale.has(q.url))await c.delete(q);return indice;
}
async function trae(f){if(memo.has(f.id))return memo.get(f.id);const c=await caches.open(C),u=RAIZ+'d/'+f.id;let r=await c.match(u);if(!r){r=await fetch(u);if(!r.ok)throw Error(r.status);await c.put(u,r.clone())}
  const b=await abre(await r.arrayBuffer());if(f.t.startsWith('audio')){memo.set(f.id,b);if(memo.size>2)memo.delete(memo.keys().next().value)}return b}
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{if(e.data==='abre')e.waitUntil((async()=>{llave=indice=null;e.ports[0]?.postMessage(!!await lista(true))})())});
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||!q.url.startsWith(RAIZ))return;const ruta=decodeURIComponent(q.url.slice(RAIZ.length).split(/[?#]/)[0])||'index.html';if(ruta.startsWith('d/')||ruta==='sw.js'||ruta==='llave.json')return;
  e.respondWith((async()=>{const L=await lista(q.mode==='navigate').catch(()=>null),f=L?.[ruta];if(!f)return fetch(q);
    const b=await trae(f),h={'content-type':f.t,'cache-control':'no-store','accept-ranges':'bytes'},m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.get('range')||'');
    if(!m)return new Response(b,{headers:h});const n=b.byteLength,a=m[1]?+m[1]:Math.max(0,n-m[2]),z=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;if(a>=n)return new Response(null,{status:416,headers:{'content-range':`bytes */${n}`}});
    return new Response(b.slice(a,z+1),{status:206,headers:{...h,'content-range':`bytes ${a}-${z}/${n}`}})})())});
