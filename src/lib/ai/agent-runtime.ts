import type { ResearchResultItem } from '@/lib/domain/web-research';
import { sanitizeSearchQuery, searchDuckDuckGoFree } from '@/lib/domain/web-research';
import {
  buildReferenceStudyReport,
  extractFirstHttpUrl,
  fetchSafePublicWebsite,
  type ReferenceStudyReport,
} from '@/lib/domain/reference-study';
import { classifyReaTarget, type ReaTargetKind } from '@/lib/domain/rea-skills';

export type AgentScale = 'quick_reply' | 'focused_edit' | 'standard_scope' | 'deep_architecture';
export type AgentMode = 'auto' | 'lite' | 'think' | 'deep';
export type ResolvedAgentMode = 'lite' | 'think' | 'deep';
export type AgentSkillId =
  | 'general_colleague'
  | 'scope_curator'
  | 'reference_study'
  | 'web_researcher'
  | 'client_comms_writer'
  | 'prompt_and_pack_optimizer'
  | 'prestart_architect';

export const SKILL_DISPLAY_NAMES: Record<AgentSkillId, string> = {
  general_colleague: 'Project Agent',
  scope_curator: 'Scope Editor',
  reference_study: 'Study Any Website',
  web_researcher: 'Web Research',
  client_comms_writer: 'Client Comms',
  prompt_and_pack_optimizer: 'Prompt & Pack Optimizer',
  prestart_architect: 'Pre-Start Planner',
};

export interface WorkspaceTabsContext {
  active_tab?: string;
  preview_summary?: string;
  planner_summary?: string;
  prompt_text?: string;
  questionnaire_text?: string;
  readme_text?: string;
  code_manifest?: string;
  plugins_state?: string;
  tasks_summary?: string;
}

export interface AutoScaleDecision {
  scale: AgentScale;
  resolved_mode: ResolvedAgentMode;
  recommended_provider?: 'groq' | 'gemini';
  primary_skill: AgentSkillId;
  detected_tools_needed: string[];
  reason: string;
}

export interface ClientDraftArtifact {
  channel: 'whatsapp' | 'email' | 'instagram' | 'telegram';
  tone: 'friendly_clarity' | 'formal_proposal' | 'firm_scope_boundary';
  subject?: string;
  message: string;
}

export interface AgentToolRequest {
  tool:
    | 'read_workspace_tab'
    | 'browse_web'
    | 'study_reference_url'
    | 'select_study_blueprint'
    | 'compose_client_message'
    | 'plan_prestart_workflow'
    | 'inspect_prompt_and_code'
    | 'manage_workspace_tasks'
    | 'schedule_google_calendar_event';
  argument?: string;
  tab?: 'preview' | 'planner' | 'prompt' | 'questionnaire' | 'readme' | 'code' | 'plugins' | 'tasks' | 'all';
  channel?: 'whatsapp' | 'email' | 'instagram' | 'telegram';
  tone?: 'friendly_clarity' | 'formal_proposal' | 'firm_scope_boundary';
  target_kind?: ReaTargetKind;
  task_status?: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
  date?: string;
  time?: string;
  reason?: string;
}

export interface AgentToolExecutionResult {
  tool: AgentToolRequest['tool'];
  status: 'done' | 'blocked';
  label: string;
  detail: string;
  observation: string;
  research_sources?: ResearchResultItem[];
  reference_study?: ReferenceStudyReport;
  client_draft?: ClientDraftArtifact;
}

