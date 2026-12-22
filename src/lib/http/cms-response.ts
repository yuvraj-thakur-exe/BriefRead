import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import { applyStandardSecurityAndTraceHeaders } from '@/lib/http/guard';

export const PRIVATE_CMS_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, private',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

export function handleCmsError(
  request: Request,
  requestId: string,
  err: unknown,
  fallbackMessage = 'Private CMS operation failed.'
) {
  if (err instanceof BriefReadyError) {
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
            retryable: err.retryable,
            request_id: requestId,
          },
        },
        { status: err.status }
      ),
      requestId,
      PRIVATE_CMS_HEADERS
    );
  }
  return applyStandardSecurityAndTraceHeaders(
    request,
    NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: fallbackMessage,
          retryable: false,
          request_id: requestId,
        },
      },
      { status: 500 }
    ),
    requestId,
    PRIVATE_CMS_HEADERS
  );
}

export function decodeSafePathParam(raw: string, paramName = 'id'): string {
  try {
    const decoded = decodeURIComponent(raw).trim();
    if (!decoded || decoded.length > 200) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: `Invalid ${paramName} parameter.`,
        status: 400,
        retryable: false,
      });
    }
    return decoded;
  } catch (err) {
    if (err instanceof BriefReadyError) throw err;
    throw new BriefReadyError({
      code: 'INVALID_REQUEST',
      message: `Malformed URL encoding in ${paramName} parameter.`,
      status: 400,
      retryable: false,
    });
  }
}
