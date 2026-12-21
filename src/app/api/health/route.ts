import { NextResponse } from 'next/server';
import { GeminiProvider } from '@/lib/ai/providers/gemini';
import { GroqProvider } from '@/lib/ai/providers/groq';
import { OpenRouterProvider } from '@/lib/ai/providers/openrouter';
import { resolveConfiguredProviderName } from '@/lib/ai/router';
import { isDecision2Configured, resolveDecisionModel } from '@/lib/ai/decision-gate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const gemini = new GeminiProvider();
  const groq = new GroqProvider();
  const openrouter = new OpenRouterProvider();

  const studioEnabled = (process.env.BRIEFREADY_ENABLE_STUDIO ?? 'false').toLowerCase() === 'true';
  const changeOrderEnabled =
    (process.env.BRIEFREADY_ENABLE_CHANGE_ORDER ?? 'false').toLowerCase() === 'true';
  const fallbackAllowed =
    (process.env.ALLOW_CLOUD_FALLBACK ?? 'false').toLowerCase() === 'true';

  return NextResponse.json({
    status: 'ok',
    features: {
      extract: true,
      decide: true,
      studio: studioEnabled,
      change_order: changeOrderEnabled,
      fallback_allowed: fallbackAllowed,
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
  });
}
