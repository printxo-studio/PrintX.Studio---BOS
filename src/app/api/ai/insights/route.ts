import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

const FREE_DAILY_LIMIT = 25;

interface QuotaBucket {
  day: string;
  used: number;
}

const globalForQuota = globalThis as unknown as {
  layersAiQuota?: Record<string, QuotaBucket>;
};

const quotaStore = (globalForQuota.layersAiQuota = globalForQuota.layersAiQuota ?? {});

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function consumeFreeQuota(clientKey: string): { allowed: boolean; used: number; limit: number; remaining: number } {
  const day = getTodayKey();
  const existing = quotaStore[clientKey];
  if (!existing || existing.day !== day) {
    quotaStore[clientKey] = { day, used: 1 };
    return { allowed: true, used: 1, limit: FREE_DAILY_LIMIT, remaining: FREE_DAILY_LIMIT - 1 };
  }
  if (existing.used >= FREE_DAILY_LIMIT) {
    return { allowed: false, used: existing.used, limit: FREE_DAILY_LIMIT, remaining: 0 };
  }
  existing.used += 1;
  return {
    allowed: true,
    used: existing.used,
    limit: FREE_DAILY_LIMIT,
    remaining: Math.max(0, FREE_DAILY_LIMIT - existing.used),
  };
}

export interface AiRecommendation {
  category: 'FINANCE' | 'PRODUCTION' | 'INVENTORY' | 'SALES' | 'QUALITY';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  insight: string;
  actionLabel: string;
  href: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const focus = typeof body.focus === 'string' ? body.focus : 'overview';
    const clientId = req.headers.get('x-forwarded-for') || 'studio-owner';

