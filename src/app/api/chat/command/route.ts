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
    | 'restore_requirement'
    | 'approve_requirement'
    | 'reject_requirement'
    | 'edit_requirement'
    | 'update_title'
    | 'update_summary'
    | 'undo_last_edit'
    | 'select_plan_option'
    | 'switch_studio_tab'
    | 'set_questionnaire_format'
    | 'copy_output'
    | 'toggle_edit_mode'
    | 'navigate_page'
    | 'add_workspace_task'
    | 'move_workspace_task'
    | 'delete_workspace_task'
    | 'prepare_calendar_event'
    | 'draft_client_message'
    | 'switch_theme'
    | 'fetch_client_inbox';
  label: string;
  summary: string;
  target_id?: string;
  status?: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
  date?: string;
  time?: string;
  value: string;
  meta?: Record<string, string>;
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
                'I need your permission before reading imported client messages. Allow access below if you want me to check your Client Plugins inbox.',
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
        summary: 'Read queued client messages and match verified answers against open decisions.',
        value: 'inbox',
        requires_permission: false,
      });
    }

    // 2. Review tab requirement approvals, rejections, edits, & restores
    if (/\bapprove\b.*\b(all|verified|requirements|items)\b/i.test(low)) {
      proposed.push({
        id: makeId('act'),
        action: 'approve_requirement',
        label: 'Approve All Verified Requirements',
        summary: 'Approve every source-verified requirement in the Review tab.',
        target_id: 'all_verified',
        value: 'all_verified',
        requires_permission: permissions.require_approval,
      });
    } else {
      const appId = message.match(/\b(?:approve|confirm|accept)\s+(?:requirement\s+)?([EC]\d+)\b/i);
      if (appId?.[1]) {
        const targetId = appId[1].toUpperCase();
        proposed.push({
          id: makeId('act'),
          action: 'approve_requirement',
          label: `Approve Requirement ${targetId}`,
          summary: `Mark ${targetId} as human-approved in the Review tab.`,
          target_id: targetId,
          value: targetId,
          requires_permission: permissions.require_approval,
        });
      }
    }

    const rejId = message.match(/\b(?:reject|decline|unapprove|flag)\s+(?:requirement\s+)?([EC]\d+)\b/i);
    if (rejId?.[1]) {
      const targetId = rejId[1].toUpperCase();
      proposed.push({
        id: makeId('act'),
        action: 'reject_requirement',
        label: `Reject Requirement ${targetId}`,
        summary: `Flag ${targetId} as rejected / needs clarification in Preview.`,
        target_id: targetId,
        value: targetId,
        requires_permission: permissions.require_approval,
      });
    }

    const restoreId = message.match(/\b(?:restore|reopen|bring back|undismiss)\s+([ECUMDQ]\d+)\b/i);
    if (restoreId?.[1]) {
      const targetId = restoreId[1].toUpperCase();
      proposed.push({
        id: makeId('act'),
        action: 'restore_requirement',
        label: `Restore ${targetId}`,
        summary: `Restore ${targetId} back to active review status.`,
        target_id: targetId,
        value: targetId,
        requires_permission: permissions.require_approval,
      });
    }

    const editReqMatch = message.match(/\b(?:edit|rewrite|change|update)\s+([EC]\d+)\s*(?:to|:|=)\s*(.+)/i);
    if (editReqMatch?.[1] && editReqMatch[2]) {
      const targetId = editReqMatch[1].toUpperCase();
      const val = editReqMatch[2].trim();
      proposed.push({
        id: makeId('act'),
        action: 'edit_requirement',
        label: `Edit Requirement ${targetId}`,
        summary: `Update ${targetId} wording to "${val}" (verbatim source quote preserved).`,
        target_id: targetId,
        value: val,
        requires_permission: permissions.require_approval,
      });
    }

    // 3. Title & Summary edits in Review/Preview
    const titleMatch = message.match(/\b(?:rename|set|change|update)\s+(?:the\s+)?(?:project|brief)?\s*title\s*(?:to|:|=)\s*(.+)/i)
      ?? message.match(/\brename\s+(?:this\s+)?(?:project|brief)\s+to\s+(.+)/i);
    if (titleMatch?.[1]) {
      const val = titleMatch[1].trim().replace(/^["']|["']$/g, '').slice(0, 80);
      if (val) {
        proposed.push({
          id: makeId('act'),
          action: 'update_title',
          label: 'Update Project Title',
          summary: `Rename active brief to "${val}".`,
          value: val,
          requires_permission: permissions.require_approval,
        });
      }
    }

    const summaryMatch = message.match(/\b(?:update|set|change)\s+(?:the\s+)?(?:project\s+|brief\s+)?summary\s*(?:to|:|=)\s*(.+)/i);
    if (summaryMatch?.[1]) {
      const val = summaryMatch[1].trim().slice(0, 400);
      proposed.push({
        id: makeId('act'),
        action: 'update_summary',
        label: 'Update Brief Summary',
        summary: `Update overview summary to "${val}".`,
        value: val,
        requires_permission: permissions.require_approval,
      });
    }

    // 4. Budget / Deadline decision updates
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

    // 5. Add exclusion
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

    // 6. Add client question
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

    // 7. Workspace Kanban task vs Brief requirement/DoD addition
    const wsTaskMatch = message.match(/\b(?:create|add)\s+(?:a\s+)?(?:workspace\s+|kanban\s+|board\s+)?task(?:\s+to|\s*[:\-])?\s+(.+)/i);
    if (wsTaskMatch?.[1] && !exclMatch && !qMatch) {
      const rawTitle = wsTaskMatch[1].trim().replace(/[.]+$/, '');
      const status = (/\bbacklog\b/i.test(message)
        ? 'backlog'
        : /\bin[\s_-]*progress\b/i.test(message)
          ? 'in_progress'
          : /\bin[\s_-]*review\b/i.test(message)
            ? 'in_review'
            : /\bdone\b/i.test(message)
              ? 'done'
              : 'todo') as 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
      const priority = /\bhigh|urgent\b/i.test(rawTitle) ? 'high' : /\blow\b/i.test(rawTitle) ? 'low' : 'medium';
      const cleanTitle = rawTitle
        .replace(/\s+(?:to|in|into)\s+(?:my\s+)?(?:backlog|to\s*do|in\s*progress|in\s*review|done)\s*$/i, '')
        .replace(/\s+\((?:high|medium|low|todo|done|backlog)\)\s*$/i, '')
        .trim()
        .slice(0, 140);
      proposed.push({
        id: makeId('act'),
        action: 'add_workspace_task',
        label: 'Create Workspace Task',
        summary: `Add "${cleanTitle}" to your Tasks board (${status.replace(/_/g, ' ')} · ${priority} priority).`,
        status,
        value: cleanTitle,
        meta: { status, priority },
        requires_permission: permissions.require_approval,
      });
    } else {
      const reqMatch = message.match(/\b(?:add|include)\s+(?:a\s+)?(?:new\s+)?(?:requirement|deliverable|feature|step|dod)\s*[:\-]?\s+(.+)/i);
      if (reqMatch?.[1] && !exclMatch && !qMatch) {
        const val = reqMatch[1].trim().replace(/[.]+$/, '');
        proposed.push({
          id: makeId('act'),
          action: /\bstep|dod\b/i.test(message) ? 'add_dod' : 'add_requirement',
          label: /\bstep|dod\b/i.test(message) ? 'Add Acceptance Check (DoD)' : 'Add Requirement (Pending Source Quote)',
          summary: `Add "${val}" for human review.`,
          value: val,
          requires_permission: permissions.require_approval,
        });
      }
    }

    // 8. Check / uncheck DoD item
    const dodMatch = message.match(/\b(?:mark|check|complete|finish|uncheck|reopen)\s+(D\d+)\b/i);
    if (dodMatch?.[1]) {
      const targetId = dodMatch[1].toUpperCase();
      const uncheck = /\b(uncheck|reopen|undo|open)\b/i.test(low);
      proposed.push({
        id: makeId('act'),
        action: 'toggle_dod',
        label: `${uncheck ? 'Reopen' : 'Complete'} ${targetId}`,
        summary: `${uncheck ? 'Uncheck' : 'Mark complete'} Definition of Done item ${targetId}.`,
        target_id: targetId,
        value: uncheck ? 'open' : 'done',
        requires_permission: permissions.require_approval,
      });
    }

    // 9. Dismiss requirement/item by ID
    const dismissMatch = message.match(/\b(?:dismiss|remove|delete)\s+([ECUMDQ]\d+)\b/i);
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

    // 10. Switch plan option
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

    // 11. Undo last edit
    if (/^(?:undo(?:\s+last)?(?:\s+edit)?|revert\s+last\s+edit)$/i.test(message.trim())) {
      proposed.push({
        id: makeId('act'),
        action: 'undo_last_edit',
        label: 'Undo Last Brief Edit',
        summary: 'Revert the most recent Studio artifact change.',
        value: 'undo',
        requires_permission: permissions.require_approval,
      });
    }

    // 12. Studio & Workspace Tabs navigation & controls (safe non-destructive actions -> requires_permission: false)
    const tabMap: Array<[RegExp, string, string]> = [
      [/\b(?:preview|review)\s+tab\b|\bopen\s+(?:preview|review)\b|\bswitch\s+to\s+(?:preview|review)\b/i, 'preview', 'Preview & Review'],
      [/\b(?:planner|pre-?start)\s+tab\b|\bopen\s+(?:the\s+)?(?:pre-?start\s+)?planner\b|\bswitch\s+to\s+planner\b/i, 'planner', 'Pre-Start Planner'],
      [/\b(?:prompt)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?prompt\b/i, 'prompt', 'Prompt'],
      [/\b(?:questionnaire|questions)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:questionnaire|client questions)\b/i, 'questionnaire', 'Questionnaire'],
      [/\b(?:readme|ai\s+readme)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:ai\s+)?readme\b/i, 'readme', 'AI README'],
      [/\b(?:code|zip|files)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?(?:code\s*\/?\s*zip|code|files|zip|export)\b/i, 'code', 'Code / ZIP'],
      [/\b(?:plugins?|clients?)\s+tab\b|\b(?:open|show|switch\s+to)\s+(?:the\s+)?plugins\b/i, 'plugins', 'Plugins'],
    ];
    for (const [re, tabId, label] of tabMap) {
      if (re.test(message)) {
        proposed.push({
          id: makeId('act'),
          action: 'switch_studio_tab',
          label: `Open ${label} Tab`,
          summary: `Switch Studio output pane to ${label}.`,
          value: tabId,
          requires_permission: false,
        });
        break;
      }
    }

    const qFmtMatch = /\b(?:detailed|standard|short)\b.*\bquestionnaire\b|\bquestionnaire\b.*\b(?:detailed|standard|short)\b/i.exec(message);
    if (qFmtMatch) {
      const fmt = /\bdetailed\b/i.test(message) ? 'detailed_clarification' : /\bshort\b/i.test(message) ? 'short_client_message' : 'standard_questionnaire';
      proposed.push({
        id: makeId('act'),
        action: 'set_questionnaire_format',
        label: 'Switch Questionnaire Format',
        summary: `Display questionnaire in ${fmt.replace(/_/g, ' ')} format.`,
        value: fmt,
        requires_permission: false,
      });
    }

    if (/\b(?:copy|export|download)\s+(?:the\s+)?(prompt|questionnaire|ai\s+readme|readme|zip)\b/i.test(low)) {
      const which = /\bzip\b/i.test(low) ? 'zip' : /\breadme\b/i.test(low) ? 'readme' : /\bquestionnaire\b/i.test(low) ? 'questionnaire' : 'prompt';
      proposed.push({
        id: makeId('act'),
        action: 'copy_output',
        label: which === 'zip' ? 'Download Project ZIP' : `Copy ${which.toUpperCase()}`,
        summary: which === 'zip' ? 'Package and download the current project ZIP.' : `Copy the current ${which} to clipboard.`,
        value: which,
        requires_permission: false,
      });
    }

    if (/\b(?:enable|turn on|open|enter|disable|turn off|exit)\s+edit\s+mode\b/i.test(low)) {
      const off = /\b(?:disable|turn off|exit)\b/i.test(low);
      proposed.push({
        id: makeId('act'),
        action: 'toggle_edit_mode',
        label: off ? 'Exit Edit Mode' : 'Enable Preview Edit Mode',
        summary: off ? 'Return Preview to clean read mode.' : 'Unlock inline element editing in Preview.',
        value: off ? 'off' : 'on',
        requires_permission: false,
      });
    }

    const pageMap: Array<[RegExp, string, string]> = [
      [/\b(?:open|go to|switch to)\s+(?:the\s+)?(?:home|dashboard)\b/i, 'dashboard', 'Home'],
      [/\b(?:open|go to|switch to)\s+(?:my\s+|saved\s+)?(?:projects|briefs)\b/i, 'saved', 'Projects'],
      [/\b(?:open|go to|switch to)\s+(?:the\s+)?tasks?(?:\s+board|\s+page)?\b/i, 'tasks', 'Tasks'],
      [/\b(?:open|go to|switch to)\s+(?:the\s+)?templates?\b|\bsample gallery\b/i, 'samples', 'Templates'],
      [/\b(?:open|go to|switch to)\s+(?:clients(?:\s*&\s*messages)?)\b/i, 'workspace-clients', 'Clients & Messages'],
      [/\b(?:open|go to|switch to)\s+freelance(?:\s+workspace|\s+toolkit)?\b/i, 'freelance', 'Freelance Workspace'],
      [/\b(?:open|go to|switch to)\s+(?:google\s+)?calendar\b/i, 'calendar', 'Calendar'],
      [/\b(?:open|go to|switch to)\s+(?:connect\s+)?mcp\b/i, 'mcp', 'Connect MCP'],
      [/\b(?:open|go to|switch to)\s+(?:workspace\s+)?settings\b/i, 'settings', 'Settings'],
      [/\b(?:open|go to|switch to)\s+permissions?\b/i, 'permissions', 'Permissions'],
    ];
    for (const [re, pageId, label] of pageMap) {
      if (re.test(message)) {
        proposed.push({
          id: makeId('act'),
          action: 'navigate_page',
          label: `Open ${label}`,
          summary: `Navigate to ${label}.`,
          value: pageId,
          requires_permission: false,
        });
        break;
      }
    }

    const draftChannel = message.match(/\bdraft\s+(?:a\s+)?(?:client\s+)?(whatsapp|email|instagram|telegram)\s+(?:message|reply|follow-?up)\b/i)
      ?? message.match(/\bmessage\s+(?:the\s+)?client\s+(?:on|via)\s+(whatsapp|email|instagram|telegram)\b/i);
    if (draftChannel?.[1]) {
      const ch = draftChannel[1].toLowerCase();
      proposed.push({
        id: makeId('act'),
        action: 'draft_client_message',
        label: `Draft ${ch.charAt(0).toUpperCase() + ch.slice(1)} Message`,
        summary: `Prepare an editable ${ch} client message (never sent automatically).`,
        value: ch,
        requires_permission: false,
      });
    }

    const mvTask = message.match(/\b(?:move|set|mark)\s+(?:task\s+)?["']?(.+?)["']?\s+(?:to|as)\s+(backlog|to\s*do|in\s*progress|in\s*review|done|completed?)\b/i);
    if (mvTask?.[1] && mvTask?.[2]) {
      const lowSt = mvTask[2].toLowerCase();
      const targetSt = (/backlog/.test(lowSt) ? 'backlog' : /review/.test(lowSt) ? 'in_review' : /progress/.test(lowSt) ? 'in_progress' : /done|complete/.test(lowSt) ? 'done' : 'todo') as 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
      proposed.push({
        id: makeId('act'),
        action: 'move_workspace_task',
        label: `Move Task to ${targetSt.replace(/_/g, ' ')}`,
        summary: `Move "${mvTask[1].trim()}" to ${targetSt.replace(/_/g, ' ')}.`,
        target_id: mvTask[1].trim().slice(0, 120),
        status: targetSt,
        value: mvTask[1].trim().slice(0, 120),
        requires_permission: false,
      });
    }

    const calPrep = message.match(/\b(?:schedule|prepare|create|add)\s+(?:a\s+)?(?:google\s+)?(?:calendar\s+event|meeting|call)(?:\s+(?:for|about|called|:)\s*(.+))?/i);
    if (calPrep) {
      const rawCal = (calPrep[1] || 'Project Scope Review').trim();
      const dtM = rawCal.match(/\b(\d{4}-\d{2}-\d{2})\b/);
      const tmM = rawCal.match(/\b(\d{1,2}:\d{2})\b/);
      const calTitle = rawCal
        .replace(/\b(?:on|at|for)\s+\d{4}-\d{2}-\d{2}\b/gi, '')
        .replace(/\b(?:at)\s+\d{1,2}:\d{2}\b/gi, '')
        .trim()
        .slice(0, 140) || 'Project Scope Review';
      proposed.push({
        id: makeId('act'),
        action: 'prepare_calendar_event',
        label: 'Prepare Calendar Event',
        summary: `Prefill a calendar event draft for "${calTitle}".`,
        ...(dtM?.[1] ? { date: dtM[1] } : {}),
        ...(tmM?.[1] ? { time: tmM[1] } : {}),
        value: calTitle,
        requires_permission: false,
      });
    }

    const themeMatch = message.match(/\b(?:switch|change|set)\s+(?:the\s+)?theme\s+(?:to\s+)?(atelier|light|obsidian|dark|midnight)\b/i);
    if (themeMatch?.[1]) {
      const rawTheme = themeMatch[1].toLowerCase();
      const mapped = rawTheme === 'light' ? 'atelier' : rawTheme === 'dark' ? 'obsidian' : rawTheme;
      proposed.push({
        id: makeId('act'),
        action: 'switch_theme',
        label: `Switch Theme to ${mapped.charAt(0).toUpperCase() + mapped.slice(1)}`,
        summary: `Apply ${mapped} theme to workspace.`,
        value: mapped,
        requires_permission: false,
      });
    }

    if (proposed.length > 0 && !permissions.allow_plan_edit && proposed.some((p) => p.requires_permission)) {
      return applyStandardSecurityAndTraceHeaders(
        request,
        NextResponse.json(
          {
            request_id: requestId,
            reply:
              'Brief & plan edits from chat are currently paused in Permissions. Enable AI edits there (or toggle below) whenever you want me to apply scope changes.',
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
        ? proposed.every((p) => !p.requires_permission)
          ? `Done — ${proposed.map((p) => p.summary).join(' ')}`
          : `I've queued ${proposed.length} update${proposed.length > 1 ? 's' : ''} for your review. ${permissions.require_approval ? 'Click Approve & Apply when ready.' : 'Applying now.'}`
        : brief
          ? 'You can ask me in plain language to approve requirements (`approve E1` or `approve all verified`), reject/edit items (`edit E1 to ...`), rename the project, open any tab (`Prompt`, `Questionnaire`, `AI README`, `Code / ZIP`, `Plugins`, `Tasks`, `Calendar`), create workspace tasks, draft a client message, or switch themes.'
          : 'Paste a client request to extract a brief, or ask me to open Templates, Tasks, Calendar, Clients, or Fetch client inbox.';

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
