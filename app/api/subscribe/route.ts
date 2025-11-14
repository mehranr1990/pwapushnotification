import { NextRequest, NextResponse } from 'next/server';

// در پروژه واقعی، subscriptions را در دیتابیس ذخیره کنید
const subscriptions: PushSubscription[] = [];

export async function POST(request: NextRequest) {
  try {
    const subscription = await request.json();
    
    // بررسی وجود subscription
    const exists = subscriptions.some(
      sub => JSON.stringify(sub) === JSON.stringify(subscription)
    );

    if (!exists) {
      subscriptions.push(subscription);
      console.log('New subscription added:', subscription);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Subscription saved successfully' 
    });
  } catch (error) {
    console.error('Error saving subscription:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save subscription' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ 
    count: subscriptions.length,
    subscriptions: subscriptions
  });
}