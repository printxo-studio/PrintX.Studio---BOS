import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const KEY_API = 'ai_openai_api_key';
const KEY_MODEL = 'ai_openai_model';
const KEY_ENABLED = 'ai_openai_enabled';

function maskKey(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (clean.length <= 10) return 'sk-••••';
  return `${clean.slice(0, 7)}••••${clean.slice(-4)}`;
}

export async function GET() {
  try {
    const rows = await db.setting.findMany({
      where: { key: { in: [KEY_API, KEY_MODEL, KEY_ENABLED] } },
    });
    const map: Record<string, string> = {};
    rows.forEach((r) => {
      map[r.key] = r.value;
    });

    const dbKey = map[KEY_API] || '';
    const envKey = process.env.OPENAI_API_KEY?.trim() || '';
    const activeKey = dbKey || envKey;
    const enabled = map[KEY_ENABLED] !== 'false' && Boolean(activeKey);

    return NextResponse.json({
      success: true,
      linked: Boolean(activeKey),
      enabled,
      source: dbKey ? 'account' : envKey ? 'env' : 'none',
      maskedKey: activeKey ? maskKey(activeKey) : null,
      model: map[KEY_MODEL] || 'gpt-4o-mini',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to read AI config' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : undefined;
    const model = typeof body.model === 'string' ? body.model.trim() : 'gpt-4o-mini';
    const enabled = body.enabled !== undefined ? Boolean(body.enabled) : true;

    if (apiKey !== undefined) {
      if (!apiKey || !apiKey.startsWith('sk-')) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid OpenAI API key starting with sk-.' },
          { status: 400 }
        );
      }

      // Live verify key against OpenAI /v1/models (best-effort 8s timeout)
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const testRes = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (testRes.status === 401) {
          return NextResponse.json(
            { success: false, error: 'OpenAI rejected this API key (401 Unauthorized). Check your key.' },
            { status: 400 }
          );
        }
      } catch {
        // Ignore transient network timeouts if user saves offline or sandboxed
      }

      await db.setting.upsert({
        where: { key: KEY_API },
        create: { key: KEY_API, value: apiKey, category: 'AI', description: 'Linked OpenAI Account API Key' },
        update: { value: apiKey, category: 'AI' },
      });
    }

    await db.setting.upsert({
      where: { key: KEY_MODEL },
      create: { key: KEY_MODEL, value: model || 'gpt-4o-mini', category: 'AI', description: 'Preferred OpenAI Model' },
      update: { value: model || 'gpt-4o-mini', category: 'AI' },
    });

    await db.setting.upsert({
      where: { key: KEY_ENABLED },
      create: { key: KEY_ENABLED, value: String(enabled), category: 'AI', description: 'Enable Linked OpenAI Provider' },
      update: { value: String(enabled), category: 'AI' },
    });

    const row = await db.setting.findUnique({ where: { key: KEY_API } });
    const storedKey = row?.value || process.env.OPENAI_API_KEY?.trim() || '';

    return NextResponse.json({
      success: true,
      linked: Boolean(storedKey),
      enabled: enabled && Boolean(storedKey),
      maskedKey: storedKey ? maskKey(storedKey) : null,
      model: model || 'gpt-4o-mini',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save OpenAI config' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await db.setting.deleteMany({
      where: { key: { in: [KEY_API, KEY_ENABLED] } },
    });
    return NextResponse.json({ success: true, linked: false, enabled: false, maskedKey: null });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to unlink OpenAI' }, { status: 500 });
  }
}
