import { describe, expect, it } from 'vitest';
import {
  autoSelectScaleAndSkill,
  buildGroundedClientDraft,
  readWorkspaceTabContent,
} from '@/lib/ai/agent-runtime';
import { executeChatTurn } from '@/app/api/ai/chat/route';

describe('Autonomous Agent Runtime & Multi-Tool Orchestration', () => {
  it('auto-selects optimal scale, mode, skill, and provider based on request complexity', () => {
    const simple = autoSelectScaleAndSkill({
      message: 'Rename project to Cafe Site',
      requestedMode: 'auto',
      groqConfigured: true,
    });
    expect(simple.scale).toBe('focused_edit');
    expect(simple.resolved_mode).toBe('lite');
    expect(simple.recommended_provider).toBe('groq');

    const comms = autoSelectScaleAndSkill({
      message: 'Write a WhatsApp message to the client confirming open budget and deadline questions',
      requestedMode: 'auto',
      groqConfigured: true,
    });
    expect(comms.primary_skill).toBe('client_comms_writer');
    expect(comms.detected_tools_needed).toContain('compose_client_message');

    const optimize = autoSelectScaleAndSkill({
      message: 'Check my Prompt, AI README, Questionnaire, and Code ZIP tabs and optimize the prompt',
      requestedMode: 'auto',
      groqConfigured: true,
    });
    expect(optimize.scale).toBe('deep_architecture');
    expect(optimize.resolved_mode).toBe('deep');
    expect(optimize.primary_skill).toBe('prompt_and_pack_optimizer');
    expect(optimize.detected_tools_needed).toContain('read_workspace_tab');
  });

  it('reads specific or all workspace tabs safely and composes zero-assumption client drafts', () => {
    const tabs = {
      active_tab: 'prompt',
      preview_summary: '2/3 approved',
      prompt_text: 'Build a clean static landing page',
      code_manifest: 'Files (3): README.md, PROMPT.md, FILES_INDEX.json',
      plugins_state: 'Channel: whatsapp',
    };
    const codeOnly = readWorkspaceTabContent(tabs, 'code');
    expect(codeOnly).toContain('FILES_INDEX.json');
    expect(codeOnly).not.toContain('clean static landing page');

    const draft = buildGroundedClientDraft({
      channel: 'whatsapp',
      tone: 'friendly_clarity',
      briefContext: {
        title: 'Cafe Promo Video',
        open_decisions: ['[M1] Budget range', '[M2] Target launch date'],
        exclusions: ['Raw project file transfer'],
      },
    });
    expect(draft.channel).toBe('whatsapp');
    expect(draft.message).toContain('Cafe Promo Video');
    expect(draft.message).toContain('Budget range');
    expect(draft.message).toContain('Raw project file transfer');
    expect(draft.message).not.toContain('**'); // WhatsApp strips Markdown bold cleanly
  });

  it('executes Round 1 tool_requests, observes tab + client draft results, and synthesizes Round 2 optimized reply', async () => {
    let callIdx = 0;
    const fakeAgentProvider = {
      id: 'groq' as const,
      model: 'openai/gpt-oss-20b',
      isConfigured: () => true,
      generateStructured: async (input: { userPrompt: string }) => {
        callIdx += 1;
        if (callIdx === 1) {
          return {
            rawText: JSON.stringify({
              reply: 'Checking Code/ZIP and preparing client draft.',
              tool_requests: [
                { tool: 'read_workspace_tab', tab: 'code' },
                { tool: 'compose_client_message', channel: 'email', tone: 'formal_proposal' },
              ],
            }),
            provider: 'groq' as const,
            model: 'openai/gpt-oss-20b',
            durationMs: 10,
          };
        }
        expect(input.userPrompt).toContain('DYNAMIC TOOL RESULT [read_workspace_tab]');
        expect(input.userPrompt).toContain('DYNAMIC TOOL RESULT [compose_client_message]');
        return {
          rawText: JSON.stringify({
            reply: 'Checked your 3-file Code/ZIP pack and prepared a grounded Email draft in Plugins for your review.',
            follow_ups: ['Review draft in Plugins', 'Open Code / ZIP tab'],
            proposed_action: {
              action: 'update_prompt',
              label: 'Optimize Project Prompt',
              summary: 'Tighten prompt to reference verified deliverables only.',
              value: '# Optimized Prompt\nDeliver strictly the approved requirements.',
              requires_permission: true,
            },
          }),
          provider: 'groq' as const,
          model: 'openai/gpt-oss-20b',
          durationMs: 14,
        };
      },
    };

    const res = await executeChatTurn(
      {
        message: 'Check my Code / ZIP pack and prepare an email to confirm open budget details',
        mode: 'auto',
        preferred_provider: 'groq',
        brief_context: {
          title: 'Portfolio Site',
          open_decisions: ['[M1] Budget ceiling'],
        },
        workspace_tabs: {
          code_manifest: 'Files (3): README.md, PROMPT.md, FILES_INDEX.json',
          prompt_text: 'Draft prompt v1',
        },
      },
      {
        skipKeyHydration: true,
        skipWebLookup: true,
        routerOptions: { providers: { groq: fakeAgentProvider } },
      }
    );

    expect(callIdx).toBe(2);
    expect(res.agent_meta.auto_scaled).toBe(true);
    expect(res.agent_meta.tools_used.length).toBeGreaterThanOrEqual(2);
    expect(res.client_draft?.channel).toBe('email');
    expect(res.proposed_actions?.some((a) => a.action === 'update_prompt')).toBe(true);
    expect(res.proposed_actions?.some((a) => a.action === 'draft_client_message')).toBe(true);
  });

  it('never leaks raw tool_requests JSON into reply when model omits reply or uses `type` alias', async () => {
    const leakedJsonProvider = {
      id: 'groq' as const,
      model: 'openai/gpt-oss-20b',
      isConfigured: () => true,
      generateStructured: async () => ({
        rawText: JSON.stringify({
          tool_requests: [
            { type: 'manage_workspace_tasks', argument: 'Clone repository\nAnalyze architecture', task_status: 'backlog' },
            { type: 'schedule_google_calendar_event', argument: 'Kickoff meeting', date: '2026-12-27', time: '10:00' },
          ],
        }),
        provider: 'groq' as const,
        model: 'openai/gpt-oss-20b',
        durationMs: 11,
      }),
    };

    const res = await executeChatTurn(
      {
        message: 'Study https://github.com/walidboulanouar/freefall.git and plan tasks',
        mode: 'think',
        preferred_provider: 'groq',
      },
      {
        skipKeyHydration: true,
        skipWebLookup: true,
        routerOptions: { providers: { groq: leakedJsonProvider } },
      }
    );

    expect(res.reply).not.toContain('"tool_requests"');
    expect(res.reply).not.toMatch(/^\s*\{/);
    expect(res.agent_meta.selected_skill).toBe('reference_study');
    expect(JSON.stringify(res.activity_steps)).not.toMatch(/\brea reference study\b/i);
    expect(res.proposed_actions?.some((a) => a.action === 'add_workspace_task' && a.status === 'backlog')).toBe(true);
    expect(res.proposed_actions?.some((a) => a.action === 'prepare_calendar_event' && a.date === '2026-12-27')).toBe(true);
  });
});
