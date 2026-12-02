/* DIY 支援ツール: 電波がなくても開けるようにする（オフライン用の控え）
   自分のファイル … まずネットから取り、3 秒で返らなければ控えを出す（直したものがすぐ届くように）
   書体（Google Fonts）… 控えがあればそれを使う */
const CACHE = "diy-tool-v1";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function keep(req, res) {
  if (res && (res.ok || res.type === "opaque")) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  }
  return res;
}
function fromCache(req) {
  return caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match("index.html") : undefined));
}
function netFirst(req) {
  return new Promise(resolve => {
    let done = false;
    const timer = setTimeout(() => { fromCache(req).then(r => { if (r && !done) { done = true; resolve(r); } }); }, 3000);
    fetch(req).then(res => {
      clearTimeout(timer);
      keep(req, res);
      if (!done) { done = true; resolve(res); }
    }).catch(() => {
      clearTimeout(timer);
      fromCache(req).then(r => { if (!done) { done = true; resolve(r || Response.error()); } });
    });
  });
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) { e.respondWith(netFirst(req)); return; }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => keep(req, res))));
  }
});
