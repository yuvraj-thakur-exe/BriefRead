# Local Ollama + Qwen Workflow

## Goal

Use the Qwen model already installed on the developer's computer to reduce hosted-token usage for suitable coding tasks. Do not force a new model download or assume a particular model tag.

## 1. Inspect the local installation

Windows PowerShell / CMD:

```powershell
ollama --version
ollama list
```

If Ollama is not running, start the Ollama application / service. Confirm its local API responds:

```powershell
Invoke-RestMethod http://127.0.0.1:11434/api/tags
```

Linux / macOS:

```bash
ollama --version
ollama list
curl http://127.0.0.1:11434/api/tags
```

## 2. Run the exact installed Qwen model

Use the exact tag returned by `ollama list`:

```bash
ollama run <exact-qwen-model-tag>
```

For example, `ollama run qwen3.6` is valid only if that tag is available in the installed Ollama library and the machine can run it. The current Ollama model page lists Qwen3.6 tags around 18-23 GB for the 27B / latest variants; do not pull or run a large model blindly. Prefer the already-installed suitable tag.

## 3. Local API call (for a helper or provider adapter)

Ollama's local chat endpoint is:

`http://127.0.0.1:11434/api/chat`

Example PowerShell smoke test (replace model tag):

```powershell
$body = @{
  model = "<exact-qwen-model-tag>"
  messages = @(
    @{ role = "user"; content = "Write a small TypeScript helper and include two tests." }
  )
  stream = $false
} | ConvertTo-Json -Depth 8

Invoke-RestMethod `
  -Uri "http://127.0.0.1:11434/api/chat" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

## 4. Good local-model tasks

- Generate repetitive unit-test skeletons from an approved contract.
- Create simple isolated UI components from an existing component spec.
- Write comments, docs, examples, fixtures, and mock data.
- Convert repetitive code while preserving behaviour.
- Explain compiler / lint errors and propose small patches.

## 5. Require stronger review for

- Architecture decisions and shared data contracts.
- Quote verification and zero-assumption logic.
- Authentication / authorization if added later.
- Secret handling, security, sandboxing, and prompt-injection defence.
- Provider routing, rate limits, data deletion, and privacy claims.
- Anything that changes product truth or acceptance criteria.

## 6. Token-efficient workflow

1. Give the local model a narrow task and only the relevant files.
2. Ask for a unified diff or one file at a time, not a full project rewrite.
3. Review the output in Antigravity.
4. Apply only the useful patch.
5. Run lint, typecheck, and the affected tests.
6. Commit only after the primary agent verifies it.

## 7. Do not do this

- Do not automatically run `ollama pull` for a very large model.
- Do not pass real confidential client requests to an external model without permission.
- Do not use locally generated code as proof that tests pass.
- Do not assume Antigravity's own primary model automatically uses Ollama. Verify direct local-model support in the installed Antigravity version. If it cannot select Ollama as its own model, use Ollama as a separate local code-generation helper through its API / terminal.
- Do not expose the Ollama API to the public internet. Keep it bound to localhost unless a secured remote setup is intentionally designed.
