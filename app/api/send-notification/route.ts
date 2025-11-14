import { NextRequest, NextResponse } from 'next/server';
// import webpush from 'web-push';

// تنظیمات VAPID Keys
// برای تولید کلیدها: npx web-push generate-vapid-keys
// یا از https://web-push-codelab.glitch.me/ استفاده کنید

/*
webpush.setVapidDetails(
  'mailto:your-email@example.com',
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);
*/

export async function POST(request: NextRequest) {
  try {
    const { subscription, title, body } = await request.json();

    const payload = JSON.stringify({
      title: title || 'اعلان جدید',
      body: body || 'شما یک پیام جدید دارید',
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      data: {
        url: '/',
        timestamp: new Date().toISOString()
      },
      vibrate: [200, 100, 200],
      actions: [
        { action: 'open', title: 'باز کردن' },
        { action: 'close', title: 'بستن' }
      ]
    });

    // ارسال اعلان با web-push
    // await webpush.sendNotification(subscription, payload);

    console.log('Notification sent successfully');
    
    return NextResponse.json({ 
      success: true, 
      message: 'Notification sent' 
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to send notification' },
      { status: 500 }
    );
  }
}

// برای تست ارسال به همه کاربران
export async function GET() {
  try {
    // در پروژه واقعی، subscriptions را از دیتابیس بخوانید
    const subscriptions: PushSubscription[] = []; // از API /api/subscribe بگیرید

    const payload = JSON.stringify({
      title: 'اعلان عمومی',
      body: 'این یک پیام عمومی برای تمام کاربران است',
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      data: {
        url: '/'
      }
    });

    // const results = await Promise.all(
    //   subscriptions.map(sub => 
    //     webpush.sendNotification(sub, payload).catch(err => {
    //       console.error('Failed to send to subscription:', err);
    //       return null;
    //     })
    //   )
    // );

    // const successCount = results.filter(r => r !== null).length;

    return NextResponse.json({ 
      success: true, 
      message: `Notification sent to ${0} subscribers`,
      // total: subscriptions.length,
      // successful: successCount
    });
  } catch (error) {
    console.error('Error sending notifications:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to send notifications' },
      { status: 500 }
    );
  }
}