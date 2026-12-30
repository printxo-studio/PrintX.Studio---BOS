import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updateData: any = {
      moderatedAt: new Date(),
    };

    if (body.status !== undefined) updateData.status = body.status;
    if (body.isPublished !== undefined) updateData.isPublished = Boolean(body.isPublished);
    if (body.isVerified !== undefined) updateData.isVerified = Boolean(body.isVerified);
    if (body.moderationNote !== undefined) updateData.moderationNote = body.moderationNote;

    if (body.action === 'APPROVE') {
      updateData.status = 'APPROVED';
      updateData.isPublished = true;
    } else if (body.action === 'REJECT') {
      updateData.status = 'REJECTED';
      updateData.isPublished = false;
    } else if (body.action === 'PUBLISH') {
      updateData.isPublished = true;
      if (!body.status) updateData.status = 'APPROVED';
    } else if (body.action === 'UNPUBLISH') {
      updateData.isPublished = false;
    }

    const updated = await db.review.update({
      where: { id: params.id },
      data: updateData,
      include: {
        product: { select: { id: true, name: true, slug: true } },
        customer: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ success: true, review: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to moderate review' }, { status: 500 });
  }
}
