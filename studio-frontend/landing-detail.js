/* Workflow Grid and Feature Stage Card Helpers */
(function () {
  const workflowHost = document.querySelector('#workflowGrid');
  if (workflowHost) {
    const stages = [
      ['01 · REQUEST', 'Any-language intake', 'Paste chats, PDFs, URLs, or voice notes; original client wording stays untouched.', '#a5d2e8'],
      ['02 · EVIDENCE', 'Deterministic quote verifier', 'Every Confirmed requirement passes exact substring verification; unverified AI claims downgrade to Unclear.', '#c8ee3f'],
      ['03 · DECISIONS', 'Open questions & AI Tools', 'Vague terms stay flagged cleanly alongside Best AI Tools (12) & reference website study.', '#ffa068'],
      ['04 · TASKS', 'Auto-populated Kanban', 'Convert verified scope & Option A/B steps into To Do, In Progress, In Review, Done & Backlog.', '#d4dcd4'],
      ['05 · HANDOFF', 'ZIP pack & live MCP', 'Export reviewed Project Prompt, AI README, 3-format Questionnaire, ZIP bundle, or MCP tokens.', '#a5d2e8'],
    ];
    workflowHost.innerHTML = stages
      .map(
        ([step, title, description, tone]) =>
          '<article class="workflow-card" style="--tone:' +
          tone +
          '"><span>' +
          step +
          '</span><h3>' +
          title +
          '</h3><p>' +
          description +
          '</p></article>'
      )
      .join('');
  }
})();
