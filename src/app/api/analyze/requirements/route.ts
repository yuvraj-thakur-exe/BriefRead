import { NextResponse } from 'next/server';
import { executeExtraction } from '@/lib/ai/extract-service';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';
import {
  AnalyzeRequirementsRequestSchema,
  analyzeRequirementIntelligence,
  type RequirementCategory,
  type RequirementItem,
} from '@/lib/requirement-analysis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function mapLegacyCategory(cat: string): RequirementCategory {
  switch (cat) {
    case 'Deliverable':
      return 'Deliverables';
    case 'Functionality':
      return 'Features';
    case 'Design':
      return 'Design / Style';
    case 'Content':
      return 'Content';
    case 'Platform':
      return 'Technical Constraints';
    case 'Constraint':
      return 'Technical Constraints';
    default:
      return 'Other';
  }
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  let userId: string | null = null;
  try {
    const user = await tryResolveAuthenticatedUser(request);
    userId = user?.id ?? null;
  } catch (error) {
    return buildApiErrorResponse(request, requestId, error, 'Authentication failed.');
  }

  const rl = await guardRateLimit({ request, requestId, tier: 'ai_extract', userId });
  if (!rl.ok) return rl.response;

  let body: unknown;
  try {
    body = await readBoundedJsonBody(request);
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Request body must be valid JSON.',
      rl.rateLimit.headers
    );
  }

  const parsed = AnalyzeRequirementsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_REQUEST',
          message: parsed.error.issues[0]?.message ?? 'Invalid requirement analysis request.',
          retryable: false,
          request_id: requestId,
        },
      },
      { status: 400 }
    );
  }

  const {
    original_request: originalRequest,
    mode,
    tone,
    project_type_override: projectTypeOverride,
    existing_human_items: existingHumanItems,
    existing_human_missing: existingHumanMissing,
  } = parsed.data;

  let aiItems: RequirementItem[] = [];
  let aiFallbackUsed = false;

  if (mode === 'auto') {
    await ensureCmsKeysHydrated();
    try {
      const brief = await executeExtraction(
        { original_request: originalRequest, options: { allow_cloud_fallback: true } },
        { requestId, signal: request.signal }
      );
      aiItems = [
        ...brief.confirmed_items
          .filter((c) => !c.dismissed && c.source_quote.trim())
          .map((c): RequirementItem => ({
            id: `AI_${c.id}`,
            title: c.detail.slice(0, 120),
            statement: c.detail,
            status: c.verified ? 'confirmed' : 'unclear',
            category: mapLegacyCategory(c.category),
            evidence: [
              {
                quote: c.source_quote,
                start: c.span?.start ?? 0,
                end: c.span?.end ?? c.source_quote.length,
                verificationStatus: c.verified
                  ? c.span?.match_type === 'exact'
                    ? 'verified_exact'
                    : 'verified_normalized'
                  : 'failed',
              },
            ],
            explanation: c.verified
              ? 'AI-extracted requirement verified against original client wording.'
              : 'Downgraded pending manual quote verification.',
            priority: 'medium',
            impact: ['scope'],
            sourceType: 'ai',
            reviewed: false,
            edited: false,
          })),
        ...brief.unclear_items
          .filter((u) => !u.dismissed)
          .map((u): RequirementItem => ({
            id: `AI_${u.id}`,
            title: u.term.slice(0, 120),
            statement: u.reason,
            status: 'unclear',
            category: 'Other',
            evidence: u.source_quote.trim()
              ? [
                  {
                    quote: u.source_quote,
                    start: u.span?.start ?? 0,
                    end: u.span?.end ?? u.source_quote.length,
                    verificationStatus: u.span ? 'verified_normalized' : 'failed',
                  },
                ]
              : [],
            explanation: u.reason,
            suggestedQuestion: `Could you clarify "${u.term}"?`,
            priority: 'medium',
            impact: ['scope', 'acceptance'],
            sourceType: 'ai',
            reviewed: false,
            edited: false,
          })),
      ];
    } catch {
      aiFallbackUsed = true;
    }
  }

  const snapshot = analyzeRequirementIntelligence(originalRequest, {
    requestId,
    tone,
    projectTypeOverride,
    aiItems: aiItems.length ? aiItems : undefined,
    aiFallbackUsed,
    existingHumanItems,
    existingHumanMissing,
  });

  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(snapshot, { status: 200 }),
    requestId,
    rl.rateLimit.headers
  );
}
