'use client'; 

import { useState, useEffect } from 'react';
import { registerServiceWorker } from './lib/registerServiceWorker';

interface NotificationItem {
  id: number;
  title: string;
  body: string;
  timestamp: string;
}

interface BrowserInfo {
  isSafari: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  version: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function detectBrowser(): BrowserInfo {
  const userAgent = navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);
  const isSafari = /^((?!chrome|android).)*safari/.test(userAgent) || 
                   (isIOS && !(window as any).MSStream);
  const isStandalone = (window.navigator as any).standalone === true || 
                      window.matchMedia('(display-mode: standalone)').matches;
  
  let version = '';
  if (isSafari) {
    const match = userAgent.match(/version\/(\d+)/);
    version = match ? match[1] : '';
  }
  
  return { isSafari, isIOS, isStandalone, version };
}

export default function Home() {
  const [isSupported, setIsSupported] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationTitle, setNotificationTitle] = useState('سلام!');
  const [notificationBody, setNotificationBody] = useState('این یک اعلان تستی است');
  const [browserInfo, setBrowserInfo] = useState<BrowserInfo | null>(null);
  const [detectedIOSVersion, setDetectedIOSVersion] = useState<number | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const browser = detectBrowser();
    setBrowserInfo(browser);
    
    // بررسی پشتیبانی از Service Worker
    const hasServiceWorker = 'serviceWorker' in navigator;
    // بررسی پشتیبانی از Push Manager
    const hasPushManager = 'PushManager' in window;
    
    // Safari iOS: فقط در PWA نصب شده (standalone) پشتیبانی می‌کنه
    if (browser.isSafari && browser.isIOS) {
      if (!browser.isStandalone) {
        setIsSupported(false);
        return;
      }
      // iOS 16.4+ پشتیبانی می‌کنه
      // بررسی چندین فرمت User Agent برای iOS
      let iosVersion = 0;
      const userAgent = navigator.userAgent;
      
      // فرمت: OS 17_4 یا OS 17_4_1
      const iosMatch1 = userAgent.match(/OS (\d+)_(\d+)(?:_(\d+))?/);
      if (iosMatch1) {
        const majorVersion = parseInt(iosMatch1[1], 10);
        const minorVersion = parseInt(iosMatch1[2], 10);
        iosVersion = majorVersion + minorVersion / 10;
        console.log('iOS version detected:', iosVersion, 'from:', userAgent);
      } else {
        // فرمت جایگزین: Version/17.4
        const iosMatch2 = userAgent.match(/Version\/(\d+)\.(\d+)/);
        if (iosMatch2) {
          const majorVersion = parseInt(iosMatch2[1], 10);
          const minorVersion = parseInt(iosMatch2[2], 10);
          iosVersion = majorVersion + minorVersion / 10;
          console.log('iOS version detected (alternative):', iosVersion, 'from:', userAgent);
        }
      }
      
      setDetectedIOSVersion(iosVersion);
      
      if (iosVersion > 0) {
        if (iosVersion < 16.4) {
          setIsSupported(false);
          return;
        }
      } else {
        // اگر نسخه iOS قابل تشخیص نبود، اجازه می‌دیم ادامه بده
        // چون ممکنه فرمت User Agent تغییر کرده باشه
        console.warn('Could not detect iOS version from:', userAgent);
      }
    }
    
    if (hasServiceWorker && hasPushManager) {
      setIsSupported(true);
      setPermission(Notification.permission);
      
      // Register service worker
      navigator.serviceWorker.register('/sw.js').then((registration) => {
        console.log('Service Worker registered:', registration);
        
        // Check existing subscription
        registration.pushManager.getSubscription().then((sub) => {
          setSubscription(sub);
        }).catch((error) => {
          console.error('Error getting subscription:', error);
        });
      }).catch((error) => {
        console.error('Service Worker registration failed:', error);
      });
    } else {
      setIsSupported(false);
    }

    // بررسی اینکه آیا PWA نصب شده یا نه
    const checkIfInstalled = () => {
      // برای iOS (standalone mode)
      if ((window.navigator as any).standalone === true) {
        setIsInstalled(true);
        return;
      }
      // برای Desktop و Mobile (display-mode: standalone)
      if (window.matchMedia('(display-mode: standalone)').matches) {
        setIsInstalled(true);
        return;
      }
    };

    checkIfInstalled();

    // Event listener برای beforeinstallprompt (Chrome, Edge Desktop)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Event listener برای appinstalled (بعد از نصب)
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const urlBase64ToUint8Array = (base64String: string) => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const requestPermission = async () => {
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      
      if (result === 'granted') {
        console.log('Notification permission granted');
      }
    } catch (error) {
      console.error('Error requesting permission:', error);
    }
  };

  const subscribeToPush = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      
      // Generate VAPID keys from: https://web-push-codelab.glitch.me/
      // یا استفاده از web-push library در Node.js
      const vapidPublicKey = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib27SzV95-GvqSLCx4wMNHv8g5pX0A3K2sPvMYfr5Qmv6k8WMp6qG9MwWzE';
      
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
      });

      setSubscription(sub);
      console.log('Push subscription:', JSON.stringify(sub));
      
      // اینجا باید subscription را به سرور خود ارسال کنید
      // await fetch('/api/subscribe', {
      //   method: 'POST',
      //   body: JSON.stringify(sub),
      //   headers: { 'Content-Type': 'application/json' }
      // });
      
    } catch (error) {
      console.error('Failed to subscribe:', error);
    }
  };

  const unsubscribeFromPush = async () => {
    try {
      if (subscription) {
        await subscription.unsubscribe();
        setSubscription(null);
        console.log('Unsubscribed from push notifications');
      }
    } catch (error) {
      console.error('Failed to unsubscribe:', error);
    }
  };

  const sendTestNotification = async () => {
    if (!subscription) {
      alert('ابتدا باید اشتراک فعال شود');
      return;
    }

    // ارسال اعلان محلی (برای تست)
    const registration = await navigator.serviceWorker.ready;
    
    registration.showNotification(notificationTitle, {
      body: notificationBody,
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      // @ts-ignore
      vibrate: [200, 100, 200],
      data: {
        url: '/',
        timestamp: new Date().toISOString()
      },
      actions: [
        { action: 'open', title: 'باز کردن', icon: '/icon-192x192.png' },
        { action: 'close', title: 'بستن', icon: '/icon-192x192.png' }
      ]
    });

    // اضافه کردن به لیست اعلان‌ها
    const newNotification: NotificationItem = {
      id: Date.now(),
      title: notificationTitle,
      body: notificationBody,
      timestamp: new Date().toLocaleString('fa-IR')
    };
    
    setNotifications([newNotification, ...notifications]);

    // برای ارسال از سرور:
    // await fetch('/api/send-notification', {
    //   method: 'POST',
    //   body: JSON.stringify({
    //     subscription,
    //     title: notificationTitle,
    //     body: notificationBody
    //   }),
    //   headers: { 'Content-Type': 'application/json' }
    // });
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    } else {
      console.log('User dismissed the install prompt');
    }
    
    setDeferredPrompt(null);
  };

  if (!isSupported) {
    const isSafariIOS = browserInfo?.isSafari && browserInfo?.isIOS;
    const isSafariNotStandalone = isSafariIOS && !browserInfo?.isStandalone;
    const isSafariMacOS = browserInfo?.isSafari && !browserInfo?.isIOS;
    const isSafariIOSStandalone = isSafariIOS && browserInfo?.isStandalone;
    const hasValidIOSVersion = detectedIOSVersion !== null && detectedIOSVersion >= 16.4;
    
    return (
      <div className="container">
        <h1>❌ پشتیبانی نشده</h1>
        <div className="card">
          {isSafariIOSStandalone && hasValidIOSVersion ? (
            <>
              <p><strong>⚠️ مشکل در فعال‌سازی</strong></p>
              <p>نسخه iOS شما ({detectedIOSVersion?.toFixed(1)}) پشتیبانی می‌شود، اما مشکلی در فعال‌سازی Service Worker یا Push Manager وجود دارد.</p>
              <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#fff3cd', borderRadius: '8px' }}>
                <p style={{ fontSize: '12px', margin: 0 }}>
                  <strong>راه‌حل‌های پیشنهادی:</strong>
                </p>
                <ul style={{ fontSize: '12px', textAlign: 'right', paddingRight: '20px', lineHeight: '2', marginTop: '8px' }}>
                  <li>صفحه را Refresh کنید</li>
                  <li>از منوی Safari، گزینه "Clear History and Website Data" را انتخاب کنید</li>
                  <li>مطمئن شوید که JavaScript فعال است</li>
                  <li>در تنظیمات Safari، "Block All Cookies" را غیرفعال کنید</li>
                </ul>
              </div>
            </>
          ) : isSafariNotStandalone ? (
            <>
              <p><strong>⚠️ Safari iOS محدودیت دارد</strong></p>
              <p>برای استفاده از Push Notifications در Safari iOS، باید:</p>
              <ol style={{ textAlign: 'right', paddingRight: '20px', lineHeight: '2' }}>
                <li>اپلیکیشن را به Home Screen اضافه کنید (دکمه Share → Add to Home Screen)</li>
                <li>از اپلیکیشن نصب شده (نه از Safari) استفاده کنید</li>
                <li>iOS 16.4 یا بالاتر داشته باشید</li>
              </ol>
              <p style={{ marginTop: '16px', color: '#666' }}>
                <strong>نکته:</strong> Push Notifications در Safari iOS فقط در حالت PWA نصب شده کار می‌کنند، نه در مرورگر Safari.
              </p>
            </>
          ) : isSafariIOS && detectedIOSVersion !== null && detectedIOSVersion > 0 && detectedIOSVersion < 16.4 ? (
            <>
              <p><strong>⚠️ نسخه iOS شما قدیمی است</strong></p>
              <p>برای استفاده از Push Notifications، به iOS 16.4 یا بالاتر نیاز دارید.</p>
              <p style={{ marginTop: '8px', color: '#666', fontSize: '14px' }}>
                نسخه تشخیص داده شده: iOS {detectedIOSVersion.toFixed(1)}
              </p>
              <p style={{ marginTop: '16px' }}>
                لطفاً iOS خود را به‌روزرسانی کنید.
              </p>
            </>
          ) : isSafariIOS ? (
            <>
              <p><strong>⚠️ مشکل در تشخیص نسخه iOS</strong></p>
              <p>نتوانستیم نسخه iOS شما را به درستی تشخیص دهیم.</p>
              <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#fff3cd', borderRadius: '8px' }}>
                <p style={{ fontSize: '12px', margin: 0 }}>
                  <strong>User Agent:</strong> {typeof navigator !== 'undefined' ? navigator.userAgent : 'N/A'}
                </p>
                {detectedIOSVersion !== null && detectedIOSVersion > 0 && (
                  <p style={{ fontSize: '12px', margin: '8px 0 0 0' }}>
                    <strong>نسخه تشخیص داده شده:</strong> iOS {detectedIOSVersion.toFixed(1)}
                  </p>
                )}
              </div>
            </>
          ) : isSafariMacOS ? (
            <>
              <p><strong>⚠️ Safari macOS</strong></p>
              <p>Safari macOS از Push Notifications پشتیبانی می‌کند، اما ممکن است نیاز به تنظیمات اضافی داشته باشد.</p>
              <p style={{ marginTop: '16px' }}>
                لطفاً مطمئن شوید که:
              </p>
              <ul style={{ textAlign: 'right', paddingRight: '20px', lineHeight: '2' }}>
                <li>macOS Ventura (13.0) یا بالاتر دارید</li>
                <li>Safari 16.0 یا بالاتر دارید</li>
                <li>مجوز Notifications در تنظیمات سیستم فعال است</li>
              </ul>
            </>
          ) : (
            <p>متأسفانه مرورگر شما از PWA و Push Notification پشتیبانی نمی‌کند.</p>
          )}
          <div style={{ marginTop: '20px', padding: '12px', backgroundColor: '#f0f0f0', borderRadius: '8px' }}>
            <p><strong>مرورگرهای پشتیبانی شده:</strong></p>
            <ul style={{ textAlign: 'right', paddingRight: '20px', lineHeight: '2' }}>
              <li>Chrome (Android & Desktop)</li>
              <li>Firefox (Android & Desktop)</li>
              <li>Edge (Desktop)</li>
              <li>Safari macOS 13+ (Ventura یا بالاتر)</li>
              <li>Safari iOS 16.4+ (فقط در PWA نصب شده)</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1>📱 Next.js PWA</h1>
      
      {/* دکمه نصب PWA */}
      {!isInstalled && deferredPrompt && (
        <div className="card" style={{ marginBottom: '20px', backgroundColor: '#e3f2fd', border: '2px solid #2196f3' }}>
          <h2 style={{ marginTop: 0 }}>📥 نصب اپلیکیشن</h2>
          <p>این اپلیکیشن را روی دستگاه خود نصب کنید تا دسترسی سریع‌تری داشته باشید.</p>
          <button 
            className="btn" 
            onClick={handleInstallClick}
            style={{ backgroundColor: '#2196f3', color: 'white', fontWeight: 'bold' }}
          >
            📱 نصب اپلیکیشن
          </button>
        </div>
      )}

      {isInstalled && (
        <div className="card" style={{ marginBottom: '20px', backgroundColor: '#e8f5e9', border: '2px solid #4caf50' }}>
          <p style={{ margin: 0, color: '#2e7d32', fontWeight: 'bold' }}>
            ✓ اپلیکیشن با موفقیت نصب شده است
          </p>
        </div>
      )}
      
      <div className="card">
        <h2>وضعیت</h2>
        
        <div className={`status ${
          permission === 'granted' ? 'status-success' :
          permission === 'denied' ? 'status-error' :
          'status-warning'
        }`}>
          {permission === 'granted' ? '✓ دسترسی اعلان: فعال' :
           permission === 'denied' ? '✗ دسترسی اعلان: رد شده' :
           '⚠ دسترسی اعلان: در انتظار'}
        </div>

        <div className={`status ${subscription ? 'status-success' : 'status-warning'}`}>
          {subscription ? '✓ اشتراک پوش: فعال' : '⚠ اشتراک پوش: غیرفعال'}
        </div>

        {permission === 'default' && (
          <button className="btn" onClick={requestPermission}>
            درخواست مجوز اعلان‌ها
          </button>
        )}

        {permission === 'granted' && !subscription && (
          <button className="btn btn-success" onClick={subscribeToPush}>
            فعال‌سازی اشتراک پوش
          </button>
        )}

        {subscription && (
          <button className="btn btn-danger" onClick={unsubscribeFromPush}>
            غیرفعال‌سازی اشتراک پوش
          </button>
        )}
      </div>

      {subscription && (
        <div className="card">
          <h2>ارسال اعلان تستی</h2>
          
          <div className="input-group">
            <label>عنوان:</label>
            <input 
              type="text" 
              value={notificationTitle}
              onChange={(e) => setNotificationTitle(e.target.value)}
              placeholder="عنوان اعلان"
            />
          </div>

          <div className="input-group">
            <label>متن:</label>
            <textarea 
              value={notificationBody}
              onChange={(e) => setNotificationBody(e.target.value)}
              placeholder="متن اعلان"
            />
          </div>

          <button className="btn" onClick={sendTestNotification}>
            ارسال اعلان تستی
          </button>
        </div>
      )}

      {notifications.length > 0 && (
        <div className="card">
          <h2>تاریخچه اعلان‌ها</h2>
          <ul className="notification-list">
            {notifications.map((notif) => (
              <li key={notif.id} className="notification-item">
                <strong>{notif.title}</strong>
                <span>{notif.body}</span>
                <span style={{ display: 'block', marginTop: '8px', fontSize: '12px' }}>
                  {notif.timestamp}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <h2>📝 راهنما</h2>
        <p><strong>۱. نصب PWA:</strong> در منوی مرورگر، گزینه "نصب اپلیکیشن" را انتخاب کنید</p>
        <p><strong>۲. مجوز اعلان:</strong> روی دکمه "درخواست مجوز" کلیک کنید</p>
        <p><strong>۳. فعال‌سازی:</strong> اشتراک پوش را فعال کنید</p>
        <p><strong>۴. تست:</strong> اعلان تستی ارسال کنید</p>
      </div>
    </div>
  );
}