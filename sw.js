/* Service Worker بازیخانه — پیش‌ذخیرهٔ کامل برنامه برای اجرای آفلاین.
   با هر تغییر مهم در فایل‌ها، VERSION را یک شماره بالا ببر تا کش تازه ساخته شود. */
const VERSION = "v8";
const CACHE = "bazikhane-" + VERSION;

const PRECACHE = [
    "./index.html",
    "./pinball-rush.html",
    "./block-merge.html",
    "./style.css",
    "./i18n.js",
    "./i18n-en.js",
    "./fx.js",
    "./app.js",
    "./chess.js",
    "./guess.js",
    "./snakes.js",
    "./backgammon.js",
    "./war.js",
    "./darts.js",
    "./pong.js",
    "./ttt.js",
    "./brick.js",
    "./traffic.js",
    "./ludo.js",
    "./dots.js",
    "./gravity.js",
    "./g2048.js",
    "./memory.js",
    "./connect4.js",
    "./puzzle15.js",
    "./rps.js",
    "./domino.js",
    "./uno.js",
    "./sudoku.js",
    "./racing.js",
    "./defense.js",
    "./reaction.js",
    "./pinball.js",
    "./blockMerge.js",
    "./manifest.webmanifest",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/icon-maskable-512.png",
    "./icons/apple-touch-icon.png",
    "./icons/favicon-32.png",
    "./icons/favicon-48.png",
    "./icons/favicon.ico",
    "./fonts/Vazirmatn-Regular.woff2",
    "./fonts/Vazirmatn-Medium.woff2",
    "./fonts/Vazirmatn-SemiBold.woff2",
    "./fonts/Vazirmatn-Bold.woff2",
    "./fonts/Vazirmatn-ExtraBold.woff2",
    "./fonts/Vazirmatn-Black.woff2"
];

const OFFLINE_FALLBACK = new Response(
    "<!DOCTYPE html><html lang=\"fa\" dir=\"rtl\"><meta charset=\"utf-8\"><title>آفلاین | بازیخانه</title>" +
    "<body style=\"font-family:Tahoma,sans-serif;background:#05070f;color:#eef2ff;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center\">" +
    "<div><h1>فعلاً آفلاین هستید</h1><p>برای استفادهٔ آفلاین، یک‌بار صفحهٔ بازیخانه را با اینترنت باز کنید.</p></div></body></html>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
);

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE)
            .then(cache => cache.addAll(PRECACHE.map(url => new Request(url, { cache: "reload" }))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key.indexOf("bazikhane-") === 0 && key !== CACHE)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("message", event => {
    if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function putInCache(cache, key, response) {
    if (!response || !response.ok) return;
    cache.put(key, response.clone()).catch(() => { /* noop */ });
}

/* کش اول + به‌روزرسانی در پس‌زمینه؛ در نبود کش، شبکه و در نهایت صفحهٔ آفلاین */
async function staleWhileRevalidate(event, request, cacheKey) {
    const cache = await caches.open(CACHE);
    const key = cacheKey || request;
    const cached = await cache.match(key, { ignoreSearch: true });

    const network = fetch(request).then(response => {
        if (response && response.ok && response.type !== "opaque") {
            putInCache(cache, key, response);
        }
        return response;
    });

    if (cached) {
        event.waitUntil(network.catch(() => { /* آفلاین */ }));
        return cached;
    }

    try {
        return await network;
    } catch (err) {
        if (request.mode === "navigate") {
            const shell = await cache.match("./index.html");
            if (shell) return shell;
            return OFFLINE_FALLBACK;
        }
        return new Response("آفلاین هستید و این فایل هنوز ذخیره نشده است.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
    }
}

self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET") return;

    let url;
    try { url = new URL(request.url); } catch (err) { return; }
    if (url.origin !== self.location.origin) return;

    if (request.mode === "navigate") {
        // هر صفحهٔ HTML (خانه یا صفحه‌های قدیمی بازی‌های ویژه که اکنون تغییرمسیرند)
        // از کش همان صفحه می‌آید؛ فقط اگر همان صفحه در کش نبود، index.html برمی‌گردد.
        event.respondWith(staleWhileRevalidate(event, request, null));
        return;
    }

    event.respondWith(staleWhileRevalidate(event, request, null));
});
