import { NextResponse } from 'next/server';
import { getAllCircuitSnapshots } from '@/lib/ai/circuit-breaker';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import { GroqProvider } from '@/lib/ai/providers/groq';
import { OpenRouterProvider } from '@/lib/ai/providers/openrouter';
import { getKeyPoolsSummary, isOllamaFallbackConfigured } from '@/lib/ai/key-rotator';
import { resolveConfiguredProviderName } from '@/lib/ai/router';
import {
  SUPPORTED_DECISION_PRIMITIVES,
  isDecision2Configured,
  isDecisionMultimodalAllowed,
  resolveDecisionModel,
  resolveDecisionThresholds,
} from '@/lib/ai/decision-gate';
import {
  isFirebaseAdminConfigured,
  isFirebaseTokenVerificationConfigured,
} from '@/lib/auth/firebase-admin';
import {
  applyStandardSecurityAndTraceHeaders,
  getRequestLatencyMs,
  resolveRequestId,
} from '@/lib/http/guard';
import { corsPreflightResponse } from '@/lib/http/cors';
import { MCP_TOOLS_COUNT } from '@/lib/mcp/tools';
import { isMongoConfigured, pingMongo } from '@/lib/mongodb/client';
import { getUpstashRedisClient } from '@/lib/rate-limit';
import { PROMPT_VERSION } from '@/lib/schemas/brief';
import { isSupabaseServerConfigured, pingSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const gemini = new GeminiProvider({ pool: 'extraction' });
    const promptGenGemini = new GeminiProvider({ pool: 'prompt_gen' });
    const groq = new GroqProvider();
    const openrouter = new OpenRouterProvider();

    const studioEnabled = (process.env.BRIEFREADY_ENABLE_STUDIO ?? 'false').toLowerCase() === 'true';
    const fallbackAllowed =
      (process.env.ALLOW_CLOUD_FALLBACK ?? 'false').toLowerCase() === 'true';

    // Optional live DB probe when caller requests `?deep=1` (never exposes URIs or credentials).
    const url = new URL(request.url);
    const runDeepProbe = url.searchParams.get('deep') === '1';
    const [mongoProbe, supabaseProbe] = runDeepProbe
      ? await Promise.all([pingMongo(2_000), pingSupabase(2_000)])
      : [null, null];

    // Public health returns aggregate readiness only — NEVER expose key suffixes,
    // fingerprints, or exact slot layouts to unauthenticated callers.
    const poolHealth = getKeyPoolsSummary().map((p) => ({
      pool: p.pool,
      healthy: p.healthy_count > 0,
    }));

    const circuitHealth = getAllCircuitSnapshots().map((c) => ({
      pool: c.pool,
      state: c.state,
    }));

    const decisionModel = resolveDecisionModel();
    const status =
      runDeepProbe &&
      ((isMongoConfigured() && !mongoProbe?.ok) ||
        (isSupabaseServerConfigured() && !supabaseProbe?.ok))
        ? 'degraded'
        : 'ok';

    const response = NextResponse.json(
      {
        status,
        request_id: requestId,
        latency_ms: getRequestLatencyMs(request),
        prompt_version: PROMPT_VERSION,
        features: {
          extract: true,
          decide: true,
          decision_api: true,
          claim_entailment_audit: true,
          prompt_generator: true,
          research: true,
          change_order: true,
          studio: studioEnabled,
          fallback_allowed: fallbackAllowed,
          ollama_fallback_configured: isOllamaFallbackConfigured(),
        },
        calendar_api: {
          oauth_scope: 'https://www.googleapis.com/auth/calendar.events',
          direct_write_supported: true,
          ics_fallback: true,
        },
        mcp: {
          endpoint: '/api/mcp',
          tools_count: MCP_TOOLS_COUNT,
          read_only: true,
          oauth_discovery: true,
          scoped_tokens_enabled: true,
        },
        decision_api: {
          configured: isDecision2Configured(),
          model: isDecision2Configured() ? decisionModel : null,
          supported_primitives: [...SUPPORTED_DECISION_PRIMITIVES],
          multimodal_enabled: isDecisionMultimodalAllowed(),
          thresholds: resolveDecisionThresholds(decisionModel),
        },
        auth: {
          firebase_configured: isFirebaseAdminConfigured(),
          firebase_jwks_configured: isFirebaseTokenVerificationConfigured(),
          supabase_configured: isSupabaseServerConfigured(),
        },
        persistence: {
          supabase_configured: isSupabaseServerConfigured(),
          mongodb_configured: isMongoConfigured(),
          ...(mongoProbe ? { mongodb_ping: mongoProbe } : {}),
          ...(supabaseProbe ? { supabase_ping: supabaseProbe } : {}),
        },
        rate_limiter: {
          backend: getUpstashRedisClient() ? 'upstash_redis' : 'memory_fallback',
        },
        ai_key_pools: poolHealth,
        circuits: circuitHealth,
        configured_provider: resolveConfiguredProviderName(),
        providers: {
          gemini: {
            configured: gemini.isConfigured(),
            model: gemini.isConfigured() ? gemini.model : null,
            decision_model: isDecision2Configured() ? decisionModel : null,
            prompt_gen_model: promptGenGemini.isConfigured() ? promptGenGemini.model : null,
          },
          openrouter: {
            configured: openrouter.isConfigured(),
            model: openrouter.isConfigured() ? openrouter.model : null,
          },
          groq: {
            configured: groq.isConfigured(),
            model: groq.isConfigured() ? groq.model : null,
          },
        },
      },
      { status: status === 'ok' ? 200 : 503 }
    );

    return applyStandardSecurityAndTraceHeaders(request, response, requestId);
  } catch {
    const response = NextResponse.json(
      {
        status: 'degraded',
        request_id: requestId,
      },
      { status: 500 }
    );
    return applyStandardSecurityAndTraceHeaders(request, response, requestId);
  }
}
