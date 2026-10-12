// Service Worker para Flor de Margarida Pratas
// Suporta notificações push, alertas de vencimento de parcelas e ações em segundo plano.

const CACHE_NAME = 'fmp-cache-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Manipulador de clique em notificações push
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetUrl = data.url || '/';

  // Se o usuário clicou em uma ação específica (ex: ver parcela)
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Se uma aba do app já está aberta, foca nela e envia evento
        for (const client of clientList) {
          if (client.url && 'focus' in client) {
            client.postMessage({
              type: 'NOTIFICATION_CLICKED',
              saleId: data.saleId,
              installmentId: data.installmentId,
              action: event.action,
            });
            return client.focus();
          }
        }
        // Se nenhuma aba estiver aberta, abre uma nova
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});

// Suporte para Web Push Event futuro / servidor
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Lembrete de Parcela - Flor de Margarida',
    body: 'Você possui parcelas próximas ao vencimento.',
    icon: '/apple-touch-icon.png',
    badge: '/favicon-32x32.png',
    data: {},
  };

  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || '/apple-touch-icon.png',
    badge: payload.badge || '/favicon-32x32.png',
    tag: payload.tag || 'fmp-reminder',
    renotify: true,
    data: payload.data || {},
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});