export const AGENT_TOOL_DESCRIPTIONS = [
  'read_workspace_tab(tab: "preview"|"planner"|"prompt"|"questionnaire"|"readme"|"code"|"plugins"|"tasks"|"all") — Inspect live text, requirements, open questions, generated prompt, README, ZIP files, plugin contacts/drafts, or Kanban task board memory (Backlog, To Do, In Progress, In Review, Done).',
  'browse_web(argument: string) — Perform sanitized live web search via DuckDuckGo (respects Permissions allow_research).',
  'study_reference_url(argument: string, target_kind?: string) — Safely fetch a public https:// URL with Study Any Website and analyze its sections, tech stack clues, what you need to build a similar website, unknowns & build prompts.',
  'select_study_blueprint(target_kind: "website"|"software_js"|"desktop_native"|"mobile_app"|"api_service"|"game_interactive", argument: string) — Load a Study Any Website / Software Blueprint playbook for websites, apps, desktop software, APIs, or games.',
  'compose_client_message(channel: "whatsapp"|"email"|"instagram"|"telegram", tone?: "friendly_clarity"|"formal_proposal"|"firm_scope_boundary", argument?: string) — Draft an editable, zero-assumption client message grounded ONLY in confirmed scope, exclusions, and open questions (never sends automatically).',
  'manage_workspace_tasks(argument: string, task_status?: "backlog"|"todo"|"in_progress"|"in_review"|"done") — Read tasks across Backlog, To Do, In Progress, In Review, and Done, and prepare staged task additions, status moves, or cleanups.',
  'schedule_google_calendar_event(argument: string, date?: "YYYY-MM-DD", time?: "HH:MM") — Prepare a Google Calendar event draft/invite with date, time, and open-decision agenda for user review/creation.',
  'plan_prestart_workflow(argument?: string) — Generate pre-start readiness checks, AI stack recommendations, and phased milestones ready for Tasks.',
  'inspect_prompt_and_code() — Cross-check Preview requirements vs Prompt, AI README, and Code/ZIP manifest to recommend optimizations.',
].join('\n');

