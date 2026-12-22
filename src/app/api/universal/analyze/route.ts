import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { buildErrorResponse } from '@/lib/ai/extract-service';
import { runUnifiedUniversalAnalysis } from '@/lib/ai/universal-analysis-service';
import {
  getAllServiceCategories,
  registerServiceCategory,
} from '@/lib/domain/service-registry';
import { corsPreflightResponse } from '@/lib/http/cors';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';
import {
  applyStandardSecurityAndTraceHeaders,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AnalyzeUniversalRequestSchema = z.object({
  original_request: z.string().trim().min(3).max(20_000),
  project_id: z.string().min(1).max(120).optional(),
  workspace_id: z.string().uuid().nullable().optional(),
  override_categories: z.array(z.string().min(2).max(64)).max(10).optional(),
  preferred_provider: z.enum(['gemini', 'groq', 'openrouter']).optional(),
  allow_cloud_fallback: z.boolean().optional(),
  force_refresh: z.boolean().optional(),
  custom_category: z
    .object({
      id: z.string().regex(/^[a-z0-9_]{2,48}$/),
      label: z.string().min(2).max(80),
      keyword: z.string().min(2).max(40),
    })
    .optional(),
});

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  const categories = getAllServiceCategories().map((c) => ({
    id: c.id,
    label: c.label,
    shortLabel: c.shortLabel,
    subServices: c.subServices,
  }));
  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json({ categories }, { status: 200 }),
    requestId
  );
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'ai_extract' });
    if (!rl.ok) return rl.response;
    await ensureCmsKeysHydrated();

    const raw = await readBoundedJsonBody(request);
    const parsed = AnalyzeUniversalRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid universal analysis payload.',
        status: 400,
        retryable: false,
      });
    }

    if (parsed.data.custom_category) {
      const cc = parsed.data.custom_category;
      const escaped = cc.keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try {
        registerServiceCategory({
        id: cc.id,
        label: cc.label,
        shortLabel: cc.label.slice(0, 20),
        subServices: [cc.label],
        keywords: [{ pattern: new RegExp(`\\b${escaped}\\b`, 'i'), weight: 5, label: cc.keyword }],
        fields: [
          {
            key: 'quantity',
            label: 'Deliverable quantity / scope',
            impact: 'high',
            impactArea: 'pricing',
            weight: 40,
            question: `What exact quantity/deliverables are included for ${cc.label}?`,
            whyItMatters: 'Defines scope and quote.',
            answeredPattern: /\b(\d+)\s+deliverables?\b/i,
          },
          {
            key: 'deadline',
            label: 'Deadline',
            impact: 'high',
            impactArea: 'timeline',
            weight: 30,
            question: 'What target delivery date applies?',
            whyItMatters: 'Schedules turnaround.',
            answeredPattern: /\b(\d{4}-\d{2}-\d{2})\b/i,
          },
          {
            key: 'acceptance',
            label: 'Acceptance criteria',
            impact: 'medium',
            impactArea: 'scope',
            weight: 30,
            question: 'What proves this custom deliverable is complete?',
            whyItMatters: 'Avoids subjective sign-off disputes.',
            answeredPattern: /\b(acceptance\s+criteria:)\b/i,
          },
        ],
        productionSteps: [
          { title: 'Confirm custom scope', description: 'Lock requirements and references.' },
          { title: 'Produce deliverable', description: 'Execute against approved criteria.' },
          { title: 'QA & handover', description: 'Verify quality and deliver final files.' },
        ],
        promptTemplateSections: [
          { id: 'overview', title: `${cc.label} Brief` },
          { id: 'deliverables', title: 'Deliverables & Acceptance' },
        ],
      });
      } catch (regErr) {
        throw new BriefReadyError({
          code: 'INVALID_REQUEST',
          message:
            regErr instanceof Error
              ? regErr.message
              : 'Custom service category cannot overwrite a built-in category.',
          status: 400,
          retryable: false,
        });
      }
    }

    const record = await runUnifiedUniversalAnalysis({
      originalRequest: parsed.data.original_request,
      projectId: parsed.data.project_id,
      workspaceId: parsed.data.workspace_id ?? null,
      overrideCategoryIds: parsed.data.override_categories,
      forceRefresh: parsed.data.force_refresh,
      routerOptions: {
        preferredProvider: parsed.data.preferred_provider,
        allowCloudFallback: parsed.data.allow_cloud_fallback,
      },
    });

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          analysis: record.result,
          analysis_record: record,
          analysis_mode: record.analysis_mode,
          llm_used: record.llm_used,
          cache_hit: record.cache_hit,
          fallback_reason: record.fallback_reason,
        },
        { status: 200 }
      ),
      requestId
    );
  } catch (error) {
    const safeErr =
      error instanceof BriefReadyError
        ? error
        : new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Universal analysis failed unexpectedly.',
            status: 500,
            retryable: false,
          });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(buildErrorResponse(safeErr, requestId), { status: safeErr.status }),
      requestId
    );
  }
}
