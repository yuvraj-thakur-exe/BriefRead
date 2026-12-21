import { NextResponse } from 'next/server';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import { GroqProvider } from '@/lib/ai/providers/groq';
import { OpenRouterProvider } from '@/lib/ai/providers/openrouter';
import { resolveConfiguredProviderName } from '@/lib/ai/router';
import { isDecision2Configured, resolveDecisionModel } from '@/lib/ai/decision-gate';
import { corsPreflightResponse, withCors } from '@/lib/http/cors';
import { isMongoConfigured } from '@/lib/mongodb/client';
import { isSupabaseServerConfigured } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function GET(request: Request) {
  const gemini = new GeminiProvider();
  const groq = new GroqProvider();
  const openrouter = new OpenRouterProvider();

  const studioEnabled = (process.env.BRIEFREADY_ENABLE_STUDIO ?? 'false').toLowerCase() === 'true';
  const fallbackAllowed =
    (process.env.ALLOW_CLOUD_FALLBACK ?? 'false').toLowerCase() === 'true';

  return withCors(
    request,
    NextResponse.json({
      status: 'ok',
      features: {
        extract: true,
        decide: true,
        research: true,
        change_order: true,
        studio: studioEnabled,
        fallback_allowed: fallbackAllowed,
      },
      persistence: {
        supabase_configured: isSupabaseServerConfigured(),
        mongodb_configured: isMongoConfigured(),
      },
      configured_provider: resolveConfiguredProviderName(),
      providers: {
        gemini: {
          configured: gemini.isConfigured(),
          model: gemini.isConfigured() ? gemini.model : null,
          decision_model: isDecision2Configured() ? resolveDecisionModel() : null,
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
    })
  );
}
