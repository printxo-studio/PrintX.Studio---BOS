import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const DEFAULT_STOREFRONT_CONFIG = {
  whatsappUrl: '',
  instagramUrl: '',
  facebookUrl: '',
  amazonUrl: '',
  freeShippingThreshold: 1499,
  standardShippingFee: 149,
  priorityShippingExtra: 200,
  seoDefaultTitle: 'PrintX Studio | Custom 3D Printing & Store',
  seoDefaultDescription: 'Precision custom 3D printing, industrial prototypes, and ready-made prints.',
  announcementText: '',
};

export async function GET() {
  try {
    const [coupons, banners, enquiries, configRow] = await Promise.all([
      db.coupon.findMany({ orderBy: { code: 'asc' } }),
      db.websiteBanner.findMany({ orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }] }),
      db.websiteEnquiry.findMany({
        orderBy: { createdAt: 'desc' },
        include: { customer: { select: { id: true, name: true, customerCode: true } } },
      }),
      db.setting.findUnique({ where: { key: 'WEBSITE_STOREFRONT_CONFIG' } }),
    ]);

    let config = { ...DEFAULT_STOREFRONT_CONFIG };
    if (configRow?.value) {
      try {
        config = { ...config, ...JSON.parse(configRow.value) };
      } catch {}
    }

    return NextResponse.json({
      success: true,
      coupons,
      banners,
      enquiries,
      config,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load storefront data' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'SAVE_CONFIG') {
      const value = JSON.stringify({ ...DEFAULT_STOREFRONT_CONFIG, ...(body.config || {}) });
      await db.setting.upsert({
        where: { key: 'WEBSITE_STOREFRONT_CONFIG' },
        update: { value, category: 'WEBSITE' },
        create: {
          key: 'WEBSITE_STOREFRONT_CONFIG',
          value,
          category: 'WEBSITE',
          description: 'Storefront social links, shipping rules, and SEO defaults',
        },
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'UPSERT_COUPON') {
      const code = String(body.code || '').trim().toUpperCase();
      if (!code) return NextResponse.json({ error: 'Coupon code is required' }, { status: 400 });
      const coupon = await db.coupon.upsert({
        where: { code },
        update: {
          type: body.type || 'PERCENTAGE',
          value: Number(body.value || 10),
          minOrderValue: body.minOrderValue !== '' && body.minOrderValue !== null ? Number(body.minOrderValue) : 0,
          maxDiscount: body.maxDiscount !== '' && body.maxDiscount !== null ? Number(body.maxDiscount) : null,
          usageLimit: body.usageLimit !== '' && body.usageLimit !== null ? Number(body.usageLimit) : null,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
        create: {
          code,
          type: body.type || 'PERCENTAGE',
          value: Number(body.value || 10),
          minOrderValue: body.minOrderValue !== '' && body.minOrderValue !== null ? Number(body.minOrderValue) : 0,
          maxDiscount: body.maxDiscount !== '' && body.maxDiscount !== null ? Number(body.maxDiscount) : null,
          usageLimit: body.usageLimit !== '' && body.usageLimit !== null ? Number(body.usageLimit) : null,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
      });
      return NextResponse.json({ success: true, coupon });
    }

    if (action === 'DELETE_COUPON') {
      await db.coupon.delete({ where: { id: body.id } });
      return NextResponse.json({ success: true });
    }

    if (action === 'UPSERT_BANNER') {
      if (!body.title) return NextResponse.json({ error: 'Banner title is required' }, { status: 400 });
      const banner = body.id
        ? await db.websiteBanner.update({
            where: { id: body.id },
            data: {
              title: body.title,
              subtitle: body.subtitle || null,
              badgeText: body.badgeText || null,
              ctaText: body.ctaText || null,
              ctaHref: body.ctaHref || null,
              imageUrl: body.imageUrl || null,
              placement: body.placement || 'HERO',
              displayOrder: Number(body.displayOrder || 0),
              isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
            },
          })
        : await db.websiteBanner.create({
            data: {
              title: body.title,
              subtitle: body.subtitle || null,
              badgeText: body.badgeText || null,
              ctaText: body.ctaText || null,
              ctaHref: body.ctaHref || null,
              imageUrl: body.imageUrl || null,
              placement: body.placement || 'HERO',
              displayOrder: Number(body.displayOrder || 0),
              isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
            },
          });
      return NextResponse.json({ success: true, banner });
    }

    if (action === 'DELETE_BANNER') {
      await db.websiteBanner.delete({ where: { id: body.id } });
      return NextResponse.json({ success: true });
    }

    if (action === 'UPDATE_ENQUIRY') {
      const enquiry = await db.websiteEnquiry.update({
        where: { id: body.id },
        data: {
          ...(body.status && { status: body.status }),
          ...(body.internalNotes !== undefined && { internalNotes: body.internalNotes }),
        },
      });
      return NextResponse.json({ success: true, enquiry });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update storefront' }, { status: 500 });
  }
}
