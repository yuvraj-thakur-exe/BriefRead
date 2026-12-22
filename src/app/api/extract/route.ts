import { NextResponse } from 'next/server';
import { BriefReadyError } from '@/lib/ai/types';
import {
  buildErrorResponse,
  executeExtraction,
} from '@/lib/ai/extract-service';
import {
  prepareUploadedAttachments,
  validateClientFiles,
} from '@/lib/domain/attachments';
import { corsPreflightResponse } from '@/lib/http/cors';
import { ensureCmsKeysHydrated } from '@/services/key-cms.service';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
  tryResolveAuthenticatedUser,
} from '@/lib/http/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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
  await ensureCmsKeysHydrated();

  const contentType = request.headers.get('content-type') ?? '';

  let body: unknown;
  let attachments;

  if (contentType.toLowerCase().includes('multipart/form-data')) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return buildApiErrorResponse(
        request,
        requestId,
        new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Could not read uploaded form data.',
          status: 400,
          retryable: false,
        }),
        'Could not read uploaded form data.',
        rl.rateLimit.headers
      );
    }

    const rawText = formData.get('original_request');
    const pastedText = typeof rawText === 'string' ? rawText : '';
    const files = formData
      .getAll('files')
      .filter((entry): entry is File => entry instanceof File && entry.size >= 0);

    const fileError = validateClientFiles(files);
    if (fileError) {
      return buildApiErrorResponse(
        request,
        requestId,
        new BriefReadyError({
          code: fileError.message.includes('limit') ? 'REQUEST_TOO_LARGE' : 'INVALID_REQUEST',
          message: `${fileError.fileName}: ${fileError.message}`,
          status: fileError.message.includes('limit') ? 413 : 400,
          retryable: false,
        }),
        'Invalid attachment upload.',
        rl.rateLimit.headers
      );
    }

    if (pastedText.trim().length === 0 && files.length === 0) {
      return buildApiErrorResponse(
        request,
        requestId,
        new BriefReadyError({
          code: 'INVALID_REQUEST',
          message: 'Please paste a client request or attach at least one supported file.',
          status: 400,
          retryable: false,
        }),
        'Empty request.',
        rl.rateLimit.headers
      );
    }

    try {
      const prepared = await prepareUploadedAttachments(pastedText, files);
      attachments = prepared.mediaAttachments;
      const preferredRaw = formData.get('preferred_provider');
      const preferredProvider =
        preferredRaw === 'gemini' || preferredRaw === 'groq' || preferredRaw === 'openrouter'
          ? preferredRaw
          : undefined;
      const projectContextRaw = formData.get('project_context');

      body = {
        original_request: prepared.combinedRequestText,
        options: {
          project_context:
            typeof projectContextRaw === 'string' && projectContextRaw.trim()
              ? projectContextRaw.trim()
              : null,
          ...(preferredProvider ? { preferred_provider: preferredProvider } : {}),
        },
      };
    } catch {
      return buildApiErrorResponse(
        request,
        requestId,
        new BriefReadyError({
          code: 'INVALID_REQUEST',
          message:
            'Failed to read one of the attached files. Check that it is a valid, unencrypted PDF, DOCX, text, image, or audio file.',
          status: 400,
          retryable: false,
        }),
        'Failed to read attached files.',
        rl.rateLimit.headers
      );
    }
  } else {
    try {
      body = await readBoundedJsonBody(request);
    } catch (error) {
      return buildApiErrorResponse(
        request,
        requestId,
        error,
        'Request body must be valid JSON or multipart/form-data.',
        rl.rateLimit.headers
      );
    }
  }

  try {
    const brief = await executeExtraction(body, {
      requestId,
      signal: request.signal,
      attachments,
    });
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(brief, { status: 200 }),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    if (error instanceof BriefReadyError) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(buildErrorResponse(error, requestId), {
          status: error.status,
        }),
        requestId,
        rl.rateLimit.headers
      );
    }
    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        buildErrorResponse(
          new BriefReadyError({
            code: 'INTERNAL_ERROR',
            message: 'Analysis failed unexpectedly. Your original request is preserved.',
            status: 500,
            retryable: false,
          }),
          requestId
        ),
        { status: 500 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  }
}
