/* 지온사주 사주·궁합 — 최소 PWA 서비스 워커
   · HTML 문서(pay.html · index.html · *.html · /)는 언제나 네트워크 우선:
     GitHub Pages CDN 과 브라우저 HTTP 캐시를 건너뛰도록 `?_sw=<시각>`을 붙여 받아
     새 배포를 바로 가져온다. 실패할 때만 캐시에서 꺼내 준다.
   · 나머지 파일도 네트워크 우선(실패 시 캐시).
   · 새 버전은 install 에서 바로 skipWaiting(), activate 에서 구버전 캐시 전부 삭제 + clients.claim(). */
var CACHE = 'jiondang-v50';
var CORE = ['./', './index.html', './free.html', './jion-engine-v8.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-192.png?v=2', './icon-512.png?v=2'];

function swIsHtml(req){
  try {
    if (req.mode === 'navigate') return true;
    var u = new URL(req.url);
    return /\.html?$/i.test(u.pathname) || /\/$/.test(u.pathname);
  } catch (e){ return false; }
}
function swBustUrl(url){
  try {
    var u = new URL(url);
    u.searchParams.set('_sw', String(Date.now()));
    return u.toString();
  } catch (e){ return url; }
}
function swCachePut(req, res){
  try {
    if (!res || res.status !== 200) return;
    if (res.type !== 'basic' && res.type !== 'default') return;
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {});
  } catch (e){}
}

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(CORE).catch(function () {});
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u;
  try { u = new URL(req.url); } catch (err){ return; }
  if (u.origin !== self.location.origin) return;   /* 카카오 SDK 등 외부 요청은 그대로 통과 */
  var html = swIsHtml(req);
  var net = html
    ? fetch(new Request(swBustUrl(req.url), {cache: 'no-store', credentials: 'same-origin'}))
    : fetch(req);
  e.respondWith(
    net.then(function (res) {
      swCachePut(req, res);
      return res;
    }).catch(function () {
      return caches.match(req, {ignoreSearch: true}).then(function (hit) {
        if (hit) return hit;
        if (html) return caches.match('./index.html');
        return hit;
      });
    })
  );
});
