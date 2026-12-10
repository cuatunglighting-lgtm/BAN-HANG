// Bản 39: bấm MỌI thông báo (đẩy OneSignal hay chuông của app) → app đang mở thì ĐƯA LÊN, KHÔNG tải lại trang
// (tải lại = trình duyệt khoá âm thanh tới khi chạm màn hình → chuông im). Chưa mở thì mở app.
// Đăng ký TRƯỚC OneSignal và chặn bộ xử lý của OneSignal (nó mở lại trang theo link).
self.addEventListener('notificationclick', e => {
  e.stopImmediatePropagation(); e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(w => w.url.startsWith(self.registration.scope));
    if (c) { try { c.postMessage({ type: 'ntf-click' }); } catch (_) {} return c.focus(); }
    return self.clients.openWindow(self.registration.scope + '#ban');
  }));
});
// Thông báo đẩy OneSignal chạy chung trong service worker này (mỗi phạm vi chỉ có 1 worker)
try { importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js'); } catch (e) {}
/* Service worker: mở app tức thì (dùng bản đã lưu), tải bản mới ngầm cho lần mở sau */
const CACHE = 'banhang-v39';
const SHELL = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './favicon-64.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return; // API Apps Script, VietQR: luôn lấy mới
  if (/version\.json$/.test(url.pathname)) return; // kiểm tra bản mới: luôn hỏi máy chủ
  // Bản 35: mở app (trang chính) → lấy bản MỚI từ mạng trước (chờ tối đa 4 giây), mạng chậm/mất mới dùng bản đã lưu
  if (req.mode === 'navigate' || /\/$|index\.html$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(c => new Promise(resolve => {
      let done = false; const fin = r => { if (!done && r) { done = true; resolve(r); } };
      const t = setTimeout(() => c.match(req, { ignoreSearch: true }).then(h => h ? fin(h) : null), 4000);
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => { if (res && res.ok) c.put(req, res.clone()); clearTimeout(t); fin(res); })
        .catch(() => c.match(req, { ignoreSearch: true }).then(h => fin(h || Response.error())));
    })));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: url.origin === location.origin });
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