    const quota = consumeFreeQuota(clientId);
    if (!quota.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Daily free AI limit (${FREE_DAILY_LIMIT} queries/day) reached. Resets at midnight UTC.`,
          quota,
        },
        { status: 429 }
      );
    }

    const [
      orders,
      quotes,
      printers,
      jobs,
      spools,
      invoices,
      expenses,
      inspections,
      leads,
      inventory,
    ] = await Promise.all([
      db.order.findMany({ select: { id: true, overallStatus: true, totalAmount: true, priority: true } }),
      db.quote.findMany({ select: { id: true, status: true, grandTotal: true, marginPercent: true } }),
      db.printer.findMany({ select: { id: true, name: true, status: true, totalPrintHours: true, failedJobs: true, totalJobs: true } }),
      db.printJob.findMany({ select: { id: true, status: true, estimatedTimeHours: true, actualTimeHours: true } }),
      db.filamentSpool.findMany({ select: { id: true, brand: true, material: true, color: true, currentWeightG: true, reorderLevelG: true, dryingStatus: true, status: true } }),
      db.invoice.findMany({ select: { id: true, status: true, grandTotal: true, balanceDue: true } }),
      db.expense.findMany({ select: { id: true, category: true, amount: true } }),
      db.qualityInspection.findMany({ select: { id: true, result: true, defectType: true } }),
      db.lead.findMany({ select: { id: true, status: true, budget: true } }),
      db.inventoryItem.findMany({ select: { id: true, itemName: true, quantity: true, reorderLevel: true, status: true } }),
    ]);

    const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
    const totalRevenue = activeInvoices.reduce((s, i) => s + i.grandTotal, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const receivables = invoices
      .filter((i) => i.status === 'ISSUED' || i.status === 'PARTIALLY_PAID' || i.status === 'OVERDUE')
      .reduce((s, i) => s + i.balanceDue, 0);
    const marginPct = totalRevenue > 0 ? Math.round(((totalRevenue - totalExpenses) / totalRevenue) * 100) : 0;

    const failedJobs = jobs.filter((j) => j.status === 'FAILED' || j.status === 'REPRINT').length;
    const failureRate = jobs.length > 0 ? Math.round((failedJobs / jobs.length) * 100) : 0;
    const passedQc = inspections.filter((q) => q.result === 'PASSED').length;
    const fpy = inspections.length > 0 ? Math.round((passedQc / inspections.length) * 100) : 100;

    const lowSpools = spools.filter((s) => s.status !== 'EMPTY' && s.currentWeightG <= s.reorderLevelG);
    const wetSpools = spools.filter((s) => s.dryingStatus === 'NEEDS_DRYING' && s.status !== 'EMPTY');
    const criticalInv = inventory.filter((it) => it.quantity <= it.reorderLevel || it.status === 'CRITICAL' || it.status === 'OUT_OF_STOCK');

    const openQuotes = quotes.filter((q) => q.status === 'SENT' || q.status === 'DRAFT' || q.status === 'VIEWED');
    const convertedQuotes = quotes.filter((q) => q.status === 'ACCEPTED' || q.status === 'CONVERTED');
    const quoteConvPct = quotes.length > 0 ? Math.round((convertedQuotes.length / quotes.length) * 100) : 0;
    const openLeads = leads.filter((l) => !['WON', 'LOST'].includes(l.status));

    const busyPrinters = printers.filter((p) => p.status === 'PRINTING').length;
    const maintPrinters = printers.filter((p) => p.status === 'MAINTENANCE' || p.status === 'ERROR');
    const queuedJobs = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'SCHEDULED').length;

    const recommendations: AiRecommendation[] = [];

    if (receivables > 0) {
      recommendations.push({
        category: 'FINANCE',
        priority: receivables > 5000 ? 'HIGH' : 'MEDIUM',
        title: `Collect ₹${Math.round(receivables).toLocaleString('en-IN')} in Pending Receivables`,
        insight: `Pending invoices account for ${totalRevenue > 0 ? Math.round((receivables / totalRevenue) * 100) : 0}% of billed revenue. Sending payment reminders can immediately boost operating cash flow.`,
        actionLabel: 'Open Finance Ledger',
        href: '/finance',
      });
    }

    if (lowSpools.length > 0 || wetSpools.length > 0) {
      recommendations.push({
        category: 'INVENTORY',
        priority: lowSpools.length > 0 ? 'HIGH' : 'MEDIUM',
        title: `${lowSpools.length} Low Filament Spool(s) & ${wetSpools.length} Moisture Risk`,
        insight:
          lowSpools.length > 0
            ? `${lowSpools.slice(0, 2).map((s) => `${s.brand} ${s.material} (${s.currentWeightG}g)`).join(', ')} are below reorder threshold. Queue restock before starting multi-hour runs.`
            : `${wetSpools.length} active spool(s) marked NEEDS_DRYING — drying before printing reduces stringing and layer delamination.`,
        actionLabel: 'Inspect Spools',
        href: '/filament',
      });
    }

    if (criticalInv.length > 0) {
      recommendations.push({
        category: 'INVENTORY',
        priority: 'HIGH',
        title: `Reorder ${criticalInv.length} Critical Consumable(s)`,
        insight: `Items at or below reorder limit: ${criticalInv.slice(0, 3).map((i) => `${i.itemName} (${i.quantity})`).join(', ')}.`,
        actionLabel: 'Open Inventory',
        href: '/inventory',
      });
    }

    if (openQuotes.length > 0 && quoteConvPct < 50) {
      const pipelineAmt = openQuotes.reduce((s, q) => s + q.grandTotal, 0);
      recommendations.push({
        category: 'SALES',
        priority: 'MEDIUM',
        title: `Follow Up ${openQuotes.length} Open Quote(s) Worth ₹${Math.round(pipelineAmt).toLocaleString('en-IN')}`,
        insight: `Current quote-to-order conversion is ${quoteConvPct}%. Prioritizing follow-ups on SENT/VIEWED proposals and bundling multi-part discounts can raise close rate above 50%.`,
        actionLabel: 'Review Quotes',
        href: '/quotes',
      });
    }

    if (queuedJobs > 0 || maintPrinters.length > 0 || failureRate > 5) {
      recommendations.push({
        category: 'PRODUCTION',
        priority: failureRate > 8 || maintPrinters.length > 0 ? 'HIGH' : 'MEDIUM',
        title: `${queuedJobs} Queued Job(s) • ${busyPrinters}/${printers.length} Printers Active`,
        insight:
          maintPrinters.length > 0
            ? `${maintPrinters.map((p) => p.name).join(', ')} currently offline/maintenance while ${queuedJobs} jobs await bed allocation. Failure rate is ${failureRate}%.`
            : `Farm failure rate is ${failureRate}% (target < 5%). Run preventive first-layer & flow calibrations on high-hour machines to protect margins.`,
        actionLabel: 'View Print Farm',
        href: '/printers',
      });
    }

    if (fpy < 92 && inspections.length > 0) {
      recommendations.push({
        category: 'QUALITY',
        priority: 'HIGH',
        title: `Improve First Pass Yield (Currently ${fpy}%)`,
        insight: `Tightening pre-dispatch calibration checks and standardized OrcaSlicer profiles on functional parts directly cuts reprint waste.`,
        actionLabel: 'Open Quality / TQM',
        href: '/quality',
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        category: 'PRODUCTION',
        priority: 'LOW',
        title: 'Operations Healthy — Scale Quote Margin & Utilization',
        insight: `Current operating margin is ${marginPct}% with ${openLeads.length} active CRM leads. Focus on converting B2B repeat accounts and maintaining <5% print failure.`,
        actionLabel: 'Open Analytics',
        href: '/analytics',
      });
    }

    // Build baseline summary tailored to question/focus
    let summary = '';
    let engine: 'openai-linked' | 'gemini-free' | 'telemetry-analyzer' = 'telemetry-analyzer';
    let activeModel = '';

    const telemetryBrief = {
      revenueInr: Math.round(totalRevenue),
      expensesInr: Math.round(totalExpenses),
      marginPercent: marginPct,
      pendingReceivablesInr: Math.round(receivables),
      totalOrders: orders.length,
      openQuotesCount: openQuotes.length,
      quoteConversionPercent: quoteConvPct,
      activeLeadsCount: openLeads.length,
      printersTotal: printers.length,
      printersPrinting: busyPrinters,
      printersMaintenance: maintPrinters.length,
      queuedPrintJobs: queuedJobs,
      printFailureRatePercent: failureRate,
      firstPassYieldPercent: fpy,
      lowFilamentSpools: lowSpools.length,
      wetFilamentSpools: wetSpools.length,
      criticalInventoryItems: criticalInv.length,
    };

    const systemPrompt = `You are LAYERS AI, the operations & financial advisor for a 3D printing studio (LAYERS 3D BOS). Use ONLY the live studio telemetry below. Keep response concise (3-5 crisp bullet sentences with concrete INR/percentage numbers and practical studio improvements). Telemetry: ${JSON.stringify(telemetryBrief)}`;
    const userQuestion =
      prompt ||
      `Provide an executive optimization briefing focused on "${focus}" for this 3D printing business.`;

    // 1. Check Linked OpenAI Account from Setting DB or env
    const aiSettings = await db.setting.findMany({
      where: { key: { in: ['ai_openai_api_key', 'ai_openai_model', 'ai_openai_enabled'] } },
    });
    const aiMap: Record<string, string> = {};
    aiSettings.forEach((r) => {
      aiMap[r.key] = r.value;
    });
    const openAiKey = (aiMap.ai_openai_enabled !== 'false' ? aiMap.ai_openai_api_key : '') || process.env.OPENAI_API_KEY?.trim() || '';
    const openAiModel = aiMap.ai_openai_model || 'gpt-4o-mini';

    if (openAiKey && aiMap.ai_openai_enabled !== 'false') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: openAiModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userQuestion },
            ],
            temperature: 0.3,
            max_tokens: 380,
          }),
        });
        clearTimeout(timer);

        if (oaiRes.ok) {
          const oaiJson = await oaiRes.json();
          const content = oaiJson?.choices?.[0]?.message?.content;
          if (content && typeof content === 'string') {
            summary = content.trim();
            engine = 'openai-linked';
            activeModel = openAiModel;
          }
        }
      } catch {
        // Fallback smoothly to Gemini Free or Telemetry Engine
      }
    }

    // 2. Fallback to Google Gemini Free Tier if configured
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!summary && geminiKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        const gemRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemPrompt}\n\nQuestion: ${userQuestion}` }],
                },
              ],
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 320,
              },
            }),
          }
        );
        clearTimeout(timer);

        if (gemRes.ok) {
          const gemJson = await gemRes.json();
          const candidateText = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (candidateText && typeof candidateText === 'string') {
            summary = candidateText.trim();
            engine = 'gemini-free';
            activeModel = 'gemini-2.0-flash';
          }
        }
      } catch {
        // Silent fallback to deterministic telemetry analyzer
      }
    }

    if (!summary) {
      const q = prompt.toLowerCase();
      if (focus === 'margins' || q.includes('margin') || q.includes('profit') || q.includes('finance') || q.includes('cost')) {
        summary = `Studio gross margin sits at ${marginPct}% across ₹${Math.round(totalRevenue).toLocaleString('en-IN')} billed vs ₹${Math.round(totalExpenses).toLocaleString('en-IN')} expenses. Prioritizing collection of ₹${Math.round(receivables).toLocaleString('en-IN')} receivables and trimming ${failureRate}% print failure waste will directly lift net cash flow.`;
      } else if (focus === 'production' || q.includes('printer') || q.includes('farm') || q.includes('print') || q.includes('bottleneck')) {
        summary = `${busyPrinters} of ${printers.length} printers are actively printing with ${queuedJobs} job(s) queued and ${maintPrinters.length} machine(s) under maintenance. Print failure rate is ${failureRate}% and First Pass Yield is ${fpy}% — calibrate high-hour extruders and pre-dry ${wetSpools.length} moisture-exposed spool(s) before batch runs.`;
      } else if (focus === 'inventory' || q.includes('spool') || q.includes('filament') || q.includes('stock') || q.includes('inventory')) {
        summary = `Tracked ${spools.length} filament spools and ${inventory.length} consumable SKUs: ${lowSpools.length} spool(s) are under reorder threshold and ${criticalInv.length} workshop item(s) need replenishment to prevent unscheduled mid-job stops.`;
      } else if (focus === 'sales' || q.includes('quote') || q.includes('lead') || q.includes('sales') || q.includes('order')) {
        summary = `You have ${openLeads.length} active pipeline leads and ${openQuotes.length} open proposals (current quote conversion rate: ${quoteConvPct}%). Fast follow-ups on VIEWED quotes and clear turnaround promises on B2B parts can expand monthly order volume.`;
      } else {
        summary = `Studio Snapshot: ₹${Math.round(totalRevenue).toLocaleString('en-IN')} billed (${marginPct}% margin), ${busyPrinters}/${printers.length} printers running, ${fpy}% QC First Pass Yield, and ${quoteConvPct}% quote conversion. Top immediate wins: follow up ₹${Math.round(receivables).toLocaleString('en-IN')} receivables and resolve ${lowSpools.length + criticalInv.length} stock alert(s).`;
      }
    }

    return NextResponse.json({
      success: true,
      engine,
      model: activeModel || undefined,
      quota,
      telemetry: telemetryBrief,
      summary,
      recommendations,
    });
  } catch (err: any) {
    console.error('AI insights error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to compute AI insights' },
      { status: 500 }
    );
  }
}
