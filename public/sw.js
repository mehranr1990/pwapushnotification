// Custom Service Worker for Push Notifications
self.addEventListener('install', (event) => {
    console.log('Service Worker installing...');
    self.skipWaiting();
  });
  
  self.addEventListener('activate', (event) => {
    console.log('Service Worker activating...');
    event.waitUntil(clients.claim());
  });
  
  // Handle Push Notifications
  self.addEventListener('push', (event) => {
    console.log('Push notification received:', event);
    
    let notificationData = {
      title: 'پیام جدید',
      body: 'شما یک پیام جدید دارید',
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      data: {
        url: '/'
      }
    };
  
    if (event.data) {
      try {
        const data = event.data.json();
        notificationData = {
          title: data.title || notificationData.title,
          body: data.body || notificationData.body,
          icon: data.icon || notificationData.icon,
          badge: data.badge || notificationData.badge,
          image: data.image,
          data: data.data || notificationData.data,
          actions: data.actions || [],
          tag: data.tag || 'default',
          requireInteraction: data.requireInteraction || false,
          silent: data.silent || false,
          vibrate: data.vibrate || [200, 100, 200]
        };
      } catch (e) {
        console.error('Error parsing push data:', e);
        notificationData.body = event.data.text();
      }
    }
  
    const promiseChain = self.registration.showNotification(
      notificationData.title,
      {
        body: notificationData.body,
        icon: notificationData.icon,
        badge: notificationData.badge,
        image: notificationData.image,
        data: notificationData.data,
        actions: notificationData.actions,
        tag: notificationData.tag,
        requireInteraction: notificationData.requireInteraction,
        silent: notificationData.silent,
        vibrate: notificationData.vibrate
      }
    );
  
    event.waitUntil(promiseChain);
  });
  
  // Handle Notification Clicks
  self.addEventListener('notificationclick', (event) => {
    console.log('Notification clicked:', event);
    
    event.notification.close();
  
    const urlToOpen = event.notification.data?.url || '/';
  
    const promiseChain = clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then((windowClients) => {
      let matchingClient = null;
  
      for (let i = 0; i < windowClients.length; i++) {
        const windowClient = windowClients[i];
        if (windowClient.url.includes(urlToOpen)) {
          matchingClient = windowClient;
          break;
        }
      }
  
      if (matchingClient) {
        return matchingClient.focus();
      } else {
        return clients.openWindow(urlToOpen);
      }
    });
  
    event.waitUntil(promiseChain);
  });
  
  // Handle Notification Close
  self.addEventListener('notificationclose', (event) => {
    console.log('Notification closed:', event);
  });