import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  DocumentSignatureConfig,
  getSystemSettings,
  saveSystemSettings,
} from '@/lib/settings';

export const dynamic = 'force-dynamic';

function buildKey(docType: string, docId: string): string {
  const cleanType = docType.toUpperCase() === 'INVOICE' ? 'INVOICE' : 'QUOTE';
  const cleanId = docId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `DOC_SIG_${cleanType}_${cleanId}`;
}

function getDefaultsFromSettings(settings: any): DocumentSignatureConfig {
  return {
    enabled: settings.signatureEnabled ?? true,
    imageUrl: settings.signatureImage || '',
    signatoryName: settings.signatureSignatoryName || 'Authorized Signatory',
    designation: settings.signatureDesignation || 'Studio Director',
    align: settings.signatureAlign || 'right',
    scale: typeof settings.signatureScale === 'number' ? settings.signatureScale : 1,
    offsetX: typeof settings.signatureOffsetX === 'number' ? settings.signatureOffsetX : 0,
    offsetY: typeof settings.signatureOffsetY === 'number' ? settings.signatureOffsetY : 0,
    note: settings.signatureNote || 'Electronic signature / company stamp for commercial documentation',
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const docType = searchParams.get('docType') || 'QUOTE';
    const docId = searchParams.get('docId') || '';

    const settings = await getSystemSettings();
    const studioDefaults = getDefaultsFromSettings(settings);

    if (!docId) {
      return NextResponse.json({
        success: true,
        config: studioDefaults,
        studioDefaults,
        hasCustomOverride: false,
      });
    }

    const key = buildKey(docType, docId);
    const record = await db.setting.findUnique({ where: { key } });

    if (record?.value) {
      try {
        const parsed = JSON.parse(record.value);
        return NextResponse.json({
          success: true,
          config: { ...studioDefaults, ...parsed },
          studioDefaults,
          hasCustomOverride: true,
        });
      } catch {
        // Ignore malformed JSON and fallback to studio defaults
      }
    }

    return NextResponse.json({
      success: true,
      config: studioDefaults,
      studioDefaults,
      hasCustomOverride: false,
    });
  } catch (error: any) {
    console.error('Failed to fetch signature config:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch signature configuration' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { docType = 'QUOTE', docId = '', config, saveAsStudioDefault, resetToDefault } = body;

    if (resetToDefault && docId) {
      const key = buildKey(docType, docId);
      await db.setting.deleteMany({ where: { key } });
      const settings = await getSystemSettings();
      const studioDefaults = getDefaultsFromSettings(settings);
      return NextResponse.json({
        success: true,
        config: studioDefaults,
        studioDefaults,
        hasCustomOverride: false,
      });
    }

    if (!config || typeof config !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Missing signature configuration payload' },
        { status: 400 }
      );
    }

    const normalized: DocumentSignatureConfig = {
      enabled: Boolean(config.enabled),
      imageUrl: typeof config.imageUrl === 'string' ? config.imageUrl : '',
      signatoryName: String(config.signatoryName || 'Authorized Signatory').slice(0, 80),
      designation: String(config.designation || '').slice(0, 80),
      align: ['left', 'center', 'right'].includes(config.align) ? config.align : 'right',
      scale: Math.max(0.4, Math.min(1.8, Number(config.scale) || 1)),
      offsetX: Math.max(-60, Math.min(60, Number(config.offsetX) || 0)),
      offsetY: Math.max(-40, Math.min(40, Number(config.offsetY) || 0)),
      note:
        typeof config.note === 'string'
          ? config.note.slice(0, 140)
          : 'Electronic signature / company stamp for commercial documentation',
    };

    if (saveAsStudioDefault || !docId) {
      await saveSystemSettings({
        signatureEnabled: normalized.enabled,
        signatureImage: normalized.imageUrl,
        signatureSignatoryName: normalized.signatoryName,
        signatureDesignation: normalized.designation,
        signatureAlign: normalized.align,
        signatureScale: normalized.scale,
        signatureOffsetX: normalized.offsetX,
        signatureOffsetY: normalized.offsetY,
        signatureNote: normalized.note,
      });
    }

    if (docId) {
      const key = buildKey(docType, docId);
      await db.setting.upsert({
        where: { key },
        create: {
          key,
          value: JSON.stringify(normalized),
          category: 'SIGNATURES',
          description: `Electronic signature & stamp configuration for ${docType} ${docId}`,
        },
        update: {
          value: JSON.stringify(normalized),
        },
      });
    }

    return NextResponse.json({
      success: true,
      config: normalized,
      hasCustomOverride: Boolean(docId),
    });
  } catch (error: any) {
    console.error('Failed to save signature config:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save signature configuration' },
      { status: 500 }
    );
  }
}