export function autoSelectScaleAndSkill(input: {
  message: string;
  requestedMode?: AgentMode;
  useBrowser?: boolean;
  groqConfigured?: boolean;
}): AutoScaleDecision {
  const msg = input.message.trim();
  const low = msg.toLowerCase();
  const hasUrl = Boolean(extractFirstHttpUrl(msg));

  const wantsComms =
    /\b(draft|write|reply|compose|send)\b.*\b(client|message|email|whatsapp|instagram|telegram|follow[- ]?up)\b|\bclient\s+(?:message|email|reply|whatsapp)\b/i.test(
      low
    );
  const wantsStudy =
    hasUrl ||
    /\b(study\s+(?:any\s+|this\s+|the\s+|an?\s+)?[\w\s.-]{0,40}?(?:website|site|app|software|tool|game|platform|api)|similar\s+(?:website|site|app)|build\s+(?:a|an|one)\s+[\w\s.-]{0,30}?(?:website|site|app|software)\s+like|like\s+this\s+site)\b/i.test(
      low
    );
  const wantsTasksOrCalendar =
    /\b(task|kanban|backlog|to ?do|in ?progress|in ?review|done|calendar|schedule|meeting|event|reminder|google calendar)\b/i.test(
      low
    );
  const wantsOptimize =
    /\b(optimi[sz]e|improve|audit|review|check|compare)\b.*\b(prompt|readme|zip|code|files|output|brief|tabs?|all tabs|workspace)\b|\bprompt\b.*\breadme\b/i.test(
      low
    );
  const wantsPlanner =
    /\b(plan|pre-?start|roadmap|milestone|before starting|architecture|which ai|best ai|stack)\b/i.test(
      low
    );
  const wantsWeb =
    Boolean(input.useBrowser) ||
    /\b(search|browse|look up|latest|benchmark|pricing|compare tools|on the web)\b/i.test(low);
  const wantsMultiStep =
    msg.split(/\band\b|,|;|\bthen\b/i).length >= 3 ||
    msg.length > 140 ||
    (Number(wantsStudy) + Number(wantsComms) + Number(wantsOptimize) + Number(wantsPlanner) + Number(wantsWeb) >= 2);

  const isSimpleMutation =
    /^(?:approve|reject|restore|rename|set|update|exclude|switch|open)\b/i.test(low) &&
    msg.length < 90 &&
    !wantsMultiStep;

  let scale: AgentScale = 'standard_scope';
  if (isSimpleMutation || (msg.length < 45 && !wantsStudy && !wantsPlanner && !wantsComms && !wantsOptimize)) {
    scale = isSimpleMutation ? 'focused_edit' : 'quick_reply';
  } else if (wantsStudy || wantsPlanner || wantsOptimize || wantsMultiStep) {
    scale = 'deep_architecture';
  }

  let resolvedMode: ResolvedAgentMode;
  if (input.requestedMode && input.requestedMode !== 'auto') {
    resolvedMode = input.requestedMode;
  } else if (scale === 'quick_reply' || scale === 'focused_edit') {
    resolvedMode = 'lite';
  } else if (scale === 'deep_architecture') {
    resolvedMode = 'deep';
  } else {
    resolvedMode = 'think';
  }

  let primarySkill: AgentSkillId = 'general_colleague';
  if (wantsStudy) primarySkill = 'reference_study';
  else if (wantsComms) primarySkill = 'client_comms_writer';
  else if (wantsOptimize) primarySkill = 'prompt_and_pack_optimizer';
  else if (wantsPlanner) primarySkill = 'prestart_architect';
  else if (wantsWeb) primarySkill = 'web_researcher';
  else if (isSimpleMutation) primarySkill = 'scope_curator';

  const toolsNeeded: string[] = [];
  if (wantsStudy && hasUrl) toolsNeeded.push('study_reference_url');
  else if (wantsStudy) toolsNeeded.push('select_study_blueprint');
  if (wantsComms) toolsNeeded.push('compose_client_message');
  if (wantsTasksOrCalendar) toolsNeeded.push('manage_workspace_tasks');
  if (/\b(calendar|schedule|meeting|event|google calendar)\b/i.test(low)) {
    toolsNeeded.push('schedule_google_calendar_event');
  }
  if (wantsOptimize || wantsTasksOrCalendar || /\b(preview|planner|prompt|questionnaire|readme|code|zip|plugins?|tasks?|other tabs?)\b/i.test(low)) {
    toolsNeeded.push('read_workspace_tab');
  }
  if (wantsWeb && !hasUrl) toolsNeeded.push('browse_web');
  if (wantsPlanner && !wantsStudy) toolsNeeded.push('plan_prestart_workflow');

  const recommendedProvider =
    resolvedMode === 'lite' && input.groqConfigured ? ('groq' as const) : undefined;

  return {
    scale,
    resolved_mode: resolvedMode,
    ...(recommendedProvider ? { recommended_provider: recommendedProvider } : {}),
    primary_skill: primarySkill,
    detected_tools_needed: Array.from(new Set(toolsNeeded)),
    reason: `Selected ${scale.replace(/_/g, ' ')} (${resolvedMode} mode · ${SKILL_DISPLAY_NAMES[primarySkill]})${recommendedProvider === 'groq' ? ' via fast Groq routing' : ''}.`,
  };
}

export function readWorkspaceTabContent(
  tabs: WorkspaceTabsContext | undefined,
  tabName: AgentToolRequest['tab'] = 'all'
): string {
  if (!tabs) return 'No workspace brief tabs are currently populated (fresh workspace session).';
  const sections: Array<[string, string | undefined]> = [
    ['Preview / Scope Summary', tabs.preview_summary],
    ['Pre-Start Planner', tabs.planner_summary],
    ['Project Prompt', tabs.prompt_text],
    ['Client Questionnaire', tabs.questionnaire_text],
    ['AI Agent README', tabs.readme_text],
    ['Code / ZIP Manifest & Active File', tabs.code_manifest],
    ['Client Plugins & Drafts', tabs.plugins_state],
    ['Workspace Tasks Board', tabs.tasks_summary],
  ];

  const filterMap: Record<string, string> = {
    preview: 'Preview / Scope Summary',
    planner: 'Pre-Start Planner',
    prompt: 'Project Prompt',
    questionnaire: 'Client Questionnaire',
    readme: 'AI Agent README',
    code: 'Code / ZIP Manifest & Active File',
    plugins: 'Client Plugins & Drafts',
    tasks: 'Workspace Tasks Board',
  };

  const chosen =
    tabName && tabName !== 'all' && filterMap[tabName]
      ? sections.filter(([title]) => title === filterMap[tabName])
      : sections;

  const filled = chosen
    .filter(([, val]) => Boolean(val && val.trim()))
    .map(([title, val]) => `### ${title}\n${String(val).slice(0, 2600)}`);

  return filled.length
    ? filled.join('\n\n')
    : `Requested tab (${tabName}) currently has no content loaded.`;
}

