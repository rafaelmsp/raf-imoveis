/* A área do inquilino foi integrada ao PWA principal. Desativar o cache legado. */
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('raf-cliente-shell-'))await caches.delete(k);await self.registration.unregister();})()));
