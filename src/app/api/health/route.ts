import { NextResponse } from 'next/server';
import { getAllCircuitSnapshots } from '@/lib/ai/circuit-breaker';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import { GroqProvider } from '@/lib/ai/providers/groq';
import { OpenRouterProvider } from '@/lib/ai/providers/openrouter';
import { getKeyPoolsSummary, isOllamaFallbackConfigured } from '@/lib/ai/key-rotator';
import { resolveConfiguredProviderName } from '@/lib/ai/router';
import { isDecision2Configured, resolveDecisionModel } from '@/lib/ai/decision-gate';
import { isFirebaseAdminConfigured } from '@/lib/auth/firebase-admin';
import { applyStandardSecurityAndTraceHeaders, resolveRequestId } from '@/lib/http/guard';
import { corsPreflightResponse } from '@/lib/http/cors';
import { isMongoConfigured } from '@/lib/mongodb/client';
import { getUpstashRedisClient } from '@/lib/rate-limit';
import { isSupabaseServerConfigured } from '@/lib/supabase/server';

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

    const response = NextResponse.json({
      status: 'ok',
      request_id: requestId,
      features: {
        extract: true,
        decide: true,
        decision_api: true,
        prompt_generator: true,
        research: true,
        change_order: true,
        studio: studioEnabled,
        fallback_allowed: fallbackAllowed,
        ollama_fallback_configured: isOllamaFallbackConfigured(),
      },
      auth: {
        firebase_configured: isFirebaseAdminConfigured(),
        supabase_configured: isSupabaseServerConfigured(),
      },
      persistence: {
        supabase_configured: isSupabaseServerConfigured(),
        mongodb_configured: isMongoConfigured(),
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
          decision_model: isDecision2Configured() ? resolveDecisionModel() : null,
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
    });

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
