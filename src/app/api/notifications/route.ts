import { NextResponse } from 'next/server';
import { db, withDbRetry } from '@/lib/db';
import { syncOperationalNotifications } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const forceSync = searchParams.get('force') === 'true';
    const unreadOnly = searchParams.get('unreadOnly') === 'true';
    const limitParam = parseInt(searchParams.get('limit') || '25', 10);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 25;

    // Synchronize live operational alerts before returning (throttled every 60s)
    if (forceSync) {
      await syncOperationalNotifications(true);
    } else {
      void syncOperationalNotifications(false).catch(() => {});
    }

    const [notifications, unreadCount, totalCount] = await withDbRetry(() =>
      Promise.all([
        db.notification.findMany({
          where: unreadOnly ? { isRead: false } : undefined,
          orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
          take: limit,
        }),
        db.notification.count({ where: { isRead: false } }),
        db.notification.count(),
      ])
    );

    return NextResponse.json(
      {
        notifications,
        unreadCount,
        totalCount,
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Unread-Count': String(unreadCount),
        },
      }
    );
  } catch (error) {
    console.error('Notifications API error:', error);
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (body.id) {
      await db.notification.update({
        where: { id: String(body.id) },
        data: { isRead: body.isRead !== undefined ? Boolean(body.isRead) : true },
      });
    } else {
      await db.notification.updateMany({
        where: { isRead: false },
        data: { isRead: true },
      });
    }
    const unreadCount = await db.notification.count({ where: { isRead: false } });
    return NextResponse.json({ success: true, unreadCount });
  } catch (error) {
    console.error('Notification update error:', error);
    return NextResponse.json({ error: 'Failed to update notification' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');
    const clearReadParam = searchParams.get('clearRead') === 'true';

    let body: any = {};
    if (!idParam && !clearReadParam) {
      body = await request.json().catch(() => ({}));
    }

    if (idParam || body.id) {
      await db.notification.delete({
        where: { id: String(idParam || body.id) },
      });
    } else if (clearReadParam || body.clearRead) {
      await db.notification.deleteMany({
        where: { isRead: true },
      });
    } else {
      return NextResponse.json({ error: 'Provide id or clearRead=true' }, { status: 400 });
    }

    const unreadCount = await db.notification.count({ where: { isRead: false } });
    return NextResponse.json({ success: true, unreadCount });
  } catch (error) {
    console.error('Notification delete error:', error);
    return NextResponse.json({ error: 'Failed to delete notification' }, { status: 500 });
  }
}