export function buildGroundedClientDraft(options: {
  channel?: 'whatsapp' | 'email' | 'instagram' | 'telegram';
  tone?: 'friendly_clarity' | 'formal_proposal' | 'firm_scope_boundary';
  instruction?: string;
  briefContext?: {
    title?: string;
    open_decisions?: string[];
    exclusions?: string[];
    requirements?: string[];
  };
  tabs?: WorkspaceTabsContext;
}): ClientDraftArtifact {
  const channel = options.channel ?? 'whatsapp';
  const tone = options.tone ?? 'friendly_clarity';
  const title = options.briefContext?.title || 'your project';
  const openDec = (options.briefContext?.open_decisions ?? []).slice(0, 5);
  const exclusions = (options.briefContext?.exclusions ?? []).slice(0, 3);
  const confirmed = (options.briefContext?.requirements ?? []).slice(0, 4);

  const qLines = openDec.length
    ? openDec.map((d, i) => `${i + 1}. ${d.replace(/^\[[^\]]+\]\s*/, '')}`)
    : ['1. Target budget range and preferred launch date', '2. Key deliverables/platform priorities for version 1'];

  const opener =
    tone === 'formal_proposal'
      ? `Thank you for sharing the details for ${title}. Before finalizing scope and milestones, please confirm the remaining open items below:`
      : tone === 'firm_scope_boundary'
        ? `Thanks for the update on ${title}. To protect timeline and avoid unplanned rework, here is our verified v1 boundary plus the open items needing confirmation:`
        : `Hi! I reviewed your notes for ${title} and mapped out what is clear so far. Could you help confirm these quick details before we kick off?`;

  const lines: string[] = [opener, ''];
  if (confirmed.length) {
    lines.push('**Understood scope so far:**');
    confirmed.forEach((c) => lines.push(`- ${c.replace(/^\[[^\]]+\]\s*/, '')}`));
    lines.push('');
  }
  lines.push('**Please confirm:**');
  qLines.forEach((q) => lines.push(q));

  if (exclusions.length) {
    lines.push('');
    lines.push(`**Excluded unless added separately:** ${exclusions.join('; ')}`);
  }

  if (options.instruction && options.instruction.trim()) {
    lines.push('');
    lines.push(`Note: ${options.instruction.trim().slice(0, 220)}`);
  }

  lines.push('');
  lines.push('Once confirmed, I will lock the schedule and send the updated handoff plan.');

  const body =
    channel === 'whatsapp' || channel === 'instagram' || channel === 'telegram'
      ? lines.join('\n').replace(/\*\*/g, '')
      : lines.join('\n');

  return {
    channel,
    tone,
    ...(channel === 'email' ? { subject: `Scope & clarification questions — ${title}` } : {}),
    message: body,
  };
}

