/**
 * 申請の通知を出すためだけの Service Worker（ファイルのキャッシュはしない）。
 * 登録するときのURLの ?api= （家族ごとの接続先）を、通知を押したときに開くURLに使う。
 */
'use strict';

const HOME = new URL('./' + location.search, location.href).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

function windows() { return self.clients.matchAll({ type: 'window', includeUncontrolled: true }); }

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch (err) { /* 中身が読めなくても、通知は必ず出す（出さないと iPhone は許可を取り消す） */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || '申請が届きました', {
      body: d.body || 'アプリを開いて確認してください。', tag: d.tag || 'request', icon: 'icons/icon-192.png', lang: 'ja'
    }),
    windows().then((list) => list.forEach((c) => c.postMessage('new')))
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(windows().then((list) => {
    if (!list.length) return self.clients.openWindow(HOME);
    list[0].postMessage('open');
    return list[0].focus();
  }));
});
