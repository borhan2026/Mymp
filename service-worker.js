/* =====================================================================
   service-worker.js — জামিয়া কুরআনিয়া আরাবিয়া তাজপুর
   নতুন আপডেট দিলে নিচের VERSION সংখ্যাটি বাড়িয়ে দিন (যেমন v2.0.1)
   ===================================================================== */
const VERSION = "v2.1.0";
const CACHE = "tajpur-madrasa-" + VERSION;
const CORE = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(k => k.startsWith("tajpur-madrasa-") && k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if(old.length){
      const cl = await self.clients.matchAll({ type: "window" });
      cl.forEach(c => c.postMessage({ type: "NEW_VERSION", version: VERSION }));
    }
  })());
});

/* Firebase/Firestore/Cloudinary API কখনো ক্যাশ হবে না (ডেটা সবসময় সার্ভার থেকে) */
const NEVER = ["firestore.googleapis.com", "identitytoolkit.googleapis.com", "securetoken.googleapis.com", "api.cloudinary.com", "firebaseinstallations", "googleapis.com/v1"];

self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);
  if(NEVER.some(h => req.url.includes(h))) return;

  /* HTML: আগে নেটওয়ার্ক (সর্বশেষ ভার্সন), না পেলে ক্যাশ (অফলাইন) */
  if(req.mode === "navigate" || (url.origin === location.origin && url.pathname.endsWith(".html"))){
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); return res;
    }).catch(() => caches.match("./index.html").then(r => r || caches.match("./"))));
    return;
  }

  /* ফন্ট, আইকন, Firebase SDK, Cloudinary ছবি: ক্যাশ আগে, পেছনে হালনাগাদ */
  const cacheable = url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|www\.gstatic\.com\/firebasejs|res\.cloudinary\.com\/.+\/image\//.test(req.url);
  if(!cacheable) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(res => { if(res && (res.ok || res.type === "opaque")) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

/* নোটিফিকেশনে ক্লিক করলে অ্যাপ খুলবে */
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const id = e.notification.tag;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cl => {
    const w = cl.find(c => "focus" in c);
    if(w){ w.focus(); if(id) w.postMessage({ type: "OPEN_CHAT", id }); return; }
    return self.clients.openWindow("./index.html#messages");
  }));
});