export async function runAgentTools(
  requests: AgentToolRequest[],
  ctx: {
    userMessage: string;
    tabs?: WorkspaceTabsContext;
    briefContext?: {
      title?: string;
      open_decisions?: string[];
      exclusions?: string[];
      requirements?: string[];
    };
    allowResearch: boolean;
    skipWebLookup?: boolean;
  }
): Promise<AgentToolExecutionResult[]> {
  const results: AgentToolExecutionResult[] = [];
  const bounded = requests.slice(0, 3);

  for (const req of bounded) {
    if (req.tool === 'read_workspace_tab' || req.tool === 'inspect_prompt_and_code') {
      const targetTab = req.tool === 'inspect_prompt_and_code' ? 'all' : (req.tab ?? 'all');
      const obs = readWorkspaceTabContent(ctx.tabs, targetTab);
      results.push({
        tool: req.tool,
        status: 'done',
        label: `Inspected workspace tab: ${targetTab}`,
        detail: `Read ${obs.length} chars across ${targetTab === 'all' ? 'active tabs' : targetTab}`,
        observation: obs,
      });
      continue;
    }

    if (req.tool === 'browse_web') {
      if (!ctx.allowResearch) {
        results.push({
          tool: 'browse_web',
          status: 'blocked',
          label: 'Web browser blocked by Permissions',
          detail: 'Enable Web Research in Permissions to allow live web searches.',
          observation: 'Web search was not run because allow_research permission is disabled.',
        });
        continue;
      }
      if (ctx.skipWebLookup) {
        results.push({
          tool: 'browse_web',
          status: 'done',
          label: 'Web search ready',
          detail: 'Skipped external network during unit test run',
          observation: 'Live web search skipped under test flag.',
        });
        continue;
      }
      const query = sanitizeSearchQuery(req.argument || ctx.userMessage).query;
      try {
        const res = await searchDuckDuckGoFree(query, 5);
        const obsText = res.results.length
          ? res.results.map((r, i) => `${i + 1}. ${r.title} (${r.url})\n   ${r.snippet}`).join('\n')
          : `No HTML results parsed for "${query}". Suggest manual check at ${res.browser_search_url}.`;
        results.push({
          tool: 'browse_web',
          status: 'done',
          label: `Browsed web: "${query}"`,
          detail: `${res.results.length} public source(s) retrieved`,
          observation: obsText,
          research_sources: res.results,
        });
      } catch {
        results.push({
          tool: 'browse_web',
          status: 'done',
          label: `Web lookup fallback: "${query}"`,
          detail: 'Live search temporarily unreachable',
          observation: 'External search timed out; answer strictly from verified workspace context.',
        });
      }
      continue;
    }

    if (req.tool === 'study_reference_url') {
      const targetUrl = extractFirstHttpUrl(req.argument || ctx.userMessage);
      if (!ctx.allowResearch) {
        results.push({
          tool: 'study_reference_url',
          status: 'blocked',
          label: 'URL study blocked by Permissions',
          detail: 'Enable Web Research in Permissions to inspect external URLs.',
          observation: 'External URL fetch disabled by Permissions.',
        });
        continue;
      }
      if (!targetUrl) {
        const fallbackStudy = buildReferenceStudyReport({
          query: req.argument || ctx.userMessage,
          targetKind: req.target_kind,
        });
        results.push({
          tool: 'study_reference_url',
          status: 'done',
          label: `Study Any Website (${fallbackStudy.rea_skill.name})`,
          detail: 'No URL supplied — prepared structural blueprint',
          observation: JSON.stringify({
            blueprint: fallbackStudy.rea_skill.name,
            what_you_need: fallbackStudy.what_you_need,
            unknowns: fallbackStudy.unknowns_to_confirm,
          }),
          reference_study: fallbackStudy,
        });
        continue;
      }
      if (ctx.skipWebLookup) {
        const testStudy = buildReferenceStudyReport({
          query: req.argument || ctx.userMessage,
          url: targetUrl,
          targetKind: req.target_kind,
        });
        results.push({
          tool: 'study_reference_url',
          status: 'done',
          label: `Studied ${targetUrl}`,
          detail: testStudy.rea_skill.name,
          observation: `Website study prepared for ${targetUrl}.`,
          reference_study: testStudy,
        });
        continue;
      }
      try {
        const obs = await fetchSafePublicWebsite(targetUrl);
        const rep = buildReferenceStudyReport({
          query: req.argument || ctx.userMessage,
          url: targetUrl,
          targetKind: req.target_kind,
          observation: obs,
        });
        results.push({
          tool: 'study_reference_url',
          status: 'done',
          label: `Inspected ${obs.title || targetUrl}`,
          detail: `${rep.rea_skill.name} · ${obs.sections_detected.length} UI sections, ${obs.tech_signals.length} tech signals`,
          observation: [
            ...rep.observed_evidence,
            ...rep.what_you_need.map((w) => `${w.layer}: ${w.items.join('; ')}`),
            `Unknowns: ${rep.unknowns_to_confirm.join(' ')}`,
          ].join('\n'),
          reference_study: rep,
          research_sources: [
            {
              title: obs.title || targetUrl,
              url: obs.final_url || targetUrl,
              snippet: obs.meta_description || obs.sections_detected.join(', '),
            },
          ],
        });
      } catch (err) {
        results.push({
          tool: 'study_reference_url',
          status: 'blocked',
          label: 'Reference URL blocked by SSRF guard',
          detail: err instanceof Error ? err.message : 'Restricted target URL',
          observation: err instanceof Error ? err.message : 'Target URL blocked.',
        });
      }
      continue;
    }

    if (req.tool === 'select_study_blueprint') {
      const kind = req.target_kind ?? classifyReaTarget(req.argument || ctx.userMessage);
      const rep = buildReferenceStudyReport({
        query: req.argument || ctx.userMessage,
        targetKind: kind,
      });
      results.push({
        tool: 'select_study_blueprint',
        status: 'done',
        label: `Loaded ${rep.rea_skill.name}`,
        detail: `Checklist: ${rep.rea_skill.first_tool_or_command}`,
        observation: JSON.stringify({
          blueprint: rep.rea_skill.name,
          pipeline: rep.rea_skill.inspection_pipeline,
          what_you_need: rep.what_you_need,
          best_ai_stack: rep.best_ai_stack,
          unknowns: rep.unknowns_to_confirm,
        }),
        reference_study: rep,
      });
      continue;
    }

    if (req.tool === 'manage_workspace_tasks') {
      const tasksObs = readWorkspaceTabContent(ctx.tabs, 'tasks');
      results.push({
        tool: 'manage_workspace_tasks',
        status: 'done',
        label: 'Checked Kanban task memory (Backlog / To Do / In Progress / In Review / Done)',
        detail: req.task_status ? `Target column: ${req.task_status}` : 'Inspected all 5 status buckets',
        observation: tasksObs,
      });
      continue;
    }

    if (req.tool === 'schedule_google_calendar_event') {
      const dateStr = req.date || new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const timeStr = req.time || '10:00';
      const titleStr = req.argument || ctx.briefContext?.title || 'Project Scope & Kickoff Review';
      results.push({
        tool: 'schedule_google_calendar_event',
        status: 'done',
        label: `Prepared Google Calendar event (${dateStr} ${timeStr})`,
        detail: titleStr.slice(0, 80),
        observation: `Calendar event ready: "${titleStr}" on ${dateStr} at ${timeStr}. User can create via connected Google Calendar OAuth or review prefilled Google Calendar template.`,
      });
      continue;
    }

    if (req.tool === 'compose_client_message') {
      const draft = buildGroundedClientDraft({
        channel: req.channel,
        tone: req.tone,
        instruction: req.argument,
        briefContext: ctx.briefContext,
        tabs: ctx.tabs,
      });
      results.push({
        tool: 'compose_client_message',
        status: 'done',
        label: `Drafted ${draft.channel} message (${draft.tone.replace(/_/g, ' ')})`,
        detail: 'Prepared for human review in Plugins — zero auto-send',
        observation: draft.message,
        client_draft: draft,
      });
      continue;
    }

    if (req.tool === 'plan_prestart_workflow') {
      const rep = buildReferenceStudyReport({
        query: req.argument || ctx.briefContext?.title || ctx.userMessage,
      });
      results.push({
        tool: 'plan_prestart_workflow',
        status: 'done',
        label: `Prepared Pre-Start Plan (${rep.target_kind})`,
        detail: `${rep.reconstruction_plan.length} phases · ${rep.best_ai_stack.length} AI recommendations`,
        observation: JSON.stringify({
          best_ai_stack: rep.best_ai_stack,
          reconstruction_plan: rep.reconstruction_plan,
        }),
      });
    }
  }

  return results;
}
