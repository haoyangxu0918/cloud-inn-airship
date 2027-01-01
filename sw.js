'use strict'
const EDITION='4ecb80ca3e0c8042'
const FILES={"":{"sha":"c393e19cfe1b8244d338e959c0a3b4a7ffaea9f932e892e646b4eef96c8f876d","mime":"text/html; charset=utf-8"},"inn.webmanifest":{"sha":"c96cd82b78494535d67c1364c89448731ede74782e04a38ecebe951e547a8177","mime":"application/manifest+json; charset=utf-8"},"inn-192.png":{"sha":"ea5deb8070be41dabab1095b4548b63e02f2d20819bc3e539e26f240e536bd19","mime":"image/png"},"inn-512.png":{"sha":"d2bcb9c597379317caccca09df89473fc00e4652c17ebf173d57e9d9429a2cf7","mime":"image/png"}}
const ROOT=self.registration.scope
const PREFIX='cloud-inn-airship-shell-',KEY=PREFIX+EDITION
const base=new URL(ROOT)
async function putFile(cache,path){
 const src=ROOT+path,res=await fetch(src+'?edition='+EDITION,{cache:'no-store',credentials:'omit',redirect:'error'})
 if(!res.ok||res.type==='opaque')throw Error('asset unavailable')
 let bytes=await res.arrayBuffer()
 const checksum=Array.from(new Uint8Array(await self.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(checksum!==FILES[path].sha)throw Error('partial release')
 if(!path){
  const page=new TextDecoder().decode(bytes)
  if(!page.includes('<meta name="inn-edition" content="'+EDITION+'">'))throw Error('incompatible game')
  bytes=page.replace('<html lang=', '<html data-inn-local="'+EDITION+'" lang=')
 }
 const headers={'content-type':FILES[path].mime,'x-inn-edition':EDITION,'x-content-type-options':'nosniff','cache-control':'no-store'}
 await cache.put(src,new Response(bytes,{headers}))
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(KEY)
 try{
  for(const path of Object.keys(FILES))await putFile(cache,path)
  await self.skipWaiting()
 }catch(error){await caches.delete(KEY);throw error}
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==KEY)await caches.delete(name)
})()))
async function serve(req,path,local){
 const cached=await caches.match(ROOT+path,{cacheName:KEY})
 if(cached&&(local||path))return cached
 if(!cached)return fetch(req)
 let timer
 try{
  const next=await Promise.race([fetch(req,{cache:'no-cache'}),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2700)})])
  if(next?.ok&&!next.redirected&&(next.headers.get('content-type')||'').includes('text/html'))return next
 }catch{}finally{clearTimeout(timer)}
 return cached
}
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const u=new URL(req.url)
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return
 let path=u.pathname.slice(base.pathname.length)
 if(path==='index.html')path=''
 if(!Object.prototype.hasOwnProperty.call(FILES,path))return
 if(!path&&req.mode!=='navigate')return
 event.respondWith(serve(req,path,u.searchParams.get('local')==='1'))
})
