// 홈 화면 설치(공유 대상 등록)에 필요한 최소한의 서비스 워커. 캐시는 하지 않는다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
