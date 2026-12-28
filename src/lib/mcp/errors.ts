import { BriefReadyError } from '@/lib/ai/types';

export interface SafeMcpErrorPayload {
  code: string;
  message: string;
}

export function sanitizeMcpError(err: unknown, fallback = 'MCP tool operation failed.'): SafeMcpErrorPayload {
  if (err instanceof BriefReadyError) {
    return {
      code: err.code,
      message: err.message,
    };
  }
  if (err instanceof Error) {
    const msg = err.message;
    // Strip accidental stack lines or connection strings
    if (/mongodb(\+srv)?:\/\/|postgres(ql)?:\/\/|secret|api[_-]?key|bearer\s+/i.test(msg)) {
      return { code: 'INTERNAL_ERROR', message: fallback };
    }
    return { code: 'TOOL_ERROR', message: msg.slice(0, 260) };
  }
  return { code: 'INTERNAL_ERROR', message: fallback };
}

export function toMcpErrorResult(err: unknown, fallback?: string) {
  const safe = sanitizeMcpError(err, fallback);
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: JSON.stringify({ error: safe }) }],
    structuredContent: { ok: false, error: safe },
  };
}

export function toMcpJsonResult(data: Record<string, unknown>, textSummary?: string) {
  return {
    content: [{ type: 'text' as const, text: textSummary ?? JSON.stringify(data) }],
    structuredContent: data,
  };
}
