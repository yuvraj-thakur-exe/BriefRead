import { NextResponse } from 'next/server';
import { z } from 'zod';
import { BriefReadyError } from '@/lib/ai/types';
import { corsPreflightResponse } from '@/lib/http/cors';
import {
  applyStandardSecurityAndTraceHeaders,
  buildApiErrorResponse,
  guardRateLimit,
  readBoundedJsonBody,
  resolveRequestId,
} from '@/lib/http/guard';
import { BriefResponseSchema } from '@/lib/schemas/brief';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ChatCommandRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  brief: BriefResponseSchema.nullable().optional(),
  permissions: z
    .object({
      allow_plan_edit: z.boolean().default(true),
      require_approval: z.boolean().default(true),
      allow_client_fetch: z.boolean().default(false),
    })
    .default({ allow_plan_edit: true, require_approval: true, allow_client_fetch: false }),
});

interface ProposedMutation {
  id: string;
  action:
    | 'set_decision'
    | 'add_requirement'
    | 'add_exclusion'
    | 'add_question'
    | 'add_dod'
    | 'toggle_dod'
    | 'dismiss_item'
    | 'select_plan_option'
    | 'fetch_client_inbox';
  label: string;
  summary: string;
  target_id?: string;
  value: string;
  requires_permission: boolean;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36).slice(-5)}_${Math.random().toString(36).slice(2, 5)}`;
}

export async function OPTIONS(request: Request) {
  return corsPreflightResponse(request);
}

export async function POST(request: Request) {
  const requestId = resolveRequestId(request);
  try {
    const rl = await guardRateLimit({ request, requestId, tier: 'write' });
    if (!rl.ok) return rl.response;

    const raw = await readBoundedJsonBody(request, 256 * 1024);
    const parsed = ChatCommandRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BriefReadyError({
        code: 'INVALID_REQUEST',
        message: parsed.error.issues[0]?.message ?? 'Invalid chat command payload.',
        status: 400,
        retryable: false,
      });
    }

    const { message, brief, permissions } = parsed.data;
    const low = message.toLowerCase();
    const proposed: ProposedMutation[] = [];

    // 1. Client inbox fetch intent
    if (/\b(fetch|check|get|read|pull|sync)\b.*\b(client|message|inbox|whatsapp|email|reply|replies)\b/.test(low)) {
      if (!permissions.allow_client_fetch) {
        return applyStandardSecurityAndTraceHeaders(
          request,
          NextResponse.json(
            {
              request_id: requestId,
              reply:
                'Permission required before reading imported client messages. Grant access to check the client inbox.',
              requires_permission: 'allow_client_fetch',
              proposed_actions: [],
              updated_plan: false,
            },
            { status: 200 }
          ),
          requestId,
          rl.rateLimit.headers
        );
      }
      proposed.push({
        id: makeId('act'),
        action: 'fetch_client_inbox',
        label: 'Fetch Client Inbox',
        summary: 'Read queued/imported client messages and match quotes against open decisions.',
        value: 'inbox',
        requires_permission: false,
      });
    }

    // 2. Budget / Deadline decision updates
    const budgetMatch = message.match(/\b(?:set|change|update|budget)\b[^0-9$₹€£]{0,20}((?:[$₹€£]\s*|USD\s*|INR\s*|EUR\s*)?\d[\d,.]*(?:\s*(?:k|usd|inr|eur|gbp))?)/i);
    if (budgetMatch && /\bbudget|price|cost\b/i.test(message)) {
      const target = brief?.missing_decisions.find((m) => /budget|price|cost/i.test(m.field));
      proposed.push({
        id: makeId('act'),
        action: 'set_decision',
        label: 'Update Budget Decision',
        summary: `Set "${target?.field ?? 'Budget range'}" to ${budgetMatch[1]!.trim()}.`,
        ...(target ? { target_id: target.id } : {}),
        value: budgetMatch[1]!.trim(),
        requires_permission: permissions.require_approval,
      });
    }

    const deadlineMatch = message.match(/\b(?:deadline|launch|due|deliver|by)\b\s*(?:is|to|on|:)?\s*(\d{4}-\d{2}-\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,?\s*\d{4})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?)/i);
    if (deadlineMatch) {
      const target = brief?.missing_decisions.find((m) => /date|deadline|timeline|launch/i.test(m.field));
      proposed.push({
        id: makeId('act'),
        action: 'set_decision',
        label: 'Update Deadline Decision',
        summary: `Set "${target?.field ?? 'Target deadline'}" to ${deadlineMatch[1]!.trim()}.`,
        ...(target ? { target_id: target.id } : {}),
        value: deadlineMatch[1]!.trim(),
        requires_permission: permissions.require_approval,
      });
    }

    // 3. Add exclusion
    const exclMatch = message.match(/\b(?:add|include|note)\s+(?:an?\s+)?exclusion(?:\s*[:\-]\s*|\s+for\s+|\s+that\s+)(.+)/i) ??
      message.match(/\bexclude\s+(.+)/i);
    if (exclMatch?.[1]) {
      const val = exclMatch[1].trim().replace(/[.]+$/, '');
      proposed.push({
        id: makeId('act'),
        action: 'add_exclusion',
        label: 'Add Scope Exclusion',
        summary: `Add "${val}" to Explicit Exclusions (Not Included).`,
        value: val,
        requires_permission: permissions.require_approval,
      });
    }

    // 4. Add client question
    const qMatch = message.match(/\b(?:add|ask)\s+(?:a\s+)?(?:client\s+)?question\s*[:\-]\s*(.+)/i);
    if (qMatch?.[1]) {
      const val = qMatch[1].trim();
      proposed.push({
        id: makeId('act'),
        action: 'add_question',
        label: 'Add Client Question',
        summary: `Add question: "${val}"`,
        value: val,
        requires_permission: permissions.require_approval,
      });
    }

    // 5. Add requirement / deliverable / task
    const reqMatch = message.match(/\b(?:add|include)\s+(?:a\s+)?(?:new\s+)?(?:requirement|deliverable|feature|task|step)\s*[:\-]?\s+(.+)/i);
    if (reqMatch?.[1] && !exclMatch && !qMatch) {
      const val = reqMatch[1].trim().replace(/[.]+$/, '');
      proposed.push({
        id: makeId('act'),
        action: /\btask|step\b/i.test(message) ? 'add_dod' : 'add_requirement',
        label: /\btask|step\b/i.test(message) ? 'Add Acceptance Check / Task' : 'Add Requirement (Pending Approval)',
        summary: `Add "${val}" (requires human review before treating as client-quoted).`,
        value: val,
        requires_permission: permissions.require_approval,
      });
    }

    // 6. Mark DoD done
    const dodMatch = message.match(/\b(?:mark|check|complete|finish)\s+(D\d+)\b/i);
    if (dodMatch?.[1]) {
      const targetId = dodMatch[1].toUpperCase();
      proposed.push({
        id: makeId('act'),
        action: 'toggle_dod',
        label: `Mark ${targetId} Complete`,
        summary: `Toggle Definition of Done item ${targetId} as checked.`,
        target_id: targetId,
        value: 'checked',
        requires_permission: permissions.require_approval,
      });
    }

    // 7. Dismiss requirement/item by ID
    const dismissMatch = message.match(/\b(?:dismiss|remove|delete)\s+([EUMDQ]\d+)\b/i);
    if (dismissMatch?.[1]) {
      const targetId = dismissMatch[1].toUpperCase();
      proposed.push({
        id: makeId('act'),
        action: 'dismiss_item',
        label: `Dismiss ${targetId}`,
        summary: `Dismiss item ${targetId} from active brief scope.`,
        target_id: targetId,
        value: 'dismiss',
        requires_permission: permissions.require_approval,
      });
    }

    // 8. Switch plan option
    if (/\b(?:switch|set|use|choose|pick)\b.*\boption\s*([ab])\b/i.test(message) || /\b(?:lean\s+mvp|full\s+scope)\b/i.test(low)) {
      const isA = /\boption\s*a\b|\blean\s+mvp\b/i.test(message);
      proposed.push({
        id: makeId('act'),
        action: 'select_plan_option',
        label: isA ? 'Select Option A (Lean First Release)' : 'Select Option B (Complete Scoped Release)',
        summary: `Switch active delivery plan recommendation to ${isA ? 'Option A — Lean MVP' : 'Option B — Complete Scope'}.`,
        value: isA ? 'option_a_lean' : 'option_b_full',
        requires_permission: permissions.require_approval,
      });
    }

    if (proposed.length > 0 && !permissions.allow_plan_edit && proposed.some((p) => p.action !== 'fetch_client_inbox')) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            request_id: requestId,
            reply:
              'Plan & brief editing from chat is disabled in Permissions. Grant edit permission to apply these changes.',
            requires_permission: 'allow_plan_edit',
            proposed_actions: proposed,
            updated_plan: false,
          },
          { status: 200 }
        ),
        requestId,
        rl.rateLimit.headers
      );
    }

    const reply =
      proposed.length > 0
        ? `Prepared ${proposed.length} proposed update(s) from your command. ${permissions.require_approval ? 'Review and click Approve & Apply below.' : 'Ready to apply.'}`
        : brief
          ? 'Try a command like: "Set budget to $4,500", "Set deadline to 2027-02-15", "Add exclusion: paid fonts", "Add deliverable: contact form", "Switch plan to Option A", "Mark D1 done", or "Fetch client messages".'
          : 'Analyze a client request first, or say "Fetch client messages" once you import client replies in Client Plugins.';

    return applyStandardSecurityAndTraceHeaders(
      request,
      NextResponse.json(
        {
          request_id: requestId,
          reply,
          requires_permission: null,
          proposed_actions: proposed,
          draft_only: true,
        },
        { status: 200 }
      ),
      requestId,
      rl.rateLimit.headers
    );
  } catch (error) {
    return buildApiErrorResponse(
      request,
      requestId,
      error,
      'Chat command parsing failed.'
    );
  }
}
