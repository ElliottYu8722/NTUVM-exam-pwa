// 更新檔案時改版本字串，強制更新快取
const CACHE_CORE = 'ntuvm-core-v189';
// 離線資料庫快取（跨版本保留，不隨 CACHE_CORE 升級清空）
const CACHE_OFFLINE = 'ntuvm-offline-data-v1';
// 3D 模型按需動態快取（Runtime Cache，Cache-First + 上限控制，不放進 CACHE_CORE 避免拖慢首次載入）
const CACHE_MODELS = 'ntuvm-models-v1';
const MODELS_CACHE_MAX = 16;

// app.js 不放這裡，另外走 network-first
const CORE = [
  './',
  './index.html',
  './manifest.json'
];

const APP_SCRIPT = '/NTUVM-exam-pwa/app.js';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_CORE)
      .then(cache => {
        return cache.addAll(CORE);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([CACHE_CORE, CACHE_OFFLINE, CACHE_MODELS]);
    const keys = await caches.keys();
    await Promise.all(
      keys.map(k => keep.has(k) ? null : caches.delete(k))
    );
    await self.clients.claim();
  })());
});

// 離線且沒有快取時回 503
function serviceUnavailableResponse(){
  return new Response('Service Unavailable (offline)', {
    status: 503,
    statusText: 'Service Unavailable'
  });
}

async function freshAppScript(req){
  try{
    const netRes = await fetch(req, { cache: 'no-store' });
    if (req.method === 'GET' && netRes && netRes.ok) {
      // 存一份給離線用
      const cache = await caches.open(CACHE_CORE);
      cache.put(req, netRes.clone()).catch(()=>{});
    }
    return netRes;
  }catch(err){
    // 離線時用快取
    const cache = await caches.open(CACHE_CORE);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    return serviceUnavailableResponse();
  }
}

// cache-first
async function cacheFirst(req) {
  const cache = await caches.open(CACHE_CORE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try{
    const res = await fetch(req);
    if (req.method === 'GET' && res && res.ok) {
      cache.put(req, res.clone()).catch(()=>{});
    }
    return res;
  }catch(e){
    return serviceUnavailableResponse();
  }
}

// stale-while-revalidate
async function staleWhileRevalidate(req){
  const cache = await caches.open(CACHE_CORE);
  const cached = await cache.match(req);
  const fetching = fetch(req).then(res => {
    if (req.method === 'GET' && res && res.ok) {
      cache.put(req, res.clone()).catch(()=>{});
    }
    return res;
  }).catch(()=>null);

  return cached || fetching || serviceUnavailableResponse();
}

// 去掉 ?v=... 查詢參數作為穩定的離線快取鍵
function stripSearch(urlStr) {
  const u = new URL(urlStr, self.location.origin);
  u.search = '';
  u.hash = '';
  return u.href;
}

// models/*.glb 路徑（按需動態快取，不納入首次 precache）
function isModelPath(pathname) {
  return /\/models\/[^/]+\.(glb|gltf|bin|wasm)$/i.test(pathname);
}

// models/*.glb：Cache-First + 上限控制（超過 MODELS_CACHE_MAX 自動淘汰最舊條目）
async function cacheFirstModels(req) {
  const cleanUrl = stripSearch(req.url);
  const cache = await caches.open(CACHE_MODELS);
  const hit = (await cache.match(cleanUrl)) || (await cache.match(req, { ignoreSearch: true }));
  if (hit) return hit;
  try {
    const netRes = await fetch(req);
    if (req.method === 'GET' && netRes && netRes.ok) {
      await cache.put(cleanUrl, netRes.clone()).catch(() => {});
      try {
        const keys = await cache.keys();
        if (keys.length > MODELS_CACHE_MAX) {
          const excess = keys.length - MODELS_CACHE_MAX;
          for (let i = 0; i < excess; i++) {
            await cache.delete(keys[i]);
          }
        }
      } catch {}
    }
    return netRes;
  } catch (err) {
    return serviceUnavailableResponse();
  }
}

// data 路徑（題目、答案、圖片、觀念、offline-manifest）
function isDataPath(pathname){
  return /\/data(\/|$)/.test(pathname) || /\/(題目|答案|圖片|觀念)\//.test(pathname);
}

// data/：有網路永遠優先抓最新版（若已建立離線快取則順手更新）；離線才退回離線快取
async function networkFirstData(req) {
  const cleanUrl = stripSearch(req.url);
  try {
    const netRes = await fetch(req, { cache: 'no-store' });
    if (req.method === 'GET' && netRes && netRes.status === 404) {
      caches.has(CACHE_OFFLINE).then(async (hasOffline) => {
        if (!hasOffline) return;
        const cache = await caches.open(CACHE_OFFLINE);
        await cache.delete(cleanUrl);
      }).catch(() => {});
    }
    if (req.method === 'GET' && netRes && netRes.ok) {
      try {
        if (await caches.has(CACHE_OFFLINE)) {
          const cache = await caches.open(CACHE_OFFLINE);
          const clone = netRes.clone();
          cache.put(cleanUrl, clone).catch(() => {
            try { clone.body && clone.body.cancel && clone.body.cancel(); } catch {}
          });
        }
      } catch {}
    }
    return netRes;
  } catch (err) {
    try {
      const cache = await caches.open(CACHE_OFFLINE);
      const cached = (await cache.match(cleanUrl)) || (await cache.match(req, { ignoreSearch: true }));
      if (cached) return cached;
    } catch {}
    console.warn('[sw] data fetch failed:', new URL(req.url).pathname, err && err.message);
    return serviceUnavailableResponse();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 只處理同網域
  if (url.origin !== self.location.origin) return;

  // models/*.glb：按需 Cache-First 動態快取（上限控制，不塞爆 CACHE_CORE）
  if (isModelPath(url.pathname)) {
    event.respondWith(cacheFirstModels(req));
    return;
  }

  // data/（題目、答案、圖片、觀念）：network-first，離線時讀 CACHE_OFFLINE
  if (isDataPath(url.pathname)) {
    event.respondWith(networkFirstData(req));
    return;
  }

  // 同網域 JS 腳本（app.js / pet-*.js）：network-first，確保每次部署立即取得最新程式
  if (url.pathname === APP_SCRIPT || url.pathname.endsWith(APP_SCRIPT) || url.pathname.endsWith('.js')) {
    event.respondWith(freshAppScript(req));
    return;
  }
  // 首頁 / index.html：network-first
  if (
    url.pathname === '/' ||
    url.pathname === '/NTUVM-exam-pwa/' ||
    url.pathname.endsWith('/index.html')
  ) {
    event.respondWith((async () => {
      try {
        const netRes = await fetch(req, { cache: 'no-store' });
        const cache = await caches.open(CACHE_CORE);
        cache.put(req, netRes.clone()).catch(()=>{});
        return netRes;
      } catch (e) {
        const cache = await caches.open(CACHE_CORE);
        const cached = await cache.match(req, { ignoreSearch: true });
        return cached || serviceUnavailableResponse();
      }
    })());
    return;
  }
  // 其他核心檔案：cache-first
  const coreMatch = CORE.some(p => {
    const corePath = p.replace('./', '/');
    return url.pathname === corePath || url.pathname.endsWith(corePath);
  });
  if (coreMatch) {
    event.respondWith(cacheFirst(req));
    return;
  }

  // 其餘：stale-while-revalidate
  event.respondWith(staleWhileRevalidate(req));
});
